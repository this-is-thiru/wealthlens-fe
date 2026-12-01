# Plan — Auth UI Production Hardening (`auth-ui-hardening`)

> Track: Feature (enhancement) · Slug: `auth-ui-hardening` · Working branch (Phase 4): `feature/auth-ui-hardening` (from `origin/development`).
> Decisions incorporated: **Q2** (in-memory access token deferred until backend `HttpOnly` refresh cookies), **Q3** (feature-scoped Rule 7 unit-test waiver for `*.spec.ts` via `test:ci`), `apiUrl` & password strength explicitly out of scope.

---

## 1. Existing app reuse & design alignment
- Strictly reuses existing `docs/design-system.md` tokens and `ui-*` primitives (`ui-input`, `ui-modal`, `ui-alert`, `ui-button`).
- Zero new third-party dependencies.
- Backward-compatible changes to shared primitives (`ui-input`, `ui-modal`) so all existing callers continue working with zero breaking changes.

---

## 2. Detailed implementation plan (by enhancement)

### 2.1 Cross-Tab Session Synchronization (`AuthService`)
- **Files:** `src/app/core/services/auth.service.ts`, `src/app/core/services/auth.service.spec.ts`
- **Design:**
  - `AuthService` implements `OnDestroy`.
  - In `constructor()`, when `storageService.isBrowser()` is true, attach a bound `window.addEventListener('storage', this.handleStorageEvent)`. Remove it in `ngOnDestroy()`.
  - `handleStorageEvent(event: StorageEvent)`:
    - Ignore events where `event.key !== StorageKey.JWT_TOKEN && event.key !== null`.
    - **Cross-tab logout (`!event.newValue`):** If `this.isLoggedIn()` is true, call `this.clearLocalSession()` (**never** call `POST /api/v1/public/auth/logout` — the originating tab already revoked the server family). If `this.router.url` is not `/home`, navigate to `['/home']` (`void this.router.navigate(['/home'])`).
    - **Cross-tab login / token refresh (`event.newValue` is valid JWT):** Sync `userEmail` (from `localStorage` or JWT `sub`), `userRoles` (filtered via `StorageService.getUserAuthoritiesFromToken`), `isLoggedIn.set(true)`, and restart `this.startAutoLogout(event.newValue)`.
- **Acceptance criteria:**
  - Logout in Tab A immediately sets `isLoggedIn(false)`, clears timers & signals in Tab B, redirects Tab B to `/home`, and fires **0** `/logout` requests from Tab B.
  - Login in Tab A restores `isLoggedIn(true)`, email, and roles in Tab B.
  - `localStorage.clear()` (`event.key === null`) triggers clean local logout.

### 2.2 Browser Autofill (`autocomplete`) Support (`InputComponent` + Auth & Settings forms)
- **Files:**
  - `src/app/shared/ui/input/input.component.{ts,html,spec.ts}`
  - `src/app/features/auth/components/sign-in/sign-in.component.html`
  - `src/app/features/auth/components/sign-up/sign-up.component.html`
  - `src/app/features/auth/components/change-password/change-password.component.html`
  - `src/app/shared/components/settings/settings.component.html`
- **Design:**
  - Add `@Input() autocomplete?: string;` to `InputComponent` and bind `[attr.autocomplete]="autocomplete ?? null"` on the inner `<input>`.
  - Wire exact standard tokens:
    - **Sign-In:** `login-email` → `autocomplete="email"`, `login-password` → `autocomplete="current-password"`
    - **Sign-Up:** `register-email` → `autocomplete="email"`, `register-password` → `autocomplete="new-password"`, `register-confirm-password` → `autocomplete="new-password"`
    - **Change-Password:** `change-old-password` → `autocomplete="current-password"`, `change-new-password` → `autocomplete="new-password"`, `change-confirm-password` → `autocomplete="new-password"`
    - **Settings:** `current-password` → `autocomplete="current-password"`, `new-password` → `autocomplete="new-password"`
- **Acceptance criteria:**
  - Existing `<ui-input>` usages without `autocomplete` omit the HTML attribute cleanly (`null`).
  - All 9 auth/settings inputs render their exact `autocomplete` attribute on the native `<input>`.

### 2.3 Live `429` Rate-Limit Countdown & Submit Lockout
- **Files:**
  - `src/app/core/utils/http-error.util.ts` & `http-error.util.spec.ts`
  - `src/app/features/auth/components/sign-in/sign-in.component.{ts,html,spec.ts}`
  - `src/app/features/auth/components/sign-up/sign-up.component.{ts,html,spec.ts}`
- **Design:**
  - In `parseRetryAfterSeconds(err)` (`http-error.util.ts`):
    1. First inspect `Retry-After` header (integer seconds or HTTP-date) as today.
    2. If absent/null (e.g. CORS doesn't expose `Retry-After`), fall back to parsing `ProblemDetail.detail` for `/\b(\d+)\s+seconds?\b/i` (matching backend's `"Too many attempts; try again in <N> seconds"`).
  - In `SignInComponent` and `SignUpComponent` (both implement `OnDestroy`):
    - Add `rateLimitSecondsRemaining = 0` and private `rateLimitTimer: ReturnType<typeof setInterval> | null = null`.
    - On `429`: set `rateLimitMessage = formatRateLimitMessage(err)` and start countdown if `parseRetryAfterSeconds(err)` returns `> 0`.
    - Each second: decrement `rateLimitSecondsRemaining`, update `rateLimitMessage` (`"Too many attempts. Please try again in <N> second(s)."`), and call `this.cd.markForCheck()`.
    - When `rateLimitSecondsRemaining <= 0`: clear interval and clear `rateLimitMessage`.
    - Disable Submit button while `rateLimitSecondsRemaining > 0` (also guard `onLogin()` / `onRegistration()` early return if `rateLimitSecondsRemaining > 0`).
    - Clear interval in `ngOnDestroy()`.
- **Acceptance criteria:**
  - Works even when `Retry-After` header is absent (parses seconds from `ProblemDetail.detail`).
  - Submit button stays disabled during countdown and re-enables automatically at `0s`.
  - No leaked timers when modal closes mid-countdown.

### 2.4 Accessible Modal ARIA, Focus Trap & Focus Restoration (`ModalComponent`)
- **Files:**
  - `src/app/shared/ui/modal/modal.component.{ts,html,spec.ts}`
- **Design:**
  - Add unique `titleId = \`ui-modal-title-${nextModalId++}\`` for `aria-labelledby`.
  - Update `modal.component.html`:
    - On `.ui-modal__panel`: add `role="dialog"`, `aria-modal="true"`, `[attr.aria-labelledby]="title ? titleId : null"`, `tabindex="-1"`.
    - On `.ui-modal__title`: add `[id]="titleId"`.
  - Focus management in `ModalComponent` (`OnInit`, `OnChanges`, `AfterViewInit`, `OnDestroy`):
    - Maintain `previouslyFocusedElement: HTMLElement | null = null` and `wasOpen = false`.
    - When `open` becomes `true` (on initial mount or subsequent `@Input()` change):
      - Save `document.activeElement as HTMLElement | null`.
      - On next microtask/tick, focus the first focusable element inside `.ui-modal__panel` (or `.ui-modal__panel` itself if none).
    - When `open` transitions `true → false` or in `ngOnDestroy()`:
      - Restore focus to `previouslyFocusedElement` if still `isConnected`, then clear the reference.
    - `@HostListener('document:keydown', ['$event'])` for `event.key === 'Tab'`:
      - Run only when `this.open && this.isTopmost()`.
      - Query focusable elements inside `.ui-modal__panel`.
      - If none, keep focus on `.ui-modal__panel` (`event.preventDefault()`).
      - On `Shift+Tab` from first focusable (or outside panel) → focus last; on `Tab` from last focusable → focus first (`event.preventDefault()`).
- **Acceptance criteria:**
  - Stacked modals (`PrivacyNoticeModalComponent` over `SignUpComponent`): `Tab` traps inside the top modal only; closing top modal restores focus to the `"Privacy Notice"` button inside Sign-Up.
  - All existing 58 spec files continue to pass with zero regressions.

---

## 3. Verification plan
- Unit tests (`npm run test:ci`) covering all 4 enhancements + full regression suite.
- Local pipeline checks (Docker-free per Rule 11): `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:ci`, `npm run build`.

---

## 4. Open questions
None.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | Created Phase 2 Plan for `auth-ui-hardening` covering all 4 approved enhancements |

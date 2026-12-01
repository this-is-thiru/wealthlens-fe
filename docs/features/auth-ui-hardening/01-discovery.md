# Discovery — Auth UI Production Hardening (`auth-ui-hardening`)

> Track: Feature (enhancement) · Slug: `auth-ui-hardening` · Branch (Phase 4): `feature/auth-ui-hardening` · Backend reference: `this-is-thiru/wealthlens` (`master` @ `24f005f`, read-only).

---

## 1. Plain-language summary

With core auth contracts aligned in `auth-backend-alignment` (PR #33), four frontend production-readiness enhancements remain to improve multi-tab reliability, browser password-manager compatibility, rate-limit UX, and WCAG 2.1 AA modal accessibility:

1. **Cross-tab session synchronization:** Signing out (or signing in) in one browser tab should immediately update all other open WealthLens tabs instead of leaving stale signed-in UI until the next API failure.
2. **Browser autofill (`autocomplete`):** Auth inputs should forward standard HTML `autocomplete` tokens (`email`, `current-password`, `new-password`) so browsers and password managers autofill and save credentials reliably.
3. **Live `429` rate-limit countdown & temporary submit lockout:** When the backend rate-limits sign-in or registration (`429 Too Many Requests`), the UI should display a live ticking countdown and temporarily disable Submit until the wait window elapses so users don't accidentally extend their lockout.
4. **Accessible modal focus trapping & focus restoration:** Keyboard `Tab` / `Shift+Tab` should stay trapped inside the topmost `ui-modal` dialog (`role="dialog"`, `aria-modal="true"`), and closing a modal (including the stacked Privacy Notice viewer) should restore focus to the element that triggered it.

### Confirmed exclusions (verified read-only)
- **Password strength rules:** Backend `master` (`24f005f`) enforces `@NotBlank` only on `LoginRequest`, `RegistrationRequest`, and `PasswordChangeRequest`. Existing UI validation (`@NotBlank` on Sign-In; 6–128 chars on Sign-Up & Change-Password) is already aligned; password strength meter remains deferred.
- **Environment `apiUrl`:** Left untouched (no staging/prod URLs configured yet).
- **In-memory-only `access_token`:** Deferred per Q2 until backend migrates `refresh_token` from JSON body to `HttpOnly` cookies.

---

## 2. Backend endpoints & contracts involved (read-only verification)

No new backend endpoints are required. This enhancement interacts with existing auth contracts:

| Endpoint | Relevant behavior for this enhancement |
|---|---|
| `POST /api/v1/public/auth/login` | Returns `429` with `Retry-After: <sec>` header AND `ProblemDetail.detail: "Too many attempts; try again in <N> seconds"` after 5 failures/(email, IP) or 30 calls/IP in 15m |
| `POST /api/v1/public/auth/register` | Returns `429` with `Retry-After: <sec>` header AND `ProblemDetail.detail: "Too many attempts; try again in <N> seconds"` after 30 calls/IP in 15m |
| `POST /api/v1/public/auth/logout` | Called only by the tab that initiated logout; sibling tabs must clear local state **without** firing duplicate `/logout` calls |

---

## 3. Current frontend audit (component-by-component)

### 3.1 Cross-tab session state (`src/app/core/services/auth.service.ts`)
- **Current behavior:** `JWT_TOKEN` and `USER_EMAIL` live in `localStorage` (shared across tabs); `REFRESH_TOKEN` lives in `sessionStorage` (tab-isolated). `AuthService` registers no `window` `storage` event listener.
- **Gap:** Logging out or changing password in Tab A removes `JWT_TOKEN` from `localStorage`, but Tab B's `isLoggedIn()`, `userEmail()`, `userRoles()`, and timers remain stale until an API call returns `401`. Conversely, signing in on Tab A does not update an already-open Tab B on `/home`.
- **Technical approach:** Register a `window` `storage` event listener in `AuthService` (cleaned up in `ngOnDestroy`):
  - When `event.key === StorageKey.JWT_TOKEN` (or `event.key === null` from `localStorage.clear()`):
    - If `newValue` is `null` and this tab is logged in (and not demo): call `clearLocalSession()` (no duplicate `/logout` HTTP call) and redirect to `/home` if currently on a protected route.
    - If `newValue` is a valid JWT: sync `userEmail`, `userRoles`, `isLoggedIn(true)`, and restart `startAutoLogout(newValue)`.

### 3.2 Browser autofill (`src/app/shared/ui/input/input.component.{ts,html}` + auth/settings forms)
- **Current behavior:** `InputComponent` accepts `type`, `placeholder`, `error`, `disabled`, `id` only — `autocomplete` is not forwarded to the inner `<input>`.
- **Gap:** Browsers and password managers (Chrome, Safari, 1Password, Bitwarden) lack explicit `autocomplete` hints on Sign-In, Sign-Up, Change-Password, and Settings password inputs.
- **Technical approach:** Add optional `@Input() autocomplete?: string;` to `InputComponent` and bind `[attr.autocomplete]="autocomplete ?? null"` on `<input>` (100% backward-compatible with all existing usages). Wire exact tokens:
  - Sign-In: `email`, `current-password`
  - Sign-Up: `email`, `new-password`, `new-password`
  - Change-Password: `current-password`, `new-password`, `new-password`
  - Settings: `current-password`, `new-password`

### 3.3 Live `429` countdown timer (`http-error.util.ts`, `SignInComponent`, `SignUpComponent`)
- **Current behavior:**
  - `parseRetryAfterSeconds(err)` only inspects `err.headers.get('Retry-After')`. Because backend `CrossOriginWebMvcConfigurer` does not expose `Retry-After` in CORS, cross-origin browser calls get `null` from `err.headers.get('Retry-After')` even though `ProblemDetail.detail` contains `"Too many attempts; try again in <N> seconds"`.
  - `SignInComponent` and `SignUpComponent` display a static `rateLimitMessage` in `<ui-alert tone="warning">` and leave Submit clickable.
- **Gap:** Users can click Submit again immediately during a `429` window, generating unnecessary requests and extending their sliding-window rate limit.
- **Technical approach:**
  - Enhance `parseRetryAfterSeconds(err)` in `src/app/core/utils/http-error.util.ts` to fall back to parsing `/in\s+(\d+)\s+second/i` from `ProblemDetail.detail` when the `Retry-After` header is absent/blocked by CORS.
  - Add a clean countdown timer (`rateLimitSecondsRemaining`, `setInterval` cleaned up in `ngOnDestroy` and on reaching `0`) in `SignInComponent` and `SignUpComponent`, disabling Submit while `rateLimitSecondsRemaining > 0` and showing the live remaining time (`"Too many attempts. Please try again in 44 seconds."`).

### 3.4 Modal focus trap & focus restoration (`src/app/shared/ui/modal/modal.component.{ts,html}`)
- **Current behavior:** `ModalComponent` appends to `document.body` and handles stacked `Escape` via `isTopmost()`, but:
  - Missing `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` on `.ui-modal__panel`.
  - Pressing `Tab` / `Shift+Tab` escapes into the blurred background page behind the modal.
  - Closing a modal does not restore focus to the element that opened it (e.g., closing `PrivacyNoticeModalComponent` loses focus instead of returning to the `"Privacy Notice"` button in Sign-Up).
- **Technical approach:** Implement inside `ModalComponent` (benefits all modals app-wide):
  - Track `open` state transitions (`ngOnChanges` + `ngAfterViewInit`) to save `previouslyFocusedElement = document.activeElement as HTMLElement | null` on open and restore `.focus()` on close/destroy (only if still `isConnected`).
  - Move initial focus into the newly opened panel (first focusable element, or the panel itself with `tabindex="-1"`).
  - Add `@HostListener('document:keydown', ['$event'])` for `Tab` when `this.open && this.isTopmost()` to cycle focus within `.ui-modal__panel`.
  - Add `role="dialog"`, `aria-modal="true"`, and `[attr.aria-labelledby]` when `title` is present.

---

## 4. Risks & edge cases

| Risk | Mitigation |
|---|---|
| `ModalComponent` focus logic breaking existing modal specs (`modal.component.spec.ts`, `sign-up.component.spec.ts`, etc.) | Guard DOM/focus calls for SSR/jsdom safety (`typeof document !== 'undefined'`, check `isConnected`); verify all 58+ spec files pass in `test:ci`. |
| Leaked `setInterval` timers in `SignInComponent` / `SignUpComponent` if user closes modal during countdown | Always clear interval in `ngOnDestroy()` and whenever a new countdown starts or reaches `0`. |
| `AuthService` `storage` listener firing inside Demo mode or causing redirect loop on `/home` | Ignore `storage` events if `event.key !== StorageKey.JWT_TOKEN && event.key !== null`; only redirect on cross-tab logout if user was actually logged in (`isLoggedIn()` was `true`) and not already on `/home`. |

---

## 5. Open questions
None — all scope and technical boundaries are clear.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | Created Phase 1 Discovery auditing `AuthService`, `InputComponent`, `ModalComponent`, `http-error.util.ts`, auth/settings forms, and backend `master` password validation |

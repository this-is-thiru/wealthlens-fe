# Implementation Notes — Auth UI Production Hardening (`auth-ui-hardening`)

> Track: Feature (enhancement) · Branch: `feature/auth-ui-hardening` (from `origin/development` `992a422`) · Date: 2026-12-01.

---

## 1. What was built

All 5 parent work items / 9 sub-items (`WI-1.1` through `WI-5.1`) were implemented cleanly within the approved scope:

1. **Cross-Tab Session Synchronization (`WI-1`):**
   - `AuthService` now implements `OnDestroy` and registers a `window` `storage` event listener for `StorageKey.JWT_TOKEN` and `key === null` (`localStorage.clear()`).
   - Logout or password change in Tab A immediately clears local session state/timers in Tab B (with **zero** duplicate `POST /api/v1/public/auth/logout` requests) and redirects Tab B to `/home` if not already there.
   - Login or token update in Tab A restores `isLoggedIn`, `userEmail`, filtered `userRoles`, and `startAutoLogout` in Tab B.
2. **Browser Autofill (`autocomplete`) Support (`WI-2`):**
   - Added backward-compatible `@Input() autocomplete?: string` to `InputComponent` (`ui-input`), forwarding `[attr.autocomplete]="autocomplete ?? null"` on the native `<input>`.
   - Wired `email`, `current-password`, and `new-password` across all 10 email/password inputs in `SignInComponent`, `SignUpComponent`, `ChangePasswordComponent`, and `SettingsComponent`.
3. **Live `429` Rate-Limit Countdown & Temporary Submit Lockout (`WI-3`):**
   - Enhanced `parseRetryAfterSeconds(err)` in `src/app/core/utils/http-error.util.ts` to fall back to parsing `/\b(\d+)\s+seconds?\b/i` from RFC 9457 `ProblemDetail.detail` when the `Retry-After` header is absent or not exposed by CORS.
   - Added live 1-second countdown (`rateLimitSecondsRemaining`, `setInterval` cleaned up in `ngOnDestroy` and on reaching `0`) and temporary submit lockout (`"Try again in <N>s"`) to `SignInComponent` and `SignUpComponent`.
4. **Accessible Modal ARIA, Focus Trap & Focus Restoration (`WI-4`):**
   - Upgraded `ModalComponent` (`ui-modal`) with `role="dialog"`, `aria-modal="true"`, unique `[attr.aria-labelledby]` linked to `.ui-modal__title`, `tabindex="-1"`, initial focus on open, `Tab`/`Shift+Tab` focus wrapping strictly inside the topmost modal (`isTopmost()`), and `isConnected`-safe focus restoration on close/destroy.
   - Automatically upgrades every modal app-wide, including stacked `PrivacyNoticeModalComponent` restoring focus to `"Privacy Notice"` in Sign-Up.

---

## 2. Files modified
- `src/app/core/services/auth.service.ts` & `auth.service.spec.ts`
- `src/app/shared/ui/input/input.component.{ts,html,spec.ts}`
- `src/app/core/utils/http-error.util.{ts,spec.ts}`
- `src/app/features/auth/components/sign-in/sign-in.component.{ts,html,spec.ts}`
- `src/app/features/auth/components/sign-up/sign-up.component.{ts,html,spec.ts}`
- `src/app/features/auth/components/change-password/change-password.component.html`
- `src/app/shared/components/settings/settings.component.html`
- `src/app/shared/ui/modal/modal.component.{ts,html,spec.ts}`
- `eslint-suppressions.json` *(pruned obsolete suppression resolved by adding dialog ARIA/tabindex in `modal.component.html`)*

---

## 3. Deviations from plan & exclusions preserved
- **Deviation:** Running `npm run lint` reported an obsolete suppression in `eslint-suppressions.json` resolved by our modal a11y fix; ran `npx eslint src --prune-suppressions` so lint passes cleanly.
- **Exclusions preserved:** Zero backend changes, zero `environment*.ts` `apiUrl` edits, no password strength meter added, and no in-memory-only access token change (deferred per Q2).

---

## 4. Local verification results (Docker-free per Rule 11)

| Check | Command | Result | Details |
|---|---|---|---|
| ESLint | `npm run lint` | **PASS** | 0 errors, 0 warnings |
| Prettier | `npm run format:check` | **PASS** | 25 changed files, all formatted |
| TypeScript (`ngc` + `tsc`) | `npm run typecheck` | **PASS** | 0 errors (app + spec) |
| Unit tests + coverage | `npm run test:ci` | **PASS** | **58/58 test files**, **243/243 tests** passed (+7 new tests). Overall coverage: **65.84% stmts / 66.18% lines** (`auth.service`: 73.71%, `modal.component`: 85.36%, `sign-in`: 88.23%, `sign-up`: 86.29%, `http-error.util`: 80.51%) |
| Production build | `npm run build` | **PASS** | 0 errors, 0 warnings (`dist/wealthlens`) |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | Documented Phase 4 implementation, deviation, and local verification results |

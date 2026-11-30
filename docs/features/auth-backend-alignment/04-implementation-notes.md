# Implementation Notes — Auth UI & Backend Alignment (`auth-backend-alignment`)

> Track: Feature · Branch: `feature/auth-backend-alignment` (branched from `development` `5e6a338`) · Date: 2026-11-30.

---

## 1. What was built

All 6 parent work items / 13 sub-items (`WI-1.1` through `WI-6.1`) were implemented to align `wealthlens-fe` authentication and DPDP Privacy Notice consent flows strictly with `this-is-thiru/wealthlens` (`master`):

### Critical bugs fixed (`B1`–`B6`)
- **B1 (Registration `400` on unknown `role`):** Removed `role` from `RegisterRequest`, `AuthService.register()`, and `SignUpComponent.onRegistration()`. Payload is strictly `{ email, password, privacyNoticeVersion }`.
- **B2 (Password change `400` on unknown `email`):** Created `PasswordChangeRequest` (`{ password, newPassword }`), updated `AuthService.changePassword(oldPassword, newPassword)` to omit `email`, and updated both `ChangePasswordComponent` and `SettingsComponent`.
- **B3 / N3 / D1 (Post-password-change revoked refresh tokens):** Added `AuthService.clearSessionAfterPasswordChange()` which clears local `JWT_TOKEN`, `USER_EMAIL`, `REFRESH_TOKEN`, timers, and signals without firing a redundant `/logout` call (backend `PUT /api/v1/me/auth/password` already executes `refreshTokens.endAll(email)`). Both `ChangePasswordComponent` and `SettingsComponent` call it on success, show a re-login notification, and open `(modal:sign-in)`.
- **B4 (Base64URL JWT decoding):** Replaced raw `atob(payload)` in `StorageService` with an RFC 7515 Base64URL + UTF-8 `decodeJwtPayload()` helper handling `-`, `_`, and missing `=` padding.
- **B5 (`FACTOR_PASSWORD` authority pollution):** Filtered `FACTOR_*` and non-role authorities out of `StorageService.getUserAuthoritiesFromToken()` and prioritized `UserRole.SUPER_USER` > `UserRole.USER` in `StorageService.getUserRoleFromToken()` and `AuthService.userRole`.
- **B6 / N1 / D2 (Privacy Notice UX & zero hash display):** Removed all UI rendering of `privacyNoticeVersion` (no full hash, no prefix, no tooltip). Replaced Sign-Up consent with a clean unchecked checkbox (`"I have read and agree to the Privacy Notice."`) and keyboard-accessible `<button type="button">` opening the new stacked `<app-privacy-notice-modal>` (`ui-modal size="lg"`). Reuses `AuthService.getPrivacyNotice()` cache (zero duplicate API calls), preserves Sign-Up form state underneath, and keeps the full `privacyNoticeVersion` strictly internal for submission on `POST /api/v1/public/auth/register`.

### Medium gaps & approved capabilities (`G1`–`G8`, `N2`, `N4`)
- **G1 (Cold-reload silent refresh):** `AuthService` constructor now initiates single-flight `refreshToken()` when `JWT_TOKEN` is expired/missing and a non-demo `sessionStorage` refresh token exists; `HeaderComponent.onNavigate()` allows protected navigation when `hasRefreshToken()` is true so `authGuard` refreshes seamlessly.
- **G2 (`AuthInterceptor` 401 hardening):** Stripped `(modal:...)` outlet from `returnUrl` in `handleSessionExpired()`, and ensured 401s on `/api/v1/public/` endpoints never trigger session-expired redirects.
- **G3 (Demo mode guard on Change Password):** Added `blockDemoGuard` to `(modal:change-password)` in `src/app/app.routes.ts`.
- **G4 / G5 (Model alignment):** Strictly typed `PrivacyNotice`, `PrivacyRight` (`right` instead of `summary`), `ConsentNotice`, `PersonalDataItem`, and `LoginResponse` (removed stale `email`).
- **G6 / G7 (Validation, a11y & dead code):** Added missing Sign-Up validation messages (`password` `maxlength`, `confirmPassword` `required`/`mismatch`), unified eye/eye-off icons, removed `minLength(6)` on Sign-In password (matching backend `@NotBlank` + `nonBlankValidator`), added explicit `<label for>` + `id` & `maxlength` error in `ChangePasswordComponent`, removed stale `404`/`403` Sign-In branches and unused `hideLogin`, and deleted dead `src/app/features/auth/auth.routes.ts`.
- **G8 / D4 (Strict `UserRole` alignment):** Pruned `UserRole` enum strictly to `SUPER_USER` and `USER`. Removed obsolete `adminGuard`, `AuthService.isAdmin()`, and `AuthService.isAdminUser`; updated `HeaderComponent`, `CorporateActionListComponent` (template & spec — backend `/api/v1/admin/**` requires `SUPER_USER`), and `role.guard.spec.ts`.
- **N2 (Inline 429 alerts):** Added inline `<ui-alert tone="warning">` rate-limit banners to Sign-In and Sign-Up modals alongside toasts.
- **N4 (Stale privacy version recovery):** On `400` privacy-notice error in `SignUpComponent`, automatically refreshes `getPrivacyNotice(true)`, resets `acceptPrivacyNotice` to `false`, and displays an inline `<ui-alert tone="info">` prompting re-consent.

---

## 2. Files created, modified, and deleted

### Created
- `src/app/features/auth/models/password-change-request.model.ts`
- `src/app/features/auth/components/privacy-notice-modal/privacy-notice-modal.component.ts`
- `src/app/features/auth/components/privacy-notice-modal/privacy-notice-modal.component.html`
- `src/app/features/auth/components/privacy-notice-modal/privacy-notice-modal.component.spec.ts`
- `src/app/core/services/storage.service.spec.ts`
- `src/app/core/guards/auth.guard.spec.ts`

### Modified
- `src/app/core/enums/user-role.enum.ts`
- `src/app/features/auth/models/register-request.model.ts`
- `src/app/features/auth/models/login-response.model.ts`
- `src/app/features/auth/models/privacy-notice.model.ts`
- `src/app/core/services/storage.service.ts`
- `src/app/core/services/auth.service.ts` & `auth.service.spec.ts`
- `src/app/core/interceptors/auth.interceptor.ts` & `auth.interceptor.spec.ts`
- `src/app/core/guards/role.guard.ts` & `role.guard.spec.ts`
- `src/app/app.routes.ts`
- `src/app/features/auth/components/sign-up/sign-up.component.{ts,html,spec.ts}`
- `src/app/features/auth/components/sign-in/sign-in.component.{ts,html,spec.ts}`
- `src/app/features/auth/components/change-password/change-password.component.{ts,html,spec.ts}`
- `src/app/shared/components/header/header.component.{ts,spec.ts}`
- `src/app/shared/components/settings/settings.component.{ts,spec.ts}`
- `src/app/features/investments-tracking/components/corporate-action-list/corporate-action-list.component.{html,spec.ts}` *(template/spec cleanup required by D4 removal of `AuthService.isAdmin()`)*
- `eslint-suppressions.json` *(pruned obsolete suppressions resolved by our changes)*

### Deleted
- `src/app/features/auth/auth.routes.ts` *(commented-out dead file)*

---

## 3. Deviations from plan & why
1. **`corporate-action-list.component.html` & `.spec.ts`:** Discovered during `ngc` template typecheck that `corporate-action-list.component.html` referenced `authService.isAdmin()` on lines 71 and 236. Updated to `authService.isSuperUserRole()` to match D4 and backend `AuthConfig` (`/api/v1/admin/**` requires `SUPER_USER`).
2. **`eslint-suppressions.json`:** Running `npm run lint` reported obsolete suppressions resolved by our auth cleanups; ran `npx eslint src --prune-suppressions` so `npm run lint` passes cleanly.

---

## 4. Local verification results (Docker-free per Rule 11)

| Check | Command | Result | Details |
|---|---|---|---|
| ESLint | `npm run lint` | **PASS** | 0 errors, 0 warnings |
| Prettier | `npm run format:check` | **PASS** | 41 changed files, all formatted |
| TypeScript (`ngc` + `tsc`) | `npm run typecheck` | **PASS** | 0 errors (app + spec) |
| Unit tests + coverage | `npm run test:ci` | **PASS** | **58/58 test files**, **236/236 tests** passed (+3 files, +24 tests). Auth coverage: `privacy-notice-modal` 96.96%, `sign-up` 83.83%, `storage.service` 83.54%, `sign-in` 83.33%, `auth.interceptor` 83.01%, `change-password` 82.45%, `auth.service` 65.11% |
| Production build | `npm run build` | **PASS** | 0 errors, 0 warnings (`dist/wealthlens`) |

---

## 5. Known limitations & follow-ups
- **Backend CORS exposed headers (non-blocking):** `CrossOriginWebMvcConfigurer` does not expose `Retry-After` / `X-Request-Id`; frontend already extracts retry seconds and request IDs from `ProblemDetail.detail`.
- **Deferred (D3):** DPDP Account Rights (`/api/v1/me/account/erasure`, `/grievances`, `/breach-notices`) remain out of scope for a dedicated future privacy feature.

---

## 6. How to run locally
```bash
npm install
npm run verify      # lint + format:check + typecheck
npm run test:ci     # Vitest suite with coverage
npm start           # http://localhost:4200 (against backend on http://localhost:8080)
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Documented Phase 4 implementation, deviations, and local verification results |

# Plan — Auth UI & Backend Alignment (`auth-backend-alignment`)

> Track: Feature · Slug: `auth-backend-alignment` · Backend source of truth: `https://github.com/this-is-thiru/wealthlens` (`master`).
> Decisions incorporated: **D1** (post-password-change session cleanup & re-login), **D2** (in-app Privacy Notice viewer modal; never display `privacyNoticeVersion` hash in UI), **D3** (DPDP account rights deferred out of scope), **D4** (strict `UserRole` alignment to `SUPER_USER` and `USER`), **Q1** (Rule 7 unit-test waiver granted for this feature).

---

## 1. Existing app audit & reuse strategy

| Concern | Existing pattern in `wealthlens-fe` | Reuse / action |
|---|---|---|
| Routing | Lazy standalone modal routes on `(modal:...)` outlet in `src/app/app.routes.ts` (`sign-in`, `sign-up`, `forgot-password`, `change-password`) | Reuse existing modal outlet routes; add `blockDemoGuard` to `change-password`; remove unused commented `src/app/features/auth/auth.routes.ts` |
| Modal shell | `ModalComponent` (`ui-modal`) appends to `document.body` and supports stacked modals (`isTopmost()` handles Escape on the top modal only) | Reuse `ui-modal` (`size="lg"`) inside `SignUpComponent` for the in-app Privacy Notice viewer so Sign-Up form state is preserved underneath |
| UI primitives | `ui-modal`, `ui-input`, `ui-button`, `ui-alert`, `ui-badge`, `ui-spinner` (`docs/design-system.md`) | Reuse exclusively; no new colours, fonts, or external UI libraries |
| State & Auth | Angular signals in `AuthService` (`isLoggedIn`, `userEmail`, `userRoles`, `userRole`, `isDemo`, `isSuperUser`); `shareReplay(1)` cached `getPrivacyNotice()` | Reuse `AuthService.getPrivacyNotice()` for both Sign-Up consent version and the Privacy Notice viewer (zero redundant HTTP calls) |
| Error parsing | `extractErrorMessage`, `parseProblemDetail`, `formatRateLimitMessage`, `parseRetryAfterSeconds` in `src/app/core/utils/http-error.util.ts` | Reuse across all auth forms and `AuthInterceptor` |
| Tests | Vitest via `npm run test:ci` | Update existing `*.spec.ts` and add focused unit specs under Rule 7 feature waiver |

---

## 2. Mandatory fixes vs. optional enhancements

### Mandatory (must ship — fixes breaking contracts, security/session bugs, and approved D1–D4)
- **B1:** Remove `role` from `RegisterRequest` and `SignUpComponent` (`POST /api/v1/public/auth/register`).
- **B2:** Remove `email` from `AuthService.changePassword()` payload (`PUT /api/v1/me/auth/password`) and update `ChangePasswordComponent` & `SettingsComponent`.
- **B3 / N3 / D1:** After successful password change, clear local session (`logOut(false)`), cancel timers, notify user to sign in again, and open Sign-In modal.
- **B4:** Fix Base64URL JWT decoding in `StorageService` (`-`/`_` replacement + padding before `atob`).
- **B5:** Filter non-role Spring Security authorities (e.g. `FACTOR_PASSWORD`) out of `userRoles()` and prioritize `SUPER_USER` > `USER` in `userRole()`.
- **B6 / N1 / D2:** Remove `privacyNoticeVersion` hash from all UI text/tooltips; show `"I have read and agree to the Privacy Notice."` with clickable `"Privacy Notice"` opening an accessible in-app Privacy Notice viewer modal backed by `GET /api/v1/public/privacy/rights`; keep full `privacyNoticeVersion` in internal state and submit it on registration.
- **G1:** Handle cold-reload silent refresh when access token is expired (>15m) and a `sessionStorage` refresh token exists; align `HeaderComponent.onNavigate()` so protected routes defer to `authGuard` silent refresh.
- **G2:** Strip `(modal:...)` outlet from `returnUrl` in `AuthInterceptor.handleSessionExpired()`, and avoid firing "Session Expired" on public routes or when no session existed.
- **G3:** Add `blockDemoGuard` to `change-password` route in `app.routes.ts`.
- **G4 / G5:** Strictly type `PrivacyNotice` (`PrivacyRight.right`, typed `ConsentNotice` & `PersonalDataItem`) and `LoginResponse` (remove stale `email`, keep `privacy_notice` / `privacy_notice_version`).
- **G6:** Add missing Sign-Up validation messages (`password` `maxlength`, `confirmPassword` `required`/`mismatch`), unify eye/eye-off icons, remove `minLength(6)` on Sign-In password (match backend `@NotBlank` + trim/non-blank check), add `for`/`id` label associations & `maxlength` error in `ChangePasswordComponent`.
- **G7:** Remove dead `404`/`403` branches in `SignInComponent`, unused `hideLogin`, and dead `src/app/features/auth/auth.routes.ts`.
- **G8 / D4:** Prune `UserRole` enum strictly to `SUPER_USER` and `USER`; clean up `HeaderComponent`, `roleGuard` (remove obsolete `adminGuard`), `AuthService` (remove `isAdmin`/`isAdminUser`), `StorageService`, and affected specs.

### Optional / Enhancement (included in plan, low risk, directly backed by backend `master`)
- **N2:** Inline `ui-alert` banner on `429 Too Many Requests` inside `SignInComponent` and `SignUpComponent` showing the wait message from `ProblemDetail.detail` / `Retry-After` (in addition to toast).
- **N4:** Stale `privacyNoticeVersion` auto-recovery on Sign-Up: if `POST /api/v1/public/auth/register` returns `400` mentioning privacy notice version, automatically refresh `getPrivacyNotice(true)`, uncheck `acceptPrivacyNotice`, and prompt the user to review the updated Privacy Notice and re-consent.

### Explicitly Out of Scope (`D3`)
- DPDP Account Rights endpoints (`POST/GET /api/v1/me/account/erasure`, `POST/GET /api/v1/me/grievances`, `GET /api/v1/me/breach-notices`) — deferred to a dedicated privacy feature.
- Self-service password reset / email verification / MFA / OAuth (not supported by backend `master`).
- Cookie-based refresh token transport (backend uses JSON body `{ refresh_token }`; existing `RefreshTokenTransport` abstraction stays ready).

---

## 3. End-to-end user journeys

1. **Sign-Up with DPDP Privacy Notice (`SignUpComponent` + `PrivacyNoticeModalComponent`):**
   - Visitor opens `(modal:sign-up)` → `AuthService.getPrivacyNotice()` fetches `GET /api/v1/public/privacy/rights` (cached via `shareReplay(1)`) and stores `privacyNoticeVersion` internally (never shown in UI).
   - Visitor clicks **"Privacy Notice"** in `"I have read and agree to the Privacy Notice."` → opens stacked `<app-privacy-notice-modal>` showing full notice content (personal data items, purpose, withdrawal, Data Protection Board complaint, user rights, contact, grievance response days, purpose lapse). No version hash is shown.
   - Visitor closes viewer (Escape / close button / backdrop), checks the consent box, fills email + password + confirmPassword, clicks **Sign up** → `POST /api/v1/public/auth/register` with `{ email, password, privacyNoticeVersion }` (no `role`).
   - On `200`: success toast → navigate to `(modal:sign-in)` preserving `returnUrl`.
   - On `400` stale privacy version: re-fetch `getPrivacyNotice(true)`, reset `acceptPrivacyNotice` to `false`, show inline/toast prompt to review updated notice.
   - On `429`: show inline rate-limit alert + toast with wait time.
2. **Sign-In (`SignInComponent`):**
   - Visitor enters email + non-blank password → `POST /api/v1/public/auth/login` with `{ email, password }`.
   - On `200`: `AuthService.applyAuthTokens()` stores `access_token` (`localStorage`), `refresh_token` (`sessionStorage`), decodes Base64URL JWT `sub` (email) and filtered roles (`SUPER_USER` / `USER` only), starts proactive refresh timer (60s before 15m expiry), navigates to validated `returnUrl` (or `/home` with modal closed).
   - On `401`: uniform backend message `"The email or password is not correct"`.
   - On `429`: inline rate-limit alert + toast.
3. **Cold Reload & Silent Refresh (`AuthService`, `authGuard`, `AuthInterceptor`):**
   - On app startup, if `JWT_TOKEN` is expired/missing but `REFRESH_TOKEN` exists in `sessionStorage`, `AuthService` initiates single-flight `refreshToken()` so navbar/signals restore automatically; concurrent `authGuard` / `AuthInterceptor` calls share the same `inFlightRefresh$` observable (zero duplicate rotation / zero family revocation).
   - If refresh fails (`401`), session is cleared cleanly and user is redirected to `(modal:sign-in)` with sanitized `returnUrl` (modal outlet stripped).
4. **Change Password (`ChangePasswordComponent` & `SettingsComponent`):**
   - Signed-in non-demo user submits current + new password → `PUT /api/v1/me/auth/password` with `{ password, newPassword }` (no `email`).
   - On `200`: backend revokes all refresh tokens (`refreshTokens.endAll`); frontend immediately calls `authService.logOut(false)` (clearing JWT, refresh token, timers, signals without redundant `/logout` call since backend already ended all families — or clearing stored refresh token before `logOut(false)`), shows success notification (`"Password updated. Please sign in again with your new password."`), and opens `(modal:sign-in)`.
   - Demo user is blocked by `blockDemoGuard` on `(modal:change-password)` and `/settings`.
5. **Sign-Out (`HeaderComponent`, `SettingsComponent`, `AuthService`):**
   - User clicks Sign Out → clears local tokens/timers/signals and fires `POST /api/v1/public/auth/logout` with `{ refresh_token }` (skipped for demo) → navigates to `/home`.

---

## 4. Screen inventory & per-screen design

| Screen | Route | Purpose | Entry points | Endpoints |
|---|---|---|---|---|
| **Sign In Modal** | `(modal:sign-in)` | Authenticate user & start 15m/14d session | Header, Home, Sign-Up switch, `authGuard`, `AuthInterceptor`, post-password-change | `POST /api/v1/public/auth/login` |
| **Sign Up Modal** | `(modal:sign-up)` | Register `USER` account with explicit DPDP consent | Header, Home, Sign-In switch, Forgot-Password switch | `GET /api/v1/public/privacy/rights`, `POST /api/v1/public/auth/register` |
| **Privacy Notice Viewer Modal** *(new)* | Embedded modal inside Sign-Up (`ui-modal size="lg"`) | Display readable DPDP Privacy Notice content without technical hash | Click `"Privacy Notice"` link in Sign-Up consent label | `GET /api/v1/public/privacy/rights` (reuses `AuthService` cache) |
| **Change Password Modal** | `(modal:change-password)` | Change password & trigger clean re-authentication | Header profile dropdown (non-demo only) | `PUT /api/v1/me/auth/password` |
| **Forgot Password Modal** | `(modal:forgot-password)` | Inform user self-service reset is unavailable | Sign-In `"Forgot password?"` link | None |
| **Settings — Password Section** | `/settings` | Change password from Settings page & trigger clean re-auth | Header profile dropdown (non-demo only) | `PUT /api/v1/me/auth/password` |

### Per-screen mapping & states

#### 4.1 Sign-Up Modal (`src/app/features/auth/components/sign-up/`)
- **Components:** Reuse `ui-modal`, `ui-input`, `ui-button`, `ui-alert`, `lucide-icon`; **new** child component `app-privacy-notice-modal`.
- **Field → API mapping (`RegistrationRequest`):**
  - `email` (trimmed) → `email`
  - `password` → `password`
  - internal `privacyNoticeVersion` → `privacyNoticeVersion`
  - *(removed)* `role` — never sent
  - *(UI-only)* `confirmPassword`, `acceptPrivacyNotice` — never sent
- **Client validation:** `email` (required, valid email), `password` (required, non-blank, min 6, max 128), `confirmPassword` (required, matches `password`), `acceptPrivacyNotice` (`requiredTrue`), plus internal `privacyNoticeVersion` loaded.
- **States:**
  - *Loading notice:* `"Loading privacy notice..."`, submit disabled.
  - *Notice load error:* `ui-alert` (`tone="danger"`) + Retry button (`loadPrivacyNotice(true)`), submit disabled (fail-closed).
  - *Ready:* Checkbox unchecked by default; label `"I have read and agree to the "` + clickable `<button type="button">` `"Privacy Notice"` + `"."` (NO hash anywhere).
  - *Submitting:* Button loading spinner, form submission locked.
  - *Rate-limited (`429`):* Inline `ui-alert` (`tone="warning"`) + error toast.
  - *Stale version (`400` mentioning privacy notice):* Auto-refresh notice, uncheck consent checkbox, show inline `ui-alert` (`tone="info"`) + toast asking user to review updated Privacy Notice and re-accept.

#### 4.2 Privacy Notice Viewer Modal (`src/app/features/auth/components/privacy-notice-modal/`) *(new)*
- **Components:** Reuse `ui-modal` (`size="lg"`, `[dismissible]="true"`), `ui-alert`, `ui-button`, `ui-spinner`.
- **Inputs/Outputs:** `@Input() open = false`, `@Input() notice: PrivacyNotice | null = null`, `@Input() loading = false`, `@Input() error = false`, `@Output() closed = new EventEmitter<void>()`, `@Output() retry = new EventEmitter<void>()`.
- **Displayed fields (from `PrivacyNotice`):**
  1. **Purpose of processing** (`consent.purpose`)
  2. **Personal data collected** (`consent.personalData[]`: `part` + `description`)
  3. **Your rights** (`rights[]`: `right`, `section`, `means`)
  4. **Consent withdrawal & complaints** (`consent.withdrawal`, `consent.boardComplaint`)
  5. **Data retention & contact** (`identifier`, `contact`, `grievanceResponseDays` days, `purposeLapse` formatted human-readably e.g. `P3Y` → `"3 years"` with raw fallback)
  6. **Never displayed:** `version` hash (not in text, not in `title`, not in `aria-label`, not in DOM).
- **States:** Loading (`ui-spinner`), Error (`ui-alert` + Retry button), Content (scrollable body `max-h-[65vh] overflow-y-auto`, footer Close button + optional "Open full page" link to `/privacy` only if needed — keep clean with Close button).

#### 4.3 Sign-In Modal (`src/app/features/auth/components/sign-in/`)
- **Field → API mapping (`LoginRequest`):** `email` (trimmed) → `email`, `password` → `password`.
- **Client validation:** `email` (required, valid email), `password` (required, non-blank, max 128 — remove `minLength(6)` to match backend `@NotBlank`).
- **States:** Ready, Submitting (loading), `401` (uniform backend message), `429` (inline `ui-alert` + toast), `0` (network error), Success (toast + navigate to sanitized `returnUrl` or `/home`).

#### 4.4 Change Password Modal (`src/app/features/auth/components/change-password/`) & Settings (`src/app/shared/components/settings/`)
- **Field → API mapping (`PasswordChangeRequest`):** `oldPassword` → `password`, `newPassword` → `newPassword` (NO `email`).
- **Client validation:** `oldPassword` (required, non-blank), `newPassword` (required, non-blank, min 6, max 128, differs from `oldPassword`), `confirmPassword` (required, matches `newPassword`).
- **Post-success state (`D1`):**
  - Clear local auth session (`authService.completePasswordChangeSessionReset()` which clears JWT, refresh token, timers, and signals without firing `/logout` because backend already revoked all refresh tokens).
  - Show success notification: `"Password updated. Please sign in again with your new password."`
  - Navigate to `[{ outlets: { primary: ['home'], modal: [AuthModalRoute.SIGN_IN] } }]` (closing Change-Password modal or leaving `/settings`).

---

## 5. Exact files to create / modify

| File | Action | Addresses |
|---|---|---|
| `src/app/core/enums/user-role.enum.ts` | Modify (prune to `SUPER_USER`, `USER`) | G8, D4 |
| `src/app/features/auth/models/register-request.model.ts` | Modify (remove `role`) | B1 |
| `src/app/features/auth/models/password-change-request.model.ts` | Create (`{ password, newPassword }`) | B2 |
| `src/app/features/auth/models/login-response.model.ts` | Modify (remove `email`, align required fields) | G5 |
| `src/app/features/auth/models/privacy-notice.model.ts` | Modify (exact `PrivacyRight`, `PersonalDataItem`, `ConsentNotice`, `PrivacyNotice`) | G4, N1 |
| `src/app/core/services/storage.service.ts` | Modify (Base64URL JWT decode, filter `ROLE_*` / exclude `FACTOR_*`, remove `ADMIN`) | B4, B5, D4 |
| `src/app/core/services/storage.service.spec.ts` | Create (unit tests for Base64URL & role filtering) | B4, B5, Q1 |
| `src/app/core/services/auth.service.ts` | Modify (fix `changePassword`, add `clearSessionAfterPasswordChange`, cold-reload silent refresh, remove `isAdmin`/`isAdminUser`, role precedence) | B2, B3, B5, D1, D4, G1 |
| `src/app/core/services/auth.service.spec.ts` | Modify (cover new contracts, cold-reload refresh, password-change session reset, role alignment) | Q1 |
| `src/app/core/interceptors/auth.interceptor.ts` | Modify (strip `modal` outlet in `returnUrl`, guard public/unauthenticated 401s) | G2 |
| `src/app/core/interceptors/auth.interceptor.spec.ts` | Modify (cover modal-outlet stripping & 401 edge cases) | G2, Q1 |
| `src/app/core/guards/role.guard.ts` | Modify (remove `adminGuard` & `ADMIN` references) | G8, D4 |
| `src/app/core/guards/role.guard.spec.ts` | Modify (update to `SUPER_USER` / `USER`) | G8, D4, Q1 |
| `src/app/core/guards/auth.guard.spec.ts` | Create (cover valid token, expired + refresh success/fail, modal stripping) | G1, Q1 |
| `src/app/app.routes.ts` | Modify (add `blockDemoGuard` to `change-password` route) | G3 |
| `src/app/features/auth/auth.routes.ts` | Delete (dead commented file) | G7 |
| `src/app/features/auth/components/privacy-notice-modal/*` | Create (`ts`, `html`, `css`, `spec.ts`) | B6, D2, N1, Q1 |
| `src/app/features/auth/components/sign-up/*` | Modify (`ts`, `html`, `spec.ts`) | B1, B6, D2, G6, N2, N4, Q1 |
| `src/app/features/auth/components/sign-in/*` | Modify (`ts`, `html`, `spec.ts`) | G6, G7, N2, Q1 |
| `src/app/features/auth/components/change-password/*` | Modify (`ts`, `html`, `spec.ts`) | B2, B3, D1, G6, N3, Q1 |
| `src/app/shared/components/header/header.component.ts` | Modify (prune obsolete roles & `isAdmin`, defer nav to `authGuard` when refresh token exists) | G1, G8, D4 |
| `src/app/shared/components/header/header.component.spec.ts` | Modify (update role tests) | D4, Q1 |
| `src/app/shared/components/settings/settings.component.ts` | Modify (use new `changePassword`, trigger D1 session reset & Sign-In modal) | B2, B3, D1, N3 |
| `src/app/shared/components/settings/settings.component.spec.ts` | Modify (update password-change expectations) | B2, D1, Q1 |

---

## 6. Verification & quality plan

- **API contract verification:** Unit tests assert exact request JSON keys (strictly NO `role` on register, NO `email` on password change, full `privacyNoticeVersion` sent on register) and RFC 9457 `ProblemDetail` parsing (`400`, `401`, `429`).
- **Security verification:** Base64URL JWT decoding without throwing; `FACTOR_PASSWORD` never treated as role; `returnUrl` open-redirect & modal-outlet stripping; `privacyNoticeVersion` never leaked in UI DOM; revoked refresh tokens cleared immediately on password change; demo users blocked from `change-password` route.
- **Accessibility & responsiveness:** Explicit `<label for>` + `id` on all auth inputs; keyboard-accessible `<button type="button">` for `"Privacy Notice"` link; Escape closes only the topmost stacked modal (`PrivacyNoticeModal` before `SignUpModal`); responsive modal sizing (`sm` for forms, `lg` with scrollable body for Privacy Notice).
- **Local pipeline checks (Docker-free per Rule 11):** `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:ci`, `npm run build` (dev + prod).

---

## 7. Open questions
None — all Discovery decisions (D1–D4 and Q1) are resolved and approved.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Created Phase 2 Plan incorporating D1–D4, Q1, all B1–B6, G1–G8, and N1–N5 |

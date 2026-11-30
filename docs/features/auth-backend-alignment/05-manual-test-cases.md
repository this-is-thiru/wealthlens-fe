# Manual Test Cases — Auth UI & Backend Alignment (`auth-backend-alignment`)

**Environment:** local (`http://localhost:4200` against `this-is-thiru/wealthlens` `master` on `http://localhost:8080`) · **Branch:** `feature/auth-backend-alignment` · **Tested by:** Thiru · **Date:** Pending live execution
**Status values:** `PASS` · `FAIL` · `BLOCKED` · `SKIPPED` · `NOT TESTED` (all manual cases start as `NOT TESTED` until executed against a live backend)

---

## Automated vs. Manual Test Coverage

| Layer | Scope | Result | Notes |
|---|---|---|---|
| **Automated Unit Tests (`npm run test:ci`)** | 58 spec files / 236 tests (Vitest) covering `StorageService` (Base64URL, `FACTOR_PASSWORD`), `AuthService`, `AuthInterceptor`, `authGuard`, `roleGuard`, `PrivacyNoticeModalComponent`, `SignUpComponent`, `SignInComponent`, `ChangePasswordComponent`, `SettingsComponent`, `HeaderComponent`, `CorporateActionListComponent` | **PASS** (236/236) | Executed locally in Phase 4 (`npm run verify` + `npm run build` also PASS) |
| **Manual E2E / Live Backend Tests (this checklist)** | 42 manual cases across 9 areas below against live backend `master` | **NOT TESTED** (0/42) | Pending live execution by Thiru |

---

## Summary (Manual Cases)

| Priority | Cases | Pass | Fail | Not Tested |
|---|---:|---:|---:|---:|
| **P1** (Critical — breaking contracts, security, DPDP consent, session lifecycle) | 24 | 0 | 0 | 24 |
| **P2** (Important — validation, 429/error UX, a11y, modal stacking) | 15 | 0 | 0 | 15 |
| **P3** (Regression & polish) | 3 | 0 | 0 | 3 |
| **Total** | **42** | **0** | **0** | **42** |

**Test these first (highest risk):**
1. **`TC-API-01` / `TC-FN-01`** — Sign-Up against live backend `master` (`POST /api/v1/public/auth/register` with NO `role` field and full 64-char `privacyNoticeVersion`, verifying HTTP `200`).
2. **`TC-PW-01` / `TC-API-03`** — Change Password from modal & Settings (`PUT /api/v1/me/auth/password` with NO `email` field, verifying HTTP `200`, local session cleanup, and Sign-In modal prompt).
3. **`TC-PN-01` / `TC-PN-02`** — Privacy Notice Viewer modal stacked over Sign-Up (zero hash displayed anywhere, Escape closes only viewer, form data preserved, zero duplicate `/rights` GET).
4. **`TC-FN-04` / `TC-FN-05` / `TC-SEC-02`** — Cold-reload silent refresh & concurrent 401 single-flight rotation (verifying no refresh-token family revocation).
5. **`TC-SEC-01` / `TC-REG-01`** — Real Nimbus HS256 JWT decoding (Base64URL + `FACTOR_PASSWORD` filtered out, header badge shows `"User"` / `"Super User"`).

---

## 1. Functional — Authentication Journeys (`TC-FN`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-FN-01` | **Sign-Up happy path.** Preconditions: Unauthenticated on `/home`; fresh unused email. | 1. Open Sign-Up modal. 2. Enter email, password (`≥6` chars), confirm password. 3. Check `"I have read and agree to the Privacy Notice."` 4. Click **Sign up**. | `POST /api/v1/public/auth/register` returns `200` (`text/plain`); success toast appears; navigates to `(modal:sign-in)` preserving `returnUrl`. | Pending | P1 | NOT TESTED | |
| `TC-FN-02` | **Sign-In happy path.** Preconditions: Registered `USER` account; unauthenticated. | 1. Open Sign-In modal. 2. Enter valid email & password. 3. Click **Sign in**. | `POST /api/v1/public/auth/login` returns `200`; `jwtToken` stored in `localStorage`, `refreshToken` stored in `sessionStorage`; success toast; modal closes and user lands on `/portfolio-analytics` or `returnUrl`. | Pending | P1 | NOT TESTED | |
| `TC-FN-03` | **Logout revokes server session.** Preconditions: Signed in as real user. | 1. Open header profile menu → click **Sign Out** (or Settings → Sign Out). | `POST /api/v1/public/auth/logout` fires with `{ refresh_token }` and returns `204`; `localStorage` (`jwtToken`, `userEmail`) and `sessionStorage` (`refreshToken`) cleared; user redirected to `/home`. | Pending | P1 | NOT TESTED | |
| `TC-FN-04` | **Cold reload with expired 15m JWT + valid 14d refresh token.** Preconditions: Signed in; replace `localStorage.jwtToken` with an expired JWT while keeping valid `sessionStorage.refreshToken`. | 1. Reload the browser tab (`F5`). 2. Observe Network tab & header. | Single `POST /api/v1/public/auth/token/refresh` fires on startup; new JWT & rotated refresh token stored; header shows user signed in without Sign-In modal. | Pending | P1 | NOT TESTED | |
| `TC-FN-05` | **Reactive 401 token rotation.** Preconditions: Signed in; tamper/expire `localStorage.jwtToken` while keeping valid `sessionStorage.refreshToken`. | 1. Navigate to `/portfolio-analytics` (fires multiple `/api/v1/me/...` calls). | Initial `/me/` calls return `401`; **exactly one** `POST /api/v1/public/auth/token/refresh` fires; all failed calls retry once with new `Bearer` token and succeed (`200`). | Pending | P1 | NOT TESTED | |
| `TC-FN-06` | **Session expiration when refresh token is invalid/revoked.** Preconditions: Signed in; corrupt `sessionStorage.refreshToken` and expire `localStorage.jwtToken`. | 1. Trigger a protected API call (e.g. reload `/investments-tracking`). | Refresh returns `401`; local session cleared; `"Session Expired"` warning toast shown; user redirected to `/home(modal:sign-in)?returnUrl=%2Finvestments-tracking`. | Pending | P1 | NOT TESTED | |
| `TC-FN-07` | **Forgot Password modal.** Preconditions: On Sign-In modal. | 1. Click `"Forgot password?"`. 2. Click `"Back to Sign In"` and `"Create New Account"`. | Opens `(modal:forgot-password)` explaining self-service reset is unavailable; navigation buttons switch modals cleanly. | Pending | P3 | NOT TESTED | |

---

## 2. Functional — Password Management (`TC-PW`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-PW-01` | **Change Password via modal (`D1` / `B2` / `B3`).** Preconditions: Signed in as real `USER`. | 1. Header profile menu → **Change Password**. 2. Enter current password, new password, confirm new password. 3. Click **Change Password**. | `PUT /api/v1/me/auth/password` returns `200`; local `jwtToken`, `userEmail`, `refreshToken` cleared immediately (no `/logout` call); success toast tells user to sign in again; `(modal:sign-in)` opens. | Pending | P1 | NOT TESTED | |
| `TC-PW-02` | **Change Password via Settings page (`D1` / `B2` / `B3`).** Preconditions: Signed in as real `USER` on `/settings`. | 1. Expand Change Password panel. 2. Enter current & new password. 3. Submit. | Same as `TC-PW-01`: `200` from `/api/v1/me/auth/password`, local session cleared, re-login toast shown, navigates to `/home(modal:sign-in)`. | Pending | P1 | NOT TESTED | |
| `TC-PW-03` | **Re-sign-in with new password & confirm old refresh token is revoked.** Preconditions: Immediately after `TC-PW-01` (copy old refresh token before changing password). | 1. Sign in with **old** password. 2. Sign in with **new** password. | Old password fails with `401`; new password succeeds (`200`) and issues fresh token pair. (Optional: replaying old refresh token returns `401`.) | Pending | P1 | NOT TESTED | |
| `TC-PW-04` | **Demo user blocked from Change Password route (`G3`).** Preconditions: Signed in via Demo mode. | 1. Manually navigate to `/home(modal:change-password)` in address bar. | `blockDemoGuard` blocks activation, shows `"Not available in demo"` info toast, redirects to `/portfolio-analytics`. | Pending | P2 | NOT TESTED | |

---

## 3. Functional — Privacy Notice & Consent (`TC-PN`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-PN-01` | **Clean consent label with zero hash display (`D2` / `B6`).** Preconditions: Open Sign-Up modal. | 1. Inspect consent box text, tooltips, and DOM (`DevTools → Elements`). | Label reads `"I have read and agree to the Privacy Notice."`; checkbox unchecked by default; **no** 64-char SHA-256 hash or prefix appears anywhere in visible text, tooltip, or DOM attributes. | Pending | P1 | NOT TESTED | |
| `TC-PN-02` | **In-app Privacy Notice viewer modal & cache reuse (`D2` / `N1`).** Preconditions: Open Sign-Up modal; fill email & password; open DevTools Network tab. | 1. Note single `GET /api/v1/public/privacy/rights` on modal open. 2. Click `"Privacy Notice"`. 3. Scroll through all sections. 4. Close viewer. | Stacked `ui-modal` (`size="lg"`) displays Purpose, Personal Data, Your Privacy Rights, Withdrawing Consent & Complaints, and Data Retention & Contact (no version hash); **zero** additional `/rights` network call; Sign-Up email & password remain intact after closing. | Pending | P1 | NOT TESTED | |
| `TC-PN-03` | **Fail-closed when Privacy Notice fetch fails.** Preconditions: Block `/api/v1/public/privacy/rights` in DevTools Network Request Blocking. | 1. Open Sign-Up modal. 2. Fill all fields. 3. Unblock URL and click **Retry**. | Danger alert `"Privacy notice unavailable"` shown and **Sign up** stays disabled while blocked; clicking **Retry** fetches notice and restores consent checkbox. | Pending | P1 | NOT TESTED | |
| `TC-PN-04` | **Stale `privacyNoticeVersion` auto-recovery (`N4`).** Preconditions: Simulate `400` response from `/register` with `detail: "Read the privacy notice at GET /privacy..."` (via DevTools override/proxy). | 1. Submit Sign-Up form. | Consent checkbox automatically resets to unchecked; info alert `"Privacy Notice updated"` appears; fresh `GET /api/v1/public/privacy/rights` fires to load latest version. | Pending | P2 | NOT TESTED | |

---

## 4. API Integration & Backend–UI Compatibility (`TC-API`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-API-01` | **Strict `POST /api/v1/public/auth/register` payload (`B1`).** Preconditions: Network tab open during Sign-Up. | 1. Submit Sign-Up and inspect Request Payload. | Payload contains **exactly** `{ email, password, privacyNoticeVersion }` (full 64-char SHA-256). **No `role`**, **no `confirmPassword`**, **no `acceptPrivacyNotice`**. No `Authorization` header sent. | Pending | P1 | NOT TESTED | |
| `TC-API-02` | **Strict `POST /api/v1/public/auth/login` contract (`G5`).** Preconditions: Network tab open during Sign-In. | 1. Submit Sign-In and inspect Request & Response. | Request: `{ email, password }`, no `Authorization` header. Response `200`: `{ access_token, expires_in: 900, refresh_token, tokenType: "Bearer", privacy_notice: "/privacy", privacy_notice_version }`. | Pending | P1 | NOT TESTED | |
| `TC-API-03` | **Strict `PUT /api/v1/me/auth/password` payload (`B2`).** Preconditions: Network tab open during Change Password. | 1. Submit Change Password and inspect Request Payload & Headers. | `Authorization: Bearer <jwt>` present. Body contains **exactly** `{ password, newPassword }`. **No `email`** field. Response `200` `text/plain`. | Pending | P1 | NOT TESTED | |
| `TC-API-04` | **`POST /api/v1/public/auth/token/refresh` & `/logout` public zone headers.** Preconditions: Network tab open. | 1. Trigger refresh (`TC-FN-04`) and logout (`TC-FN-03`). | Neither request sends `Authorization` header; body is `{ refresh_token: "..." }`; refresh returns `200` JSON pair, logout returns `204` empty. | Pending | P1 | NOT TESTED | |
| `TC-API-05` | **`GET /api/v1/public/privacy/rights` DTO compatibility (`G4`).** Preconditions: Network tab open on Sign-Up. | 1. Inspect JSON response vs Privacy Notice viewer modal. | Every item in `rights[]` (`right`, `section`, `means`), `consent.personalData[]` (`part`, `description`), `purpose`, `withdrawal`, `boardComplaint`, `identifier`, `contact`, `grievanceResponseDays`, and formatted `purposeLapse` renders accurately. | Pending | P1 | NOT TESTED | |

---

## 5. Validation (`TC-VAL`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-VAL-01` | **Sign-Up field & consent validation (`G6`).** Preconditions: On Sign-Up modal. | 1. Touch empty email, invalid email, whitespace-only password, 5-char password, >128-char password, mismatched confirm password, unchecked consent. | Inline `text-red-400` error appears for every invalid condition (including `maxlength` and `mismatch`); **Sign up** stays disabled until all pass. | Pending | P2 | NOT TESTED | |
| `TC-VAL-02` | **Sign-In `@NotBlank` password validation (`G6`).** Preconditions: On Sign-In modal. | 1. Enter valid email + `"   "` (spaces only). 2. Enter valid email + `"abc"` (3 chars). | Spaces-only password is rejected (`"Password is required."`); non-blank 3-char password is enabled for submit (matching backend `@NotBlank`). | Pending | P2 | NOT TESTED | |
| `TC-VAL-03` | **Change-Password validation (`G6`).** Preconditions: On Change-Password modal. | 1. Enter same current & new password. 2. Enter mismatched confirm password. 3. Enter >128-char new password. | Inline errors shown for `sameAsOldPassword`, `passwordMismatch`, and `maxlength`; submit button disabled. | Pending | P2 | NOT TESTED | |

---

## 6. Error Handling (`TC-ERR`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-ERR-01` | **400 Duplicate / held email on Sign-Up.** Preconditions: Existing registered email. | 1. Attempt to register with an already-registered email. | Backend returns `400` `ProblemDetail` (`"This email cannot be registered"`); toast displays exact backend detail. | Pending | P1 | NOT TESTED | |
| `TC-ERR-02` | **400 Invalid old password on Change Password.** Preconditions: Signed in. | 1. Submit Change Password with wrong current password. | Backend returns `400` (`"Invalid old password"`); error toast shown; user remains signed in (session NOT cleared). | Pending | P1 | NOT TESTED | |
| `TC-ERR-03` | **401 Bad credentials on Sign-In.** Preconditions: On Sign-In modal. | 1. Submit wrong password or unknown email. | Backend returns `401` (`"The email or password is not correct"`); error toast shows exact detail; no session-expired loop triggered. | Pending | P1 | NOT TESTED | |
| `TC-ERR-04` | **403 Access Denied on admin endpoint.** Preconditions: Signed in as `USER` (non-`SUPER_USER`). | 1. Trigger a `SUPER_USER`-only API call (or verify `AuthInterceptor` on `403`). | `"Access Denied"` error toast displays `ProblemDetail.detail`; user is NOT logged out. | Pending | P2 | NOT TESTED | |
| `TC-ERR-05` | **429 Rate Limit on Sign-In (`N2`).** Preconditions: On Sign-In modal. | 1. Submit 5 failed sign-in attempts for the same email within 15m. 2. Submit a 6th attempt. | Backend returns `429` with wait seconds; inline `<ui-alert tone="warning">` banner AND error toast display wait time. | Pending | P2 | NOT TESTED | |
| `TC-ERR-06` | **500 Internal Server Error with `X-Request-Id`.** Preconditions: Simulate `500` `ProblemDetail` response. | 1. Submit Sign-In or Sign-Up. | Toast displays sanitized backend message containing `"Quote X-Request-Id <uuid>..."` with no stack trace or Angular technical text. | Pending | P2 | NOT TESTED | |
| `TC-ERR-07` | **Network offline (`status: 0`) & double-submit prevention.** Preconditions: DevTools Network → Offline. | 1. Submit Sign-In / Sign-Up / Change-Password. 2. Re-enable network with Slow 3G throttling and rapid-click Submit twice. | Offline shows `"Unable to connect to the server..."`; slow response shows loading spinner and disables button so only 1 HTTP request is sent. | Pending | P2 | NOT TESTED | |

---

## 7. Security (`TC-SEC`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-SEC-01` | **Base64URL JWT decoding & `FACTOR_PASSWORD` exclusion (`B4` / `B5`).** Preconditions: Sign in against live backend `master`. | 1. Inspect decoded JWT in jwt.io (`authorities` contains `ROLE_USER` and `FACTOR_PASSWORD`). 2. Inspect header role badge. | Token decodes cleanly even with `-`/`_` chars; `FACTOR_PASSWORD` never appears in badge or roles; badge shows `"User"` (or `"Super User"`). | Pending | P1 | NOT TESTED | |
| `TC-SEC-02` | **Token storage isolation.** Preconditions: Signed in as real user. | 1. Inspect DevTools → Application → `localStorage` and `sessionStorage`. | `jwtToken` and `userEmail` in `localStorage`; `refreshToken` **only** in `sessionStorage` (never in `localStorage`); no plaintext passwords in storage, URL, or console logs. | Pending | P1 | NOT TESTED | |
| `TC-SEC-03` | **`returnUrl` open-redirect & modal-outlet sanitization (`G2`).** Preconditions: Unauthenticated. | 1. Visit `/home(modal:sign-in)?returnUrl=https://evil.example` and sign in. 2. Expire session while on `/settings(modal:change-password)` and verify captured `returnUrl`. | External `returnUrl` is ignored (redirects to `/home`); modal outlet is stripped so `returnUrl` is `/settings` (never reopens `change-password`). | Pending | P1 | NOT TESTED | |
| `TC-SEC-04` | **Route guards (`authGuard`, `superUserGuard`, `blockDemoGuard`).** Preconditions: Unauthenticated, `USER`, and Demo sessions. | 1. Unauthenticated visit `/portfolio-analytics`. 2. `USER` check Corporate Actions priority/delete UI. 3. Demo visit `/settings` and `(modal:change-password)`. | Unauthenticated redirected to `(modal:sign-in)` with `returnUrl`; `USER` cannot edit priority or delete corporate actions; Demo blocked from `/settings` and `change-password`. | Pending | P2 | NOT TESTED | |

---

## 8. UI Consistency, Responsiveness & Accessibility (`TC-UI`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-UI-01` | **Modal stacking & Escape-key layering (`D2`).** Preconditions: Sign-Up modal open with form filled. | 1. Click `"Privacy Notice"` to open viewer. 2. Press `Escape`. 3. Press `Escape` again. | First `Escape` closes **only** the Privacy Notice Viewer (Sign-Up remains open with all values intact); second `Escape` closes Sign-Up modal. | Pending | P1 | NOT TESTED | |
| `TC-UI-02` | **Keyboard navigation & label associations (`G6`).** Preconditions: On Sign-In, Sign-Up, and Change-Password modals. | 1. Tab through every input, password toggle, checkbox, `"Privacy Notice"` button, and submit button. 2. Click each `<label>` text. | All interactive controls reachable via Tab and activatable via Enter/Space; clicking every `<label>` focuses its paired input. | Pending | P2 | NOT TESTED | |
| `TC-UI-03` | **Responsive layout (mobile `375px` & desktop `1440px`).** Preconditions: DevTools Device Toolbar at `375x812` and `1440x900`. | 1. Open Sign-Up, Privacy Notice Viewer, Sign-In, and Change-Password at both widths. | Zero horizontal overflow on any modal; Privacy Notice Viewer body scrolls smoothly while title and Close button remain pinned. | Pending | P2 | NOT TESTED | |
| `TC-UI-04` | **Unified password visibility toggle icons (`G6`).** Preconditions: Open Sign-In, Sign-Up, and Change-Password. | 1. Observe default (masked) and toggled (visible) eye icons across all 3 modals. | All 3 modals consistently show `eye` when password is hidden and `eye-off` when visible. | Pending | P2 | NOT TESTED | |

---

## 9. Regression (`TC-REG`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-REG-01` | **Header role badge for `USER` and `SUPER_USER` (`D4`).** Preconditions: Sign in as `USER`, then as `SUPER_USER`. | 1. Open header profile menu for each account. | `USER` displays `"User"` (neutral badge); `SUPER_USER` displays `"Super User"` (accent badge) with Crown icon. | Pending | P2 | NOT TESTED | |
| `TC-REG-02` | **Corporate Actions `SUPER_USER` gating (`D4`).** Preconditions: Sign in as `USER`, then as `SUPER_USER`; open Investments Tracking → Corporate Actions. | 1. Check info banner, edit priority icon, and delete button for both roles. | `USER` sees `"Editing priorities and deleting actions require a super user."` with edit/delete hidden; `SUPER_USER` sees both controls and can edit/delete. | Pending | P2 | NOT TESTED | |
| `TC-REG-03` | **Demo mode end-to-end.** Preconditions: Unauthenticated on `/home`. | 1. Click Try Demo. 2. Navigate Portfolio Analytics, Tax Filing, Broker Charges. 3. Click Sign Up from Demo. | Demo session works without calling `/logout` or `/token/refresh`; `"Investments Tracking"` hidden; Sign Up from Demo cleanly logs out and opens Sign-Up modal. | Pending | P3 | NOT TESTED | |
| `TC-REG-04` | **Protected feature routes unaffected.** Preconditions: Signed in as real `USER`. | 1. Visit `/portfolio-analytics`, `/tax-filing`, `/broker-charges`, `/investments-tracking`, `/settings`, `/notifications`. | All pages load normally with `Bearer` token attached and no console errors. | Pending | P3 | NOT TESTED | |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Created 42 manual test cases across 9 areas in Phase 5 (all `NOT TESTED` pending live backend execution) |

# Discovery — Auth UI & Backend Alignment (`auth-backend-alignment`)

> Track: Feature · Slug: `auth-backend-alignment` · Authoritative read-only source: `https://github.com/this-is-thiru/wealthlens` (`master` branch). Backend code is never modified.

---

## 1. Plain-language summary

WealthLens authentication controls how users register, sign in, keep their session active, change their password, and sign out.

### How it works in backend `master`
- **Three security zones (`AuthConfig.java`, deny-by-default):**
  - **Public:** `/api/v1/public/**`, `/privacy`, `/error` — open without a token; any `Authorization` header on public paths is ignored so an expired access token never blocks sign-in or refresh.
  - **Signed-in (`me`):** `/api/v1/me/**` — requires a valid HS256 JWT access token; the backend reads the caller's email directly from the token (`@CallerEmail`) rather than trusting an email field in the URL or request body.
  - **Admin (`admin`):** `/api/v1/admin/**`, `/actuator/**` — requires `ROLE_SUPER_USER`.
- **Two-token session model:**
  - **Access token:** HS256 JWT, **15-minute lifetime**, carrying `sub` (email), `iat`, `exp`, and `authorities` (Spring Security roles like `ROLE_USER` / `ROLE_SUPER_USER` plus auth factor `FACTOR_PASSWORD`). Rejected immediately if the account is held for DPDP erasure.
  - **Refresh token:** opaque 32-byte Base64URL secret, **14-day lifetime**, SHA-256 hashed in PostgreSQL, **rotated on every use**. Presenting an already-spent refresh token revokes the entire token family (theft detection).
  - **Password change:** immediately revokes **all** refresh tokens for that user across all sessions so they must sign in again with the new password.
- **DPDP Act 2023 consent & privacy notice:**
  - Registration requires the exact current `privacyNoticeVersion` (a 64-character SHA-256 hex digest) returned by `GET /api/v1/public/privacy/rights`.
  - Sign-in returns `privacy_notice` (`"/privacy"`) and `privacy_notice_version` so pre-DPDP accounts receive notice at sign-in (Act s.5(2)(a)).
- **Rate limiting (`SignInLimitInterceptor` + `SignInAttempts`):**
  - **5 failed sign-ins** per `(email, client IP)` within 15 minutes → `429 Too Many Requests` + `Retry-After`.
  - **30 calls** per client IP to `/api/v1/public/auth/**` within 15 minutes → `429 Too Many Requests` + `Retry-After`.
- **Strict request parsing (`fail-on-unknown-properties: true`):** any extra/unknown JSON field (such as `role` on register or `email` on change-password) is rejected with `400 Bad Request` (`ProblemDetail`).
- **Not supported by backend:** there is no self-service forgot-password / email reset, email verification, OAuth/SSO, or MFA endpoint in backend `master`.

### Who can use it & typical scenarios
- **Visitors:** read privacy notice, register a `USER` account with DPDP consent, sign in, or try Demo mode (frontend-only simulated JWT).
- **Signed-in users (`USER`, `SUPER_USER`):** stay signed in via silent 15-minute access-token rotation, change password (which invalidates all refresh sessions), and sign out (which revokes the current refresh family).

---

## 2. Endpoint inventory

### 2.1 Auth & Public Privacy Endpoints (Directly in scope)

| Method | Path | Purpose | Auth / Roles | Backend source | Notes |
|---|---|---|---|---|---|
| `GET` | `/api/v1/public/privacy/rights` | Fetch DPDP privacy notice, rights, consent details, and current `version` (SHA-256) | Public | `shared/controller/PrivacyController.java` | Required before registration |
| `GET` | `/privacy` | Server-rendered HTML privacy notice page | Public | `shared/controller/PrivacyPageController.java` | Same data as `/rights` |
| `POST` | `/api/v1/public/auth/register` | Create a new `USER` account with DPDP consent | Public | `auth/controller/AuthController.java:71` | Returns `text/plain`; rate-limited (30/15m) |
| `POST` | `/api/v1/public/auth/login` | Authenticate with email + password; issue access & refresh tokens | Public | `auth/controller/AuthController.java:35` | Returns JSON `LoginResponse`; rate-limited (5 fails/addr + 30 calls/IP per 15m) |
| `POST` | `/api/v1/public/auth/token/refresh` | Rotate refresh token and issue a fresh 15-min access token | Public | `auth/controller/AuthController.java:58` | Ignores `Authorization` header; rate-limited (30/15m) |
| `POST` | `/api/v1/public/auth/logout` | End the refresh-token family for the presented refresh token | Public | `auth/controller/AuthController.java:64` | Returns `204 No Content`; idempotent; rate-limited (30/15m) |
| `PUT` | `/api/v1/me/auth/password` | Change the signed-in caller's password & revoke all refresh tokens | `me` (JWT) | `auth/controller/PasswordController.java:15` | Returns `text/plain`; caller from JWT `sub` only |

### 2.2 Related DPDP Account/Privacy Endpoints in Backend `master` (Reference — separate from `auth` module)

| Method | Path | Purpose | Auth / Roles | Backend source | Notes |
|---|---|---|---|---|---|
| `POST` / `GET` | `/api/v1/me/account/erasure` | Request DPDP account erasure / check receipt | `me` (JWT) | `shared/controller/AccountErasureController.java` | Immediately holds account; JWT & sign-in rejected thereafter |
| `POST` / `GET` | `/api/v1/me/grievances` | Raise / list DPDP grievances | `me` (JWT) | `shared/controller/GrievanceController.java` | Out of `auth` module; potential future Privacy UI |
| `GET` | `/api/v1/me/breach-notices` | Read personal data breach notices | `me` (JWT) | `shared/controller/UserBreachNoticeController.java` | Out of `auth` module; potential future Privacy UI |

---

## 3. Per-endpoint contracts, errors & enums

> **Common error shape (RFC 9457 `ProblemDetail` via `ControllerAdviser.java`):**
> ```json
> {
>   "type": "about:blank",
>   "title": "Bad Request",
>   "status": 400,
>   "detail": "Field 'role' is not one this request accepts",
>   "instance": "/api/v1/public/auth/register"
> }
> ```
> Every response also carries header `X-Request-Id` (`RequestIdFilter.java`), and `500` responses include `"Something went wrong. Quote X-Request-Id <uuid> when you report it."`.
> **Pagination / Sort / Filter:** None of the auth or public privacy endpoints are paginated.

### 3.1 `GET /api/v1/public/privacy/rights`
- **Request:** none.
- **Response (`200 OK`, JSON `PrivacyNotice`):**

| Field | Type | Nullable | Example / Notes |
|---|---|---|---|
| `rights` | `PrivacyRight[]` | No | `[{ right, section, means, endpoints }]` — note field is **`right`**, not `summary` |
| `identifier` | `string` | No | `"registered email address"` |
| `contact` | `string` | No | From `PRIVACY_CONTACT` env |
| `grievanceResponseDays` | `number` | No | Integer days (DPDP Rules r.14(3)) |
| `purposeLapse` | `string` (ISO-8601 Period) | No | e.g. `"P3Y"` |
| `consent` | `ConsentNotice` | No | `{ personalData: [{ part, description }], purpose, withdrawal, boardComplaint }` |
| `version` | `string` | No | **64-char lowercase hex SHA-256** of serialized wording |

### 3.2 `POST /api/v1/public/auth/register`
- **Request (`RegistrationRequest.java` — strict JSON, NO `role` field):**

| Field | Type | Required | Validation | Example |
|---|---|---|---|---|
| `email` | `string` | Yes | `@NotBlank` | `"user@example.com"` |
| `password` | `string` | Yes | `@NotBlank` | `"Secret123!"` |
| `privacyNoticeVersion` | `string` | Yes (service check) | Must equal current `PrivacyNotice.version` | `"a3f8...64hex"` |

- **Response (`200 OK`, `text/plain`):** `"user with username <email> added to system "` (role is always assigned `USER` server-side).
- **Errors:**
  - `400`: Unknown field (`"Field 'role' is not one this request accepts"`), `@NotBlank` violation (`"Field 'email' must not be blank"`), stale/missing `privacyNoticeVersion` (`"Read the privacy notice at GET /privacy (or GET /api/v1/public/privacy/rights) and register with its version"`), or email already taken/held (`"This email cannot be registered"` — intentionally uniform to prevent account enumeration).
  - `429`: Per-client limit exceeded (>30 calls / 15m); `Retry-After` header + `detail: "Too many attempts; try again in <N> seconds"`.

### 3.3 `POST /api/v1/public/auth/login`
- **Request (`LoginRequest.java`):**

| Field | Type | Required | Validation | Example |
|---|---|---|---|---|
| `email` | `string` | Yes | `@NotBlank` | `"user@example.com"` |
| `password` | `string` | Yes | `@NotBlank` | `"Secret123!"` |

- **Response (`200 OK`, JSON `LoginResponse`):**

| Field | Type | Nullable | Example / Notes |
|---|---|---|---|
| `access_token` | `string` | No | HS256 JWT (15-min lifetime); `sub` = email, `authorities` = `["ROLE_USER", "FACTOR_PASSWORD"]` |
| `expires_in` | `number` | No | `900` (seconds) |
| `refresh_token` | `string` | No | 32-byte Base64URL opaque token (14-day family lifetime) |
| `tokenType` | `string` | No | `"Bearer"` |
| `privacy_notice` | `string` | No | `"/privacy"` |
| `privacy_notice_version` | `string` | No | Current 64-char SHA-256 version |

*(Note: `LoginResponse` does **not** include an `email` field; the caller's email is in JWT `sub`.)*

- **Errors:**
  - `400`: Blank `email`/`password` or unknown JSON field.
  - `401`: Wrong password, unknown email, or held account — uniform `"The email or password is not correct"`.
  - `429`: 5 failed sign-ins for `(email, client IP)` or 30 calls per client IP within 15m; `Retry-After` header + `detail`.

### 3.4 `POST /api/v1/public/auth/token/refresh`
- **Request (`RefreshRequest.java`):** `{ "refresh_token": "<opaque-token>" }` (non-blank required; constructor throws `IllegalArgumentException("refresh_token is required")`).
- **Response (`200 OK`, JSON `RefreshResponse`):** `{ access_token, expires_in: 900, refresh_token, tokenType: "Bearer" }`.
- **Errors:**
  - `400`: Missing/blank `refresh_token` (`"refresh_token is required"`).
  - `401`: Unknown, spent (revokes entire family), revoked, expired, or held/erased account — uniform `"The refresh token is not valid; sign in again"`.
  - `429`: Per-client limit exceeded (30 calls / 15m).

### 3.5 `POST /api/v1/public/auth/logout`
- **Request (`RefreshRequest.java`):** `{ "refresh_token": "<opaque-token>" }`.
- **Response:** `204 No Content` (empty body; idempotent even if token is unknown or already revoked).
- **Errors:** `400` if `refresh_token` missing/blank; `429` if rate-limited.

### 3.6 `PUT /api/v1/me/auth/password`
- **Request (`PasswordChangeRequest.java` — strict JSON record, NO `email` field):**

| Field | Type | Required | Validation | Example |
|---|---|---|---|---|
| `password` | `string` | Yes | `@NotBlank`; must match current stored hash | `"OldSecret1!"` |
| `newPassword` | `string` | Yes | `@NotBlank`; must differ from `password` | `"NewSecret2!"` |

- **Response (`200 OK`, `text/plain`):** `"<email>'s password changed successfully"`.
- **Side effect:** Backend calls `refreshTokens.endAll(email)` — **all refresh tokens for this user are revoked immediately**.
- **Errors:**
  - `400`: Unknown field (`"Field 'email' is not one this request accepts"`), blank fields, `"Old password cannot be same as new password"`, or `"Invalid old password"`.
  - `401`: Missing, invalid, expired, or held-account JWT.

### 3.7 Backend Enums & JWT Claims
- `AuthHelper.Role`: `SUPER_USER`, `USER` (only these two roles exist in backend `master`).
- JWT `authorities` claim (`AccessTokenConfig.AUTHORITIES_CLAIM = "authorities"`): contains both `ROLE_<Role>` (e.g. `ROLE_USER`, `ROLE_SUPER_USER`) and Spring Security 7 factor authorities (`FACTOR_PASSWORD`).

---

## 4. Token & session lifecycle (Backend behavior)

```mermaid
stateDiagram-v2
    [*] --> SignedOut
    SignedOut --> ActiveSession: POST /public/auth/login\n(15m JWT + 14d Refresh family)
    ActiveSession --> ActiveSession: POST /public/auth/token/refresh\n(old refresh spent -> new JWT + new refresh)
    ActiveSession --> FamilyRevoked: Spent refresh reused\n(theft detection -> endFamily)
    ActiveSession --> AllRevoked: PUT /me/auth/password\n(refreshTokens.endAll)
    ActiveSession --> SignedOut: POST /public/auth/logout\n(endFamily -> 204)
    ActiveSession --> AccountHeld: POST /me/account/erasure\n(JWT + refresh immediately rejected)
    FamilyRevoked --> SignedOut: 401 -> must sign in again
    AllRevoked --> SignedOut: Must sign in again with new password
    AccountHeld --> SignedOut: 401 -> account held
```

---

## 5. Backend vs. Frontend comparison — Breaking issues, gaps & new capabilities

### 5.1 Breaking issues (CRITICAL — fail today against backend `master`)

| ID | Area | Current frontend behavior | Backend `master` contract | Impact |
|---|---|---|---|---|
| **B1** | Registration (`SignUpComponent`, `RegisterRequest`) | Sends `{ email, password, role: UserRole.USER, privacyNoticeVersion }` (`sign-up.component.ts:153-158`) | `RegistrationRequest` accepts only `{ email, password, privacyNoticeVersion }`; `fail-on-unknown-properties: true` | **HTTP 400** (`Field 'role' is not one this request accepts`) — registration is completely broken |
| **B2** | Change Password (`AuthService`, `ChangePasswordComponent`, `SettingsComponent`) | Sends `{ email, password, newPassword }` (`auth.service.ts:260-268`) | `PasswordChangeRequest` accepts only `{ password, newPassword }` (caller from JWT `sub`) | **HTTP 400** (`Field 'email' is not one this request accepts`) — password change is completely broken |
| **B3** | Post-password-change session state (`ChangePasswordComponent`, `SettingsComponent`) | Closes modal / clears inputs and leaves user logged in with revoked refresh token + active proactive refresh timer | `AuthService.changePassword()` calls `refreshTokens.endAll(email)` — all refresh tokens are revoked | User stays on a dying 15m JWT; next silent refresh fails with `401` and kicks them out with an unexpected "Session Expired" error |
| **B4** | JWT decoding (`StorageService`) | Uses `atob(payload)` directly (`storage.service.ts:58,79,91,106`) | `NimbusJwtEncoder` emits RFC 7515 **Base64URL** (`-`, `_`, unpadded) | Any JWT payload containing `-` or `_` throws `InvalidCharacterError`, breaking `isTokenValid()`, email & role extraction |
| **B5** | Authority parsing (`StorageService`, `AuthService`) | `getUserAuthoritiesFromToken()` strips `ROLE_` and keeps every entry; `userRole` takes `userRoles()[0]` | JWT `authorities` contains both `ROLE_USER`/`ROLE_SUPER_USER` **and** `FACTOR_PASSWORD` | `FACTOR_PASSWORD` leaks into `userRoles()`; if ordered first, header badge shows `"FACTOR_PASSWORD"` instead of `"User"` / `"Super User"` |
| **B6** | Sign-Up privacy version display (`sign-up.component.html:186-190`) | Renders full `(v{{ privacyNoticeVersion }})` inline with no wrapping/truncation inside `size="sm"` modal | `PrivacySettings.notice().version()` is a **64-char SHA-256 hex string** | Overflows the Sign-Up modal horizontally |

### 5.2 Functional, validation, guard & UX gaps (MEDIUM)

| ID | Area | Finding | Files involved |
|---|---|---|---|
| **G1** | Cold-reload silent refresh | If access token (>15m) is expired on page load but a 14-day `sessionStorage` refresh token exists, `AuthService` constructor sets `isLoggedIn(false)` without refreshing; `HeaderComponent.onNavigate()` checks `isUserAuthenticated()` synchronously and opens Sign-In instead of letting `authGuard` refresh | `auth.service.ts:61-78`, `header.component.ts:96-102`, `home.guard.ts` |
| **G2** | `AuthInterceptor` `returnUrl` & 401 guard | `handleSessionExpired()` saves `router.url` without stripping `(modal:...)`, so post-login navigation can reopen a stale modal; also `401` on non-auth public endpoints or when already logged out shouldn't trigger "Session Expired" loop | `auth.interceptor.ts:61,111-124` |
| **G3** | `change-password` route in Demo mode | `app.routes.ts:61-65` guards `change-password` with `[authGuard]` only (missing `blockDemoGuard`); demo users can open it and hit `PUT /api/v1/me/auth/password` with a fake demo JWT | `app.routes.ts:61-65`, `header.component.ts` |
| **G4** | `PrivacyNotice` model mismatch | `PrivacyRight` defines `summary?: string` instead of backend's `right: string`; `ConsentNotice` is untyped `Record<string, unknown>` instead of `{ personalData, purpose, withdrawal, boardComplaint }` | `src/app/features/auth/models/privacy-notice.model.ts` |
| **G5** | `LoginResponse` model drift | Includes stale `email?: string` not returned by backend; `privacy_notice` and `privacy_notice_version` are typed optional when backend always returns them, and UI does not surface them | `src/app/features/auth/models/login-response.model.ts`, `auth.service.ts:117` |
| **G6** | Sign-Up & Change-Password validation / a11y gaps | `sign-up.component.html` shows no error text for `password` `maxlength`, `confirmPassword` `required`, or `mismatch`, and inverts eye/eye-off icons vs Sign-In & Change-Password. `change-password.component.html` lacks `for`/`id` on labels and `maxlength` error text. `SignInComponent` enforces `minLength(6)` on login (backend only requires `@NotBlank`), and whitespace-only passwords pass Angular `Validators.required` | `sign-up.component.html`, `sign-in.component.ts`, `change-password.component.html` |
| **G7** | Stale `404` / `403` branches in `SignInComponent` & dead code | `SignInComponent` handles `404` ("Account not found") and `403` ("Account locked"), neither of which backend login ever returns (backend returns uniform `401` + `429`); unused `hideLogin` prop & commented `auth.routes.ts` | `sign-in.component.ts`, `auth.routes.ts` |
| **G8** | `UserRole` enum vs backend roles | Frontend `UserRole` defines 9 roles (`ADMIN`, `MANAGER`, etc.) while backend `AuthHelper.Role` only has `SUPER_USER` and `USER` | `src/app/core/enums/user-role.enum.ts` |

### 5.3 New / Enhanced UI capabilities supported by backend `master`

| ID | Capability | Backend support | Current UI state |
|---|---|---|---|
| **N1** | **In-app Privacy Notice viewer / summary** | `GET /api/v1/public/privacy/rights` returns full structured `PrivacyNotice` (`rights`, `consent.personalData`, `purpose`, `withdrawal`, `boardComplaint`, `contact`, `grievanceResponseDays`, `purposeLapse`, `version`) | Only `version` is read; link opens external `${baseUrl}/privacy` |
| **N2** | **Rate-limit feedback (`429` + countdown / wait time)** | Backend returns `429` with `ProblemDetail.detail` containing exact seconds + `Retry-After` header | Toast shows wait seconds, but submit button isn't disabled during cooldown and no inline alert is shown in modal |
| **N3** | **Clean post-password-change re-authentication flow** | `PUT /api/v1/me/auth/password` revokes all refresh tokens (`refreshTokens.endAll`) | Not implemented; user is left with dead refresh token |
| **N4** | **Stale `privacyNoticeVersion` auto-recovery on Sign-Up** | If notice wording changes between modal open and submit, backend returns `400` asking caller to re-read `/privacy` | Currently only shows error toast; UI could offer/auto-refresh the notice version and require re-consent |
| **N5** | **DPDP Account Rights (Erasure / Grievances / Breach Notices)** | `/api/v1/me/account/erasure`, `/api/v1/me/grievances`, `/api/v1/me/breach-notices` | Not implemented in UI (lives in backend `shared` privacy module rather than `auth` — confirm whether in scope or separate feature) |

---

## 6. Gaps, risks & questions

### Questions for Backend Developer (informational / non-blocking)
1. **`CrossOriginWebMvcConfigurer` exposed headers:** `CrossOriginWebMvcConfigurer.java` sets `allowedOrigins("*")` without `.exposedHeaders("Retry-After", "X-Request-Id")`. In cross-origin browser deployments, JS cannot read `Retry-After` or `X-Request-Id` headers directly (though `ProblemDetail.detail` already includes the retry seconds and request ID). Worth exposing those two headers in backend CORS config later.
2. **Cookie-based refresh tokens:** Backend `master` currently uses JSON body `{ refresh_token }` on `/token/refresh` and `/logout`. Frontend `AuthService` already isolates `RefreshTokenTransport = 'session-storage' | 'cookie'` for future migration.

### Decisions needed from Thiru (before Phase 2 — Planning)
1. **D1 — Post-password-change UX (`B3` / `N3`):** Since backend `PUT /api/v1/me/auth/password` revokes all refresh tokens, after a successful password change should the UI:
   - **(Recommended)** Immediately clear local tokens/session (`logOut(false)`), show a success notification ("Password updated. Please sign in with your new password."), and open the Sign-In modal?
2. **D2 — Privacy Notice UX (`B6` / `N1`):** For the 64-char SHA-256 `privacyNoticeVersion` on Sign-Up:
   - **(Recommended)** Display a compact short prefix (e.g. `v<first 8 chars>` with full hash in `title` tooltip / `break-all` fallback) while keeping the external `Privacy Notice` link — and optionally add a collapsible/inline summary from `GET /api/v1/public/privacy/rights`? Or also build a dedicated in-app Privacy Notice modal?
3. **D3 — DPDP Account Rights (`N5` — Erasure, Grievances, Breach Notices):** These live in backend `shared/privacy`, not `auth`. Should we keep them **out of scope** for `auth-backend-alignment` (defer to a dedicated `dpdp-privacy-rights` feature) and focus this feature strictly on `auth` + sign-up/login privacy notice alignment?
4. **D4 — `UserRole` enum cleanup (`G8`):** Keep existing non-backend enum values (`ADMIN`, `MANAGER`, etc.) for backward compatibility with `HeaderComponent`/`roleGuard`, or prune `UserRole` to strictly `SUPER_USER` and `USER` matching backend `AuthHelper.Role`?

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Created Phase 1 Discovery by auditing `this-is-thiru/wealthlens` (`master`) and `wealthlens-fe` auth feature & plumbing |

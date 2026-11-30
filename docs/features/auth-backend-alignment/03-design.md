# Design — Auth UI & Backend Alignment (`auth-backend-alignment`)

> Track: Feature · Slug: `auth-backend-alignment` · Design system reference: `docs/design-system.md` (reuses existing `@theme` tokens and `ui-*` primitives only — no new colours, fonts, or UI libraries).

---

## 1. Reference screens & design system alignment

| Screen | Modelled on | Shared `ui-*` primitives reused | Tokens used (`docs/design-system.md`) |
|---|---|---|---|
| **Sign-Up Modal** | `features/auth/components/sign-up` | `ui-modal` (`size="sm"`), `ui-input`, `ui-button`, `ui-alert` | `bg-surface`, `bg-surface-alt`, `border-border`, `text-text-secondary`, `text-accent`, `text-red-400` |
| **Privacy Notice Viewer Modal** *(new)* | `shared/ui/modal` (`size="lg"`) + `ui-alert` / `ui-spinner` | `ui-modal` (`size="lg"`), `ui-alert`, `ui-button`, `ui-spinner` | `bg-surface`, `bg-surface-alt`, `border-border`, `divide-divider`, `text-text-primary`, `text-text-secondary`, `text-text-muted` |
| **Sign-In Modal** | `features/auth/components/sign-in` | `ui-modal` (`size="sm"`), `ui-input`, `ui-button`, `ui-alert` | Same as Sign-Up |
| **Change-Password Modal** | `features/auth/components/change-password` | `ui-modal` (`size="sm"`), `ui-input`, `ui-button` | Same as Sign-Up |
| **Settings — Password Section** | `shared/components/settings` | `ui-input`, `ui-button`, `app-expansion-panel` | Existing settings layout |

---

## 2. Low-fidelity wireframes

### 2.1 Sign-Up Modal (`(modal:sign-up)`, `ui-modal size="sm"`)

```text
+--------------------------------------------------+
| Create your account                          [X] |  (1)
|     Sign up to start tracking your investments   |
+--------------------------------------------------+
| [429 / Stale-Notice ui-alert (conditional)]      |  (2)
|                                                  |
| Email                                            |
| [ Enter your email                             ] |  (3)
| <inline required / invalid email error>          |
|                                                  |
| Password                                         |
| [ Create a password                     (eye)  ] |  (4)
| <inline required / minlength(6) / maxlength(128)>|
|                                                  |
| Confirm Password                                 |
| [ Re-enter Password                     (eye)  ] |  (5)
| <inline required / passwords do not match error> |
|                                                  |
| +----------------------------------------------+ |
| | [ ] I have read and agree to the             | |  (6)
| |     [Privacy Notice].                        | |  (7)
| |     <inline error if touched & unchecked>    | |
| +----------------------------------------------+ |
|                                                  |
| [                   Sign up                    ] |  (8)
|                                                  |
|        Already have an account? [Sign in]        |  (9)
+--------------------------------------------------+
```

**Callouts:**
1. **`ui-modal` (`size="sm"`, `dismissible="true"`):** Closing clears `(modal:null)` only.
2. **Conditional `ui-alert`:**
   - `429 Too Many Requests` → `tone="warning"` with wait message from `formatRateLimitMessage(err)`.
   - `400` stale `privacyNoticeVersion` → `tone="info"` explaining the Privacy Notice was updated; triggers `loadPrivacyNotice(true)` and unchecks `acceptPrivacyNotice`.
3. **Email (`ui-input`):** Trimmed before submit; required + valid email.
4. **Password (`ui-input`):** Unified eye/eye-off toggle (`eye` when hidden, `eye-off` when visible — matches Sign-In and Change-Password); required, non-blank, 6–128 chars.
5. **Confirm Password (`ui-input`):** Unified eye/eye-off toggle; displays `required` and `mismatch` errors inline.
6. **DPDP Consent Box (`bg-surface-alt border-border rounded-lg`):**
   - Loading state: `"Loading privacy notice..."` (submit disabled).
   - Error state: `ui-alert tone="danger"` (`"Privacy notice unavailable"`) + **Retry** button (`loadPrivacyNotice(true)`) — fail-closed, submit disabled.
   - Ready state: Unchecked-by-default checkbox (`id="register-privacy-consent"`). **Zero display of `privacyNoticeVersion` hash** (not in text, prefix, or tooltip); full hash is kept strictly in component state and submitted in `POST /api/v1/public/auth/register`.
7. **Clickable `"Privacy Notice"` (`<button type="button">` styled as `text-accent underline`):** Opens the stacked `<app-privacy-notice-modal>` without leaving Sign-Up or losing form values.
8. **Submit (`ui-button variant="primary"`):** Disabled until form valid, `acceptPrivacyNotice === true`, internal `privacyNoticeVersion` loaded, and not loading. Sends `{ email, password, privacyNoticeVersion }` (strictly NO `role`).
9. **Switch to Sign-In:** Navigates to `(modal:sign-in)` preserving `queryParams` (`returnUrl`).

---

### 2.2 Stacked In-App Privacy Notice Viewer Modal (`app-privacy-notice-modal`, `ui-modal size="lg"`)

```text
  (Sign-Up Modal remains open underneath — all form values preserved)
+------------------------------------------------------------------+
| Privacy Notice                                               [X] |  (1)
+------------------------------------------------------------------+
|  +------------------------------------------------------------+  |
|  | (Scrollable body: max-h-[65vh] overflow-y-auto pr-1)       |  |  (2)
|  |                                                            |  |
|  |  PURPOSE OF PROCESSING                                     |  |  (3)
|  |  <consent.purpose>                                         |  |
|  |                                                            |  |
|  |  PERSONAL DATA WE COLLECT                                  |  |  (4)
|  |  • <item.part>: <item.description>                         |  |
|  |  • ...                                                     |  |
|  |                                                            |  |
|  |  YOUR PRIVACY RIGHTS                                       |  |  (5)
|  |  +------------------------------------------------------+  |  |
|  |  | <right.right>  (<right.section>)                     |  |  |
|  |  | <right.means>                                        |  |  |
|  |  +------------------------------------------------------+  |  |
|  |                                                            |  |
|  |  WITHDRAWING CONSENT & COMPLAINTS                          |  |  (6)
|  |  Withdrawal: <consent.withdrawal>                          |  |
|  |  Data Protection Board: <consent.boardComplaint>           |  |
|  |                                                            |  |
|  |  DATA RETENTION & PRIVACY CONTACT                          |  |  (7)
|  |  Account identifier: <identifier>                          |  |
|  |  Inactivity erasure: <purposeLapse formatted, e.g. 3 yrs>  |  |
|  |  Grievance response: Within <grievanceResponseDays> days   |  |
|  |  Contact: <contact>                                        |  |
|  +------------------------------------------------------------+  |
+------------------------------------------------------------------+
|                                                        [ Close ] |  (8)
+------------------------------------------------------------------+
```

**Callouts:**
1. **Stacked `ui-modal` (`size="lg"`, `dismissible="true"`):** `ModalComponent.ngOnInit()` appends to `document.body` after Sign-Up's modal; `ModalComponent.isTopmost()` ensures `Escape` closes **only** the Privacy Notice Viewer while Sign-Up stays open underneath.
2. **Scrollable content area:** `max-h-[65vh] overflow-y-auto` keeps header and footer pinned on mobile and desktop viewports.
3. **States inside body:**
   - *Loading:* centered `ui-spinner` + `"Loading privacy notice..."`.
   - *Error:* `ui-alert tone="danger"` + **Retry** button (`retry` output → `SignUpComponent.loadPrivacyNotice(true)`).
   - *Loaded:* renders sections (3)–(7) from cached `GET /api/v1/public/privacy/rights` payload (zero duplicate HTTP request).
4. **No version hash anywhere:** `notice.version` is never rendered in DOM text, attributes, `title`, or `aria-label`.
5. **Footer (`[modalFooter]`):** Primary/secondary **Close** button emits `(closed)`, returning focus cleanly to Sign-Up.

---

### 2.3 Sign-In Modal (`(modal:sign-in)`, `ui-modal size="sm"`)

```text
+--------------------------------------------------+
| Welcome back                                 [X] |  (1)
|           Access your WealthLens account         |
+--------------------------------------------------+
| [429 Rate-Limit ui-alert (conditional)]          |  (2)
|                                                  |
| Email                                            |
| [ Email Address                                ] |  (3)
| <inline required / invalid email error>          |
|                                                  |
| Password                        [Forgot password?]| (4)
| [ Enter your password                   (eye)  ] |  (5)
| <inline required / non-blank / maxlength(128)>   |
|                                                  |
| [                   Sign in                    ] |  (6)
|                                                  |
|          Don't have an account? [Sign up]        |  (7)
+--------------------------------------------------+
```

**Callouts:**
1. **`ui-modal` (`size="sm"`):** Closing clears `(modal:null)` and strips `returnUrl` query param.
2. **Conditional `429` `ui-alert` (`tone="warning"`):** Displays backend rate-limit wait message inline in addition to toast; clears on next submit.
3. **Email:** Trimmed on submit; required + valid email.
4. **Forgot password link:** Opens `(modal:forgot-password)` (unchanged — backend has no self-service reset).
5. **Password:** Matches backend `@NotBlank` (no `minLength(6)` restriction on login; whitespace-only rejected; `maxLength(128)`).
6. **Submit:** Calls `POST /api/v1/public/auth/login`. On `401`, displays backend uniform message (`"The email or password is not correct"`). Stale `404`/`403` branches removed. On `200`, navigates to validated in-app `returnUrl` (with modal outlet stripped) or `/home`.
7. **Switch to Sign-Up:** Navigates to `(modal:sign-up)` preserving `returnUrl`.

---

### 2.4 Change-Password Modal (`(modal:change-password)`) & Settings Password Section (`/settings`)

```text
+--------------------------------------------------+
| Change Password                              [X] |  (1)
| Enter your current password and choose a new one.|
+--------------------------------------------------+
| Current Password                                 |  (2)
| [ Enter current password                (eye)  ] |
| <inline required / non-blank error>              |
|                                                  |
| New Password                                     |  (3)
| [ Enter new password                    (eye)  ] |
| <required / minlength(6) / maxlength(128) / same>|
|                                                  |
| Confirm New Password                             |  (4)
| [ Confirm new password                  (eye)  ] |
| <inline required / passwords do not match error> |
|                                                  |
| [               Change Password                ] |  (5)
+--------------------------------------------------+
```

**Callouts:**
1. **Route protection:** `(modal:change-password)` guarded by `[authGuard, blockDemoGuard]`; `/settings` already has `[authGuard, blockDemoGuard]`.
2. **Explicit accessibility:** All 3 inputs have explicit `<label for="...">` paired with matching `id="..."` on `ui-input`.
3. **Validation:** `oldPassword` required + non-blank; `newPassword` required + non-blank + 6–128 chars + must differ from `oldPassword`; `confirmPassword` required + must match `newPassword`.
4. **Payload:** Calls `AuthService.changePassword(oldPassword, newPassword)` → `PUT /api/v1/me/auth/password` with `{ password, newPassword }` (NO `email`).
5. **Post-success flow (`D1`):** Same behavior in both Change-Password Modal and Settings:
   - Calls `AuthService.clearSessionAfterPasswordChange()` (clears `JWT_TOKEN`, `USER_EMAIL`, `REFRESH_TOKEN`, timers, and signals — no `/logout` HTTP call needed since backend already executed `refreshTokens.endAll(email)`).
   - Shows success notification: `"Password updated. Please sign in again with your new password."`
   - Navigates to `[{ outlets: { primary: ['home'], modal: [AuthModalRoute.SIGN_IN] } }]`.

---

## 3. Screen navigation & session lifecycle diagrams

### 3.1 Auth Modal Navigation Flow

```mermaid
flowchart LR
    Visitor["Visitor (/home)"] -->|"Sign in"| SignIn["(modal:sign-in)"]
    Visitor -->|"Sign up"| SignUp["(modal:sign-up)"]
    SignIn -->|"Don't have an account?"| SignUp
    SignIn -->|"Forgot password?"| Forgot["(modal:forgot-password)"]
    Forgot -->|"Back to Sign In"| SignIn
    Forgot -->|"Create New Account"| SignUp
    SignUp -->|"Already have an account?"| SignIn
    SignUp -->|"Click 'Privacy Notice'"| PrivacyModal["PrivacyNoticeModal (stacked ui-modal lg)"]
    PrivacyModal -->|"Close / Esc / Backdrop"| SignUp
    SignUp -->|"200 Registered"| SignIn
    SignIn -->|"200 Logged in"| App["Protected Route (returnUrl or /portfolio-analytics)"]
    App -->|"Header -> Change Password (non-demo)"| ChangePwd["(modal:change-password)"]
    App -->|"Header -> Settings (non-demo)"| Settings["/settings (Password section)"]
    ChangePwd -->|"200 Password Changed -> clearSession"| SignIn
    Settings -->|"200 Password Changed -> clearSession"| SignIn
    App -->|"Sign Out -> POST /public/auth/logout"| Visitor
```

### 3.2 Token Refresh, Cold Reload, Logout & Password-Change Sequence

```mermaid
sequenceDiagram
    participant U as User / Browser
    participant G as authGuard / Header
    participant I as AuthInterceptor
    participant A as AuthService + StorageService
    participant BE as Backend (/api/v1)

    Note over U,BE: 1. Cold reload with expired 15m JWT + valid 14d sessionStorage refresh token
    U->>A: App bootstrap (AuthService constructor)
    A->>A: Base64URL decode JWT -> expired; refreshToken exists
    A->>BE: POST /public/auth/token/refresh { refresh_token } (single-flight)
    G->>A: authGuard checks token -> shares inFlightRefresh$
    BE-->>A: 200 { access_token, expires_in: 900, refresh_token }
    A->>A: Store tokens, filter roles (exclude FACTOR_PASSWORD), schedule proactive refresh (14m)

    Note over U,BE: 2. Reactive 401 on protected API call
    I->>BE: GET /api/v1/me/... (Bearer expired JWT)
    BE-->>I: 401 Unauthorized
    I->>A: refreshToken() (single-flight)
    alt Refresh succeeds
        BE-->>A: 200 new pair
        I->>BE: Retry once with RETRY_AFTER_REFRESH=true
    else Refresh fails (401 revoked/expired)
        BE-->>A: 401 ProblemDetail
        I->>A: logOut(false)
        I->>U: Strip (modal:...) from returnUrl -> open (modal:sign-in)
    end

    Note over U,BE: 3. Password change (D1)
    U->>A: PUT /api/v1/me/auth/password { password, newPassword }
    BE->>BE: Update hash + refreshTokens.endAll(email)
    BE-->>A: 200 text/plain
    A->>A: clearSessionAfterPasswordChange() (clear local JWT, refresh, timers, signals)
    A->>U: Toast "Sign in again" + navigate to (modal:sign-in)
```

---

## 4. Component interactions & API integration matrix

| Frontend Unit | Calls / Integrates with | Backend Endpoint | Caching / Reuse |
|---|---|---|---|
| `SignUpComponent` | `AuthService.getPrivacyNotice()`, `AuthService.register()`, `PrivacyNoticeModalComponent` | `GET /api/v1/public/privacy/rights`, `POST /api/v1/public/auth/register` | `shareReplay(1)` in `AuthService`; `forceRefresh=true` only on Retry or stale-version 400 |
| `PrivacyNoticeModalComponent` | Receives `notice`, `loading`, `error` via `@Input()` from `SignUpComponent` | *(None directly — reuses `SignUpComponent`'s cached `PrivacyNotice`)* | Zero extra API calls |
| `SignInComponent` | `AuthService.login()` | `POST /api/v1/public/auth/login` | Extracts email & roles from Base64URL JWT `sub` / `authorities` |
| `ChangePasswordComponent` & `SettingsComponent` | `AuthService.changePassword()`, `AuthService.clearSessionAfterPasswordChange()` | `PUT /api/v1/me/auth/password` | Clears local session immediately; no redundant `/logout` call |
| `AuthService` | `StorageService`, `NotificationService`, `Router` | `/public/auth/token/refresh`, `/public/auth/logout`, `/public/privacy/rights` | Single-flight `inFlightRefresh$` prevents concurrent refresh reuse revocation |
| `AuthInterceptor` | `StorageService`, `AuthService`, `Router`, `NotificationService` | Attaches `Bearer` to non-`/api/v1/public/` requests | `RETRY_AFTER_REFRESH` context token prevents infinite 401 loops |
| `authGuard`, `roleGuard`, `superUserGuard`, `blockDemoGuard` | `AuthService`, `StorageService`, `Router` | Triggers silent refresh via `AuthService.refreshToken()` when needed | Strictly checks `UserRole.SUPER_USER` / `UserRole.USER` (`D4`) |

---

## 5. States matrix (all screens)

| State | Sign-Up | Privacy Notice Modal | Sign-In | Change Password |
|---|---|---|---|---|
| **Loading** | `"Loading privacy notice..."` in consent box; submit disabled | Centered `ui-spinner` in modal body | Submit button `[loading]="true"` | Submit button `[loading]="true"` |
| **Ready / Idle** | Unchecked consent checkbox + clickable `"Privacy Notice"` | Structured DPDP sections, scrollable, no hash | Empty form | Empty form |
| **Validation error** | Inline `text-red-400` under each invalid field (`email`, `password` min/max/blank, `confirmPassword` required/mismatch, unchecked consent) | N/A | Inline `text-red-400` under `email`, `password` (required/non-blank/max) | Inline `text-red-400` under all 3 fields + `sameAsOldPassword` + `passwordMismatch` |
| **Rate-limited (`429`)** | Inline `ui-alert tone="warning"` + toast (`formatRateLimitMessage`) | N/A | Inline `ui-alert tone="warning"` + toast (`formatRateLimitMessage`) | Toast (`formatRateLimitMessage`) |
| **Stale notice (`400`)** | Auto-reloads notice, unchecks consent, shows `ui-alert tone="info"` + toast | Updated notice shown when reopened | N/A | N/A |
| **Other API / network error** | Toast with RFC 9457 `ProblemDetail.detail` (or network fallback on status `0`) | `ui-alert tone="danger"` + Retry button | Toast with `ProblemDetail.detail` (uniform `401` or network fallback) | Toast with `ProblemDetail.detail` (e.g. `"Invalid old password"`) |
| **Success** | Success toast → navigate to `(modal:sign-in)` | Close returns to Sign-Up with form intact | Success toast → navigate to sanitized `returnUrl` or `/home` | `clearSessionAfterPasswordChange()` → success toast → open `(modal:sign-in)` |

---

## 6. Accessibility, responsiveness & modal interaction requirements

- **Keyboard & Escape layering:**
  - `"Privacy Notice"` trigger inside Sign-Up is a native `<button type="button">` (keyboard focusable via Tab, activatable via Enter/Space, never an `<a>` without `href`).
  - Pressing `Escape` while `PrivacyNoticeModalComponent` is open closes **only** the Privacy Notice modal (`ModalComponent.isTopmost()`), leaving Sign-Up open with all form values intact.
- **Label association:** Every `<ui-input>` and `<input type="checkbox">` across Sign-In, Sign-Up, and Change-Password has a paired `<label for="...">` and matching `id="..."`.
- **No technical hash leakage (`D2`):** Automated unit test asserts `fixture.nativeElement.textContent` and `fixture.nativeElement.innerHTML` do **not** contain `privacyNoticeVersion` (neither full hash nor prefix).
- **Responsiveness:**
  - Auth form modals use `ui-modal size="sm"`; Privacy Notice Viewer uses `ui-modal size="lg"` with `max-h-[65vh] overflow-y-auto` body so it remains usable on small mobile viewports without clipping header/footer buttons.
  - Long contact strings/emails wrap cleanly with `break-words`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Created Phase 3 Design with ASCII wireframes, Mermaid flows, state matrix, and a11y/responsive specs aligned to `docs/design-system.md` |

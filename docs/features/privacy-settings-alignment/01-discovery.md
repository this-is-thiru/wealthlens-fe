# Phase 1 — Discovery: Privacy & Settings Alignment

> **Backend Source (Strictly Read-Only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Frontend Audited:** `src/app/shared/components/settings/settings.component.{ts,html}`, `src/app/app.routes.ts`, `src/app/core/services/auth.service.ts`

---

## 1. Plain-Language Feature Overview
The Settings page (`/settings`) lets signed-in users manage their account, password, live-price Google Sheet URL, and portfolio data reset. The backend (`this-is-thiru/wealthlens` `master`) also implements India's **Digital Personal Data Protection (DPDP) Act, 2023 & Rules, 2025** rights for every authenticated user — Privacy Notice, Personal Data Breach Notices, Grievance Redressal, and Full Account Erasure — plus a public read-only Business TimeZone endpoint. None of those DPDP user-rights endpoints are surfaced on `/settings` yet.

- **Route & Demo Isolation:** `/settings` is guarded by `canActivate: [authGuard, blockDemoGuard]` (`src/app/app.routes.ts:109`), blocking unauthenticated and Demo (`demo@wealthlens.com`) users at the router level. Component-level `authService.isDemo()` guards will also be enforced defensively on every mutation.

---

## 2. Verified Backend Endpoint Inventory (`ApiZones.java` + Controllers)

> Per `ApiZones.java`: package `shared` → `/privacy`; package `shared.settings` → `/settings`; zones: `@PublicApi` → `public`, `@MeApi` → `me`, `@AdminApi` → `admin`.

### 2.1 User-Facing & Public Endpoints (In Scope Candidates)

| Method | Exact Path | Controller | Auth | Used Today? | Purpose |
|---|---|---|---|---|---|
| `GET` | `/api/v1/public/settings/time-zone` | `TimeZoneController` | Public | ❌ No | Returns `{ zone }` (server business IANA timezone, e.g. `Asia/Kolkata`, read-only) |
| `GET` | `/api/v1/public/privacy/rights` | `PrivacyController` | Public | ✅ In Auth modal only | Returns `PrivacyNotice` JSON (rights, contact, version, retention) |
| `GET` | `/privacy` | `PrivacyPageController` | Public | ✅ Link in Auth | Server-rendered HTML privacy notice page |
| `GET` | `/api/v1/me/privacy/breach-notices` | `UserBreachNoticeController` | `@MeApi` (JWT) | ❌ No (deferred from `home-notifications`) | Lists DPDP personal-data breach notices sent to the signed-in user |
| `GET` | `/api/v1/me/privacy/grievances` | `GrievanceController` | `@MeApi` (JWT) | ❌ No | Lists all DPDP grievances raised by the signed-in user + answers |
| `POST` | `/api/v1/me/privacy/grievances` | `GrievanceController` | `@MeApi` (JWT) | ❌ No | Raises a new DPDP grievance (`201 Created`) |
| `POST` | `/api/v1/me/privacy/erasure` | `AccountErasureController` | `@MeApi` (JWT) | ❌ No | Requests full account erasure (`202 Accepted`), immediately holds account & revokes login |
| `GET` | `/api/v1/me/privacy/erasure` | `AccountErasureController` | `@MeApi` (JWT) | ❌ No | Reads latest erasure receipt (`400` if none requested; once requested, user token is invalidated) |

### 2.2 Admin Endpoints (`@AdminApi` — `@PreAuthorize("hasRole('SUPER_USER')")`)
- `BreachNoticeController` (`/api/v1/admin/privacy/breach-notices/*`) — Post breaches, record Board intimation/report/extensions, mark emailed, read report.
- `GrievanceQueueController` (`/api/v1/admin/privacy/grievances/*`) — Read unanswered grievance queue (`GET`), post answer (`POST /{grievanceId}/answer`).
- `AccountErasureAdminController` (`/api/v1/admin/privacy/erasure/*`) — Re-apply erasures after snapshot restore (`POST /reapply`), read a held user's erasure receipt (`GET /users/{email}`).
- **Boundary recommendation (`Q1`):** Keep all `@AdminApi` (`SUPER_USER`) compliance workflows out of scope for this user-facing Settings/Privacy PR (handle in a dedicated Admin Compliance feature if needed later).

---

## 3. Per-Endpoint Contracts

### 3.1 `GET /api/v1/public/settings/time-zone`
- **Response (`200 OK`):** `{ "zone": "Asia/Kolkata" }` (`TimeZoneResponse`). Read-only; backend has no update endpoint.

### 3.2 `GET /api/v1/me/privacy/breach-notices`
- **Response (`200 OK`):** `UserBreachNotice[]` (empty `[]` when no breaches affect the user):
  ```json
  [
    {
      "id": "breach-uuid",
      "text": {
        "description": "Nature, extent and time of breach",
        "consequences": "Likely consequences for the user",
        "mitigation": "Measures taken by WealthLens",
        "safetyMeasures": "Steps the user can take"
      },
      "postedAt": "2026-12-01T10:30:00",
      "contact": "privacy@wealthlens.com"
    }
  ]
  ```
- Note: `postedAt` is UTC `LocalDateTime`.

### 3.3 `GET` & `POST /api/v1/me/privacy/grievances`
- **`POST` Request (`GrievanceStatement`):** `{ "text": "..." }` (`@NotBlank` required; `400` if blank).
- **`POST` Response (`201 Created`) / `GET` Response (`200 OK`, list):** `GrievanceReceipt`:
  ```json
  {
    "id": "grievance-uuid",
    "email": "user@example.com",
    "text": "My grievance text",
    "receivedAt": "2026-12-06T07:00:00",
    "respondBy": "2026-12-20T07:00:00",
    "answer": {
      "text": "Resolution response",
      "answeredAt": "2026-12-08T12:00:00"
    },
    "contact": "privacy@wealthlens.com"
  }
  ```
  - `answer` is `null` until answered by a `SUPER_USER`. `receivedAt`, `respondBy`, and `answeredAt` are UTC `LocalDateTime`.

### 3.4 `POST /api/v1/me/privacy/erasure` — Destructive Account Erasure Safeguards
- **Request:** Empty body (`POST /api/v1/me/privacy/erasure`, JWT `@CallerEmail`).
- **Response (`202 Accepted`):** `AccountErasureReceipt`:
  ```json
  {
    "email": "user@example.com",
    "requestedAt": "2026-12-06T07:00:00",
    "erasedFrom": "2027-12-06T07:00:00",
    "erasedAt": null,
    "contact": "privacy@wealthlens.com"
  }
  ```
- **Critical Backend Behavior (`AccountErasureService.java`):**
  1. **Immediate irreversible lock:** Calling `POST /api/v1/me/privacy/erasure` immediately calls `holder.hold(email, requestedAt)` across all `PersonalDataHolder`s — **the account is locked immediately and cannot sign in again**!
  2. **1-year DPDP retention hold (`Rules r.8(3)`):** Permanent deletion runs once `erasedFrom` (`requestedAt + privacy.erasureHold()`) passes. There is **no self-service cancel/undo endpoint**.
  3. **Idempotent while held:** Asking again while held returns the same receipt, though the user's token stops working immediately after the first request.
  4. **Mandatory UI Safeguards:**
     - Place inside **Danger Zone** (separate from `Reset portfolio data`, clearly explaining the difference: Reset deletes portfolio data & keeps the account; Account Erasure **locks the account immediately** and permanently erases all personal data after the DPDP hold period).
     - Require **explicit typed confirmation** (e.g., user must type their email or `"DELETE MY ACCOUNT"` + confirm via `ConfirmDialogService` `tone: 'danger'`).
     - **Capture & display receipt BEFORE redirecting:** Upon `202 Accepted`, show the full `AccountErasureReceipt` (`email`, `requestedAt`, `erasedFrom`, `contact`) with a **Copy Receipt** button and a clear **"I have saved my receipt — Sign out"** button (clearing local session via `AuthService.clearSessionAfterPasswordChange()` cleanly so the user does not lose their receipt before reading/copying it!).
     - **Failure handling:** On `401`/`403`/`429`/`500`, display RFC 9457 error detail via `extractErrorMessage()` without clearing the local session or claiming erasure succeeded.
     - **Demo guard:** Blocked at route (`blockDemoGuard`) AND defensively guarded with `if (this.authService.isDemo()) return;`.

---

## 4. Account Erasure Lifecycle Diagram

```mermaid
stateDiagram-v2
    [*] --> ActiveAccount: User opens /settings (Danger Zone)
    ActiveAccount --> TypedConfirm: Clicks "Request Account Erasure"\n+ enters typed confirmation + Danger dialog
    TypedConfirm --> ActiveAccount: Cancel
    TypedConfirm --> Submitting: POST /api/v1/me/privacy/erasure
    Submitting --> ActiveAccount: Error (RFC 9457 shown; session intact)
    Submitting --> ReceiptCaptured: 202 Accepted -> Account locked on backend\nUI displays AccountErasureReceipt + Copy button
    ReceiptCaptured --> SignedOut: User clicks "Done & Sign Out"\nclearSessionAfterPasswordChange() -> /home
```

---

## 5. Frontend Audit Findings (`src/app/shared/components/settings/`)

| ID | Severity | Finding | Location |
|---|---|---|---|
| `PS-1` | **High** | **No DPDP Privacy Rights UI on `/settings`:** DPDP Breach Notices (`GET /api/v1/me/privacy/breach-notices`), Grievances (`GET`/`POST /api/v1/me/privacy/grievances`), Account Erasure (`POST /api/v1/me/privacy/erasure`), Privacy Notice viewer (`GET /api/v1/public/privacy/rights`), and Business TimeZone (`GET /api/v1/public/settings/time-zone`) are all unwired. | `settings.component.{ts,html}` |
| `PS-2` | **Medium** | **Missing lifecycle cleanup & error detail:** `changePassword()` and `resetPortfolio()` subscriptions do not use `takeUntilDestroyed(this.destroyRef)`; `resetPortfolio()` error handler ignores RFC 9457 error detail (`extractErrorMessage`). | `settings.component.ts:69,131,143` |
| `PS-3` | **Medium** | **Design-system token violation:** Header strip uses hard-coded `from-[#0F0F0F] via-[#121212] to-background` instead of `from-surface-alt via-background to-background`. | `settings.component.html:10` |
| `PS-4` | **Low** | **Defensive Demo-mode guard:** Route uses `blockDemoGuard`, but `SettingsComponent` itself should also guard mutations with `authService.isDemo()`. | `settings.component.ts` |

---

## 6. Backend Gaps Assessment
- **No blocking backend gaps found.** All 6 user-facing DPDP Privacy & Settings endpoints are complete, typed, and follow `ApiZones.java` cleanly. Therefore `backend-requests.md` is not needed unless you want to request optional future enhancements (e.g., grievance pagination or user-selectable timezone override).

---

## 7. Open Questions for Phase 2 Decision

| # | Question | Recommendation |
|---|---|---|
| `Q1` | **Admin DPDP Controllers (`/api/v1/admin/privacy/*` for `SUPER_USER`):** Keep out of scope for this user-facing Settings & Privacy PR? | **Yes — keep out of scope** (deliver user-facing Settings & DPDP Rights cleanly here; Admin Compliance Queue can be its own feature if needed). |
| `Q2` | **Account Erasure confirmation UX:** Require typing the user's email (plus Danger confirmation dialog) AND showing the `AccountErasureReceipt` modal/card with a **Copy Receipt** button before signing out? | **Yes** — prevents accidental lockouts and ensures the user can save their statutory DPDP receipt (`erasedFrom`, `contact`) before their session ends. |
| `Q3` | **Settings page layout:** Organize `/settings` with clean `ui-tabs` (`Account & Preferences` · `Privacy & Rights` · `Danger Zone`) or keep stacked `app-expansion-panel` sections? | **Recommend `ui-tabs`** (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`) matching `/portfolio-analytics` so the page stays uncluttered while cleanly isolating destructive actions. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 read-only discovery across backend `master` (`shared`, `shared.settings`) and frontend `settings.component` |

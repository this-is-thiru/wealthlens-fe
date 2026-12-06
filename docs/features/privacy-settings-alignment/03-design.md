# Phase 3 — Design: Privacy & Settings Alignment

> **Design System Reference:** [docs/design-system.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/design-system.md)  
> **Reference Pages:** `shared/components/settings`, `features/portfolio-analytics` (`ui-tabs` underline pattern), `features/notifications` — zero new colours, fonts, or UI libraries.

---

## 1. Component Responsibilities & API Data Flow (Mermaid)

```mermaid
flowchart TD
    Route["/settings\n(authGuard + blockDemoGuard)"] --> Page["SettingsComponent\n(3-tab ui-tabs container)"]

    Page -->|"getUserEmail, isDemo, logOut,\nchangePassword, getPrivacyNotice"| Auth["AuthService"]
    Page -->|"clearAllRecords(email)"| Txn["TransactionService"]
    Page -->|"getGoogleSheetUrl / saveGoogleSheetUrl"| Live["LivePriceService"]
    Page -->|"GET /api/v1/public/settings/time-zone"| PrivSvc["PrivacySettingsService"]

    Page -->|"Tab 2: [timeZone]"| PrivPanel["PrivacyRightsPanelComponent"]
    PrivPanel -->|"GET /api/v1/public/privacy/rights\n+ /privacy link"| Auth
    PrivPanel -->|"GET /api/v1/me/privacy/breach-notices\nGET & POST /api/v1/me/privacy/grievances"| PrivSvc

    Page -->|"Tab 3: [email], [timeZone]"| ErasurePanel["AccountErasurePanelComponent"]
    ErasurePanel -->|"POST /api/v1/me/privacy/erasure\n(202 Accepted -> Receipt)"| PrivSvc
    ErasurePanel -->|"Danger ConfirmDialog"| Confirm["ConfirmDialogService"]
    ErasurePanel -->|"Explicit Sign-Out:\nclearSessionAfterPasswordChange()"| Auth
```

---

## 2. Account Erasure State-Flow Diagram (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> Idle: Danger Zone tab opened\n("Request Account Erasure" disabled)
    Idle --> TypedMatch: User types exact signed-in email\n(case-insensitive trimmed match)
    TypedMatch --> Idle: User edits/clears input (mismatch)
    TypedMatch --> ConfirmDialog: Clicks "Request Account Erasure"\nConfirmDialogService (tone: danger)
    ConfirmDialog --> TypedMatch: User clicks Cancel
    ConfirmDialog --> Submitting: User confirms irreversible lock\nPOST /api/v1/me/privacy/erasure
    Submitting --> ErrorPreserved: HTTP 4xx/5xx (RFC 9457 error shown)\nLocal session remains 100% intact
    ErrorPreserved --> ConfirmDialog: User retries after reviewing error
    Submitting --> ReceiptReady: 202 Accepted -> Account locked on backend\nUI displays AccountErasureReceipt\n(email, requestedAt, erasedFrom, contact)
    ReceiptReady --> ReceiptReady: Clicks "Copy Receipt"\n(Clipboard copy + "Copied" feedback)
    ReceiptReady --> SignedOut: Clicks "I have saved my receipt — Sign out"\nclearSessionAfterPasswordChange() -> /home
    SignedOut --> [*]
```

---

## 3. Low-Fidelity Wireframes (All 3 Tabs)

### 3.1 Header & `ui-tabs` Bar (`/settings`)

```text
+---------------------------------------------------------------------------------+
| HEADER STRIP (bg-gradient-to-br from-surface-alt via-background to-background)  |
|   [Settings] SETTINGS                                                           |
|   Account settings                                                              |
|   Manage your account, DPDP privacy rights, grievances, and portfolio data.     |
+---------------------------------------------------------------------------------+
| TABS (ui-tabs · variant="underline" · ariaLabel="Account settings sections")    |
|   [ Account & Preferences ]   [ Privacy & DPDP Rights ]   [ Danger Zone ]   (1) |
+---------------------------------------------------------------------------------+
```

---

### 3.2 Tab 1 — Account & Preferences (`activeTab === 'account'`)

```text
+---------------------------------------------------------------------------------+
| [User] Account (app-expansion-panel, expanded)                                  |
|   [Mail] Email: investor@wealthlens.com                         [ Sign out ]    |
+---------------------------------------------------------------------------------+
| [Globe] Business Time Zone (app-expansion-panel, expanded)                  (2) |
|   Server display zone: Asia/Kolkata  [Badge: Read-only]                         |
|   "Trade timestamps, breach notices, and DPDP receipts are shown in this zone." |
+---------------------------------------------------------------------------------+
| [Lock] Change Password (app-expansion-panel, expanded)                          |
|   Current password [ui-input]   New password [ui-input]    [ Update password ]  |
+---------------------------------------------------------------------------------+
| [TrendingUp] Live Prices (app-expansion-panel, expanded)                        |
|   Published Google Sheet CSV URL [ui-input]                     [ Save URL ]    |
+---------------------------------------------------------------------------------+
```

**Callout 2:** Fetches `GET /api/v1/public/settings/time-zone` once on init (shared down to Tab 2 & Tab 3 for UTC formatting). Loading shows muted `"Loading..."`; error falls back to `"Asia/Kolkata (default)"` without blocking other panels.

---

### 3.3 Tab 2 — Privacy & DPDP Rights (`PrivacyRightsPanelComponent`)

```text
+---------------------------------------------------------------------------------+
| [Shield] Privacy Notice & Rights (app-expansion-panel, expanded)            (3) |
|   Version: <notice.version> · Data Protection Contact: <notice.contact>         |
|   Summary of rights (access, correction, grievance redressal, erasure)          |
|   [ Open full Privacy Notice (/privacy) ↗ ]                                     |
|   (Loading: status text · Error: inline role="alert" + [ Retry ])               |
+---------------------------------------------------------------------------------+
| [AlertTriangle] Personal Data Breach Notices (GET .../breach-notices)       (4) |
|   [Loading]: Spinner + "Checking breach notices..."                             |
|   [Error]:   role="alert" (RFC 9457 detail) + [ Retry ]                         |
|   [Empty]:   ui-empty-state (icon="shield", "No personal data breach notices")  |
|   [Populated — card per UserBreachNotice]:                                      |
|     +-------------------------------------------------------------------------+ |
|     | [Badge: DPDP Breach Notice]    Posted: 01 Dec 2026, 04:00 PM IST        | |
|     | What happened:    <text.description>                                    | |
|     | Consequences:     <text.consequences>                                   | |
|     | Mitigation:       <text.mitigation>                                     | |
|     | Safety measures:  <text.safetyMeasures>                                 | |
|     | Contact:          <contact>                                             | |
|     +-------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------+
| [FileText] Grievance Redressal — DPDP s.13 (GET & POST .../grievances)      (5) |
|   Raise a Grievance (<form> with <label for="grievance-text">):                 |
|     [ <textarea id="grievance-text" rows="3" placeholder="..."> ]               |
|     [Validation error (role="alert") if blank]                                   |
|     [ Submit Grievance (primary, loading spinner) ]                             |
|                                                                                 |
|   Your Grievances:                                                              |
|   [Loading / Error + Retry / Empty: ui-empty-state "No grievances raised yet"]  |
|   [Populated — card per GrievanceReceipt]:                                      |
|     +-------------------------------------------------------------------------+ |
|     | ID: <id>    [Badge: Answered (accent) | Pending response (warning)]     | |
|     | "<text>"                                                                | |
|     | Received: <receivedAt IST> · Respond by: <respondBy IST> · Contact: ... | |
|     | [If answer]: Response (<answeredAt IST>): "<answer.text>"               | |
|     +-------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------+
```

---

### 3.4 Tab 3 — Danger Zone (`activeTab === 'danger'`)

```text
+---------------------------------------------------------------------------------+
| [AlertTriangle] Reset Portfolio Data (border-danger/30 bg-danger/5)         (6) |
|   "Deletes all your transactions and holdings. Your account stays."             |
|                                                              [ Reset data ]     |
+---------------------------------------------------------------------------------+
| [AlertTriangle] Request Full Account Erasure (AccountErasurePanelComponent) (7) |
|   [STATE A — Pre-Submit]:                                                       |
|     Warning: "Immediately locks your account (you cannot sign in again).        |
|     Permanent deletion runs after the 1-year DPDP retention hold (Rules r.8(3)).|
|     This cannot be undone."                                                     |
|     <label for="erasure-confirm-email">Type <email> to confirm</label>          |
|     [ <input id="erasure-confirm-email" type="email" autocomplete="off"> ]      |
|     [Inline role="alert" if POST fails — session preserved!]                    |
|     [ Request Account Erasure (danger, disabled until email matches) ]          |
|                                                                                 |
|   [STATE B — 202 Accepted Receipt Captured]:                                    |
|     +-------------------------------------------------------------------------+ |
|     | [CheckCircle2] Account Erasure Requested — Save Your Receipt            | |
|     | Email:        <receipt.email>                                           | |
|     | Requested at: <receipt.requestedAt IST>                                 | |
|     | Erased from:  <receipt.erasedFrom IST> (1-year DPDP hold)               | |
|     | Contact:      <receipt.contact>                                         | |
|     |                                                                         | |
|     | [ Copy Receipt (secondary) ]  [ I have saved my receipt — Sign out ]    | |
|     +-------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------+
```

---

## 4. Responsive & Accessibility Matrix

| Breakpoint | Layout Behavior |
|---|---|
| Mobile (`375px`) | Single-column stacked cards; full-width primary/danger buttons (`w-full sm:w-auto`); horizontally scrollable `ui-tabs` bar. |
| Tablet (`768px`) | Two-column metadata grids inside receipts/cards; inline password form row (`md:flex-row`). |
| Desktop (`1440px`) | Max-width `1760px` container matching existing `/settings` and `/portfolio-analytics`. |

- **Keyboard & Screen Reader:**
  - `ui-tabs` supports arrow/Tab navigation with `ariaLabel="Account settings sections"`.
  - Every `<input>` and `<textarea>` has explicit `id` + `<label for="...">` (`current-password`, `new-password`, `sheet-url`, `grievance-text`, `erasure-confirm-email`).
  - All non-submit `<button>` elements include `type="button"`.
  - Error states use `role="alert"`; loading & copy-confirmation states use `role="status"` / `aria-live="polite"`.
  - Decorative Lucide icons carry `aria-hidden="true"`.

---

## 5. Design-System Audit (`docs/design-system.md`)

| Element | Token / Primitive Used | Notes |
|---|---|---|
| Header gradient | `from-surface-alt via-background to-background` | Fixes hard-coded `#0F0F0F` / `#121212` (`PS-3`) |
| Tabs | `ui-tabs` (`variant="underline"`) | Matches `/portfolio-analytics` |
| Panels & Cards | `app-expansion-panel`, `bg-surface-alt`, `border-border`, `border-divider` | Zero new tokens |
| Status Badges | `ui-badge` (`accent`, `warning`, `danger`, `info`, `neutral`) | Matches `design-system.md` |
| Alerts | `bg-danger/10 border-danger/30 text-danger`, `bg-warning/10 border-warning/30 text-warning`, `bg-accent/10 border-accent/30 text-accent` | Zero hard-coded hex |
| Confirmation Dialog | `ConfirmDialogService` (`tone: 'danger'`) | Reused existing service |
| Empty States | `ui-empty-state` (`size="sm"`) | Reused existing primitive |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 design covering 3-tab wireframes, Account Erasure state-flow diagram, API data flow, a11y/responsive matrix, and `docs/design-system.md` audit |

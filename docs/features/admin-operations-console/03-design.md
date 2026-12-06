# Phase 3 — Design: Admin Operations Console — Milestone 1 (`admin-operations-console`)

- **Feature slug:** `admin-operations-console` (Milestone 1 of 3; Milestones 2 `admin-dpdp-privacy` & 3 `admin-instruments-holdings` remain future dependent milestones)
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, `ConfirmDialogService`, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts`)
- **Modelled on existing pages:** `/calculators` & `/tax-filing` (header strip + `ui-tabs` `underline` + responsive 12-column `ui-card` grid + `FooterComponent`)

---

## 1. Admin Console Shell (`/admin` — `AdminConsoleComponent`)

```text
+----------------------------------------------------------------------------------+
| HEADER STRIP (border-b border-divider bg-background)                             |
|   [Shield] SUPER_USER OPERATIONS                      [ ui-badge tone="accent" ] |
|   Admin Operations Console                                                       |
|   Platform maintenance, background jobs, Gazette watch & charges administration  |
+----------------------------------------------------------------------------------+
| ui-tabs (variant="underline", ariaLabel="Admin operations sections")             |
|   [ *P&L Rebuild* ] [ Tax Jobs ] [ Gazette Watch ] [ Charges Admin ]             |
|   (Extensible: Milestone 2 adds DPDP Privacy; Milestone 3 adds Holdings/Instr.)  |
+----------------------------------------------------------------------------------+
| ACTIVE TAB CONTENT (max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8)                 |
+----------------------------------------------------------------------------------+
```

---

## 2. Low-Fidelity Wireframes (All 4 Milestone 1 Tabs)

### 2.1 Tab 1 — P&L Rebuild (`POST /api/v1/admin/portfolio/users/{email}/profit-and-loss/by-holder`)
```text
+--------------------------------------+  +--------------------------------------+
| INPUTS (lg:col-span-5)               |  | REBUILD RESULT (lg:col-span-7)       |
| Target User Email*:                  |  | role="status" aria-live="polite"     |
|   [ investor@example.com           ] |  | Status: [ DRY RUN ] / [ WRITTEN ]    |
| Info callout: "Always run a Dry Run  |  | Legacy Rows:   14 | Rebuilt Rows: 18 |
| first to inspect paisa differences." |  | Differences (0): [ None — exact ]    |
| [ Run Dry Run ]  [ Live Rebuild ! ]  |  |   (or bulleted list of year diffs)   |
| (Live Rebuild -> ConfirmDialog danger|  | (Empty state before first run;       |
|  requiring explicit confirm click)   |  |  role="alert" on validation/RFC 9457) |
+--------------------------------------+  +--------------------------------------+
```

### 2.2 Tab 2 — Tax Jobs (`POST /api/v1/admin/tax/jobs/{name}/run`)
```text
+--------------------------------------+  +--------------------------------------+
| JOB RUNNER (lg:col-span-5)           |  | EXECUTION RECEIPT (lg:col-span-7)    |
| Select Tax Job*:                     |  | role="status" aria-live="polite"     |
|   [ account-erasure | auto-archive | |  | Job:    staleness-sweep              |
|     gazette-watch | log-retention |  |  | Result: [ Executed (ran: true) ]     |
|     parse-documents | retention-purge|  |   OR    [ Lease Held (ran: false) ]  |
|     staleness-sweep v ]              |  | Warning note for gazette-watch flag  |
| [ Run Selected Job ]                 |  | (Empty state before first run;       |
| (Opens ConfirmDialog naming the job; |  |  role="alert" on RFC 9457 error)     |
|  button disabled while in-flight)    |  |                                      |
+--------------------------------------+  +--------------------------------------+
```

### 2.3 Tab 3 — Gazette Watch (`GET /gazette-leads`, `PUT /gazette-cursor`)
```text
+----------------------------------------------------------------------------------+
| SEED GAZETTE CURSOR (ui-card, compact horizontal form)                           |
|   Year*: [ 2026 ]   Last Number*: [ 120 ]   [ Seed Cursor ]                      |
|   role="status": "Cursor updated to 2026 #120 by admin@wealthlens.com at ..."    |
+----------------------------------------------------------------------------------+
| GAZETTE LEADS TABLE (ui-card, overflow-x-auto)              [ Refresh ]          |
|   Year | # | Page | Matched Terms | Affected | Found At | Link                   |
|   2026 | 121 | 4  | [ LTCG ]      | [ ITR2 ] | 2026-... | [ Open PDF -> ] (new)  |
|   (Empty state / Loading / role="alert" + inline Retry button)                   |
|   Pagination: Showing page X of Y (total N)           [ Previous ]   [ Next ]    |
+----------------------------------------------------------------------------------+
```

### 2.4 Tab 4 — Charges Admin (Drift, `applyShipped`, User Charges Inspector & Deep Link)
```text
+----------------------------------------------------------------------------------+
| HEADER BAR: Charges Administration     [ Open Full Schedule & AMC Admin -> ]     |
|                                          (routerLink="/broker-charges")          |
+----------------------------------------------------------------------------------+
| RATE CARD DRIFT (GET /charge-schedules/drift)               [ Refresh Drift ]    |
|   Schedule Code | Shipped File | Differing Fields | Action                       |
|   ZERODHA_EQ    | zerodha.json | [ sttRate ]      | [ Apply Shipped ! ] (Danger) |
|   (Apply Shipped -> ConfirmDialog danger; updates row with cleared drift result) |
+----------------------------------------------------------------------------------+
| USER CHARGES INSPECTOR (GET /user-charges/users/{email}/{reconciliation|gaps|tx})|
|   Target Email*: [ investor@example.com ]   Tx ID (optional): [ tx-123 ]         |
|   [ Load Reconciliation ]  [ Load Gaps ]  [ Lookup Contract Note ]               |
|   Result Panel (role="status"):                                                  |
|     - Reconciliation summary (matched/unmatched/total diff)                      |
|     - Gaps table (stock, date, broker, status)                                   |
|     - Contract note breakdown (brokerage, STT, stamp duty, GST, total)           |
+----------------------------------------------------------------------------------+
```

---

## 3. Security, Navigation & Route Protection Flow

```mermaid
flowchart LR
  Nav["Request /admin"] --> G1{"authGuard\nValid JWT?"}
  G1 -- No --> SignIn["Redirect /home + Sign-In modal\n(returnUrl=/admin)"]
  G1 -- Yes --> G2{"blockDemoGuard\nisDemo()?"}
  G2 -- Yes --> DemoOut["Redirect /portfolio-analytics\n(0 admin API calls)"]
  G2 -- No --> G3{"superUserGuard\nhasRole(SUPER_USER)?"}
  G3 -- No --> Forbidden["Notify 'Access Restricted'\nRedirect /portfolio-analytics"]
  G3 -- Yes --> Admin["Load lazy /admin\nAdminConsoleComponent"]
```

- **Navigation visibility (`HeaderComponent`):** `visibleNavItems` appends `{ id: 'admin', label: 'Admin', route: 'admin' }` **only when `isSuperUser() && !isDemo()`**. For `Guest`, `Demo`, and `USER`, the link is completely absent from both desktop and mobile DOMs.

---

## 4. Design-System Audit (`@theme` Tokens, Icons & Primitives)

- **Allowed `@theme` Tokens (zero hard-coded colors):** `bg-background`, `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent`, `bg-accent/10`, `border-accent/40`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`src/app/core/icons/lucide-icons.ts`):** `Shield`, `Database`, `PlayCircle`, `Globe`, `CreditCard`, `AlertTriangle`, `CheckCircle2`, `RotateCw`, `ArrowRight`, `Search`, `Info`, `Clock`, `FileText`. (Zero new icons needed.)
- **Reused Primitives & Services:** `ui-tabs`, `ui-card`, `ui-button`, `ui-badge`, `ui-empty-state`, `ConfirmDialogService`, `FooterComponent`, `BrokerChargesService`, `extractErrorMessage`.

---

## 5. Responsive, Accessibility & Error/Safeguard Specifications

- **Responsive:** Mobile (`< 768px`) single-column stacked cards + horizontal-scroll tables (`overflow-x-auto`); Desktop (`>= 1024px`) 12-column split (`lg:col-span-5` inputs + `lg:col-span-7` result).
- **Accessibility:**
  - Every `<input>` and `<select>` has explicit `id` + paired `<label for>`; every `<th>` has `scope="col"`; every non-submit button has `type="button"`.
  - Validation & RFC 9457 `ProblemDetail` errors render inside `role="alert"`; operation receipts & summaries render inside `role="status" aria-live="polite"`.
  - All external Gazette PDF links include `target="_blank" rel="noopener noreferrer"` and accessible new-tab label.
  - `ConfirmDialogService` traps focus and requires explicit confirmation for destructive operations (`Live Rebuild`, `Run Tax Job`, `Apply Shipped`).
- **Duplicate/Destructive Safeguards & Safe Retries:**
  - Action buttons bind `[loading]` and `[disabled]` while an HTTP call is in-flight to prevent accidental double-submission.
  - Read-only queries (`GET /gazette-leads`, `GET /charge-schedules/drift`) expose an inline **Retry** button on failure; mutating actions (`POST`/`PUT`) never auto-retry.

---

## 6. Design-Level Regression Scenarios for Approved URL Fixes (`Q2`)

1. **`BrokerChargesService.getAdminUserChargeReconciliation(email)`:**
   - Assert exact URL: `GET ${apiUrl}/api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/reconciliation` (including `/users/` segment) and zero Demo mock fallback.
2. **`CorporateActionService.performSingleCorporateAction(idOrAction)`:**
   - Assert exact URL: `PUT ${baseUrl}/api/v1/admin/corporate-actions/${encodeURIComponent(id)}/perform` with `null` body and `{ responseType: 'text' }`.
   - Assert backwards compatibility when invoked with a `CorporateActionDto` object (`CorporateActionListComponent:434`) as well as with a raw `id: string`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design for Milestone 1 (`admin-operations-console`): `/admin` shell, 4 tab wireframes, Mermaid security flow, token/icon audit, a11y/responsive specs, and URL-fix regression scenarios. |

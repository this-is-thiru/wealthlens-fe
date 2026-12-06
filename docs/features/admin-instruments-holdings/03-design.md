# Phase 3 — Design: Admin Operations Console — Milestone 3: Holdings & Instruments Admin (`admin-instruments-holdings`)

- **Feature slug:** `admin-instruments-holdings` (Milestone 3 of 3 — final `@AdminApi` `SUPER_USER` Console milestone)
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, `ConfirmDialogService`, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts`)
- **Modelled on existing page:** Milestone 1 & 2 `/admin` (`AdminConsoleComponent` + `AdminPrivacyPanelComponent`)

---

## 1. Admin Console Integration (6th Tab — `Holdings & Instruments`)

```text
+----------------------------------------------------------------------------------+
| /admin (canActivate: [authGuard, blockDemoGuard, superUserGuard])                |
| ui-tabs (variant="underline", ariaLabel="Admin operations sections")             |
| [P&L Rebuild][Tax Jobs][Gazette Watch][Charges Admin][DPDP Privacy][*Holdings &  |
|                                                                     Instruments*]|
+----------------------------------------------------------------------------------+
| <app-admin-instruments-panel>                                                    |
|   ui-tabs (variant="segmented", ariaLabel="Holdings and instruments sections")   |
|   [ *User Holdings* ]   [ Aliases ]   [ Bond Facts ]   [ Fund Shares ]           |
+----------------------------------------------------------------------------------+
```

All 5 Milestone 1–2 tabs remain completely unchanged.

---

## 2. Low-Fidelity Wireframes (All 4 Sub-Views)

### 2.1 Sub-View 1 — User Holdings (`GET /users/{email}/stocks`, `GET /users/{email}/mutual-funds`)
```text
+----------------------------------------------------------------------------------+
| USER HOLDINGS LOOKUP (ui-card)                                                   |
|   Target User Email*: [ investor@example.com ]  [ Load Stocks ] [ Load MF ]      |
|   (role="alert" + inline Retry on error; empty state if 0 rows)                  |
|   Table (overflow-x-auto):                                                       |
|     Stock Code | Name | Broker | Exchange | Type | Quantity | Price (₹)          |
+----------------------------------------------------------------------------------+
```

### 2.2 Sub-View 2 — Instrument Aliases (`GET /instrument-aliases`, `POST /instrument-aliases`)
```text
+--------------------------------------+  +--------------------------------------+
| REGISTER ALIAS (lg:col-span-5)       |  | ALIAS REGISTRY (lg:col-span-7)       |
| Kind*: [ ISIN|SCRIP_CODE|BROKER_SYM] |  | Paginated Table (Refresh / Retry)    |
| Broker (disabled/null if ISIN)*:     |  | Kind | Broker | Value | Stock Code   |
|   [ ZERODHA | UPSTOX | FYERS | ... ] |  | ISIN | —      | INE.. | INFY         |
| Alias Value*: [ INE009A01021 ]       |  | Page X of Y      [ Prev ] [ Next ]   |
| Stock Code*:  [ INFY         ]       |  |                                      |
| [ Register Alias ] (ConfirmDialog)   |  |                                      |
| role="status": Created X / Skipped Y |  |                                      |
+--------------------------------------+  +--------------------------------------+
```

### 2.3 Sub-View 3 — Bond Facts (`GET /instrument-bond-facts`, `POST /instrument-bond-facts`)
```text
+--------------------------------------+  +--------------------------------------+
| REGISTER BOND FACTS (lg:col-span-5)  |  | BOND FACTS REGISTRY (lg:col-span-7)  |
| Stock Code*:    [ IN0020200070 ]     |  | Paginated Table (Refresh / Retry)    |
| [x] Listed on recognized exchange    |  | Stock Code | Listed | Market-Linked  |
| [ ] Market-linked debenture (MLD)    |  | Page X of Y      [ Prev ] [ Next ]   |
| [ Register Bond Facts ] (ConfirmDlg) |  |                                      |
| role="status": Created X / Skipped Y |  |                                      |
+--------------------------------------+  +--------------------------------------+
```

### 2.4 Sub-View 4 — Fund Shares (`GET /instrument-fund-shares`, `POST /instrument-fund-shares`)
```text
+--------------------------------------+  +--------------------------------------+
| REGISTER FUND SHARES (lg:col-span-5) |  | FUND SHARES REGISTRY (lg:col-span-7) |
| Stock Code*: [ PARAG_FLEXI ]         |  | Paginated Table (Refresh / Retry)    |
| Tax Year*:   [ 2025-2026   ]         |  | Code | Year | Eq | Debt | ETF | ...  |
|   Helper: "Consecutive YYYY-YYYY"    |  | (bps shown with % equivalent)        |
| 5 Basis-Point Inputs (0–10000, 0=none|  | Page X of Y      [ Prev ] [ Next ]   |
|   Listed Equity (bps)*:    [ 6500 ]  |  |                                      |
|   Debt & Money Mkt (bps)*: [ 2000 ]  |  |                                      |
|   ETF Units (bps)*:        [ 0    ]  |  |                                      |
|   ETF Equity (bps)*:       [ 0    ]  |  |                                      |
|   Debt Fund Units (bps)*:  [ 0    ]  |  |                                      |
| [ Register Fund Shares ] (ConfirmDlg)|  |                                      |
| role="status": Created X / Skipped Y |  |                                      |
+--------------------------------------+  +--------------------------------------+
```

---

## 3. Data Flow & Confirmation Safeguards

```mermaid
flowchart LR
  UI["AdminInstrumentsPanelComponent\n(4 segmented sub-tabs)"] --> Val["Validators\n(ISIN/broker, isValidFinancialYear,\nisValidBasisPoints)"]
  Val -- Invalid --> Alert["role='alert' inline error"]
  Val -- Valid --> Cfm["ConfirmDialogService\n(accent/danger confirm)"]
  Cfm -- Cancel --> Noop["0 HTTP calls"]
  Cfm -- Confirm --> Svc["AdminInstrumentsService\n(/api/v1/admin/portfolio/*)"]
  Svc --> Res["role='status': created[] / skipped[]\n+ refresh paginated registry"]
```

- **Duplicate-submit protection:** Every submit button binds `[loading]` and `[disabled]` while in-flight; mutating `POST` calls never auto-retry.
- **Read-only Retry:** Every `GET` view (`stocks`, `mutual-funds`, `instrument-aliases`, `instrument-bond-facts`, `instrument-fund-shares`) exposes an inline **Retry** button on RFC 9457 / network error.

---

## 4. Design-System Audit, Accessibility & Regression Coverage

- **Allowed `@theme` Tokens (zero hard-coded colors):** `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent`, `text-success`, `bg-success/10`, `border-success/40`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`lucide-icons.ts`):** `Layers`, `Briefcase`, `FileText`, `Database`, `RotateCw`, `AlertTriangle`, `CheckCircle2`, `Search` (zero new icons or dependencies).
- **Accessibility & Responsiveness:**
  - Every `<input>` and `<select>` has explicit `id` + paired `<label for>`; every `<th>` has `scope="col"`; every non-submit button has `type="button"`.
  - Validation & RFC 9457 errors announce inside `role="alert"`; registration `{ created, skipped }` receipts announce inside `role="status" aria-live="polite"`.
  - 12-col desktop split (`lg:col-span-5` + `lg:col-span-7`) stacks cleanly on mobile (`< 768px`) with `overflow-x-auto` tables.
- **Regression Coverage:** `admin-console.component.spec.ts` asserts all 6 tabs exist in order and Milestones 1–2 tabs remain intact under `[authGuard, blockDemoGuard, superUserGuard]`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 3 Design for Milestone 3 (`admin-instruments-holdings`): 6th `/admin` tab wireframes, 4 sub-views, Mermaid data flow, validation & confirmation UX, token/icon audit, and a11y/responsive specs. |

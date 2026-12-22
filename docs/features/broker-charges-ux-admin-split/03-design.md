# Phase 3 — Design: Broker Charges User Workflow & Admin Charges Portal

- **Feature slug:** `broker-charges-ux-admin-split`
- **Design System:** `docs/design-system.md` (no new colours, fonts, or libraries; reuse existing `@theme` tokens & `ui-*` primitives)
- **Modelled on:**
  - `/broker-charges` → existing `broker-charges` expansion-panel layout + `portfolio-analytics` KPI ribbon
  - `/admin/charges` → `AdminPrivacyPanelComponent` & `AdminInstrumentsPanelComponent` (`<ui-tabs>` + `<ui-card>` + `ConfirmDialogService`)

---

## 1. Screen Flow Diagram

```mermaid
flowchart LR
  subgraph UserApp["WealthLens User App (authGuard)"]
    BC["/broker-charges (User Only)"]
    BC --> SIM["Panel 1: Pre-Trade Fee Simulator"]
    BC --> LED["Panel 2: Charges Ledger & Gaps"]
    BC --> REC["Panel 3: My Charge Reconciliation"]
    BC --> DEM["Panel 4: Linked Demat Accounts"]
    BC --> REF["Panel 5: Broker Rate Cards & Catalogue (Read-Only)"]
    LED --> CN["Contract Note Modal"]
    REC --> CN
    DEM --> ADD["Link Demat Account Modal"]
    REF --> RULES["Schedule Rules Modal"]
  end

  subgraph AdminApp["WealthLens Admin Portal (superUserGuard)"]
    AC["/admin/charges (AdminChargesPanelComponent)"]
    AC --> T1["Tab 1: Rate Cards & Seeding"]
    AC --> T2["Tab 2: Drift Governance"]
    AC --> T3["Tab 3: AMC Billing"]
    AC --> T4["Tab 4: User Charges Inspector"]
    T1 --> PUB["Publish Schedule Modal"]
    T1 --> RET["Retire Schedule Modal"]
    T1 --> ARULES["Schedule Rules Modal"]
    T2 --> CONF["ConfirmDialogService"]
    T3 --> CONF
    T4 --> ACN["Contract Note View"]
  end
```

---

## 2. Wireframe 1 — `/broker-charges` (Strictly User-Only, Zero Admin Controls)

```text
+------------------------------------------------------------------------------+
| HEADER: "Broker charges & contract notes" (no Super User toggle anywhere)    |
+------------------------------------------------------------------------------+
| [KPI 1: Total Charges] [KPI 2: Broker/Exch] [KPI 3: Statutory] [KPI 4: Demat]|
+------------------------------------------------------------------------------+
| [v] 1. Pre-Trade Fee Simulator (expanded by default)                         |
|  Left (5 cols):                     | Right (7 cols):                        |
|   [BUY] [SELL]                      |  [Turnover][Charges][Net][Break-Even]  |
|   Broker (fixed) | Asset (4 types)  |  [Category Split Banner]               |
|   Segment (auto) | Exchange         |  [Resolution Banner if != RESOLVED]    |
|   Symbol (debounced) | Date         |  Itemized Contract Note Lines Table    |
|   Quantity | Price                  |   Schedule & Statutory Schedule codes  |
|   [v] Advanced (Holder, Plan, Lot)  |   Line | Category | Base/Rate | Amount |
|   [Recalculate Friction]            |                                        |
+------------------------------------------------------------------------------+
| [v] 2. Charges Ledger & Coverage Gaps (expanded by default)                  |
|   [!] Coverage Gaps Banner (X gaps) -> [View Gaps Only] quick button         |
|   Filters: [All][Equity][MF][Bonds][SGB] | [Gaps Only toggle]                |
|   Search input | [This FY][90d][Clear] | From [date] to [date] [Filter]      |
|   Table: Date | Txn ID | Stock | Event | Broker | Charges | Resolution | [Note]|
+------------------------------------------------------------------------------+
| [>] 3. My Charge Reconciliation (collapsed; lazy-loads on expand or click)   |
|   KPIs: Computed | Entered | Total Delta | Comparable | Unresolved | Missing |
|   Filter: [All] [Discrepancies] [Unresolved]   [Refresh]                     |
|   Table: Date | Txn ID | Stock | Computed | Entered | Delta | Note | [Note]  |
+------------------------------------------------------------------------------+
| [>] 4. Linked Demat Accounts (collapsed by default)   [+ Link Demat Account] |
|   Cards Grid (or ui-empty-state): BOID, Broker, Holder, Plan, Opened, AMC    |
+------------------------------------------------------------------------------+
| [>] 5. Broker Rate Cards & Fee Catalogue (Read-Only, collapsed by default)   |
|   Sub-tabs: [Rate Cards (with Broker selector + View Rules)] [Fee Catalogue] |
+------------------------------------------------------------------------------+
```

---

## 3. Wireframe 2 — `/admin/charges` (`AdminChargesPanelComponent`)

```text
+------------------------------------------------------------------------------+
| HEADER: "Broker Charges Administration" + [SUPER_USER] badge                 |
| TABS (<ui-tabs variant="underline">):                                        |
|  [Rate Cards & Seeding] [Drift Governance] [AMC Billing] [User Inspector]    |
+------------------------------------------------------------------------------+
| TAB 1 — Rate Cards & Seeding:                                                |
|  Card A: Reference Seeding -> [Seed Reference Pricing] -> Seed Report summary|
|  Card B: Broker Schedules -> Broker select [ZERODHA/UPSTOX/FYERS] [+ Publish]|
|    Sub-views: [Active/All Schedules] [Unverified (N)] [Fee Catalogue]        |
|    Actions per schedule: [Rules] [Retire/Close (opens date modal + confirm)] |
+------------------------------------------------------------------------------+
| TAB 2 — Drift Governance:                                                    |
|  Card A: Shipped Rate-Card Drift -> Table + [Apply Shipped] (confirm dialog) |
|  Card B: Shipped Instrument Profile Drift -> Table + [Apply Shipped] (confirm)|
+------------------------------------------------------------------------------+
| TAB 3 — AMC Periodic Billing:                                                |
|  Card A: Cycle Controls -> Frequency [Quarterly/Annual] | Billed Through Date|
|          [Preview Due]   [Impose AMC Charges (danger confirm dialog)]        |
|  Card B: Preview Due Accounts Table / Billed Accounts Receipt Table          |
+------------------------------------------------------------------------------+
| TAB 4 — User Charges Inspector:                                              |
|  Card A: Target Email + Transaction ID -> [Reconciliation] [Gaps] [Note]     |
|  Card B: Results:                                                            |
|   - Reconciliation: 4 KPIs + [All/Discrepancies/Unresolved] + Rows Table     |
|     (click any row -> inspect Contract Note)                                 |
|   - Gaps: Table (click any row -> inspect Contract Note)                     |
|   - Contract Note: Schedule + Statutory Schedule + Resolution + Lines Table  |
+------------------------------------------------------------------------------+
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created Phase 3 wireframes & screen flow diagrams for user and admin screens. |

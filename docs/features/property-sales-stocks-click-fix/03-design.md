# Phase 3 — Design: Property Sales, Portfolio Stocks & `(clicked)` Alignment

- **Feature slug:** `property-sales-stocks-click-fix`
- **Design system:** Strict reuse of tokens and primitives from `docs/design-system.md` (`bg-surface`, `bg-surface-alt`, `bg-background`, `border-border`, `border-divider`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-danger`, `text-warning`, `text-success`, `ui-button`, `ui-badge`, `ui-alert`, `ui-select`, `ui-empty-state`, `app-expansion-panel`). No new colours, fonts, or libraries.

---

## 1. Property Sales Panel — Grouped Conditional Form & Enriched Table

Modelled on existing `PropertySalesPanelComponent` + `upload-transactions` form cards.

### 1.1 Wireframe — Record Property Sale Form
```text
+------------------------------------------------------------------------------+
| [Home] Property Sales (Land & Building Capital Gains)       [Refresh][Record]|
+------------------------------------------------------------------------------+
| 1. PROPERTY                                                                  |
|  [Property Name *] [Acquisition Mode *] [Property Kind] [Account Holder]     |
|  (inline error)                         (plain English)  (Own / Holder)      |
+------------------------------------------------------------------------------+
| 2. PURCHASE / ACQUISITION                                                    |
|  [Acquired On *]                                                             |
|  -- If PURCHASE:                                                             |
|    [Purchase Cost (₹) *]                                                     |
|    Acquisition Expenses: [Stamp Duty][Registration][Brokerage][Legal Fee]    |
|  -- If GIFT / WILL / INHERITANCE / PARTITION / LIQUIDATION / DISSOLUTION:    |
|    +-[Previous Owner (Required)]------------------------------------------+  |
|    | [Prev. Acquired On *]  (o) Cost (₹)  ( ) FMV on Acquisition (₹)      |  |
|    | Prev. Acq. Expenses: [Stamp Duty][Registration][Brokerage][Legal Fee]|  |
|    | Prev. Improvements:  [Date][Cost ₹][Remove] ... [+ Add Improvement]  |  |
|    +----------------------------------------------------------------------+  |
+------------------------------------------------------------------------------+
| 3. SALE                                                                      |
|  [Sold / Transferred On *] [Sale Price (₹) *] [Stamp Duty Value (₹) *]       |
|  Transfer Expenses: [Stamp Duty][Registration][Brokerage][Legal Fee]         |
+------------------------------------------------------------------------------+
| 4. OPTIONAL DETAILS                                                          |
|  [Your Improvements]: [Date][Cost ₹][Remove] ... [+ Add Improvement]         |
|  [Taxed on Receipt (₹)]                                                      |
|  [ ] Include Pre-2001 Fair Market Valuation -> [Valued On*][FMV*][SDV opt]   |
|  [ ] Include Prior Sale Agreement           -> [Agreed On*][SDV*]            |
|      Payments: [Paid On*][Amount ₹*][Mode*][Remove] ... [+ Add Payment]      |
+------------------------------------------------------------------------------+
|                                                    [Cancel] [Record Sale]    |
+------------------------------------------------------------------------------+
```

### 1.2 Wireframe — Recorded Property Sales Table & Details Row
```text
+------------------------------------------------------------------------------+
| Property       | Mode / Kind    | Dates & Holding | Cost      | Sale / SDV   |
|                |                |                 | Expenses  | Improvements | Actions
+----------------+----------------+-----------------+-----------+--------------+--------+
| Whitefield     | Purchase       | 2019-06 -> 2025 | ₹25,00,000| ₹45,00,000   | [Info] |
| Plot           | Land / Bldg    | 6y 4m (2,340d)  | Exp ₹1.95L| 0 impr.      | [Del]  |
+------------------------------------------------------------------------------+
| (When [Details] expanded for row):                                           |
|  Acquisition Expenses · Transfer Expenses · Improvements · Previous Owner ·  |
|  Sale Agreement & Payments · Pre-2001 Valuation · Taxed on Receipt           |
+------------------------------------------------------------------------------+
```

---

## 2. Portfolio Stocks Panel — Totals, Export, Accurate Columns & Composite Row Keys

Modelled on existing `PortfolioStocksComponent` + `portfolio-analytics` summary strip.

### 2.1 Wireframe
```text
+------------------------------------------------------------------------------+
| [Briefcase] Portfolio Stocks                                     [Collapse]  |
+------------------------------------------------------------------------------+
| [Summary Strip]                                                              |
|  Holdings: 12    | Total Invested: ₹4,85,200.00 | Total Charges: ₹1,420.50   |
|                                                         [Export Excel (.xlsx)]|
+------------------------------------------------------------------------------+
| [Search stock, code, broker, holder, asset type...]                          |
| [Asset Type v] [Broker v] [From Date] [To Date] [Search] [Reset] [Refresh]   |
+------------------------------------------------------------------------------+
| > | Stock (Name/Code) | Broker | Holder | Type | Qty | Invested | Avg | Chg | % |
+---+-------------------+--------+--------+------+-----+----------+-----+-----+---+
| v | Infosys (INFY)    | ZERODHA| Own    | Eq.  |  10 | ₹15,000  |1500 | ₹42 |12%|
|   +------------------------------------------------------------------------+ |
|   | Transactions for Infosys (ZERODHA)   [All | BUY | SELL]                | |
|   | [BUY Stats] [SELL Stats] [Friction Costs]                              | |
|   | Type | Qty | Price | Total | Date | Broker | Charges                   | |
|   +------------------------------------------------------------------------+ |
+------------------------------------------------------------------------------+
```

### 2.2 Interaction & Request Flow (Mermaid)
```mermaid
flowchart LR
  Input["Search input / Filter change"] --> Debounce["debounceTime(250)"]
  Debounce --> Switch["switchMap (cancels in-flight)"]
  Switch -->|"Date range set"| DateApi["POST /stocks/search"]
  Switch -->|"Broker or AssetType set"| AssetApi["POST /assets/search"]
  Switch -->|"No server filters"| Cached["Loaded GET /stocks"]
  DateApi --> ZeroFilter["Filter quantity > 0"]
  AssetApi --> ZeroFilter
  Cached --> ZeroFilter
  ZeroFilter --> TextFilter["Client search across name/code/broker/holder/type"]
  TextFilter --> Table["Render table with composite rowKey"]
```

---

## 3. Shared `app-expansion-panel` Height Fix
Replace `[style.maxHeight]="isExpanded ? '3000px' : '0'"` with CSS Grid row transition:
`grid-template-rows: 1fr` (expanded) / `0fr` (collapsed), removing any vertical clipping limit on tall expanded tables or forms.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-17 | Initial design wireframes and interaction flow |

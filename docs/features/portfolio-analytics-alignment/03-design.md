# Phase 3 — Design: Portfolio Analytics Alignment

> **Design System Reference:** [docs/design-system.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/design-system.md)  
> **Reference Pages:** `features/portfolio-analytics`, `features/investments-tracking` (`HeldTradesTableComponent`, `PortfolioStocksComponent`) — zero new colours, fonts, or UI libraries.

---

## 1. Architecture, Data Flow & Demo Isolation (Mermaid)

```mermaid
flowchart TD
    Auth["AuthService\n(getUserEmail, isDemo)"] --> Page["PortfolioAnalyticsComponent\n(/portfolio-analytics)"]

    Page -->|"getAllHoldingsWithMeta()\nGET /api/v1/me/portfolio/stocks\n(+ X-Held-Trades header)"| TxnSvc["TransactionService"]
    Page -->|"getCurrentTransactions()\nPOST /api/v1/me/transactions/search"| TxnSvc

    Page -->|"All-time Summary, Allocation,\nPerformance Metrics"| ApiSvc["PortfolioAnalyticsApiService"]
    Page -->|"Export Holdings / Transactions (.xlsx)\nPOST /api/v1/me/portfolio/stocks/download"| ApiSvc

    Page --> Xirr["XirrCalculatorPanelComponent"]
    Xirr -->|"POST /api/v1/me/portfolio/analytics/xirr"| ApiSvc

    Page --> Recon["HoldingsReconciliationPanelComponent"]
    Recon -->|"POST /api/v1/me/portfolio/holdings/reconciliations\n(Read-Only Multipart)"| ApiSvc

    Page -->|"Date-filtered charts, Broker/Exchange,\nMonthly Activity, HHI, Client FIFO"| PureSvc["PortfolioAnalyticsService\n(Pure Stateless TS)"]

    ApiSvc -->|"isDemo() === true"| Demo["Deterministic Demo Fixtures\n(ui-sample-data-notice shown)"]
    ApiSvc -->|"isDemo() === false"| Backend["Backend API v1\n(JWT @MeApi — Real User Only)\nErrors -> Inline Error + Retry\n(NEVER silent mock fallback)"]
```

### Component Interaction & State Ownership
- **`PortfolioAnalyticsComponent` (Container):**
  - Owns `isDemo` (from `AuthService.isDemo()`), `loading`, `loadError` (real-user error + Retry), `heldTradesCount` (`X-Held-Trades`), `selectedPreset` / date range, `activeTab` (`'overview' | 'tax' | 'holdings' | 'reconcile'`), authoritative server `portfolioSummary` / `serverAssetAllocation` / `performanceMetrics`, loaded `apiHoldings` (stocks + MFs from single `/portfolio/stocks` call), and `portfolioTransactions`.
  - Passes `[holdings]="apiHoldings"`, `[isDemo]="isDemo"` to `XirrCalculatorPanelComponent`.
  - Passes `[accountHolderSuggestions]="knownAccountHolders"`, `[isDemo]="isDemo"` to `HoldingsReconciliationPanelComponent`.
  - All subscriptions bound with `takeUntilDestroyed(this.destroyRef)`.
- **Demo vs. Authenticated-User Isolation:**
  - `isDemo === true`: `TransactionService` and `PortfolioAnalyticsApiService` return deterministic demo data; `ui-sample-data-notice` displays; Export & Reconciliation show an informational notice ("Sign in with a personal account to export or reconcile holdings") without firing unauthorized HTTP calls.
  - `isDemo === false`: API failures set `loadError` (or per-panel error) with a **Retry** button. `mockPortfolioData()` / `mockApiHoldingsData()` are **never** invoked for real users.

---

## 2. Low-Fidelity Wireframes

### 2.1 Header Strip, Banners & Tabs (`/portfolio-analytics`)

```text
+---------------------------------------------------------------------------------+
| HEADER STRIP (bg-gradient-to-br from-surface-alt via-background to-background)  |
|   [BarChart3] PORTFOLIO ANALYTICS                    [Export Holdings v] (1)    |
|   Portfolio performance & insights  [Sample data*]   [Export Transactions]      |
|   (*shown ONLY when authService.isDemo() === true)                              |
+---------------------------------------------------------------------------------+
| STATUS BANNERS (conditional)                                                    |
|   (2) [If isDemo]        ui-sample-data-notice ("portfolio numbers")            |
|   (3) [If loadError]     bg-danger/10 border-danger/30 · Error msg · [ Retry ]  |
|   (4) [If heldTrades>0]  bg-warning/10 border-warning/30 · "N held trades..."   |
|                          -> Link to /investments-tracking                       |
+---------------------------------------------------------------------------------+
| CONTROL BAR                                                                     |
|   Period: [ All time v ]  [Custom From -> To (with sr-only labels)]  [Reset]    |
|   Source pill: [Server-calculated (All time)] OR [Client-filtered (30d)]    (5) |
|                                                                                 |
|   TABS (ui-tabs):                                                               |
|   [ Overview & Charts ]  [ Tax & Capital Gains ]  [ Current Holdings ]  [ Reconcile Holdings ]
+---------------------------------------------------------------------------------+
```

**Callouts:**
1. **Portfolio Export (`Q3-A`):** Two `ui-button` actions (`Export Holdings (.xlsx)` → `entityName: 'assets'`, `Export Transactions (.xlsx)` → `entityName: 'transactions'`). Shows spinner & disables during in-flight download; extracts filename from `Content-Disposition`; displays success/error toast (with retry on failure). Disabled in Demo mode.
2. **Demo Notice (`PA-1`):** Rendered exclusively when `authService.isDemo()` is true.
3. **Real-User Error State (`PA-1`):** Inline `role="alert"` banner with RFC 9457 error detail and **Retry** button; zero silent mock fallback.
4. **`X-Held-Trades` Warning (`PA-3`):** Surfaced from `getAllHoldingsWithMeta()` whenever `heldTradesCount > 0`.
5. **Source Indicator (`Q2`):** Clearly distinguishes authoritative all-time backend metrics from date-filtered client computations.

---

### 2.2 Tab 1 — Portfolio Overview, Performance Metrics & XIRR

```text
+---------------------------------------------------------------------------------+
| 5 PRIMARY KPI CARDS (grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5)  |
|  +--------------+ +--------------+ +--------------+ +--------------+ +--------+ |
|  | INVESTED     | | REALIZED P&L | | CURRENT VAL  | | HOLDINGS     | | CHARGES| |
|  | ₹X,XX,XXX.XX | | ₹XX,XXX.XX   | | —  (6)       | | 12           | | ₹X,XXX | |
|  | Server/Client| | Server/FIFO  | | Price unavail| | Open lots    | | Fees   | |
|  +--------------+ +--------------+ +--------------+ +--------------+ +--------+ |
+---------------------------------------------------------------------------------+
| SERVER PERFORMANCE METRICS CARD (GET .../analytics/performance-metrics)     (7) |
|   [Award] Trading Performance (All-time · Server-calculated)                    |
|   Closed Trades: 24  | Wins: 16 · Losses: 7 · Breakeven: 1 | Win/Loss: 2.29 (or —)|
|   Avg Win: ₹4,200    | Avg Loss: ₹1,850 | Avg Hold: 142d   | Turnover: 0.68x    |
|   Best Stock: INFY (Infosys Ltd · +24.5% / +₹18,200)                            |
|   Worst Stock: IDEA (Vodafone Idea · -18.2% / -₹4,100)                          |
+---------------------------------------------------------------------------------+
| XIRR CALCULATOR PANEL (XirrCalculatorPanelComponent)                        (8) |
|   [Percent] XIRR Return   [Badge: Realized-only XIRR]  [Badge: Converged]       |
|   Result: 14.82%   ·  Cash flows: 28  ·  As of: 06 Dec 2026                     |
|   [Info banner if backend message present]:                                     |
|     "Left out for want of a current price: INFY, HDFCBANK. Give currentPrices..."|
|   > Optional: Enter current prices to include open positions (collapsible)      |
|     | Stock (Code)   | Qty Held | Avg Buy | Current Price (₹) [input id/label] ||
|     | INFY           | 25       | ₹1,420  | [ 1580.00 ]                        ||
|     [ Calculate XIRR ]  [ Reset to Realized-only ]                              |
+---------------------------------------------------------------------------------+
| EXISTING CHARTS & RISK CARDS (HHI, Charges Leakage, Asset Allocation, Broker,   |
| Monthly Activity, Exchange, Top 5 Winners / Losers)                             |
|   - Asset Allocation uses GET .../analytics/asset-allocation for All-time       |
|   - HHI & Charges Leakage use @theme tokens (text-success/warning/danger)       |
+---------------------------------------------------------------------------------+
```

**Callouts:**
6. **Unavailable Valuation Safeguard (`Q2`):** Whenever `currentPortfolioValue`, `totalUnrealizedProfit`, or `overallReturnPercentage` is `null`, display `—` with `"Live price unavailable"` — **never** `₹0` or `0.00%`.
7. **Performance Metrics (`PA-2`):** Handles empty state (`totalTrades === 0`), `winLossRatio === null` (`—`), and resolves `stockName` from loaded holdings/transactions when backend returns `stockName: null`.
8. **XIRR Panel (`Q1`):**
   - Loads automatically with `{ currentPrices: [] }` and displays **`Realized-only XIRR`** (`includesOpenPositions === false`).
   - Only switches badge to **`Portfolio XIRR (includes open positions)`** when `response.includesOpenPositions === true`.
   - Validates optional price inputs (positive finite numbers, unique `stockCode`), displays `converged` status, backend `message` verbatim, and inline error + Retry if the `POST` fails.

---

### 2.3 Tab 2 — Tax & Capital Gains (`Q4`, `PA-6`)

```text
+---------------------------------------------------------------------------------+
| DISCLAIMER BANNER (bg-warning/10 border-warning/30 rounded-xl p-4)          (9) |
|   [AlertTriangle] Estimated (client FIFO)                                       |
|   "STCG/LTCG and tax liability below are client-side estimates using simplified |
|    12m/36m thresholds and flat 20% / 12.5% rates (no grandfathering or          |
|    corporate-action lot adjustments). Visit Tax Filing for authoritative tax."  |
+---------------------------------------------------------------------------------+
| EXISTING 4 KPI CARDS (Total Realized, STCG, LTCG, Est. Tax Liability)           |
| EXISTING BY-FY & BY-ASSET TABLES (all <th> updated with scope="col")            |
| EXISTING FIFO REALIZED GAINS MATCHING LOG (all <th> updated with scope="col")   |
+---------------------------------------------------------------------------------+
```

**Callout 9:** Preserves all existing Tax & Capital Gains functionality unchanged while adding the required **"Estimated (client FIFO)"** disclaimer and isolating the data binding so `BE-PA-01` can replace `computeCapitalGainsSummary` / `computeFifoRealizedGains` cleanly later.

---

### 2.4 Tab 3 — Current Holdings

- Uses single `getAllHoldingsWithMeta()` (`GET /api/v1/me/portfolio/stocks`, which already includes Stocks, Mutual Funds, ETFs, Bonds, Gold — **no** separate `/mutual-funds` call).
- Adds `Export Holdings (.xlsx)` action in the panel toolbar, `<label for="holdings-search" class="sr-only">` on the search input, and `scope="col"` on all 9 `<th>` headers.

---

### 2.5 Tab 4 — Reconcile Holdings (`HoldingsReconciliationPanelComponent`, `Q3-B`)

```text
+---------------------------------------------------------------------------------+
| READ-ONLY NOTICE (bg-blue-accent/10 border-blue-accent/30 rounded-xl p-4)   (10) |
|   [ShieldCheck] Read-only broker statement check                                |
|   "Compares your broker's holdings statement against WealthLens open lots by    |
|    quantity. Your portfolio is NEVER modified and the uploaded file is not saved."|
+---------------------------------------------------------------------------------+
| RECONCILIATION FORM (grid-cols-1 md:grid-cols-3 gap-4)                     (11) |
|   1. Broker* (<label for="recon-broker">)                                       |
|      [ Zerodha | Upstox | FYERS ]                                               |
|   2. Account Holder* (<label for="recon-holder">)                               |
|      [ Text input + <datalist> of existing holders from loaded holdings ]       |
|   3. Broker Holdings Statement* (<label for="recon-file">)                      |
|      [ File input (.xlsx, .xls, .csv · max 20 MB) ]                             |
|   [ Reconcile Holdings (primary) ]   [ Clear (secondary) ]                      |
+---------------------------------------------------------------------------------+
| RESULTS VIEW (when HoldingsReconciliation response received)               (12) |
|   Context Bar:                                                                  |
|     Broker: ZERODHA · Holder: Self · Statement Date: 2026-12-01                 |
|     Recorded Through: 2026-11-15  [Warning: App is behind statement date]       |
|     [If tradeDatesAfterStatement.length > 0]:                                   |
|       "App includes trades dated after statement: 2026-12-03, 2026-12-04"       |
|                                                                                 |
|   Status Filter Pills (clickable buttons with type="button"):                   |
|     [All (14)] [Equal (10)] [Qty Differs (2)] [Only at Broker (1)]              |
|     [Only in App (1)] [Unregistered ISIN (0)]                                   |
|                                                                                 |
|   Discrepancy Table (all <th> have scope="col"):                                |
|     | Instrument / ISIN | Status | Broker Qty | App Qty | Gap | Avg Prices | Row|
|     | INFY (INE009A...) | [Badge]| 25         | 20      | +5  | B:₹1410    | 4  |
|     |                   |        |            |         |     | A:₹1420    |    |
+---------------------------------------------------------------------------------+
```

**Callouts:**
10. **Strictly Read-Only:** Explicitly communicates zero mutations and zero file persistence.
11. **Validation:** Blocks submit if `accountHolder.trim()` is empty or no valid file (<= 20 MB, `.xlsx`/`.xls`/`.csv`) is selected; shows RFC 9457 error detail + Retry on `400`/`422`/`500`.
12. **Date-Gap & Status Fidelity:** Publishes `statementDate`, `recordedThrough`, and `tradeDatesAfterStatement` verbatim; shows broker vs. app `averagePrice` side-by-side without judging them (matching backend design).

---

## 3. Design-System & Accessibility Audit (`docs/design-system.md`)

| Current Defect (`PA-5`) | Replacement (Zero New Tokens / Libraries) |
|---|---|
| `from-[#0F0F0F] via-[#121212] to-background` | `from-surface-alt via-background to-background` |
| `from-purple-accent to-[#7C3AED]` / `to-[#A78BFA]` | `from-purple-accent to-blue-accent` / `bg-purple-accent` |
| Hard-coded hex strings `#22C55E`, `#FACC15`, `#EF4444`, `#B3B3B3` on HHI & Charges Leakage | Semantic Tailwind classes (`text-success`, `bg-success/10`, `border-success/30`, `text-warning`, `text-danger`, `text-text-muted`) |
| `<th>` missing `scope="col"` across 4 existing tables + new tables | Add `scope="col"` to every `<th>` (prevents SonarCloud `S5256`) |
| `<input>` missing `id` + `<label for="...">` (date range, holdings search, XIRR prices, reconciliation form) | Add explicit `id` and associated `<label for="...">` (`sr-only` where compact; prevents SonarCloud `S6853`) |
| Filter chip remove `<button>` missing `type="button"` | Add `type="button"` to all non-submit buttons |
| Legacy `*ngFor` on loading skeleton cards | Migrate to Angular 21 `@for (i of [1, 2, 3, 4]; track i)` |

---

## 4. Risks & Assumptions Recorded in Phase 3
- **Assumption:** Chart.js canvas API requires resolved hex color strings for dataset fills/borders; keeping the existing on-theme `PALETTE` constant strictly for Chart.js canvas datasets (while eliminating all hard-coded hex from HTML templates and badge styles) stays compliant with `docs/design-system.md`.
- **Risk:** `PortfolioAnalyticsComponent` is already 748 lines; extracting `PortfolioAnalyticsApiService`, `XirrCalculatorPanelComponent`, and `HoldingsReconciliationPanelComponent` keeps file sizes, testability, and SonarCloud duplication (`<= 3%`) clean.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 design covering Overview, XIRR, Tax disclaimer, Export, Read-Only Reconciliation, Mermaid architecture, and design-system/a11y audit |

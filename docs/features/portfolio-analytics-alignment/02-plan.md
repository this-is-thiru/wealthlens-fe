# Phase 2 — Planning: Portfolio Analytics Alignment

> **Approved Scope:** All 10 areas — Portfolio Summary & KPIs, Asset Allocation, Performance Metrics, XIRR (`Q1`), Client FIFO/STCG/LTCG with disclaimer (`Q4`), Demo vs. Real-User Isolation (`PA-1`), Portfolio Export (`Q3-A`), Holdings Reconciliation (`Q3-B`), Loading/Empty/Error/Retry/Success states, and Unit Testing (Rule 7 waiver `Q0`) / A11y / Design-System compliance (`PA-5`).  
> **Backend Source (Strictly Read-Only):** `this-is-thiru/wealthlens` (`master`) — verified against `ApiZones.java`.

---

## 1. Architecture & Codebase Scan Summary

### Existing App Conventions (Reused, Never Duplicated)
- **Routing:** `src/app/features/portfolio-analytics/portfolio-analytics.routes.ts` (lazy-loaded under `/portfolio-analytics`, protected by `authGuard`).
- **Services:**
  - `TransactionService` (`src/app/core/services/transaction.service.ts`) already exposes `getCurrentTransactions(email)` and `getAllHoldingsWithMeta(email)` (which calls `GET /api/v1/me/portfolio/stocks` and parses the `X-Held-Trades` header!).
  - `PortfolioAnalyticsService` (`src/app/features/portfolio-analytics/services/portfolio-analytics.service.ts`) holds pure, stateless client-side computations (52 existing unit tests). **Preserve** its pure methods for date-filtered charts, broker/exchange/monthly breakdowns, and transitional client FIFO (`Q4`).
  - **New feature-scoped API service:** `src/app/features/portfolio-analytics/services/portfolio-analytics-api.service.ts` (follows `service-structure` convention) — encapsulates the 6 newly integrated backend endpoints:
    1. `GET /api/v1/me/portfolio/analytics/portfolio-summary`
    2. `GET /api/v1/me/portfolio/analytics/asset-allocation`
    3. `GET /api/v1/me/portfolio/analytics/performance-metrics`
    4. `POST /api/v1/me/portfolio/analytics/xirr`
    5. `POST /api/v1/me/portfolio/stocks/download` (`responseType: 'blob'`, `observe: 'response'`)
    6. `POST /api/v1/me/portfolio/holdings/reconciliations` (`FormData`: `file`, `brokerName`, `accountHolder`)
  - **New typed models:** `src/app/features/portfolio-analytics/models/portfolio-analytics-api.models.ts` — exact TypeScript interfaces matching backend Java DTOs (`PortfolioSummaryResponse`, `AssetAllocationResponse`, `PerformanceMetricsResponse`, `StockPerformance`, `XirrRequest`, `XirrResponse`, `EntityExportRequest`, `HoldingsReconciliation`, `ReconciliationLine`, `BrokerHolding`, `ReconciliationAppSide`, `ReconciliationStatus`).
- **Modular UI Sub-Components (keeps `PortfolioAnalyticsComponent` focused & maintainable):**
  - `XirrCalculatorPanelComponent` (`src/app/features/portfolio-analytics/components/xirr-calculator-panel/`) — Realized-only XIRR default + optional per-holding current-price inputs + convergence/excluded-holdings banner.
  - `HoldingsReconciliationPanelComponent` (`src/app/features/portfolio-analytics/components/holdings-reconciliation-panel/`) — Read-only broker holdings statement upload (`ZERODHA`/`UPSTOX`/`FYERS`, `accountHolder` with suggestions from loaded holdings) + summary counters + status-filtered discrepancy table (`EQUAL`, `QUANTITY_DIFFERS`, `ONLY_AT_BROKER`, `ONLY_IN_APP`, `UNREGISTERED`) + date-gap context (`statementDate`, `recordedThrough`, `tradeDatesAfterStatement`).
- **Shared UI Primitives Reused:** `ui-card`, `ui-button`, `ui-badge`, `ui-empty-state`, `ui-tabs`, `ui-sample-data-notice`, `app-expansion-panel`, `appTooltip`, `app-footer`, `NotificationService`, `AuthService`.

---

## 2. Screen & Tab Inventory (`/portfolio-analytics`)

| Tab / Section | Entry Point | Backend Endpoints Used | Client Fallback / Notes |
|---|---|---|---|
| **Header Strip + Actions** | Top of `/portfolio-analytics` | `POST /api/v1/me/portfolio/stocks/download` (Export Holdings / Export Transactions `.xlsx`) | Export disabled in Demo mode with tooltip; real user gets loading spinner, blob download, and toast feedback |
| **Status Banners** | Below header | `X-Held-Trades` header from `GET /api/v1/me/portfolio/stocks` | Shows `ui-sample-data-notice` **only** when `authService.isDemo()`; shows inline error banner + Retry on real-user API failure (never mock data!); shows amber held-trades notice when `heldTradesCount > 0` |
| **Tab 1: Overview & Charts** | Default active tab | `GET .../analytics/portfolio-summary`, `GET .../analytics/asset-allocation`, `GET .../analytics/performance-metrics`, `POST .../analytics/xirr`, `POST /api/v1/me/transactions/search` | When `selectedPreset === 'all'`, KPIs + Asset Allocation + Performance Metrics come from authoritative backend APIs (with "Server-calculated" badge; null valuations rendered as `—` / `"Price unavailable"`, **never** `₹0`). When date filter is active, switches to client-filtered values with "Date-filtered (client)" badge. |
| **Tab 2: Tax & Capital Gains** | `activeTab === 'tax'` | `POST /api/v1/me/transactions/search` (transitional) | Retains existing client FIFO/STCG/LTCG tables + **prominent "Estimated (client FIFO)" disclaimer** noting `BE-PA-01` & `/tax-filing` |
| **Tab 3: Current Holdings** | `activeTab === 'holdings'` | `GET /api/v1/me/portfolio/stocks` (via `getAllHoldingsWithMeta()`) | Single call covers **all asset types including Mutual Funds** (no duplicate `/mutual-funds` call); includes Export Holdings button |
| **Tab 4: Reconcile Holdings** | `activeTab === 'reconcile'` | `POST /api/v1/me/portfolio/holdings/reconciliations` | Strictly **read-only** comparison (`@Transactional(readOnly = true)`); never mutates portfolio data |

---

## 3. Detailed Feature Specifications

### 3.1 Demo vs. Real-User Data Isolation (`PA-1`)
- Inject `AuthService`; replace `localStorage.getItem('userEmail')` with `this.authService.getUserEmail() ?? ''` and `this.isDemo = this.authService.isDemo()`.
- **Real user (`!isDemo`):**
  - Never call `mockPortfolioData()` or `mockApiHoldingsData()` on error.
  - Maintain explicit `loadError: string | null` (and per-panel error states for analytics/XIRR/export/reconcile) with a **Retry** button.
  - Delete dead `tempLoaded` and `mockTempData()` code.
- **Demo user (`isDemo`):**
  - `TransactionService` returns demo fixtures; `PortfolioAnalyticsApiService` returns deterministic demo responses for summary/allocation/performance/XIRR so demo users experience the full UI cleanly with `ui-sample-data-notice` displayed. Export & Reconciliation show clear "Available for signed-in accounts" notices in Demo mode.

### 3.2 Overview KPIs, Allocation & Performance Metrics (`PA-2`, `Q2`)
- **Null-value safeguard:** `currentPortfolioValue`, `totalUnrealizedProfit`, `overallReturnPercentage`, and `AssetAllocationResponse.currentValue` are nullable (`null` on current backend). Render `—` with subtitle `"Live price unavailable"` whenever `null` — **never** `₹0` or `0.00%`.
- **Performance Metrics card strip (from `GET .../analytics/performance-metrics`):**
  - Win / Loss / Breakeven counts, Win/Loss Ratio (`—` when `winLossRatio === null`, e.g., 0 losses), Avg Profit/Win, Avg Loss/Loss, Avg Holding Period (days), Portfolio Turnover, Best & Worst Performing Stock (resolve `stockName` from loaded holdings/transactions when backend returns `stockName: null`, falling back to `stockCode`).
- **Asset Allocation chart:** Uses `GET .../analytics/asset-allocation` when `selectedPreset === 'all'` (and client-filtered allocation when date filter is active).

### 3.3 XIRR Calculator Panel (`Q1`)
- Embedded cleanly inside Overview (collapsible or dedicated card).
- **On load:** Automatically requests `POST /api/v1/me/portfolio/analytics/xirr` with `{ currentPrices: [] }` and labels the result **`Realized-only XIRR`** (`includesOpenPositions === false`).
- **Optional open-position pricing:** Lists current open holdings (`stockCode`, `stockName`, `netHeld`, `avgPrice`) with optional numeric price inputs (`min="0.01"`, `step="any"`).
  - Client validation: ignore blank inputs; reject `<= 0` or `NaN`; guarantee unique `stockCode` entries.
  - Clicking **Calculate XIRR** posts `{ currentPrices }` and updates the display to **`Portfolio XIRR (includes open positions)`** only when `response.includesOpenPositions === true`.
- **Transparency:** Always renders `converged` badge (`Converged` / `Did not converge`), `cashFlowsCount`, `calculationDate`, and backend `message` verbatim (which names any unpriced open holdings excluded from the calculation). Never labels realized-only XIRR as total portfolio XIRR.

### 3.4 Portfolio Export (`Q3-A`)
- **UI Placement:** Export dropdown/buttons in the header or Holdings toolbar:
  - **Export Holdings (.xlsx)** → `POST /api/v1/me/portfolio/stocks/download` with `{ entityName: 'assets', emailAddresses: [], selectedColumns: [], queryFilters: [] }`.
  - **Export Transactions (.xlsx)** → `POST /api/v1/me/portfolio/stocks/download` with `{ entityName: 'transactions', emailAddresses: [], selectedColumns: [], queryFilters: [] }`.
- **Download handling:** Parse filename from `Content-Disposition` header (fallback `portfolio-export.xlsx` / `transactions-export.xlsx`), create temporary object URL, trigger anchor download, revoke object URL in `finally`.
- **States:** Per-action loading state (prevents double-submit), success toast (`NotificationService`), inline/toast RFC 9457 error message with retry option.

### 3.5 Holdings Reconciliation (`Q3-B`)
- **UI Placement:** Dedicated **Reconcile Holdings** tab (`activeTab === 'reconcile'`).
- **Explicit read-only banner:** Clearly informs the user *"Read-only check: compares your broker's holdings statement against WealthLens open lots. No trades or holdings are modified, and the uploaded file is not stored."*
- **Form inputs (all with `id` + `<label for="...">`):**
  1. **Broker** (`ZERODHA` | `UPSTOX` | `FYERS` — matching `HoldingsReconciliationService.read()`).
  2. **Account Holder** (required non-blank string; text input with `<datalist>` suggestions populated from distinct `accountHolder` values in loaded holdings).
  3. **Broker Holdings Statement File** (`.xlsx`, `.xls`, `.csv`; client-side check for non-empty file & max 20 MB).
- **Results view (`HoldingsReconciliation`):**
  - **Context header:** `brokerName`, `accountHolder`, `statementDate`, `recordedThrough` (or `"No trades recorded"`), and warning callout if `recordedThrough < statementDate` or `tradeDatesAfterStatement.length > 0` (listing those dates).
  - **Summary status pills (clickable filter):** Total, Matched (`EQUAL`), Quantity Differs (`QUANTITY_DIFFERS`), Only at Broker (`ONLY_AT_BROKER`), Only in App (`ONLY_IN_APP`), Unregistered ISIN (`UNREGISTERED`).
  - **Comparison table (`scope="col"` on all `<th>`):** Stock / Broker Name + ISIN, Status badge, Broker Qty, App Qty, Quantity Gap, Broker Avg Price (shown beside App Avg Price, never judged), App Last Trade, File Row #.
  - **States:** Idle form, uploading/reconciling spinner, result view with "Reconcile another file" reset, inline error banner (RFC 9457 `detail` / `400` validation message) with Retry.

### 3.6 Tax & Capital Gains Tab (`Q4`, `PA-6`)
- Preserve all existing client FIFO, STCG/LTCG, by-FY, by-AssetType, and FIFO Match Log tables.
- Add prominent **"Estimated (client FIFO)"** badge & info banner explaining:
  - Figures are client-side estimates pending server-side `BE-PA-01`.
  - Limitations: uses simplified 12m/36m holding thresholds and flat 20% / 12.5% rates without grandfathering or corporate-action lot adjustments; links users to `/tax-filing` for tax preparation.

### 3.7 Lifecycle, Design-System & Accessibility Hardening (`PA-3`, `PA-4`, `PA-5`)
- Use `DestroyRef` + `takeUntilDestroyed(this.destroyRef)` on all component subscriptions.
- Surface `X-Held-Trades` banner when `heldTradesCount > 0` (with router link to `/investments-tracking`).
- Replace all hard-coded hex colors in templates (`#0F0F0F`, `#121212`, `#7C3AED`, `#A78BFA`) and HHI/charges badges (`#22C55E`, `#FACC15`, `#EF4444`, `#B3B3B3`) with `@theme` Tailwind token classes (`from-surface-alt via-background`, `text-success`, `text-warning`, `text-danger`, `text-text-muted`). Keep Chart.js canvas hex palette isolated in a single constant (Chart.js canvas API requires resolved color strings).
- Add `scope="col"` to every `<th>`, `id` + `<label for="...">` (using `sr-only` where visually compact) to every `<input>`, `type="button"` to every non-submit `<button>`, and migrate legacy `*ngFor` skeleton loop to `@for`.

---

## 4. Mapping Every Requirement & Finding to Work Items

| Source | Work Item(s) |
|---|---|
| `PA-2` (4 backend analytics APIs), `Q3-A` (Export API), `Q3-B` (Reconciliation API) | `WI-1.1`, `WI-1.2` |
| `PA-1` (Demo vs. real user isolation, `AuthService`), `PA-3` (`X-Held-Trades`), `PA-4` (cleanup & types) | `WI-2.1` |
| `Q2` (Authoritative all-time KPIs, Allocation, Performance Metrics, null valuation safety) | `WI-2.2` |
| `Q1` (Realized-only XIRR + optional current-price inputs) | `WI-3.1` |
| `Q3-A` (Portfolio Export `.xlsx` download + states) | `WI-4.1` |
| `Q3-B` (Read-only Holdings Reconciliation tab + upload + discrepancy table) | `WI-4.2` |
| `Q4` / `PA-6` (Tax tab "Estimated (client FIFO)" disclaimer) & `PA-5` (tokens, `scope="col"`, labels, `@for`) | `WI-5.1` |
| `Q0` (Rule 7 unit-test waiver) + `verify` / `test:ci` / `build` + `04-implementation-notes.md` | `WI-6.1`, `WI-6.2` |

---

## 5. Out of Scope
- Backend changes or implementing `BE-PA-01`–`BE-PA-05` in `this-is-thiru/wealthlens`.
- Calling `GET /api/v1/me/portfolio/mutual-funds` separately (redundant with `/portfolio/stocks`).
- Mutating portfolio data from Holdings Reconciliation (backend is strictly read-only).
- Rewriting `/tax-filing` or `PortfolioAnalyticsService` pure FIFO math.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 plan incorporating `Q1`–`Q4`, `PA-1`–`PA-6`, Portfolio Export, Holdings Reconciliation, and verified `ApiZones` URLs (`/api/v1/me/portfolio/analytics/*`) |

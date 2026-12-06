# Phase 1 — Discovery: Portfolio Analytics Alignment

> **Backend Source (Strictly Read-Only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Frontend Audited:** `src/app/features/portfolio-analytics/` + `src/app/core/services/transaction.service.ts`  
> **Backend Requests Log:** [backend-requests.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/features/portfolio-analytics-alignment/backend-requests.md)

---

## 1. Plain-Language Feature Overview
Portfolio Analytics is the flagship post-login dashboard where an investor reviews how much they have invested, what they currently hold, how their trades have performed (win rate, best/worst stock, realized P&L, XIRR), how their portfolio is allocated across asset classes/brokers/exchanges, and how concentrated or fee-heavy their portfolio is.

- **Who can use it:** Any authenticated user (`@MeApi` / `ROLE_USER` or `ROLE_SUPER_USER`), plus Demo mode (`demo@wealthlens.com`).
- **Current architectural gap:** The backend already exposes 4 dedicated `/api/v1/me/portfolio/analytics/*` endpoints and server-computed `/api/v1/me/portfolio/profit-and-loss`, yet the frontend currently calls **none** of them — it fetches raw transactions + holdings and computes almost everything client-side in `PortfolioAnalyticsService`, silently falling back to mock data whenever an API call fails.

---

## 2. Backend Endpoint Inventory (`this-is-thiru/wealthlens` `master`)

| Method | Path | Controller | Auth | Used Today in `portfolio-analytics`? | Notes |
|---|---|---|---|---|---|
| `GET` | `/api/v1/me/portfolio/analytics/portfolio-summary` | `AnalyticsController` | `@MeApi` (JWT) | ❌ No | `totalInvested`, `totalRealizedProfit`, trade/holding counts; market-value fields are `null` |
| `GET` | `/api/v1/me/portfolio/analytics/asset-allocation` | `AnalyticsController` | `@MeApi` (JWT) | ❌ No | Invested value & `%` by `AssetType`; `currentValue` is `null` |
| `GET` | `/api/v1/me/portfolio/analytics/performance-metrics` | `AnalyticsController` | `@MeApi` (JWT) | ❌ No | Server `TradeOutcomeEntity` stats (win/loss, avg holding days, turnover, best/worst stock) |
| `POST` | `/api/v1/me/portfolio/analytics/xirr` | `AnalyticsController` | `@MeApi` (JWT) | ❌ No | Calculates XIRR from recorded cash flows + caller-supplied `currentPrices` |
| `GET` | `/api/v1/me/portfolio/stocks` | `PortfolioController` | `@MeApi` (JWT) | ✅ Yes (`getAllHoldings`) | **Includes ALL asset types (stocks, mutual funds, ETFs, bonds, gold)** + `X-Held-Trades` header |
| `GET` | `/api/v1/me/portfolio/mutual-funds` | `PortfolioController` | `@MeApi` (JWT) | ❌ No (redundant) | Subset of `/portfolio/stocks` filtered to `AssetType.MUTUAL_FUND` — calling both would duplicate MFs |
| `GET` | `/api/v1/me/portfolio/profit-and-loss?financialYear=` | `PortfolioController` | `@MeApi` (JWT) | ❌ No | Server-computed P&L by `AssetType` × `TradeSegment` + monthly/fortnightly + `heldTrades` (no STCG/LTCG split) |
| `POST` | `/api/v1/me/transactions/search` | `TransactionController` | `@MeApi` (JWT) | ✅ Yes (`getCurrentTransactions`) | Paginated recorded transactions used for date-filtered charts, broker/exchange/monthly activity, client FIFO |
| `POST` | `/api/v1/me/portfolio/stocks/download` | `EntityExportController` | `@MeApi` (JWT) | ❌ Out of scope | Portfolio Excel export — **recommend separate feature** |
| `POST` | `/api/v1/me/portfolio/holdings/reconciliations` | `HoldingsReconciliationController` | `@MeApi` (JWT) | ❌ Out of scope | Broker holdings CSV/Excel reconciliation — **recommend separate feature** |

---

## 3. Per-Endpoint Contracts (Backend `master`)

### 3.1 `GET /api/v1/me/portfolio/analytics/portfolio-summary`
- **Request:** None (caller resolved via `@CallerEmail` JWT claim).
- **Response (`PortfolioSummaryResponse`):**
  | Field | Type | Nullable | Backend Behavior |
  |---|---|---|---|
  | `totalInvested` | `number` | No | Sum of `price * quantity` across open `PortfolioRepository` lots |
  | `currentPortfolioValue` | `number` | **Always `null`** | Backend has no live market-price feed |
  | `totalRealizedProfit` | `number` | No | Sum of `FinancialReport.profit` across all `ProfitAndLossEntity` records |
  | `totalUnrealizedProfit` | `number` | **Always `null`** | No live market-price feed |
  | `overallReturnPercentage` | `number` | **Always `null`** | No live market-price feed |
  | `totalTrades` / `buyTrades` / `sellTrades` | `number` | No | Counts of recorded (non-`TEMPORARY`) transactions |
  | `holdingCount` | `number` | No | Count of `AssetEntity` rows with `quantity > 0` |
  | `lastUpdated` | `string` (ISO UTC `LocalDateTime`) | No | Server UTC timestamp |
- **Errors:** `401` unauthenticated, `500` unexpected server error (RFC 9457 Problem Details).

### 3.2 `GET /api/v1/me/portfolio/analytics/asset-allocation`
- **Request:** None.
- **Response (`AssetAllocationResponse[]`):**
  | Field | Type | Nullable | Notes |
  |---|---|---|---|
  | `assetType` | `AssetType` enum | No | `STOCK`, `MUTUAL_FUND`, `ETF`, `BOND`, `GOLD`, etc. |
  | `investedValue` | `number` | No | Sum of `price * quantity` for that `assetType` |
  | `currentValue` | `number` | **Always `null`** | No live market-price feed |
  | `percentage` | `number` | No | `(investedValue / totalInvested) * 100` (0 when total is 0) |

### 3.3 `GET /api/v1/me/portfolio/analytics/performance-metrics`
- **Request:** None.
- **Response (`PerformanceMetricsResponse`):**
  | Field | Type | Nullable | Notes |
  |---|---|---|---|
  | `totalTrades`, `winCount`, `lossCount`, `breakevenCount` | `number` | No | Derived from `TradeOutcomeEntity` (excludes `LAND_OR_BUILDING`) |
  | `averageProfitPerWin`, `averageLossPerLoss` | `number` | No | `0.0` when empty |
  | `winLossRatio` | `number` | **Yes (`null`)** | `wins / losses`; `null` when `losses == 0` (avoids misleading `0.0`) |
  | `averageHoldingPeriodDays` | `number` | No | Mean holding period of closed outcomes |
  | `portfolioTurnover` | `number` | No | `totalSellValue / totalBuyValue` (`0.0` if no buys) |
  | `bestPerformingStock` / `worstPerformingStock` | `StockPerformance` | **Yes (`null`)** | `{ stockCode, stockName: null, returnPercentage, absoluteReturn }` — **note `stockName` is always `null`** |

### 3.4 `POST /api/v1/me/portfolio/analytics/xirr`
- **Request (`XirrRequest`):**
  ```json
  { "currentPrices": [{ "stockCode": "INFY", "price": 1520.5 }] }
  ```
  - `currentPrices` may be empty (`[]`) to compute **realized-only XIRR** on closed positions.
  - Duplicate `stockCode` in `currentPrices` throws `IllegalArgumentException` (`400`).
- **Business Rules (`AnalyticsService.calculateXirr`):**
  - Open holdings (`quantity > 0`) **without** a supplied price are **excluded whole** (both their trades and current value) so they aren't miscounted as a 100% loss, and their codes are returned in `message` (`"Left out for want of a current price: ..."`).
  - `TEMPORARY` (held) trades are excluded from cash flows.
  - Requires `>= 2` cash flows; otherwise returns `converged: false` with `"Insufficient cash flows for XIRR calculation"`.
- **Response (`XirrResponse`):**
  `{ xirr, xirrPercentage, calculationDate, cashFlowsCount, converged, includesOpenPositions, message }`

### 3.5 `GET /api/v1/me/portfolio/stocks` vs. `/mutual-funds`
- `GET /api/v1/me/portfolio/stocks` calls `portfolioRepository.findByEmail(email)` and groups held lots (`quantity > 0`) by `(stockCode, brokerName, accountHolder)`, returning `AssetResponse[]` across **all `AssetType`s (including Mutual Funds)** plus the `X-Held-Trades` response header.
- `GET /api/v1/me/portfolio/mutual-funds` filters the same repository to `AssetType.MUTUAL_FUND`. **Do not call both** or mutual funds will be double-counted.

### 3.6 `GET /api/v1/me/portfolio/profit-and-loss?financialYear=YYYY-YY`
- Returns `ProfitAndLossResponse`: `financialYear`, `isProfit`, `realisedProfits` (`yearlyChargeSummary`, `gainsByAssetAndSegment[AssetType][TradeSegment]` with `purchaseAmount`, `sellAmount`, `profit`, `brokerage`, `miscCharges`, `monthlyReport`), `outSourcedRealisedProfits`, `unrealisedProfit`, `heldTrades`, `lastUpdatedTime`.
- **Does NOT return:** STCG vs. LTCG classification, per-lot FIFO match rows (`buyDate`, `sellDate`, `holdingPeriod`), or all-time multi-FY aggregation in a single request.

---

## 4. Data Flow & Client vs. Server Ownership Matrix

```mermaid
flowchart LR
  UI["PortfolioAnalyticsComponent"] -->|"All-time KPIs & Realized P&L"| S1["GET /api/v1/me/portfolio/analytics/portfolio-summary"]
  UI -->|"All-time Asset Allocation"| S2["GET /api/v1/me/portfolio/analytics/asset-allocation"]
  UI -->|"Win Rate / Best & Worst / Holding Days"| S3["GET /api/v1/me/portfolio/analytics/performance-metrics"]
  UI -->|"On-demand XIRR (realized or priced)"| S4["POST /api/v1/me/portfolio/analytics/xirr"]
  UI -->|"All Holdings (Stocks + MFs) + X-Held-Trades"| S5["GET /api/v1/me/portfolio/stocks"]
  UI -->|"Date-filtered Charts, Broker/Exchange, Client FIFO"| S6["POST /api/v1/me/transactions/search"]
```

| Capability | Recommended Owner Today | Why | Backend Ticket? |
|---|---|---|---|
| All-time Invested, Realized P&L, Trade/Holding counts | **Backend** (`/analytics/portfolio-summary`) | Authoritative server figures including corporate-action-adjusted `ProfitAndLossEntity` | `BE-PA-02` (date-range filter) |
| All-time Asset Allocation (open holdings) | **Backend** (`/analytics/asset-allocation`) | Matches backend holdings directly; client chart used when date filter is active | `BE-PA-02`, `BE-PA-04` |
| Performance Metrics (win/loss, avg holding days, turnover, best/worst) | **Backend** (`/analytics/performance-metrics`) | Server `TradeOutcomeEntity` is already computed and excludes property sales (`LAND_OR_BUILDING`) | `BE-PA-03` (`stockName` + Top-N) |
| XIRR Calculation | **Backend** (`/analytics/xirr`) | Server Newton-Raphson XIRR with open-position exclusion & convergence handling | `BE-PA-04` (auto market prices) |
| Open Holdings Table (Stocks + MFs + `X-Held-Trades`) | **Backend** (`/portfolio/stocks` via `getAllHoldingsWithMeta()`) | Already returns all asset types + held-trades header | None |
| Date-Filtered Charts (Broker, Exchange, Monthly Activity) | **Frontend** (`PortfolioAnalyticsService`) | No backend endpoint supports broker/exchange/monthly breakdowns or date-range analytics | `BE-PA-02`, `BE-PA-05` |
| HHI Concentration & Charges Leakage | **Frontend** (derived from holdings/summary) | Lightweight derived KPIs; optionally movable later | `BE-PA-05` |
| Capital Gains STCG/LTCG & FIFO Match Log | **Frontend (transitional)** with clear "Estimated" disclaimer | Backend `/profit-and-loss` lacks STCG/LTCG split & per-lot FIFO match rows; `tax-filing` owns authoritative tax | `BE-PA-01` |
| Portfolio Export & Holdings Reconciliation | **Deferred (separate features)** | Distinct workflows with file download/upload & reconciliation review UI | None (already exist on backend) |

---

## 5. Frontend Audit Findings (`src/app/features/portfolio-analytics/`)

| ID | Severity | Finding | Location |
|---|---|---|---|
| `PA-1` | **Critical** | **Silent mock-data fallback for real users:** `loadPortfolioTransactions()` and `loadApiHoldings()` catch any API error and silently render `mockPortfolioData()` / `mockApiHoldingsData()` instead of an inline error state with retry. Also reads `localStorage.getItem('userEmail')` directly instead of `AuthService`. | `portfolio-analytics.component.ts:208,232-256` |
| `PA-2` | **High** | **All 4 backend `/api/v1/me/portfolio/analytics/*` endpoints unused:** Portfolio Summary, Asset Allocation, Performance Metrics, and XIRR are completely unwired. | `portfolio-analytics.component.ts`, `portfolio-analytics.service.ts` |
| `PA-3` | **High** | **`X-Held-Trades` warning not surfaced:** Uses `getAllHoldings()` instead of `getAllHoldingsWithMeta()`, hiding when held corporate-action trades are excluded from holdings/analytics. | `portfolio-analytics.component.ts:242` |
| `PA-4` | **Medium** | **Missing subscription cleanup & dead code:** `ngOnInit` / `refresh()` subscriptions are not cleaned up on destroy (`takeUntilDestroyed`); unused `tempLoaded`, `mockTempData()`, and untyped `any[]` (`apiHoldings`, `taxGainsSummary`, `fifoGainsList`). | `portfolio-analytics.component.ts:88,124,170,681` |
| `PA-5` | **Medium** | **Design-system token & SonarCloud a11y defects:** Hard-coded hex (`#0F0F0F`, `#121212`, `#7C3AED`, `#A78BFA`, `#22C55E`, `#FACC15`, `#EF4444`), missing `scope="col"` on `<th>` across 4 tables, missing `id`/`<label>` on date/search inputs, missing `type="button"` on filter chip remove button, legacy `*ngFor` on skeletons. | `portfolio-analytics.component.html`, `.ts` |
| `PA-6` | **Medium** | **Tax estimate disclaimer & accuracy:** Hard-coded `20%` STCG / `12.5%` LTCG (> ₹1.25L) ignores asset-class tax rules, grandfathering, and corporate-action adjustments; needs clear "Illustrative estimate" label until `BE-PA-01` or `tax-filing` integration. | `portfolio-analytics.component.ts:518-531`, `.html:523-536` |

---

## 6. Risks & Open Questions for Phase 2 Decision

| # | Question / Decision Needed | Recommendation |
|---|---|---|
| `Q1` | **XIRR UX (`POST /api/v1/me/portfolio/analytics/xirr`):** Since backend has no live price feed, how should XIRR be presented? | Provide an interactive **XIRR panel** on Overview that: (a) defaults to **Realized-only XIRR** (`currentPrices: []`) on load, showing any excluded open holdings from `message`, and (b) lets the user optionally enter current prices for open holdings and click **Calculate XIRR** (validating no duplicate codes / positive prices). |
| `Q2` | **Overview KPIs when a date filter is active:** Backend `/analytics/*` endpoints are all-time only (no date-range params). | Use backend `/analytics/portfolio-summary`, `/asset-allocation`, and `/performance-metrics` when `selectedPreset === 'all'`, and switch smoothly to client-filtered `PortfolioAnalyticsService` values when a custom/preset date filter is active (with a subtle badge indicating "All-time server" vs "Date-filtered"). |
| `Q3` | **Portfolio Export & Holdings Reconciliation:** Confirm keeping both out of scope for this PR? | **Yes — keep separate** (`portfolio-export` / `holdings-reconciliation` as follow-up features) so this PR stays focused and low-risk. |
| `Q4` | **Tax & Capital Gains tab:** Keep client-side FIFO tab with an explicit "Estimated (client FIFO)" notice while `BE-PA-01` is pending with the backend developer? | **Yes** — avoids regressing existing Tax tab UI while transparently flagging that authoritative tax lives in `/tax-filing` and awaiting `BE-PA-01`. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 read-only discovery across backend `master` and frontend `portfolio-analytics` |

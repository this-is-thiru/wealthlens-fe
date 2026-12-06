# Backend Feature Requests — Portfolio Analytics Alignment

> **Purpose:** Structured, ready-to-implement backend ticket requests discovered during Phase 1 of `portfolio-analytics-alignment`. Maintained strictly in `wealthlens-fe` for handoff to the backend developer (`this-is-thiru/wealthlens`).  
> **Note:** None of these block the current frontend alignment PR — each ticket includes the current UI fallback and migration path.

---

## BE-PA-01 — Server-Side Capital Gains (STCG / LTCG) & FIFO Lot Breakdown API

- **1. Ticket ID & Title:** `BE-PA-01` — Add STCG/LTCG split and per-lot FIFO realized-gain breakdown endpoint for Portfolio Analytics
- **2. Problem Statement:** `GET /api/v1/me/portfolio/profit-and-loss?financialYear=` returns realized profits grouped by `AssetType × TradeSegment` for a single financial year, but does not classify gains into Short-Term (STCG) vs. Long-Term (LTCG), does not return matched buy/sell lot details, and cannot return a multi-FY summary in one call. As a result, the frontend currently re-implements FIFO matching and hard-coded Indian tax estimates (`20%` STCG / `12.5%` LTCG > ₹1.25L) in TypeScript, which cannot account for corporate actions, grandfathering, or asset-class holding-period rules accurately.
- **3. Current Frontend Implementation:** `PortfolioAnalyticsService.computeFifoRealizedGains()` and `computeCapitalGainsSummary()` (`src/app/features/portfolio-analytics/services/portfolio-analytics.service.ts`) sort raw transactions chronologically, match `SELL` lots against `BUY` lots via client FIFO, apply a simplistic 12-month (equity) / 36-month (debt) threshold, and estimate tax in `PortfolioAnalyticsComponent.stcgTaxEstimate` / `ltcgTaxEstimate`.
- **4. Proposed Backend Solution:** Expose a read-only analytics endpoint backed by `TradeOutcomeEntity` / tax-engine holding-period rules that returns multi-FY STCG/LTCG totals, breakdown by `AssetType`, and paginated FIFO lot match rows.
- **5. Suggested API Endpoint & Contract:**
  - `GET /api/v1/me/portfolio/analytics/capital-gains?financialYear=2025-26&page=0&size=50` (`financialYear` optional; omit for all-time)
  - **Response (`200 OK`):**
    ```json
    {
      "totalRealizedGain": 142500.50,
      "stcg": 42500.00,
      "ltcg": 100000.50,
      "totalSellValue": 980000.00,
      "totalCharges": 2410.25,
      "heldTrades": 0,
      "byFinancialYear": [
        { "financialYear": "2025-26", "sellCount": 14, "sellValue": 520000, "stcg": 22500, "ltcg": 60000, "totalGain": 82500 }
      ],
      "byAssetType": [
        { "assetType": "STOCK", "sellCount": 10, "sellValue": 400000, "stcg": 20000, "ltcg": 50000, "totalGain": 70000 }
      ],
      "lots": {
        "content": [
          {
            "stockCode": "INFY",
            "stockName": "Infosys Ltd",
            "assetType": "STOCK",
            "buyDate": "2023-04-10",
            "sellDate": "2025-05-12",
            "quantity": 25,
            "costBasis": 35000,
            "sellValue": 42500,
            "gain": 7500,
            "holdingDays": 763,
            "term": "LT",
            "financialYear": "2025-26"
          }
        ],
        "page": 0,
        "size": 50,
        "totalElements": 14,
        "totalPages": 1
      }
    }
    ```
- **6. Business Logic & Calculation Rules:**
  - Exclude `TEMPORARY` (held) trades and `LAND_OR_BUILDING` property sales (or tag separately); include `heldTrades` count so UI can warn when figures are incomplete.
  - Use backend corporate-action-adjusted cost basis and statutory Indian holding-period rules per `AssetType` (equity >= 12m, debt/gold/unlisted per Finance Act 2024 rules).
- **7. Priority:** **P0** (prevents financial/tax calculation drift between client and server).
- **8. Current UI Fallback & Migration Considerations:** UI continues using `PortfolioAnalyticsService` client FIFO on the Tax tab with an explicit "Estimated (client FIFO)" notice. Once `BE-PA-01` ships, UI swaps the Tax tab data source to `GET /api/v1/me/portfolio/analytics/capital-gains` and deletes client FIFO estimation code.
- **9. Acceptance Criteria:**
  - Returns `200` with empty arrays and `0` totals for users with no sells.
  - Matches `GET /api/v1/me/portfolio/profit-and-loss` total realized profit for the same `financialYear`.
  - Respects corporate actions (splits/bonuses/demergers) and excludes held trades (`heldTrades > 0` surfaced).

---

## BE-PA-02 — Optional Date-Range Filtering on `/api/v1/me/portfolio/analytics/*`

- **1. Ticket ID & Title:** `BE-PA-02` — Support optional `startDate` & `endDate` query parameters on `portfolio-summary`, `asset-allocation`, and `performance-metrics`
- **2. Problem Statement:** `GET /api/v1/me/portfolio/analytics/portfolio-summary`, `/asset-allocation`, and `/performance-metrics` currently only compute all-time values. When a user selects a period filter (`Last 7d`, `30d`, `90d`, `YTD`, or `Custom range`) in Portfolio Analytics, the frontend cannot query the backend for filtered metrics and must fall back to client-side recomputation from raw transactions.
- **3. Current Frontend Implementation:** `PortfolioAnalyticsComponent.applyFilters()` filters all fetched transactions in memory by `transactionDate` and recomputes KPIs and charts locally.
- **4. Proposed Backend Solution:** Add optional ISO-date query parameters `startDate` and `endDate` (`YYYY-MM-DD`) to all three `GET /api/v1/me/portfolio/analytics/*` endpoints.
- **5. Suggested API Endpoint & Contract:**
  - `GET /api/v1/me/portfolio/analytics/portfolio-summary?startDate=2025-04-01&endDate=2026-03-31`
  - `GET /api/v1/me/portfolio/analytics/asset-allocation?startDate=2025-04-01&endDate=2026-03-31`
  - `GET /api/v1/me/portfolio/analytics/performance-metrics?startDate=2025-04-01&endDate=2026-03-31`
  - Backward-compatible: omitting both params preserves existing all-time behavior. Return `400 Bad Request` (RFC 9457) if `startDate > endDate` or invalid ISO format.
- **6. Business Logic & Calculation Rules:**
  - Filter `TransactionEntity` by `transactionDate` inclusive (`[startDate, endDate]`) and `TradeOutcomeEntity` by sell/close date inclusive.
  - Keep `holdingCount` / open-holding basis clearly scoped (either as-of `endDate` or trades within window, documented in OpenAPI).
- **7. Priority:** **P1**
- **8. Current UI Fallback & Migration Considerations:** UI uses backend `/analytics/*` for `All time` and switches to client-side filtered computations when a date filter is active. Once `BE-PA-02` ships, UI passes `startDate`/`endDate` directly and removes dual-mode switching.
- **9. Acceptance Criteria:**
  - Omitting params yields identical results to current behavior.
  - Invalid date or `startDate > endDate` returns `400` RFC 9457 Problem Details.
  - Filtered totals match the subset of recorded trades/outcomes in `[startDate, endDate]`.

---

## BE-PA-03 — Populate `stockName` on `StockPerformance` & Add Top-N Movers

- **1. Ticket ID & Title:** `BE-PA-03` — Populate `stockName` in `PerformanceMetricsResponse` and expose top winners/losers list
- **2. Problem Statement:** In `AnalyticsService.toStockPerformance()` (`AnalyticsService.java:191`), `stockName` is hard-coded to `null` (`new StockPerformance(entry.getKey(), null, pct, entry.getValue())`). Additionally, `PerformanceMetricsResponse` only returns a single `bestPerformingStock` and `worstPerformingStock`, whereas the Overview UI displays Top 5 Winners and Top 5 Losers with sell counts.
- **3. Current Frontend Implementation:** `PortfolioAnalyticsService.computeTopMovers(rows, 5)` computes Top 5 Winners and Top 5 Losers client-side from FIFO realized gains and counts sells per `stockCode`.
- **4. Proposed Backend Solution:** Resolve `stockName` from holdings/instrument metadata in `toStockPerformance()`, and add `topWinners` & `topLosers` (top 5 each, including `sellCount`) to `PerformanceMetricsResponse`.
- **5. Suggested API Endpoint & Contract:**
  - Existing `GET /api/v1/me/portfolio/analytics/performance-metrics` (backward-compatible additive fields):
    ```json
    {
      "bestPerformingStock": { "stockCode": "INFY", "stockName": "Infosys Ltd", "returnPercentage": 24.5, "absoluteReturn": 18200.0, "sellCount": 3 },
      "worstPerformingStock": { "stockCode": "IDEA", "stockName": "Vodafone Idea", "returnPercentage": -18.2, "absoluteReturn": -4100.0, "sellCount": 1 },
      "topWinners": [ ... ],
      "topLosers": [ ... ]
    }
    ```
- **6. Business Logic & Calculation Rules:**
  - `topWinners`: up to 5 stocks with `absoluteReturn > 0`, sorted descending by `absoluteReturn`.
  - `topLosers`: up to 5 stocks with `absoluteReturn < 0`, sorted ascending (most negative first).
  - Exclude `LAND_OR_BUILDING` consistent with existing `getPerformanceMetrics()`.
- **7. Priority:** **P1**
- **8. Current UI Fallback & Migration Considerations:** UI resolves `stockName` by joining `stockCode` against loaded holdings/transactions (falling back to `stockCode`) and keeps client-computed Top 5 Movers until `topWinners`/`topLosers` are added.
- **9. Acceptance Criteria:**
  - `bestPerformingStock.stockName` and `worstPerformingStock.stockName` are populated whenever known.
  - `topWinners` only contains positive net-profit stocks; `topLosers` only contains negative net-profit stocks.

---

## BE-PA-04 — Market-Price Feed / Valuation Support for Summary, Allocation & XIRR

- **1. Ticket ID & Title:** `BE-PA-04` — Integrate cached/live market prices to populate `currentPortfolioValue`, `totalUnrealizedProfit`, `overallReturnPercentage`, `AssetAllocation.currentValue`, and auto-priced XIRR
- **2. Problem Statement:** `PortfolioSummaryResponse` always returns `null` for `currentPortfolioValue`, `totalUnrealizedProfit`, and `overallReturnPercentage`; `AssetAllocationResponse.currentValue` is always `null`; and `POST /api/v1/me/portfolio/analytics/xirr` excludes all open holdings unless the user manually supplies `currentPrices`.
- **3. Current Frontend Implementation:** Overview cannot display live current portfolio value or unrealized P&L; XIRR will require manual price entry for open positions.
- **4. Proposed Backend Solution:** Introduce a scheduled/cached EOD or live price provider (NSE/BSE/AMFI NAV) keyed by ISIN/`stockCode` so `AnalyticsService` can populate valuation fields and default `currentPrices` in `calculateXirr()` when the caller omits them (while still allowing caller overrides).
- **5. Suggested API Endpoint & Contract:**
  - Populate existing nullable fields on:
    - `GET /api/v1/me/portfolio/analytics/portfolio-summary` (`currentPortfolioValue`, `totalUnrealizedProfit`, `overallReturnPercentage`, plus optional `priceAsOf`)
    - `GET /api/v1/me/portfolio/analytics/asset-allocation` (`currentValue`)
    - `POST /api/v1/me/portfolio/analytics/xirr` (use cached market prices for open holdings not explicitly overridden in `request.currentPrices`; keep `message` only for truly unpriced instruments)
- **6. Business Logic & Calculation Rules:**
  - `totalUnrealizedProfit = currentPortfolioValue - totalInvested` (across priced open holdings).
  - Clearly handle partial pricing (e.g., unlisted stocks/bonds) without treating unpriced holdings as ₹0.
- **7. Priority:** **P2** (high user value, but requires external market-data integration).
- **8. Current UI Fallback & Migration Considerations:** UI gracefully hides/labels null valuation fields as "Market price unavailable" and offers manual current-price entry for XIRR. Once `BE-PA-04` populates these fields, UI renders them automatically with zero breaking changes.
- **9. Acceptance Criteria:**
  - Non-null `currentPortfolioValue`, `totalUnrealizedProfit`, and `overallReturnPercentage` for users holding priced NSE/BSE/MF instruments.
  - Calling `POST /api/v1/me/portfolio/analytics/xirr` with `{ "currentPrices": [] }` includes priced open holdings automatically (`includesOpenPositions: true`).

---

## BE-PA-05 — Server-Side Portfolio Breakdowns (Broker, Exchange, Monthly Activity, HHI & Charges Leakage)

- **1. Ticket ID & Title:** `BE-PA-05` — Add aggregated portfolio breakdowns endpoint (broker, exchange, monthly buy/sell activity, HHI concentration, and charges leakage)
- **2. Problem Statement:** To render the Overview charts (Broker Breakdown, Exchange Breakdown, Monthly Buy/Sell Activity) and risk cards (HHI Concentration, Charges Leakage), the frontend currently fetches **every single transaction page** (`fetchAllPages` via `POST /api/v1/me/transactions/search`) and aggregates them in the browser — which scales poorly for active traders with thousands of transactions.
- **3. Current Frontend Implementation:** `TransactionService.getCurrentTransactions()` paginates through all transactions; `PortfolioAnalyticsService.computeBrokerBreakdown()`, `computeExchangeBreakdown()`, `computeMonthlyActivity()` and `PortfolioAnalyticsComponent.computeHHI()` / `computeChargesLeakage()` aggregate them client-side.
- **4. Proposed Backend Solution:** Provide a lightweight SQL-aggregated `GET /api/v1/me/portfolio/analytics/breakdowns` endpoint returning pre-aggregated chart series and concentration/charges ratios.
- **5. Suggested API Endpoint & Contract:**
  - `GET /api/v1/me/portfolio/analytics/breakdowns?startDate=&endDate=`
  - **Response (`200 OK`):**
    ```json
    {
      "byBroker": [{ "broker": "ZERODHA", "count": 42, "buyValue": 450000, "sellValue": 120000, "totalValue": 570000, "percentage": 71.2 }],
      "byExchange": [{ "exchange": "NSE", "count": 50, "buyValue": 600000, "sellValue": 150000, "totalValue": 750000, "percentage": 93.8 }],
      "monthlyActivity": [{ "month": "2026-01", "buyValue": 80000, "sellValue": 20000, "buyCount": 4, "sellCount": 1 }],
      "hhiScore": 1840,
      "totalCharges": 3240.50,
      "chargesLeakagePercentage": 0.41
    }
    ```
- **6. Business Logic & Calculation Rules:**
  - Exclude `TEMPORARY` (held) transactions.
  - `hhiScore = round(sum(sharePercent^2))` across open holdings (`0–10000`).
  - `chargesLeakagePercentage = (totalCharges / totalBuyValue) * 100` (`0` when `totalBuyValue == 0`).
- **7. Priority:** **P2** (performance optimization for large portfolios).
- **8. Current UI Fallback & Migration Considerations:** UI continues computing these charts from `getCurrentTransactions()` until `BE-PA-05` is available, then drops `fetchAllPages` from `PortfolioAnalyticsComponent` entirely.
- **9. Acceptance Criteria:**
  - Single SQL/repository aggregation query per series; sub-200ms response for 10,000+ transactions.
  - Percentages sum to `~100%` (within rounding tolerance) and match client-aggregated values on test fixtures.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial backend requests log (`BE-PA-01` through `BE-PA-05`) from Phase 1 Discovery |

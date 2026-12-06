# Work Items — Portfolio Analytics Alignment

> Created in Phase 2 in strict build order. Only one sub-item `IN_PROGRESS` at a time.
> Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`

## WI-1 — Typed Backend Models & Feature API Service
- **Status:** `DONE`
- **Sub-items:**
  - `WI-1.1` (`DONE`) — Create `src/app/features/portfolio-analytics/models/portfolio-analytics-api.models.ts` matching backend `master` DTOs verbatim (`PortfolioSummaryResponse`, `AssetAllocationResponse`, `PerformanceMetricsResponse`, `StockPerformance`, `XirrRequest`, `MarketPriceEntry`, `XirrResponse`, `EntityExportRequest`, `HoldingsReconciliation`, `ReconciliationLine`, `BrokerHolding`, `ReconciliationAppSide`, `ReconciliationStatus`, `ReconciliationBroker`).
  - `WI-1.2` (`DONE`) — Create `src/app/features/portfolio-analytics/services/portfolio-analytics-api.service.ts` integrating all 6 verified endpoints (`GET /api/v1/me/portfolio/analytics/{portfolio-summary,asset-allocation,performance-metrics}`, `POST /api/v1/me/portfolio/analytics/xirr`, `POST /api/v1/me/portfolio/stocks/download`, `POST /api/v1/me/portfolio/holdings/reconciliations`) with deterministic demo fixtures isolated strictly to `demo@wealthlens.com` (`PA-2`, `Q3-A`, `Q3-B`).

## WI-2 — Demo vs. Real-User Isolation & Authoritative Overview Integration
- **Status:** `DONE`
- **Sub-items:**
  - `WI-2.1` (`DONE`) — Refactor `PortfolioAnalyticsComponent` data loading: inject `AuthService` (replace direct `localStorage` email read), switch to `TransactionService.getAllHoldingsWithMeta()` to surface `X-Held-Trades` warning (`PA-3`), eliminate silent mock-data fallback for real authenticated users (explicit inline error + Retry state) (`PA-1`), add `DestroyRef` / `takeUntilDestroyed` cleanup, remove dead `tempLoaded` / `mockTempData()` (`PA-4`).
  - `WI-2.2` (`DONE`) — Integrate authoritative backend `portfolio-summary`, `asset-allocation`, and `performance-metrics` for `All time` (`selectedPreset === 'all'`), keep client-filtered metrics when a date filter is active with clear source badges, render nullable valuation/ratio fields as `—` (never `₹0`), and resolve `stockName` for `bestPerformingStock` / `worstPerformingStock` (`PA-2`, `Q2`).

## WI-3 — XIRR Calculator Panel
- **Status:** `DONE`
- **Sub-items:**
  - `WI-3.1` (`DONE`) — Create `XirrCalculatorPanelComponent` (`components/xirr-calculator-panel/`) and integrate into Overview: default to `Realized-only XIRR` (`currentPrices: []`), allow optional per-holding current-price entry with validation (positive, unique `stockCode`), display `converged` status, `cashFlowsCount`, `calculationDate`, and backend `message` naming excluded unpriced holdings; never mislabel realized-only XIRR as total portfolio XIRR (`Q1`).

## WI-4 — Portfolio Export & Read-Only Holdings Reconciliation
- **Status:** `DONE`
- **Sub-items:**
  - `WI-4.1` (`DONE`) — Wire Portfolio Export (`POST /api/v1/me/portfolio/stocks/download`) for `assets` (Holdings `.xlsx`) and `transactions` (Transactions `.xlsx`) in `PortfolioAnalyticsComponent` with filename extraction from `Content-Disposition`, object-URL cleanup, loading/double-submit guard, toast/error/retry handling, and Demo-mode guard (`Q3-A`).
  - `WI-4.2` (`DONE`) — Create `HoldingsReconciliationPanelComponent` (`components/holdings-reconciliation-panel/`) and add **Reconcile Holdings** tab: strictly read-only banner, broker selector (`ZERODHA`/`UPSTOX`/`FYERS`), required `accountHolder` input (with suggestions from loaded holdings), file upload (`.xlsx`/`.xls`/`.csv`, <= 20 MB), date-gap context (`statementDate`, `recordedThrough`, `tradeDatesAfterStatement`), clickable status filter pills (`EQUAL`, `QUANTITY_DIFFERS`, `ONLY_AT_BROKER`, `ONLY_IN_APP`, `UNREGISTERED`), accessible discrepancy table, and loading/error/retry/Demo states (`Q3-B`).

## WI-5 — Tax Disclaimer, Design-System Tokens & Accessibility Hardening
- **Status:** `DONE`
- **Sub-items:**
  - `WI-5.1` (`DONE`) — Add **"Estimated (client FIFO)"** badge & limitations notice on the Tax & Capital Gains tab (`Q4`, `PA-6`); replace hard-coded hex colors in templates & HHI/charges badges with `@theme` tokens, add `scope="col"` to all `<th>`, add `id` + `<label for="...">` to all `<input>`, add `type="button"` to non-submit buttons, and migrate `*ngFor` skeleton loop to `@for` (`PA-5`).

## WI-6 — Automated Unit Tests & Pipeline Verification (Rule 7 Waiver)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-6.1` (`DONE`) — Add/update unit tests for `PortfolioAnalyticsApiService`, `PortfolioAnalyticsComponent` (real-user error state vs. demo isolation, all-time backend vs. date-filtered client switching, null valuation rendering, `X-Held-Trades`, export blob download), `XirrCalculatorPanelComponent` (realized-only default, open-position pricing, validation, convergence/excluded message), and `HoldingsReconciliationPanelComponent` (form validation, read-only submission, status filtering, date-gap warnings, error/retry).
  - `WI-6.2` (`DONE`) — Run `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, and `npm run build`; write `04-implementation-notes.md`.

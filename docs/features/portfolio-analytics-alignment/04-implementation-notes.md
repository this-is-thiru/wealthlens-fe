# Phase 4 — Implementation Notes: Portfolio Analytics Alignment

> **Branch:** `feature/portfolio-analytics-alignment` (branched from `origin/development` at `94b2ee1`)  
> **Backend Source (Strictly Read-Only):** `this-is-thiru/wealthlens` (`master`) — zero backend modifications.

---

## 1. What Was Built

### WI-1 — Typed Backend Models & Feature API Service
- **`portfolio-analytics-api.models.ts`:** Exact TypeScript interfaces matching backend Java DTOs (`PortfolioSummaryResponse`, `AssetAllocationResponse`, `PerformanceMetricsResponse`, `StockPerformance`, `XirrRequest`, `MarketPriceEntry`, `XirrResponse`, `EntityExportRequest`, `HoldingsReconciliation`, `ReconciliationLine`, `BrokerHolding`, `ReconciliationAppSide`, `ReconciliationStatus`, `ReconciliationBroker`).
- **`PortfolioAnalyticsApiService`:** Integrates all 6 verified backend routes per `ApiZones.java`:
  1. `GET /api/v1/me/portfolio/analytics/portfolio-summary`
  2. `GET /api/v1/me/portfolio/analytics/asset-allocation`
  3. `GET /api/v1/me/portfolio/analytics/performance-metrics`
  4. `POST /api/v1/me/portfolio/analytics/xirr`
  5. `POST /api/v1/me/portfolio/stocks/download` (`.xlsx` binary stream + `extractDownloadFilename()` from `Content-Disposition`)
  6. `POST /api/v1/me/portfolio/holdings/reconciliations` (strictly read-only multipart upload)
  - Deterministic demo fixtures are strictly gated behind `authService.isDemo()`.

### WI-2 — Demo vs. Real-User Isolation & Authoritative Overview Integration
- Replaced direct `localStorage.getItem('userEmail')` with `AuthService.getUserEmail()` and `AuthService.isDemo()`.
- Eliminated silent mock-data fallbacks (`mockPortfolioData`, `mockApiHoldingsData`, dead `tempLoaded` / `mockTempData()`) from `PortfolioAnalyticsComponent`; real authenticated users now see an explicit inline `role="alert"` error banner with **Retry** on API failure.
- Switched holdings fetch to `TransactionService.getAllHoldingsWithMeta()` (`GET /api/v1/me/portfolio/stocks`, which includes stocks, mutual funds, ETFs, bonds, and gold without duplicating `/mutual-funds`) and surfaced the `X-Held-Trades` warning banner linking to `/investments-tracking`.
- Wired authoritative server `portfolio-summary`, `asset-allocation`, and `performance-metrics` for `All time` (`selectedPreset === 'all'`), switching transparently to client-filtered metrics when a date preset/custom range is active, with explicit source badges.
- Rendered nullable valuation fields (`currentPortfolioValue`, `winLossRatio`) as `—` (`Live price unavailable`), never `₹0`. Resolved `stockName` from loaded holdings/transactions when `StockPerformance.stockName` is `null`.
- Added `DestroyRef` + `takeUntilDestroyed` cleanup on all subscriptions.

### WI-3 — XIRR Calculator Panel (`XirrCalculatorPanelComponent`)
- Embedded in Overview: defaults to `Realized-only XIRR` (`currentPrices: []`), displays convergence badge (`Converged` / `Did not converge`), `cashFlowsCount`, `calculationDate`, and verbatim backend `message` naming excluded unpriced holdings.
- Optional collapsible current-price editor lets users enter positive prices for open holdings and switch to `Portfolio XIRR (includes open positions)` only when `response.includesOpenPositions === true`. Never labels realized-only XIRR as total portfolio XIRR.

### WI-4 — Portfolio Export & Read-Only Holdings Reconciliation
- **Portfolio Export:** Added **Export Holdings** (`entityName: 'assets'`) and **Export Transactions** (`entityName: 'transactions'`) buttons in the header, calling JWT-scoped `POST /api/v1/me/portfolio/stocks/download`, downloading `.xlsx` via temporary object URL (revoked in `finally`), with loading/double-submit guard, success/error toasts, retry banner, and Demo-mode guard.
- **Holdings Reconciliation (`HoldingsReconciliationPanelComponent`):** Added **Reconcile Holdings** tab with explicit read-only banner, broker selector (`ZERODHA`, `UPSTOX`, `FYERS`), required `accountHolder` input with `<datalist>` suggestions from loaded holdings, `.xlsx/.xls/.csv` file validation (<= 20 MB), date-gap warnings (`recordedThrough < statementDate` and `tradeDatesAfterStatement`), clickable status filter pills (`EQUAL`, `QUANTITY_DIFFERS`, `ONLY_AT_BROKER`, `ONLY_IN_APP`, `UNREGISTERED`), and discrepancy table showing Broker vs. App average prices side-by-side without judging them.

### WI-5 — Tax Disclaimer, Design-System Tokens & Accessibility
- Preserved all existing Tax & Capital Gains client FIFO tables and added the prominent **"Estimated (client FIFO)"** disclaimer banner linking to `/tax-filing`.
- Replaced hard-coded template/badge hex colors (`#0F0F0F`, `#121212`, `#7C3AED`, `#A78BFA`, `#22C55E`, `#FACC15`, `#EF4444`, `#B3B3B3`) with `@theme` Tailwind classes (retaining the approved Chart.js canvas `PALETTE` exception).
- Added `scope="col"` to every `<th>`, `id` + `<label for="...">` to every `<input>`/`<select>`, `type="button"` to non-submit buttons, and migrated `*ngFor` skeleton cards to `@for`.

### WI-6 — Unit Tests & Verification (Rule 7 Waiver)
- Created `portfolio-analytics-api.service.spec.ts`, `xirr-calculator-panel.component.spec.ts`, `holdings-reconciliation-panel.component.spec.ts`; expanded `portfolio-analytics.component.spec.ts`.
- Pruned stale ESLint suppressions (`eslint-suppressions.json`).

---

## 2. Files Created / Modified

| Action | File |
|---|---|
| Created | `src/app/features/portfolio-analytics/models/portfolio-analytics-api.models.ts` |
| Created | `src/app/features/portfolio-analytics/services/portfolio-analytics-api.service.ts` |
| Created | `src/app/features/portfolio-analytics/services/portfolio-analytics-api.service.spec.ts` |
| Created | `src/app/features/portfolio-analytics/components/xirr-calculator-panel/xirr-calculator-panel.component.ts` |
| Created | `src/app/features/portfolio-analytics/components/xirr-calculator-panel/xirr-calculator-panel.component.spec.ts` |
| Created | `src/app/features/portfolio-analytics/components/holdings-reconciliation-panel/holdings-reconciliation-panel.component.ts` |
| Created | `src/app/features/portfolio-analytics/components/holdings-reconciliation-panel/holdings-reconciliation-panel.component.spec.ts` |
| Modified | `src/app/features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.ts` |
| Modified | `src/app/features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.html` |
| Modified | `src/app/features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.spec.ts` |
| Modified | `eslint-suppressions.json` |
| Created/Modified | `docs/features/portfolio-analytics-alignment/*`, `docs/BACKLOG.md` |

---

## 3. Deviations From Plan & Why
- **Lucide icon selection:** Reused existing registered icons from `src/app/core/icons/lucide-icons.ts` (`Calculator`, `Sliders`, `RotateCw`, `Shield`, `CheckCheck`, `Download`) rather than modifying global `lucide-icons.ts`.

---

## 4. Verification Results (Local, Docker-Free)
- **`npm run verify`** (`eslint src`, `format:check`, `ngc` + `tsc`): **PASS** (0 errors, 0 warnings).
- **`npm run test:ci`**: **PASS** — `64/64` test files, `281/281` tests passed.
  - Overall coverage: **72.52% Stmts | 63.63% Branch | 66.07% Funcs | 73.15% Lines**.
  - Touched files: `portfolio-analytics-api.service.ts` (92.85% lines), `holdings-reconciliation-panel.component.ts` (80.24% lines), `portfolio-analytics.component.ts` (68.02% lines), `xirr-calculator-panel.component.ts` (63.46% lines).
- **`npm run build`**: **PASS** — production bundle `dist/wealthlens` (751.34 kB initial / 175.52 kB estimated transfer).

---

## 5. Limitations & Follow-Ups
- Backend follow-up tickets (`BE-PA-01`–`BE-PA-05`) remain tracked in [backend-requests.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/features/portfolio-analytics-alignment/backend-requests.md) for the backend developer.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed WI-1.1 through WI-6.2 and recorded local verification results |

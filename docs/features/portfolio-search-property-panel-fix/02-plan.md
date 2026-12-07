# Phase 2 — Planning: Portfolio Server-Side Search & Property Sales Expansion Panel Fix (`portfolio-search-property-panel-fix`)

- **Feature slug:** `portfolio-search-property-panel-fix` (Row `#22`)
- **Approved decisions:** `Q0` GRANTED (Rule 7 Vitest waiver), Phase 1 Discovery approved
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Bug #1 — Server-Side Portfolio Search (`POST /stocks/search` & `POST /assets/search`)

### 1.1 `TransactionService` (`src/app/core/services/transaction.service.ts`)
Add typed interfaces & two methods (reusing `HoldingsWithMeta` and `X-Held-Trades` header parsing; Demo sessions return local filtered sample data cleanly with zero HTTP writes, authenticated sessions strictly call live backend with zero mock fallback):
- `PortfolioQueryFilter`: `{ filterKey: 'stock_code' | 'broker_name' | 'asset_type' | 'transaction_type' | 'exchange_name' | 'transaction_date' | 'account_holder_id'; operation: 'EQUALS' | 'CONTAINS' | 'STARTS_WITH' | 'GREATER_THAN_OR_EQUAL_TO' | 'LESSER_THAN_OR_EQUAL_TO'; value: string; caseSensitive?: boolean; isDateField: boolean }`
- `searchStocksByDateRangeWithMeta(email: string, startDate: string, endDate: string): Observable<HoldingsWithMeta>`
  - Calls `POST ${baseUrl}/api/v1/me/portfolio/stocks/search` with `{ dateRange: { startDate, endDate } }` (`observe: 'response'`), extracting `X-Held-Trades`.
- `searchAssetsWithMeta(email: string, queryFilters: PortfolioQueryFilter[]): Observable<HoldingsWithMeta>`
  - Calls `POST ${baseUrl}/api/v1/me/portfolio/assets/search` with `{ queryFilters }` (`observe: 'response'`), extracting `X-Held-Trades`.

### 1.2 `PortfolioStocksComponent` (`src/app/features/investments-tracking/components/portfolio-stocks/`)
- **Filter controls:** Keep existing `searchQuery`, `filterAssetType`, `filterBroker`, `filterType`, and add optional `filterStartDate` / `filterEndDate` (`<input type="date">`) + **Apply Search** / **Reset** buttons.
- **Server-side dispatch (`applyFilters()`):**
  - If `filterStartDate && filterEndDate` (validated `filterStartDate <= filterEndDate`): call `searchStocksByDateRangeWithMeta(userEmail, filterStartDate, filterEndDate)`, then apply any remaining secondary criteria (`searchQuery` on stockName) to the server-returned rows.
  - Else if any of `filterAssetType`, `filterBroker`, `filterType`, or `searchQuery` is active: build snake_case `PortfolioQueryFilter[]` with mandatory `isDateField: false` (`asset_type` EQUALS, `broker_name` EQUALS, `transaction_type` EQUALS, `stock_code` CONTAINS `caseSensitive: false`) and call `searchAssetsWithMeta(userEmail, queryFilters)`, aggregating per-lot `AssetHoldingResponse[]` by `(stockCode, brokerName)` into `PortfolioStockRow[]`.
  - Else (all filters empty): call `loadHoldings()` (`GET /api/v1/me/portfolio/stocks`) so unfiltered view & dropdown options stay fresh.
- **Error & Loading States:** Surface RFC 9457 errors via `extractErrorMessage` inside existing `ui-alert` + Retry; preserve `X-Held-Trades` banner and drill-down transaction cache behavior.

---

## 2. Bug #2 — Property Sales `<app-expansion-panel>` (`PropertySalesPanelComponent`)

- Wrap the body of `PropertySalesPanelComponent` (`src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.{ts,html}`) inside `<app-expansion-panel>`:
  - `title="Property Sales (Land & Building Capital Gains)"`
  - `subtitle="Record land or building sales separately from broker trades for capital-gains tax computation."`
  - `titleIcon="Home"`
  - `iconBgClass="bg-gradient-to-br from-accent to-accent-hover p-2 rounded-lg text-white shadow-md"`
  - `@Input() expanded = false` (or `true` — default `true` so initial visibility is preserved while allowing click-to-collapse/expand identically to `<app-portfolio-stocks>` and `<app-upload-transactions>`).
- Keep the `Refresh` and `Record Sale` action buttons cleanly inside the panel toolbar, preserving all existing form, validation, pagination, Demo-mode blocking, and Delete flows.

---

## 3. Out of Scope
- Any backend modifications.
- Changes to Admin Console or other feature modules.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 2 Plan for `portfolio-search-property-panel-fix` covering server-side `/stocks/search` & `/assets/search` and `<app-expansion-panel>` wrapping of `PropertySalesPanelComponent`. |

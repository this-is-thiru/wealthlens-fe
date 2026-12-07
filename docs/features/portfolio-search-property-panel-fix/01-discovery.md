# Phase 1 — Discovery: Portfolio Server-Side Search & Property Sales Expansion Panel Fix (`portfolio-search-property-panel-fix`)

- **Feature slug:** `portfolio-search-property-panel-fix` (Row `#22`)
- **Backend source audited (read-only):** `this-is-thiru/wealthlens` (`master` branch — `PortfolioController.java`, `PortfolioQueryService.java`, `BulkGetRequest.java`, `DateRangeFilter.java`, `QueryFilter.java`, `AssetEntity.java`)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci` in Phase 4)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Plain-Language Overview

This bug-fix addresses two issues on `/investments-tracking`:
1. **Bug #1 — Server-Side Portfolio Filtering (`PortfolioController` — final 2 unwired endpoints, achieving 156/156 = 100% backend parity):**
   - `PortfolioStocksComponent` currently fetches all holdings via `GET /api/v1/me/portfolio/stocks` and filters them only in browser memory (`applyFilters()`).
   - Moving filtering to `POST /api/v1/me/portfolio/assets/search` (for `asset_type`, `broker_name`, `stock_code`, `transaction_type` filters) and `POST /api/v1/me/portfolio/stocks/search` (for date-range holdings search via `dateRange: { startDate, endDate }`) brings frontend parity to **100% (156/156)** and uses server-side filtering directly.
2. **Bug #2 — Missing Expand/Collapse Panel on Property Sales (`PropertySalesPanelComponent`):**
   - Every other section on `/investments-tracking` (`Upload Transactions`, `Temporary Transactions & Corporate Actions`, `Portfolio Stocks`) is wrapped in `<app-expansion-panel>`.
   - `PropertySalesPanelComponent` currently renders a flat `<ui-card>` without `<app-expansion-panel>`, so users cannot collapse or expand it.

---

## 2. Exact Backend Contracts Verified Verbatim

Both endpoints are `@MeApi` under `/api/v1/me/portfolio`, require authenticated Bearer JWT, return `AssetResponse[]` + `X-Held-Trades` response header, and return RFC 9457 `ProblemDetail` on `400/401/403/500`.

### 2.1 `POST /api/v1/me/portfolio/stocks/search`
- **Request (`BulkGetRequest.dateRange`):**
  ```json
  {
    "dateRange": {
      "startDate": "2025-04-01",
      "endDate": "2026-03-31"
    }
  }
  ```
- **Format:** `startDate` & `endDate` are `LocalDate` formatted `yyyy-MM-dd` (`TCollectionUtil.DATE_FORMAT`).
- **Response:** `AssetResponse[]` + `X-Held-Trades` header (grouped holdings filtered by date range).

### 2.2 `POST /api/v1/me/portfolio/assets/search`
- **Request (`BulkGetRequest.queryFilters`):**
  ```json
  {
    "queryFilters": [
      {
        "filterKey": "asset_type",
        "operation": "EQUALS",
        "value": "EQUITY",
        "isDateField": false
      },
      {
        "filterKey": "broker_name",
        "operation": "EQUALS",
        "value": "ZERODHA",
        "isDateField": false
      },
      {
        "filterKey": "stock_code",
        "operation": "CONTAINS",
        "value": "INFY",
        "caseSensitive": false,
        "isDateField": false
      }
    ]
  }
  ```
- **Strict Backend Validation Rules (`QueryFilter.java` & `AssetEntity.java`):**
  - `isDateField` (`boolean`) is **`@NotNull` mandatory** on every `QueryFilter` (`true` for `transaction_date`, `false` for all other fields).
  - `filterKey` MUST be in `AssetEntity.ALLOWED_FIELDS` (**snake_case**):
    `"email"`, `"transaction_date"`, `"transaction_type"`, `"account_holder_id"`, `"exchange_name"`, `"stock_code"`, `"broker_name"`, `"asset_type"`.
  - Backend automatically strips any client-supplied `"email"` filter and injects `email = callerEmail`.
  - Allowed `operation` values: `EQUALS`, `NOT_EQUALS`, `STARTS_WITH`, `CONTAINS`, `GREATER_THAN`, `LESSER_THAN`, `GREATER_THAN_OR_EQUAL_TO`, `LESSER_THAN_OR_EQUAL_TO`, `IS_NULL`, `IS_NOT_NULL`.
- **Response:** `AssetResponse[]` + `X-Held-Trades` header (note: `searchAssets` returns per-lot `AssetResponse` rows, so `PortfolioStocksComponent` aggregates rows by `(stockCode, brokerName)` cleanly into `PortfolioStockRow[]`, matching `getAllHoldingsWithMeta`).

---

## 3. Frontend Audit (`PropertySalesPanelComponent` & `PortfolioStocksComponent`)

- **`PropertySalesPanelComponent` (`src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.html`):**
  - Currently rooted at `<ui-card>` with a manual header div (`Property Sales (Land & Building Capital Gains)` + `Refresh` + `Record Sale` buttons).
  - Replacing the outer `<ui-card>` with `<app-expansion-panel [title]="'Property Sales (Land & Building Capital Gains)'" [subtitle]="'Record land or building sales separately from broker trades for capital-gains tax computation.'" [titleIcon]="'Home'" [iconBgClass]="'bg-gradient-to-br from-accent to-accent-hover p-2 rounded-lg text-white shadow-md'" [isExpanded]="expanded">` (with `@Input() expanded = false` or `true` — default `true` or collapsible toggle matching sibling panels) gives full expand/collapse parity with zero regression to Refresh, Record Sale, pagination, or Delete.
- **`TransactionService` (`src/app/core/services/transaction.service.ts`):**
  - Already has `getAllHoldingsWithMeta(email)` (`GET /api/v1/me/portfolio/stocks`, reading `X-Held-Trades` header).
  - Add:
    - `searchStocksByDateRangeWithMeta(startDate: string, endDate: string): Observable<HoldingsWithMeta>` → `POST /api/v1/me/portfolio/stocks/search`
    - `searchAssetsWithMeta(queryFilters: PortfolioQueryFilter[]): Observable<HoldingsWithMeta>` → `POST /api/v1/me/portfolio/assets/search`
- **`PortfolioStocksComponent`:**
  - When filter controls (`filterAssetType`, `filterBroker`, `filterType`, `searchQuery`) are applied, call `searchAssetsWithMeta(queryFilters)` (using exact snake_case `ALLOWED_FIELDS` + `isDateField: false`).
  - Add optional **From Date / To Date** inputs (`startDate`, `endDate`); when a date range is applied, call `searchStocksByDateRangeWithMeta(startDate, endDate)`.
  - When all filters are cleared (`resetFilters()`), reload via `getAllHoldingsWithMeta` so default unfiltered view and dropdown options stay populated.

---

## 4. Open Questions & Decisions Needed

- **None.** All backend contracts (`AssetEntity.ALLOWED_FIELDS`, `QueryFilter.isDateField`, `DateRangeFilter`) and frontend panel structures are verified verbatim.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 1 Discovery for `portfolio-search-property-panel-fix`: verified `PortfolioController` `/stocks/search` & `/assets/search`, `AssetEntity.ALLOWED_FIELDS` (snake_case), `QueryFilter.isDateField` (`@NotNull`), and `PropertySalesPanelComponent` `<app-expansion-panel>` gap. |

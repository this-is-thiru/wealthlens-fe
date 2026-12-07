# Phase 4 — Implementation Notes: Portfolio Server-Side Search & Property Sales Expansion Panel Fix (`portfolio-search-property-panel-fix`)

- **Feature slug:** `portfolio-search-property-panel-fix` (Row `#22`)
- **Branch:** `fix/portfolio-search-property-panel` (branched from verified `origin/development` at `9e4bd27`)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Summary of What Was Fixed

1. **Bug #1 — Server-Side Portfolio Search (`WI-1.1`, `WI-2.1` — 156/156 = 100% Backend Parity):**
   - Added `PortfolioQueryFilter`, `searchStocksByDateRangeWithMeta()` (`POST /api/v1/me/portfolio/stocks/search`), and `searchAssetsWithMeta()` (`POST /api/v1/me/portfolio/assets/search`) with `X-Held-Trades` header parsing to `TransactionService` + unit tests in `transaction.service.spec.ts`.
   - Updated `PortfolioStocksComponent` (`.ts`, `.html`, `.spec.ts`) to:
     - Add From / To date inputs (`filterStartDate`, `filterEndDate`) + **Search** button and validate date ranges (`startDate <= endDate`).
     - Dispatch `POST /api/v1/me/portfolio/stocks/search` when a date range is supplied.
     - Dispatch `POST /api/v1/me/portfolio/assets/search` with exact snake_case `AssetEntity.ALLOWED_FIELDS` (`stock_code`, `asset_type`, `broker_name`, `transaction_type`) and mandatory `isDateField: false` when filters are active, aggregating returned lots cleanly into `PortfolioStockRow[]`.
     - Reload `GET /api/v1/me/portfolio/stocks` on `resetFilters()`.
2. **Bug #2 — Property Sales Expand/Collapse Panel (`WI-3.1`):**
   - Replaced the outer flat `<ui-card>` in `PropertySalesPanelComponent` with `<app-expansion-panel>` (`Home` icon, subtitle, `[isExpanded]="expanded"`) matching all sibling panels on `/investments-tracking`, preserving Refresh, Record Sale, pagination, Demo blocking, and Delete flows (+ unit test in `property-sales-panel.component.spec.ts`).

---

## 2. Files Modified
- `src/app/core/services/transaction.service.ts`
- `src/app/core/services/transaction.service.spec.ts`
- `src/app/features/investments-tracking/components/portfolio-stocks/portfolio-stocks.component.ts`
- `src/app/features/investments-tracking/components/portfolio-stocks/portfolio-stocks.component.html`
- `src/app/features/investments-tracking/components/portfolio-stocks/portfolio-stocks.component.spec.ts`
- `src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.ts`
- `src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.html`
- `src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.spec.ts`

---

## 3. Local Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` (×2) | ✅ PASS (14 changed files formatted) |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; `eslint-suppressions.json` unchanged) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **94/94 test files, 430/430 tests (+4 new), 75.99% line coverage** |
| Production build | `npm run build` | ✅ PASS (`investments-component` lazy chunk: 219.68 kB raw / 41.97 kB transfer) |

- **Manual Testing:** Not yet executed (Phase 5 checklist next).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 4 Implementation Notes for `portfolio-search-property-panel-fix` with full Docker-free local verification results. |

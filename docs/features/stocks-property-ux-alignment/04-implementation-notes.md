# Phase 4 — Implementation Notes: Portfolio Stocks, Property Sales & Investments Tracking Alignment

- **Feature slug:** `stocks-property-ux-alignment` (Backlog `#37`)
- **Branch:** `feature/stocks-property-ux-alignment` (branched from `origin/development` @ `daa99d7`)
- **Backend source verified:** `this-is-thiru/wealthlens` `master` @ `4f3cbee` (2026-12-20, PR `#134` / `m1.38`)

---

## 1. What Was Built

### 1.1 Backend `master` (`4f3cbee`) Model & Service Alignment
- **`src/app/shared/models/pending-trade.model.ts`:**
  - Added 4 new `PendingReasonCode` values: `EXCEEDS_HOLDING`, `UNKNOWN_INSTRUMENT`, `BEFORE_OPENING`, `REBUILD_REFUSED`.
  - Added 1 new `PendingTradeResolution` value: `KEEP_RESIDUAL_OPENING`.
- **`src/app/features/investments-tracking/models/portfolio-workflows.model.ts`:**
  - Added `CostEvidence`, `AcquisitionDateBound`, `OpeningLine`, `SkippedLine`, `HoldingsOpeningResponse`, `CoverageRange`, `CoverageTimeline`, and `formatCostEvidence()`.
- **`src/app/features/investments-tracking/services/portfolio-workflows.service.ts`:**
  - Added `openHoldingsFromStatement(...)` (`POST /api/v1/me/portfolio/holdings/openings`, supports `confirm=false` preview & `confirm=true` commit + `allowUnknownCost`).
  - Added `getCoveredPeriods(...)` (`GET /api/v1/me/portfolio/covered-periods`).
- **`src/app/features/investments-tracking/components/pending-trades-table/pending-trades-table.component.ts`:**
  - Added plain-English labels for all 4 new `PendingReasonCode` values and the `Keep residual opening` (`KEEP_RESIDUAL_OPENING`) resolution option.

### 1.2 Portfolio Stocks UX Simplification (`portfolio-stocks.component.{ts,html,spec.ts}`)
- Separated inline date-range validation (`filterError` warning `<ui-alert>`) from server errors (`loadError` danger `<ui-alert>` with `Retry`).
- Reorganized filter bar into a clean 2-row responsive layout:
  - **Row 1:** Debounced Search + Asset Type + Broker + **Account Holder** dropdown (`account_holder_id` filter).
  - **Row 2:** Optional Date Range (`From date` / `To date` + `Apply dates`) + `Reset` + `Refresh`.
- Differentiated **empty portfolio** (`"No holdings yet"`) vs **no filter matches** (`"No matching holdings"` + `Reset filters` button).
- Added holding metadata badges inside the expanded row header: **Exchange**, **Segment**, and **Oldest lot age** (formatted from `daysHeld`, e.g., `1y 4m`).

### 1.3 Property Sales UX Simplification (`property-sales-panel.component.{ts,html}`)
- Added **progressive disclosure** for Section `4. Optional Details` (collapsed by default with an active-count badge when improvements, taxed-on-receipt, pre-2001 valuation, or prior sale agreement are added).
- Added a **Live Indicative Summary Strip** inside the form (Cost + Expenses + Improvements, Sale/SDV higher, Indicative Gain, Estimated Holding Term `>24m` Long-term vs Short-term) clearly labeled *Indicative estimate only*.
- Added a **Search + Acquisition Mode Filter** bar above the Property Sales table with a distinct `"No matching property sales"` empty state.
- Added a **Duplicate** button on each row to prefill the form for quick entry.

### 1.4 New Investments Tracking Page Features (`holdings-opening-panel.component.{ts,html}`)
- Created `HoldingsOpeningPanelComponent` (wired into `investments.component.{ts,html}`, collapsed by default):
  - **Open Positions from Broker Holdings Statement (`W-591`):** Broker, Holder, `Acquired On or Before` (`<ui-date-picker>`), `Allow unknown cost` (`<ui-toggle>`), file upload → **Preview Openings** table (`openings[]` + `skipped[]` rows with cost-basis badges) → **Confirm & Record** action (sets `importStartsOn` and refreshes Portfolio Stocks & Pending Trades).
  - **Broker Coverage Timeline (`W-586e`):** Checks covered upload islands (green badges) and uncovered gaps (warning badges) per broker & holder.

---

## 2. Verification Results
| Check | Result |
|---|---|
| `npm run typecheck` | **PASS** (0 errors) |
| `npm run lint` | **PASS** (0 errors, 0 warnings) |
| `npm run format:check` | **PASS** (26 changed files formatted) |
| `npm run test:ci` | **PASS** (117 / 117 test files, 541 / 541 tests) |
| `npm run build` | **PASS** (`dist/wealthlens`, 771.07 kB initial bundle) |

---

## 3. Known Backend Dependencies (Out of Scope for Frontend)
- **`X-Held-Trades` CORS header:** Backend must add `X-Held-Trades` to CORS `exposedHeaders` for cross-origin browsers.
- **`PropertySaleResponse.accountHolderId`:** Backend response does not return `accountHolderId`, so it cannot be displayed in the list table.
- **`AssetResponse.buyTransactionIds`:** Still copied from first lot only on grouped rows.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-20 | Completed implementation & automated verification for `stocks-property-ux-alignment`. |

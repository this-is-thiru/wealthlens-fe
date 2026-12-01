# Phase 4 — Implementation Notes: Investments Tracking Components & Held Trades Alignment

> **Branch:** `feature/investments-tracking-alignment` (based on verified `origin/development` `eeeeb53`)  
> **Backend source (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Local verification:** `npm run verify` PASS · `npm run test:ci` PASS (**60/60 files, 248/248 tests**) · `npm run build` PASS

---

## 1. What Was Built

### WI-1 — Models & Contracts Alignment
- **`src/app/shared/models/asset-request.model.ts`:** Added `HeldTradeStatus`, `HeldTradeSource`, `HeldTradeAnswer`, `HeldTradeResponse`, `HeldTradeAnswerRequest`, `AssetHoldingResponse`, and `HoldingsWithMeta`.
- **`src/app/shared/models/corporate-action.model.ts`:** Replaced `date` with `allotmentDate`, kept `actionPrice`, and aligned `assetType` to backend `AssetType` (`C1`).

### WI-2 — `TransactionService` Held Trades & Holdings Header Support
- **`src/app/core/services/transaction.service.ts`:**
  - Added `getHeldTradesPage(email, page, size)` (`GET /api/v1/me/portfolio/held-trades`) and `answerHeldTrade(email, id, answer)` (`POST /api/v1/me/portfolio/held-trades/{id}/answers`, `responseType: 'text'`) with demo-account guards.
  - Added `getAllHoldingsWithMeta(email)` observing `X-Held-Trades` response header on `GET /api/v1/me/portfolio/stocks` (`P3`, `Q3`).

### WI-3 — Held Trades Resolution UI & Tab/Page Wiring
- **`src/app/features/investments-tracking/components/held-trades-table/` (new):**
  - Standalone `HeldTradesTableComponent` with server-side pagination (`size=20`), `HELD` vs `WAITING` badges, `Same Trade` (`SAME_TRADE`) / `Different Trade` (`DIFFERENT_TRADE`) actions with `ConfirmDialogService`, loading/empty/result/error states, `409 Conflict` handling, `scope="col"` table headers, and `OnDestroy` cleanup (`C5`, `Q2`).
- **`temp-corporate-tabs.component.ts` & `.html`:**
  - Added `Held Trades` tab with live open-count badge (`Q2`).
  - Hidden `Add Action` tab for non-`SUPER_USER` users (`Q1`, `C4`).
  - Wired `onHeldTradeResolved()` and `refresh()` to keep both Temporary and Held Trades counts in sync; replaced hard-coded `#EAB308` with `to-warning/80` (`M2`); added `OnDestroy` (`M1`).
- **`investments.component.ts` & `.html`:**
  - Replaced direct `localStorage.getItem('userEmail')` with `AuthService.getUserEmail()` (`C5`).
  - Wired `onCorporateActionApplied()` to call `uploadTransactions?.checkPreUploadBlockers()` alongside `portfolioStocks?.refresh()` (`C5`).
  - Replaced hard-coded `#0F0F0F`, `#121212`, `#EAB308` with design-system tokens (`M2`).

### WI-4 — Corporate Actions & Temporary Transactions Alignment
- **`add-corporate-action.component.ts` & `.html`:**
  - Replaced `date` with `allotmentDate` (required for `BONUS`), sent `DIVIDEND` amount as `actionPrice` string (removing unknown `dividendAmount`), and replaced invalid `OTHER` asset type with valid backend `AssetType` values (`C1`).
  - Corrected `STOCK_SPLIT` ratio wording & validation to backend `new:old` whole numbers (`C2`).
  - Enforced whole-number ratios for `BONUS` & `DEMERGER` share ratios and `demergerPriceRatio` summing to `100` (`C3`); added `OnDestroy` (`M1`).
- **`corporate-action-list.component.ts`, `.html` & `corporate-action-effect.ts`:**
  - Fixed `STOCK_SPLIT` effect math to `new:old` (`C2`), `DIVIDEND` effect & Terms display to `actionPrice` (`C1`), and timeline step to `allotmentDate` (`C1`).
  - Enforced `SUPER_USER` role visibility on `Add action` CTAs, inline `Edit Priority`, `Delete`, and `canExecuteDirectly()` (`C4`, `Q1`); added `scope="col"` on `<th>` and `OnDestroy` (`M1`).
- **`temp-transactions-table.component.ts`:**
  - Added `OnDestroy` subscription cleanup (`M1`) and explicit `409 Conflict` collision retry guidance on perform & redrive (`M3`).

### WI-5 — `portfolio-stocks` Independent Alignment
- **`portfolio-stocks.component.ts` & `.html`:**
  - Cleared `stockTransactions`, `loadingStockTransactions`, and `expandedRows` on `refresh()` so expanded drill-downs never show stale cached trades (`P1`).
  - Fixed strict broker filter (`h.brokerName !== this.filterBroker`) so empty-broker rows no longer leak (`P2`).
  - Consumed `getAllHoldingsWithMeta()` and added non-blocking warning `ui-alert` when `X-Held-Trades > 0` (`P3`, `Q3`).
  - Typed holdings with `AssetHoldingResponse`, added inline load-error `ui-alert` + Retry, `scope="col"` on `<th>`, tokenised `#7C3AED` → `to-purple-accent/80`, and added `OnDestroy` (`P4`).

### WI-6 — Unit Tests & Pipeline Verification (Rule 7 Waiver)
- Added `held-trades-table.component.spec.ts` (**94.8%** line coverage).
- Updated `transaction.service.spec.ts`, `portfolio-stocks.component.spec.ts`, `temp-corporate-tabs.component.spec.ts`, `add-corporate-action.component.spec.ts`, `corporate-action-list.component.spec.ts`, and `corporate-action-effect.spec.ts`.
- Pruned obsolete entries in `eslint-suppressions.json`.

---

## 2. Local Verification Results

| Gate | Command | Status | Details |
|---|---|---|---|
| Lint, Format, Typecheck | `npm run verify` | ✅ **PASS** | 0 ESLint errors/warnings, all 31 changed files formatted, `ngc` + `tsc` clean |
| Unit Tests & Coverage | `npm run test:ci` | ✅ **PASS** | **60/60 test files, 248/248 tests passed** (`held-trades-table` 94.8%, `corporate-action-list` 85.2%, `corporate-action-effect` 81.63%, `transaction.service` 74.12%, `portfolio-stocks` 71.09%) |
| Production Build | `npm run build` | ✅ **PASS** | `dist/wealthlens` built cleanly in 21.1s (0 errors) |

---

## 3. Deviations, Limitations & Notes
- **Minor design adjustment:** `ConfirmDialogService` supports `ConfirmTone = 'accent' | 'danger'` (not `'warning'`), so `SAME_TRADE` confirmation uses `tone: 'danger'` (dropping a row) and `DIFFERENT_TRADE` uses `tone: 'accent'`.
- **No backend modifications:** All contracts strictly match `this-is-thiru/wealthlens` (`master`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 4 implementation notes after completing WI-1–WI-6 (14/14 sub-items) and passing all local verification gates. |

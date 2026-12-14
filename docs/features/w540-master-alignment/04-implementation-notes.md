# Implementation Notes — W-540 Master Backend Alignment (`w540-master-alignment`)

| Field | Value |
|---|---|
| Slug | `w540-master-alignment` |
| Branch | `feature/w540-master-alignment` |
| Base | `origin/development` (`7ff891a`) |
| Backend Source | `this-is-thiru/wealthlens` `master` (`e514944`) |
| Date | 2026-12-14 |

---

## 1. What Was Built (4 Implementation Commits)

### WI-1 (`390effd`) — Retire Removed Legacy Endpoints (`W-540m`) & Migrate `TaxFilingComponent`
- **Removed dead methods from `TransactionService` (`src/app/core/services/transaction.service.ts`):**
  - `getHeldTradesPage`, `answerHeldTrade`, `getOpenHeldTradesCount`, `getTemporaryTransactions`, `redriveTemporaryTransactions`.
- **Removed dead types from `src/app/shared/models/asset-request.model.ts`:**
  - `TemporaryTransactionResponse`, `HeldTradeResponse`, `HeldTradeAnswerRequest`, `TemporaryTransactionReason`.
- **Migrated `TaxFilingComponent.loadTemporary()` (`src/app/features/tax-filing/pages/tax-filing/tax-filing.component.ts`):**
  - Replaced legacy `TransactionService.getTemporaryTransactions()` with `PendingTradeService.list(email)` and mapped `PendingTradeItem[]` into the Tax Filing summary panel.
- **Specs updated:** `transaction.service.spec.ts` (removed obsolete specs), `tax-filing.component.spec.ts` (mocked `PendingTradeService.list`).

### WI-2 (`2cc7b79`) — Buyback Tender Window (`W-540f`), Optional Ex-Date (`W-561`) & Fyers Note (`W-540g`)
- **`src/app/shared/models/pending-trade.model.ts`:**
  - Added `'INSIDE_TENDER_WINDOW'` and `'OFFSETTING_PAIR'` to `PendingTradeReason`.
  - Added `'TENDER'` to `PendingTradeResolutionChoice`.
  - Added `acceptedQuantity?: number | null` to `PendingTradeResolveRequest`.
- **`PendingTradesTableComponent` (`src/app/features/investments-tracking/components/pending-trades-table/`):**
  - Added `choicesForRow(row)` helper returning `'TENDER'` + `'CANCEL'` for `INSIDE_TENDER_WINDOW` rows and `'SKIP'` + `'CANCEL'` for other pending reasons.
  - Added `acceptedQuantity` numeric input (shown when `'TENDER'` is selected; defaults/validates positive quantity and submits `acceptedQuantity` in `PendingTradeResolveRequest`).
- **`CorporateActionDto` & `AddCorporateActionComponent` (`src/app/shared/models/corporate-action.model.ts`, `src/app/features/investments-tracking/components/add-corporate-action/`):**
  - Made `exDate?: string` optional on `CorporateActionDto` and relaxed client validation when `actionType === 'BUYBACK'`.
- **`upload-validation.util.ts` (`src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.ts`):**
  - Updated Fyers format hint note to reflect backend support for `Delivery` / `-` product types and alphanumeric exchange/order IDs.
- **Specs updated:** `pending-trades-table.component.spec.ts`.

### WI-3 (`1014adf`) — Holdings Reconciliation `replayedQuantity` & `likelyCauses` (`W-540o`)
- **`src/app/shared/models/portfolio-analytics-api.models.ts`:**
  - Added `ReconciliationCause` type and `replayedQuantity?: number | null`, `likelyCauses?: ReconciliationCause[] | null` on `HoldingsReconciliationRow`.
- **`HoldingsReconciliationPanelComponent` (`src/app/features/portfolio-analytics/components/holdings-reconciliation-panel/`):**
  - Replaced native `<select id="recon-broker">` with shared `<ui-select>` to complete app-wide `<ui-select>` standardization.
  - Displayed `Replayed: X` metric and `causeTone` / `causeLabel` badges for `likelyCauses`.
- **Specs updated:** `holdings-reconciliation-panel.component.spec.ts`.

### WI-4 (`318d729`) — Trade Amendments (`W-540k`) & `TransactionResponse` Updates
- **`src/app/shared/models/transactions-response.model.ts`:**
  - Added `intradayProfit?: number | null` and `voidedAt?: string | null` to `TransactionsResponse`.
- **`src/app/shared/models/trade-amendment.model.ts`:**
  - Created `AmendmentKind` (`'VOID' | 'AMEND'`), `TradeAmendmentRequest`, and `TradeAmendmentResponse`.
- **`TransactionService` (`src/app/core/services/transaction.service.ts`) & `HoldingRebuildService` (`src/app/features/admin/services/holding-rebuild.service.ts`):**
  - Added `amendTrade(transactionId, req)` (`POST /api/v1/me/portfolio/transactions/{id}/amendments`) and `getTradeAmendments()` (`GET /api/v1/me/portfolio/transactions/amendments`).
  - Added `amendUserTrade(email, transactionId, req)` (`POST /api/v1/admin/portfolio/users/{email}/transactions/{id}/amendments`).
- **`TradeAmendmentsPanelComponent` (`src/app/features/investments-tracking/components/trade-amendments-panel/`):**
  - Implemented trade Void/Amend form (`VOID` / `AMEND`, `reason`, optional `price`, `quantity`, `tradeTime`, `notes`) with mandatory Danger `ConfirmDialogService` confirmation before submitting, plus an Audit History table.
- **`TempCorporateTabsComponent` (`src/app/features/investments-tracking/components/temp-corporate-tabs/`):**
  - Added 4th non-admin tab `'amendments'` (`{ label: 'Amendments', value: 'amendments', icon: 'edit' }`).
- **Specs added/updated:** `transaction.service.spec.ts`, `holding-rebuild.service.spec.ts`, `trade-amendments-panel.component.spec.ts`, `temp-corporate-tabs.component.spec.ts`.

---

## 2. Verification Results (Docker-Free, Rule 11)

All checks ran locally after the final WI-4 edit (`task-5248`):
- `npm run format:changed` → **PASS** (32 changed files formatted)
- `npm run verify` (`eslint src`, `check-format.mjs`, `ngc -p tsconfig.app.json --noEmit && tsc -p tsconfig.spec.json --noEmit`) → **PASS** (exit code 0)
- `npm run test:ci` (`ng test --configuration=ci`) → **PASS** (`107 passed (107)` test files, `495 passed (495)` tests; Statements `76.5%`, Branches `66.94%`, Functions `72.45%`, Lines `77.27%`)
- `npm run build` (`ng build`) → **PASS** (production bundle built cleanly)

---

## 3. Deviations, Limitations & Follow-Ups
- **Rule 7 Waiver:** Unit tests (`*.spec.ts`) were added/updated and executed via `npm run test:ci` under the feature-scoped Rule 7 waiver.
- **No live backend / browser execution yet:** All API contracts were verified against `this-is-thiru/wealthlens` `master` (`e514944`) source code and exercised via Vitest `HttpTestingController` specs. Live end-to-end browser verification remains `Not Run` in `05-manual-test-cases.md`.
- **Out of scope (not modified):** `POST /api/v1/public/finances/chits/monthly` (`W-563`, handled on `origin/feature/chit-fund-calculator`) and unmerged `m1.31.1-runlog` (`61d4ad0`).

---

## 4. How to Run Locally
```powershell
npm install
npm run verify
npm run test:ci
npm run build
npm start
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Recorded WI-1..WI-4 commits (`390effd`, `2cc7b79`, `1014adf`, `318d729`), post-edit verification results, and notes for WI-5. |

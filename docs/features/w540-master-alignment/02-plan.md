# Phase 2 — Plan: W-540 Master Backend Alignment (`w540-master-alignment`)

- **Feature slug:** `w540-master-alignment` (Row `#30`)
- **Branch:** `feature/w540-master-alignment` from `origin/development` (`7ff891a`)

## 1. Work Breakdown (4 Independently Buildable, Testable & Committable Units + Verification)
1. **WI-1 — Retire Removed Legacy Endpoints (`W-540m`) & Fix `TaxFilingComponent`:**
   - Remove `getHeldTradesPage`, `answerHeldTrade`, `getOpenHeldTradesCount`, `getTemporaryTransactions`, `redriveTemporaryTransactions` from `TransactionService` (`src/app/core/services/transaction.service.ts`) and obsolete `HeldTradeSummary`, `HeldTradeResponse`, `HeldTradeAnswerRequest`, `RedriveResult` interfaces from `asset-request.model.ts` (keep `HeldTradeSource` used by `PendingTradeResponse`).
   - Update `TaxFilingComponent.loadTemporary()` to query `PendingTradeService.listPending(userEmail, 'PENDING', 0, 200)` instead of the deleted `/temporary-transactions` endpoint, and update `tax-filing.component.spec.ts` & `transaction.service.spec.ts`.
   - Clean up any legacy references in `rewrite-skipped-reason.util.ts` / `portfolio-stocks.component.ts` if needed.
2. **WI-2 — Buyback Tender Window (`W-540f`), Optional Ex-Date (`W-561`) & Fyers Note (`W-540g`):**
   - Update `pending-trade.model.ts` (`INSIDE_TENDER_WINDOW`, `OFFSETTING_PAIR`, `TENDER`, `acceptedQuantity`).
   - Update `PendingTradesTableComponent`: add `REASON_LABELS` for both new reason codes, show `Tender` resolution choice when `reasonCode === 'INSIDE_TENDER_WINDOW'`, add `acceptedQuantity` numeric input (validated `>= 0`, `<= row.quantity`), and send `acceptedQuantity` when `resolution === 'TENDER'`.
   - Update `AddCorporateActionComponent`: allow `BUYBACK` without `exDate` (require `exDate || recordDate` for `BUYBACK`, keep `exDate` required for all other action types; send `exDate` only when present).
   - Update `BROKER_FORMAT_SPECS.FYERS.note` in `upload-validation.util.ts`.
3. **WI-3 — Holdings Reconciliation `replayedQuantity` & `likelyCauses` (`W-540o`):**
   - Add `ReconciliationCause` type + `replayedQuantity?: number | null` on `ReconciliationAppSide` + `likelyCauses?: ReconciliationCause[]` on `ReconciliationLine` in `portfolio-analytics-api.models.ts`.
   - Render `replayedQuantity` (subtle secondary caption when it differs from `openQuantity`) and human-readable `likelyCauses` badges in `HoldingsReconciliationPanelComponent`, and replace raw `<select id="recon-broker">` with `<ui-select>`.
4. **WI-4 — Trade Amendments (`W-540k`) & `TransactionResponse` Updates:**
   - Add `intradayProfit?: number | null` and `voidedAt?: string | null` on `TransactionsResponse` (`asset-request.model.ts`).
   - Add `AmendmentKind`, `TradeAmendmentRequest`, `TradeAmendmentResponse` models + `TransactionService.amendTrade()`, `TransactionService.getTradeAmendments()`, and `HoldingRebuildService.amendUserTrade()` (`@AdminApi`).
   - Add Trade Amendments UI (Void / Amend trade form + paginated Audit History table) in `TempCorporateTabsComponent` (or a clean standalone `TradeAmendmentsPanelComponent`) and Admin `AdminConsoleComponent` Holding Rebuild tab, respecting Demo-mode restrictions & `ConfirmDialogService` on `VOID`.
5. **WI-5 — Full Verification & Phase 5 Checklist:**
   - `npm run format:changed` (×2), `npm run verify`, `npm run test:ci`, `npm run build` (Docker-free, Rule 11), `04-implementation-notes.md`, and `05-manual-test-cases.md` (all `Not Run`).

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initial Phase 2 Plan for `w540-master-alignment`. |

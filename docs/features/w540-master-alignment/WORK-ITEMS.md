# Work Items — W-540 Master Backend Alignment (`w540-master-alignment`)

Strict dependency order. Every code item (`WI-1`–`WI-4`) is independently buildable, testable, and committable on its own.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Retire Removed Legacy Endpoints (`W-540m`) & Migrate `TaxFilingComponent`** | — | DONE |
| WI-1.1 | Remove deleted `/temporary-transactions` and `/held-trades` methods/types from `TransactionService` & `asset-request.model.ts`, migrate `TaxFilingComponent.loadTemporary()` to `PendingTradeService`, and update specs. | — | DONE |
| **WI-2** | **Buyback Tender Window (`W-540f`), Optional Ex-Date (`W-561`) & Fyers Note (`W-540g`)** | — | DONE |
| WI-2.1 | Add `INSIDE_TENDER_WINDOW`, `OFFSETTING_PAIR`, `TENDER`, and `acceptedQuantity` to `pending-trade.model.ts` & `PendingTradesTableComponent`; make `exDate` optional for `BUYBACK` in `AddCorporateActionComponent`; update Fyers note in `upload-validation.util.ts` + specs. | — | DONE |
| **WI-3** | **Holdings Reconciliation `replayedQuantity` & `likelyCauses` (`W-540o`)** | — | DONE |
| WI-3.1 | Add `ReconciliationCause` & `replayedQuantity` to `portfolio-analytics-api.models.ts`, display them in `HoldingsReconciliationPanelComponent`, replace `<select id="recon-broker">` with `<ui-select>`, and update specs. | — | DONE |
| **WI-4** | **Trade Amendments (`W-540k`) & `TransactionResponse` Updates** | — | DONE |
| WI-4.1 | Add `intradayProfit`/`voidedAt`, `TradeAmendmentRequest`/`Response` models, `TransactionService` & `HoldingRebuildService` amendment methods, and `TradeAmendmentsPanelComponent` (Void/Amend + Audit History) + specs. | — | DONE |
| **WI-5** | **Full Verification & Implementation Notes** | WI-1..WI-4 | DONE |
| WI-5.1 | Run `npm run verify`, `npm run test:ci`, `npm run build` (Docker-free, Rule 11), write `04-implementation-notes.md`, and complete Phase 5 `05-manual-test-cases.md`. | WI-1.1..WI-4.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Populated `WI-1.1`–`WI-5.1` for `w540-master-alignment`. |
| 1.1 | 2026-12-14 | Marked `WI-1`–`WI-5` as `IN_REVIEW` after Phase 4 commits and Phase 5 checklist completion. |
| 1.2 | 2026-12-14 | Marked `WI-1`–`WI-5` as `DONE` for Phase 6 commit & push. |

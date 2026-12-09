# Work Items — Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`admin-isin-alignment`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.
Every work item (`WI-1`–`WI-4`) is independently buildable, testable, and committable on its own.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Admin Tax Job Failures Dead-Letter Queue (`W-488`, Commit 1)** | — | DONE |
| WI-1.1 | Add `JobFailureResponse` to `admin-operations.model.ts`, add `getJobFailures()` (`GET /api/v1/admin/tax/jobs/failures`) & `dismissJobFailure()` (`DELETE /api/v1/admin/tax/jobs/failures/{id}`) to `admin-operations.service.{ts,spec.ts}`, and wire the paginated Open Job Failures queue + confirmed Dismiss UI into `admin-console.component.{ts,html,spec.ts}` | — | DONE |
| **WI-2** | **Admin ISIN Validity & Stock Code Fold (`W-521`, `W-532`, Commit 2)** | — | DONE |
| WI-2.1 | Extend `admin-instruments.model.ts` (`validFrom`/`validTo`, `IsinValidityRequest`, `StockCodeFoldRequest`, `StockCodeFold`, ISIN & date-range validators), add `setIsinValidity()` & `foldStockCode()` to `admin-instruments.service.{ts,spec.ts}`, and update `admin-instruments-panel.component.{ts,html,spec.ts}` with ISIN validity registration/inline edit + 5th **Stock Code Fold** sub-tab with Danger `ConfirmDialogService` and 11-count receipt | — | DONE |
| **WI-3** | **Corporate Actions `ISIN_CHANGE`, `toIsin` & `DemergerStock.isin` (`W-523`, Commit 3)** | — | DONE |
| WI-3.1 | Update `corporate-action.model.ts` (`ISIN_CHANGE`, `toIsin`, `DemergerStock.isin`), add conditional `toIsin`/demerger `isin` inputs with ISIN validation and blank-to-omit normalization in `add-corporate-action.component.{ts,html,spec.ts}`, and render `ISIN_CHANGE` / `toIsin` in `corporate-action-list` & `corporate-action-effect.{ts,spec.ts}` | — | DONE |
| **WI-4** | **Portfolio Trades `isin` & Holdings Reconciliation `isinNotice` (`W-522`, `W-523`, Commit 4)** | — | DONE |
| WI-4.1 | Add optional `isin` to `asset-request.model.ts` & `transactions-response.model.ts`, add optional `isinNotice` to `ReconciliationLine` in `portfolio-analytics-api.models.ts`, and render `isinNotice` warning callout in `holdings-reconciliation-panel.component.{ts,html,spec.ts}` | — | DONE |
| **WI-5** | **Full Verification & Implementation Notes** | WI-1, WI-2, WI-3, WI-4 | DONE |
| WI-5.1 | Run `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci` (record coverage vs `76.02%` baseline on `origin/development` `e3a21f7`), `npm run build` (Rule 11 Docker-free), and write `04-implementation-notes.md` | WI-1.1, WI-2.1, WI-3.1, WI-4.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake. |
| 1.1 | 2026-12-09 | Populated 5 work items (`WI-1.1`–`WI-5.1`) split into 4 independently buildable & committable units for Phase 2 Planning. |
| 1.2 | 2026-12-09 | Phase 6 approved; marked `WI-1.1`–`WI-5.1` and parent items `DONE` for docs commit & push. |

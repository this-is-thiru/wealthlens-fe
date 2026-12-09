# Work Items — AccountType & holdsPortfolio Removal + Dead Endpoint Cleanup (`account-type-holds-portfolio-removal`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

**Commit Independence Note (Phase 2 Adjustment #1):** Because deleting `AccountType` / `ALLOWED_ACCOUNT_TYPES` in `asset-request.model.ts` directly affects `UploadTransactionsComponent`, the original `WI-1` (models/services) and `WI-2` (upload/broker-import UI) are merged into a single self-contained `WI-1` so **every single work item (`WI-1`, `WI-2`, `WI-3`) compiles and passes tests independently as its own commit**.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **AccountType Removal & Broker Import `accountHolderId` Dropdown (Commit 1 — self-contained)** | — | DONE |
| WI-1.1 | Delete `AccountType` & `ALLOWED_ACCOUNT_TYPES`, replace `accountType`/`accountHolder` with optional `accountHolderId` in `asset-request.model.ts`; update `TransactionService.importBrokerTradebook()` (omit multipart `accountHolderId` when unselected; never send `''` or `accountType`) & `setBrokerImportStart()` (send JSON `accountHolderId: null` when unselected; never `''`); update `UploadTransactionsComponent` (`accountHolderId` dropdown from `AccountHolderService.getAccountHolders()` with `"My Own Account (Default)"` + non-blocking inline error state); update specs with selected vs unselected assertions & preserve `tax-filing.service.spec.ts` `holdsPortfolio === undefined` guard | — | DONE |
| **WI-2** | **Remove Deleted "Move Outsourced" Workflow (Commit 2 — self-contained)** | — | DONE |
| WI-2.1 | Remove `OutsourcedTradeMoveResponse` & `moveOutsourcedFromOwn()` from `account-holder.service.{ts,spec.ts}` and remove "Move Outsourced" UI/handlers/specs from `account-holders-panel.component.{ts,html,spec.ts}` | — | DONE |
| **WI-3** | **Remove Deleted Admin "P&L Rebuild" Workflow (Commit 3 — self-contained)** | — | DONE |
| WI-3.1 | Remove `ProfitAndLossRebuildResponse` from `admin-operations.model.ts`, remove `rebuildProfitAndLoss()` from `admin-operations.service.{ts,spec.ts}`, and remove the P&L Rebuild tab/handlers/specs from `admin-console.component.{ts,html,spec.ts}` (defaulting `activeTab` to `'tax-jobs'`; confirmed `activeTab` is not persisted) | — | DONE |
| **WI-4** | **Full Verification, Network Payload Check & Implementation Notes** | WI-1, WI-2, WI-3 | DONE |
| WI-4.1 | Run `npm run format:changed` (×2), `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` (Rule 11 Docker-free), record broker import selected/unselected payload verification & manual browser smoke-check status in `04-implementation-notes.md` | WI-1.1, WI-2.1, WI-3.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake. |
| 1.1 | 2026-12-09 | Populated 5 work items (`WI-1.1`–`WI-5.1`) for Phase 2 Planning. |
| 1.2 | 2026-12-09 | Merged original `WI-1` & `WI-2` into `WI-1` for independent commit compilation/test pass; added empty-holder (`omit` vs `null`) assertions, non-blocking dropdown error state, confirmed non-persisted `activeTab`, and manual network smoke-check tracking. |
| 1.3 | 2026-12-09 | Phase 6 approved; marked `WI-1.1`–`WI-4.1` and parent items `DONE` for docs commit & push. |

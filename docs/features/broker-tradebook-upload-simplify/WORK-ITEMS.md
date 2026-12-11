# Work Items — Simplify Upload Transactions (`broker-tradebook-upload-simplify`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.
Every work item (`WI-1`–`WI-4`) is independently buildable, testable, and committable on its own.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Broker Tradebook Preview Parser Utility (Commit 1)** | — | DONE |
| WI-1.1 | Create `broker-tradebook-preview.util.{ts,spec.ts}` parsing Zerodha `.xlsx` (skipping metadata banner), Upstox `.xlsx` (3 layouts + skipping transition notice), and Fyers `.csv` (skipping PII label lines + stripping `="..."` IDs) with mismatch warning & fallback preview | — | DONE |
| **WI-2** | **Archive Excel Template Upload Component (Commit 2)** | — | DONE |
| WI-2.1 | Create standalone `ExcelTemplateUploadComponent` (`excel-template-upload.component.{ts,html,spec.ts}`) moving Excel template upload/preview/download code (with "Official Template Columns" strip removed) so it compiles cleanly without being rendered in `UploadTransactionsComponent` | — | DONE |
| **WI-3** | **Create `BrokerTradebookUploadComponent` with 3-Step Flow & File Preview (Commit 3)** | WI-1 | DONE |
| WI-3.1 | Create `BrokerTradebookUploadComponent` (`broker-tradebook-upload.component.{ts,html,spec.ts}`) implementing `1. Broker & Holder → 2. Drop File & Preview → 3. Import` (optional `accountHolderId` dropdown, collapsible Import Start Date, searchable File Preview table capped at 100 rows, mismatch warning, progress & result alerts) | WI-1.1 | DONE |
| **WI-4** | **Slim `UploadTransactionsComponent` Shell (Commit 4)** | WI-2, WI-3 | DONE |
| WI-4.1 | Refactor `upload-transactions.component.{ts,html,spec.ts}` into a clean ~100-line shell holding `<app-expansion-panel>`, shared pre-upload blocker banners, and `<app-broker-tradebook-upload>` (removing mode tabs, Excel template rendering, and duplicate `<app-broker-import-panel>`) | WI-2.1, WI-3.1 | DONE |
| **WI-5** | **Full Verification & Implementation Notes** | WI-4 | DONE |
| WI-5.1 | Run `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci` (record coverage vs `76.05%` baseline on `origin/development` `72f5b76`), `npm run build` (Rule 11 Docker-free), and write `04-implementation-notes.md` | WI-4.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake. |
| 1.1 | 2026-12-10 | Populated 5 work items (`WI-1.1`–`WI-5.1`) split into 4 independently buildable & committable units for Phase 2 Planning. |

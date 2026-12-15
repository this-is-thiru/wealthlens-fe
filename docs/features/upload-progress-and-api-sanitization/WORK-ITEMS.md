# Work Items — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

Per Phase 0–5 autonomous instructions, **no Git staging, commits, pushes, or PRs** will be performed until after Phase 5 review.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Central API Endpoint Sanitizer & App-Wide Wiring** | — | DONE |
| WI-1.1 | Create `api-text-sanitizer.util.ts` (+ `.spec.ts`) and wire `sanitizeApiEndpoints()` into `extractErrorMessage()`, `NotificationService.addNotification()`, and `TransactionService.interpretUploadResponse()`. | — | DONE |
| **WI-2** | **Remove Hardcoded Visible `/api/v1/...` Copy from UI Templates** | — | DONE |
| WI-2.1 | Remove hardcoded `/api/v1/...` paths from `portfolio-analytics.component.html` and `admin-console.component.html`. | — | DONE |
| **WI-3** | **Two-Phase Upload Progress & Spinner Alignment** | WI-1 | DONE |
| WI-3.1 | Implement `'idle' \| 'uploading' \| 'processing'` phases in `BrokerTradebookUploadComponent` and `ExcelTemplateUploadComponent`, eliminating premature `100%` while server processing is pending, and add unit tests. | WI-1.1 | DONE |
| **WI-4** | **Full Verification, Implementation Notes & Manual Test Checklist** | WI-1..WI-3 | DONE |
| WI-4.1 | Run `npm run format:changed`, `npm run verify`, `npm run test:ci`, `npm run build` (Docker-free, Rule 11), write `04-implementation-notes.md` and `05-manual-test-cases.md` (all `Not Run`), and update `STATUS.md` & `BACKLOG.md`. | WI-1.1..WI-3.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Initialized `WORK-ITEMS.md` during Phase 0 Intake. |
| 1.1 | 2026-12-15 | Populated `WI-1.1`–`WI-4.1` during Phase 2 Planning. |
| 1.2 | 2026-12-15 | Marked `WI-1`–`WI-4` as `IN_REVIEW` after Phase 4 verification and Phase 5 checklist completion (uncommitted per stop instructions). |
| 1.3 | 2026-12-15 | Marked `WI-1`–`WI-4` as `DONE` for Phase 6 commit & push. |

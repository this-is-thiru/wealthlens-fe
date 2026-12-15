# Work Items — Transactions & Corporate Actions UX Simplification (`transactions-corporate-actions-ux`)

Per autonomous Phase 2–5 instructions, **no Git staging, commits, pushes, or PRs** will be performed until after Phase 5 review.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **3-Tab Consolidation, Primary Action First & Full Cross-Tab Refresh** | — | DONE |
| WI-1.1 | Consolidate `TempCorporateTabsComponent` to 3 tabs (`Pending Trades`, `Corporate Actions`, `Trade Fixes & History`), move `CorporateActionPerformFormComponent` above `CorporateActionListComponent`, hide admin *Execution order* card & fix stale copy in `CorporateActionListComponent` when `adminMode = false`, wire full `refresh()`, and update specs. | — | DONE |
| **WI-2** | **Self-Guided `PendingTradesTableComponent`** | WI-1 | DONE |
| WI-2.1 | Disable `Release` when `totalElements === 0` + add tooltip, add 1-click **"Apply Corporate Actions →"** shortcut on `AWAITING_CORPORATE_ACTION` rows, add empty-state quick links, and update specs. | WI-1.1 | DONE |
| **WI-3** | **Searchable Recorded-Trade Picker in `TradeAmendmentsPanelComponent`** | — | DONE |
| WI-3.1 | Load user's non-voided recorded trades via `TransactionService.getUserTransactions(email)`, add searchable trade picker auto-filling `transactionId` + manual UUID fallback toggle, and add unit tests. | — | DONE |
| **WI-4** | **Full Verification, Implementation Notes & Manual Test Checklist** | WI-1..WI-3 | DONE |
| WI-4.1 | Run `npm run format:changed`, `npm run verify`, `npm run test:ci`, `npm run build` (Docker-free, Rule 11), write `04-implementation-notes.md` and `05-manual-test-cases.md` (all `Not Run`), and update `STATUS.md` & `BACKLOG.md`. | WI-1.1..WI-3.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Initialized `WORK-ITEMS.md` during Phase 0 Intake. |
| 1.1 | 2026-12-16 | Populated `WI-1.1`–`WI-4.1` during Phase 2 Planning. |
| 1.2 | 2026-12-16 | Marked `WI-1`–`WI-4` as `IN_REVIEW` after Phase 4 verification and Phase 5 manual test checklist completion (uncommitted per stop instructions). |
| 1.3 | 2026-12-16 | Marked `WI-1`–`WI-4` as `DONE` for Phase 6 commit & push. |

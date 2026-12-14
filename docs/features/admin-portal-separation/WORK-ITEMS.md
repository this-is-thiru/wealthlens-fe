# Work Items — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

Every work item is independently buildable and testable. Per Phase 1 approval restrictions, **no Git staging, commits, pushes, or PRs** will be performed until after Phase 5 review.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Standalone Admin Portal Shell & Child Routes (`/admin/*`)** | — | DONE |
| WI-1.1 | Create `AdminPortalShellComponent` (sidebar, topbar, mobile drawer, sign-out, Back to WealthLens), move `/admin` out of `HeaderComponent` in `app.routes.ts`, wire all 7 child routes in `admin.routes.ts`, add portal section mode to `AdminConsoleComponent`, and add unit tests. | — | DONE |
| **WI-2** | **Move Corporate Actions Admin to `/admin/corporate-actions` & Clean `/investments-tracking`** | WI-1 | DONE |
| WI-2.1 | Add `@Input() adminMode = false` to `CorporateActionListComponent`, create `AdminCorporateActionsComponent` at `/admin/corporate-actions`, remove `Add Action` tab from `TempCorporateTabsComponent`, add `SUPER_USER`-only new-tab cross-link to `/admin/corporate-actions`, and update specs. | WI-1.1 | DONE |
| **WI-3** | **Admin Trade Amendments (`amendUserTrade`) & New-Tab Header Admin Link** | WI-1 | DONE |
| WI-3.1 | Add Admin Void/Amend User Trade card (with Danger `ConfirmDialogService`) inside `/admin/holding-rebuild` wired to `HoldingRebuildService.amendUserTrade()`, update `HeaderComponent` Admin nav link to open in a new tab (`target="_blank" rel="noopener noreferrer"`), and add/update specs. | WI-1.1 | DONE |
| **WI-4** | **Full Verification, Implementation Notes & Manual Test Checklist** | WI-1..WI-3 | DONE |
| WI-4.1 | Run `npm run format:changed`, `npm run verify`, `npm run test:ci`, `npm run build` (Docker-free, Rule 11), write `04-implementation-notes.md` and `05-manual-test-cases.md` (all `Not Run`), and update `STATUS.md` & `BACKLOG.md`. | WI-1.1..WI-3.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initialized `WORK-ITEMS.md` during Phase 0 Intake. |
| 1.1 | 2026-12-14 | Populated `WI-1.1`–`WI-4.1` during Phase 2 Planning. |
| 1.2 | 2026-12-14 | Marked `WI-1`–`WI-4` as `IN_REVIEW` after Phase 4 verification and Phase 5 manual test checklist completion (uncommitted per stop instructions). |
| 1.3 | 2026-12-14 | Marked `WI-1`–`WI-4` as `DONE` for Phase 6 commit & push. |

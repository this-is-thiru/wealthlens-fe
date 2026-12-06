# Work Items — Admin Operations Console — Milestone 1 (`admin-operations-console`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Admin Models, `AdminOperationsService` & Existing Admin URL Bug Fixes** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/admin/models/admin-operations.model.ts` (`ProfitAndLossRebuildResponse`, `KNOWN_TAX_JOBS`, `JobRunReceipt`, `GazetteLeadResponse`, `GazetteCursorRequest`, `GazetteCursorResponse`, `PagedAdminResponse`) and `src/app/features/admin/services/admin-operations.service.ts` + `.spec.ts` | — | IN_REVIEW |
| WI-1.2 | Fix the 2 discovered admin URL bugs + add missing Charges Admin methods (`BrokerChargesService`: fix `/user-charges/users/{email}/reconciliation`, add `applyShippedSchedule`, `getAdminUserChargeGaps`, `getAdminUserChargeContractNote`; `CorporateActionService`: fix `PUT /{id}/perform`) with regression tests in `.spec.ts` | — | IN_REVIEW |
| **WI-2** | **Lazy `/admin` Route, Guard Stack & `SUPER_USER`-Only Navigation** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `src/app/features/admin/admin.routes.ts`, register lazy `/admin` in `src/app/app.routes.ts` with `canActivate: [authGuard, blockDemoGuard, superUserGuard]`, and add `SUPER_USER`-only `Admin` nav item in `HeaderComponent` + unit tests verifying zero admin nav visibility for `Guest`, `Demo`, and `USER` | WI-1.1 | IN_REVIEW |
| **WI-3** | **`AdminConsoleComponent` (4 Milestone 1 Tabs & Destructive Safeguards)** | WI-2 | IN_REVIEW |
| WI-3.1 | Create `AdminConsoleComponent` (`.ts`, `.html`, `.spec.ts`) with 4 `ui-tabs`: (1) P&L Rebuild (dry-run-first + Danger confirmation for live write), (2) Tax Jobs (7 verified jobs + confirmation + lease-held receipt), (3) Gazette Watch (paginated leads + cursor seeding), and (4) Charges Admin (drift + Danger `applyShipped`, user charge gaps, reconciliation & contract note) | WI-1.2, WI-2.1 | IN_REVIEW |
| **WI-4** | **Full Verification & Implementation Notes** | WI-3 | IN_REVIEW |
| WI-4.1 | Run `npm run format:changed` (×2), `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` (Rule 11 Docker-free), and write `04-implementation-notes.md` | WI-3.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake. |
| 1.1 | 2026-12-06 | Populated 5 granular work items (`WI-1.1`–`WI-4.1`) in strict dependency order for Phase 2 Planning (Milestone 1). |
| 1.2 | 2026-12-06 | Phase 2 approved; Phase 3 Design (`03-design.md`) completed for Milestone 1 (`WI-1.1`–`WI-4.1` remain `TODO` until Phase 4 approval). |
| 1.3 | 2026-12-06 | Phase 4 approved; all 5 sub-items remain `IN_REVIEW` through Phase 5 Manual Test Checklist (`05-manual-test-cases.md`) until Phase 6 completion. |
| 1.4 | 2026-12-06 | Phase 5 approved; Phase 6 Commit & Push Preparation complete (read-only Git audit + 4-commit manifest); awaiting explicit approval to commit & push. |

# Work Items — Admin Operations Console — Milestone 2 (`admin-dpdp-privacy`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **DPDP Privacy Models, UTC Timestamp Utility & `AdminPrivacyService`** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/admin/utils/admin-datetime.util.ts` + `.spec.ts` (`localDateTimeInputToBackendUtc`, `formatDateAsBackendUtc`, `formatUtcDisplay`, DST spring-forward check, positive/negative offsets, seconds, and month/year boundary tests) | — | IN_REVIEW |
| WI-1.2 | Create `src/app/features/admin/models/admin-privacy.model.ts` and `src/app/features/admin/services/admin-privacy.service.ts` + `.spec.ts` covering all 10 `/api/v1/admin/privacy/*` endpoints (`GrievanceQueueController` 2, `AccountErasureAdminController` 2, `BreachNoticeController` 6) with zero mock fallback | WI-1.1 | IN_REVIEW |
| **WI-2** | **`AdminPrivacyPanelComponent` (3 DPDP Sub-Sections & Danger Safeguards)** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `src/app/features/admin/components/admin-privacy-panel/admin-privacy-panel.component.{ts,html,spec.ts}` with 3 segmented sub-tabs: Grievance Queue (list + answer), Account Erasure (lookup + Danger reapply with UTC preview), and Breach Notices (create with `BreachScope` & Danger confirmation, `BreachCase.id` capture, `noticeId` report lookup, Board intimated/report-sent/extension & emailed actions) | WI-1.2 | IN_REVIEW |
| **WI-3** | **Integrate 5th `DPDP Privacy` Tab into `AdminConsoleComponent`** | WI-2 | IN_REVIEW |
| WI-3.1 | Add `{ label: 'DPDP Privacy', value: 'dpdp-privacy', icon: 'Lock' }` tab to `AdminConsoleComponent` (preserving all 4 Milestone 1 tabs & `SUPER_USER` route guard) + update `admin-console.component.spec.ts` | WI-2.1 | IN_REVIEW |
| **WI-4** | **Full Verification & Implementation Notes** | WI-3 | IN_REVIEW |
| WI-4.1 | Run `npm run format:changed` (×2), `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` (Rule 11 Docker-free), and write `04-implementation-notes.md` | WI-3.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake (Milestone 2). |
| 1.1 | 2026-12-07 | Populated 5 granular work items (`WI-1.1`–`WI-4.1`) in strict dependency order for Phase 2 Planning (Milestone 2, tracing all 10 DPDP Privacy endpoints). |
| 1.2 | 2026-12-07 | Phase 2 approved; Phase 3 Design (`03-design.md`) completed for Milestone 2 (`WI-1.1`–`WI-4.1` remain `TODO` until Phase 4 approval). |
| 1.3 | 2026-12-07 | Phase 4 approved; all 5 sub-items remain `IN_REVIEW` through Phase 5 Manual Test Checklist (`05-manual-test-cases.md`) until Phase 6 completion. |
| 1.4 | 2026-12-07 | Phase 5 approved; Phase 6 Commit & Push Preparation complete (read-only Git audit + 3-commit manifest); awaiting explicit approval to commit & push. |

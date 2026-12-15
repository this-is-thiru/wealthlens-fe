# Status — Transactions & Corporate Actions UX Simplification (`transactions-corporate-actions-ux`)

| Field | Value |
|---|---|
| Slug | `transactions-corporate-actions-ux` |
| Track | Feature (Pure UI/UX Simplification — Zero Backend Changes) |
| YouTrack | — |
| Branch | `feature/transactions-corporate-actions-ux` (branched from verified `origin/development` at `392bec3`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-16 01:18 |

## Goal
Simplify the user-facing **Transactions & Corporate Actions** workflow (`/investments-tracking` → `TempCorporateTabsComponent`) with zero feature loss and zero backend changes:
1. **3 Clear Task-Oriented Tabs:** Consolidate 4 technical tabs into 3 intuitive tabs:
   - **Pending Trades** (amber badge when `> 0`)
   - **Corporate Actions** (Apply for Quarter on top → compact catalog below)
   - **Trade Fixes & History** (Void/Amend a Trade + sub-toggle between Amendment Audit Log & Holding Rebuild Corrections)
2. **Corporate Actions Primary Action First:** Move `CorporateActionPerformFormComponent` (*Apply corporate actions for a quarter*) above the read-only catalog, and hide the admin-focused *Execution order* card when `adminMode = false`.
3. **Self-Guided Pending Trades:** Disable `Release` when `0` rows are pending with a clear tooltip; add a 1-click **"Apply Corporate Actions →"** shortcut on `AWAITING_CORPORATE_ACTION` rows; show a compact **"All caught up"** card with quick links when `0` trades are pending.
4. **Searchable Trade Picker in Amendments:** Replace raw Transaction UUID typing with a searchable **Pick a Recorded Trade** selector populated from existing user transactions (keeping an optional manual UUID fallback).
5. **Smart Panel Expansion & Full Cross-Tab Refresh:** Auto-switch to `Pending Trades` when an upload finishes with rows on hold, and ensure `TempCorporateTabsComponent.refresh()` refreshes all active child panels (`Pending Trades`, `Amendments`, `Corrections`).

## Scope & Constraints
- **Frontend only:** Consume existing `@MeApi` endpoints only; no backend changes.
- **Zero feature loss:** All Pending Trades resolutions (`RECORD`, `RECORD_CORRECTED`, `TENDER`, `NOT_A_TRADE`, `SAME_TRADE`), Corporate Actions catalog & quarterly perform, Trade Amendments (`VOID`/`AMEND` + history), and Holding Corrections remain 100% available.
- **Rule 7 waiver:** Approved (feature-scoped Vitest `*.spec.ts` unit tests via `npm run test:ci`).
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).
- **Base commit:** `origin/development` at `392bec3` (includes merged PR #60 `upload-progress-and-api-sanitization`).

## Approval Log
| Phase | Status | Date | Notes |
|---|---|---|---|
| 0 — Intake | APPROVED | 2026-12-16 | Approved Phase 0 Intake. |
| 1 — Discovery | APPROVED | 2026-12-16 | Approved autonomous continuation through Phase 5 (no Git stage/commit/push/PR). |
| 2 — Planning | DONE | 2026-12-16 | Completed `02-plan.md` & `WORK-ITEMS.md`. |
| 3 — Design | DONE | 2026-12-16 | Completed `03-design.md`. |
| 4 — Development | DONE | 2026-12-16 | Implemented `WI-1`–`WI-3` + verified `verify`, `test:ci` (110/110 files, 512/512 tests), `build` (`04-implementation-notes.md`). |
| 5 — Test Checklist | APPROVED | 2026-12-16 | Approved manual test checklist (12 cases, all `Not Run`). |
| 6 — Commit & Push | DONE | 2026-12-16 | Committed implementation + lifecycle docs and pushed `feature/transactions-corporate-actions-ux`. |

## Checkpoints

### Checkpoint 1 — 2026-12-16 01:07
- **Phase:** 0 — Intake
- **Last completed:** Verified `origin/development` at `392bec3`, created `docs/features/transactions-corporate-actions-ux/{STATUS,WORK-ITEMS}.md`, and added Row `#33` to `docs/BACKLOG.md`.
- **In progress:** Awaiting Phase 0 Intake approval.
- **Files touched:** `docs/features/transactions-corporate-actions-ux/STATUS.md`, `docs/features/transactions-corporate-actions-ux/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0 intake docs only; no app code touched, no branch created)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 1 — Discovery (`01-discovery.md`, read-only audit of `TempCorporateTabsComponent`, `PendingTradesTableComponent`, `CorporateActionListComponent`, `CorporateActionPerformFormComponent`, `TradeAmendmentsPanelComponent`, `HoldingCorrectionsListComponent`, and `TransactionService` transactions list API).

### Checkpoint 2 — 2026-12-16 01:09
- **Phase:** 1 — Discovery
- **Last completed:** Completed read-only audit and wrote `01-discovery.md` verifying `TransactionService.getUserTransactions(email)` (`TransactionsResponse`), `CorporateActionListComponent` stale copy & *Execution order* card, `PendingTradesTableComponent` `Release` & `AWAITING_CORPORATE_ACTION` row actions, and `TempCorporateTabsComponent` 3-tab consolidation.
- **In progress:** Awaiting Phase 1 Discovery approval.
- **Files touched:** `docs/features/transactions-corporate-actions-ux/{01-discovery,STATUS}.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0–1 docs only; zero app code changes, no branch created)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 2 — Planning (`02-plan.md` + `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-16 01:17
- **Phase:** Phases 2–5 (Planning, Design, Development, Manual Test Checklist)
- **Last completed:** Completed `02-plan.md`, `WORK-ITEMS.md`, `03-design.md`; created `feature/transactions-corporate-actions-ux` from `origin/development` (`392bec3`); implemented `WI-1`–`WI-3`; verified `npm run format:changed`, `npm run verify`, `npm run test:ci` (110/110 files, 512/512 tests, 76.21% lines), `npm run build`; wrote `04-implementation-notes.md` and `05-manual-test-cases.md` (12 cases, all `Not Run`).
- **In progress:** Awaiting Phase 5 review & Phase 6 authorization.
- **Files touched:** 9 modified app/spec files + `docs/features/transactions-corporate-actions-ux/*` + `docs/BACKLOG.md`
- **Uncommitted changes:** yes (nothing staged, committed, pushed, or PR'd)
- **Next exact step:** Stop and await Thiru's review and explicit authorization before Phase 6 (Git staging, commit, push, or PR actions).

### Checkpoint 4 — 2026-12-16 01:18
- **Phase:** 6 — Commit & Push
- **Last completed:** Marked `WI-1`–`WI-4`, `STATUS.md`, and `BACKLOG.md` Row `#33` as `DONE`, committing implementation + lifecycle docs and pushing `feature/transactions-corporate-actions-ux` to `origin`.
- **In progress:** None
- **Files touched:** `src/` (9 files) + `docs/features/transactions-corporate-actions-ux/*` + `docs/BACKLOG.md`
- **Uncommitted changes:** no (committed & pushed)
- **Next exact step:** User creates and merges PR from `feature/transactions-corporate-actions-ux` → `development`, and runs manual test cases (`05-manual-test-cases.md`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 0 Intake `STATUS.md` for `transactions-corporate-actions-ux`. |
| 1.1 | 2026-12-16 | Completed Phase 1 Discovery (`01-discovery.md`) and recorded Checkpoint 2. |
| 1.2 | 2026-12-16 | Completed Phases 2–5 autonomously; recorded Checkpoint 3 and stopped before any Git commit/push/PR. |

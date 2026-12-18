# Status — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

| Field | Value |
|---|---|
| Slug | `m132-runlog-alignment` |
| Track | Feature (Backend Alignment: `e514944` → `origin/m1.32-runlog` `ef82ed5e`) |
| YouTrack | — (`W-221a`, `W-525a`, `W-525b`, `W-526`, `W-540h1`, `W-540i1`, `W-540i2`, `W-540n1`, `W-540q1`, `W-540q2`, `W-564`, `W-570`) |
| Branch | `feature/m132-runlog-alignment` (branched from verified `origin/development` at `75f58ee`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-18 22:03 |

## Goal
Align `wealthlens-fe` with all new backend endpoints, DTOs, enums, and validations introduced between our previous alignment (`e514944`) and `origin/m1.32-runlog` (`ef82ed5e`):
1. **Security Movements Ledger (`W-540h1`, `W-540n1`, `W-526`):** Wire `@MeApi` `SecurityMovementController` (IPO, ESOP allotment date, Gift & Family Transfers with prior-owner facts) + `PropertySaleRequest` updates.
2. **Own-Account Custody Transfers (`W-525a`, `W-525b`):** Wire `@MeApi` `CustodyTransferController` (record, list, and undo own-account broker-to-broker transfers with lot links).
3. **Staged Corporate-Action Review Queue & New Action Shapes (`W-540q1`, `W-540q2`, `W-540i1`, `W-540i2`, `W-564`):** Wire `@AdminApi` `StagedCorporateActionController` (NSE/BSE CSV import, staged queue list, approve, reject) into `/admin/corporate-actions`, update `CorporateActionType` enum & `AddCorporateActionComponent` (equity/MF conversions, rights/call/bond shapes, required buyback window & offer price).
4. **Charges Instrument Profile Drift (`W-221a`) & Fyers Intraday Hint (`W-570`):** Wire `@AdminApi` instrument-profile drift check + apply-shipped in `/admin/charges`, and update Fyers upload format hint to reflect backend support for `Intraday` and whitespace-padded order IDs.

## Scope & Constraints
- **Backend source of truth (read-only):** `C:\Users\raja1\IdeaProjects\wealthlens` `origin/m1.32-runlog` at `ef82ed5e`. Never modify backend code.
- **Note on backend status:** Backend `m1.32-runlog` development is complete (some backend unit tests are still being finalized by the backend developer); frontend will verify every API contract directly against `origin/m1.32-runlog` Java source and test via Vitest `HttpTestingController`.
- **Rule 7 waiver (pending confirmation):** Feature-scoped Vitest `*.spec.ts` unit tests executed via `npm run test:ci`.
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).
- **Base commit:** `origin/development` at `75f58ee` (includes merged PR #62).

## Approval Log
| Phase | Status | Date | Notes |
|---|---|---|---|
| 0 — Intake | APPROVED | 2026-12-16 | Approved all 4 areas + Rule 7 Vitest waiver + autonomous execution through Phase 5. |
| 1 — Discovery | APPROVED (Autonomous) | 2026-12-16 | Verified all contracts directly from `origin/m1.32-runlog` (`ef82ed5e`). |
| 2 — Planning | APPROVED (Autonomous) | 2026-12-16 | Produced `02-plan.md` and populated `WI-1`–`WI-5`. |
| 3 — Design | APPROVED (Autonomous) | 2026-12-16 | Produced `03-design.md` reusing existing WealthLens design tokens and shared UI components. |
| 4 — Development | APPROVED (Autonomous) | 2026-12-16 | Implemented `WI-1`–`WI-4`; `npm run verify`, `npm run test:ci` (116/116 files, 530/530 tests), and `npm run build` all passed. |
| 5 — Test Checklist | APPROVED | 2026-12-16 | Approved `05-manual-test-cases.md` (21 cases, all `Not Run`). |
| 6 — Commit & Push | APPROVED & DONE | 2026-12-16 | Committed 5 logical Conventional Commits and pushed `feature/m132-runlog-alignment`. |

## Checkpoints

### Checkpoint 1 — 2026-12-16 16:56
- **Phase:** 0 — Intake
- **Last completed:** Audited `e514944..origin/m1.32-runlog` (`ef82ed5e`) commits and controller/DTO/enum diffs, verified `origin/development` at `75f58ee`, created `docs/features/m132-runlog-alignment/{STATUS,WORK-ITEMS}.md`, and added Row `#35` to `docs/BACKLOG.md`.
- **In progress:** Awaiting Phase 0 Intake approval.
- **Files touched:** `docs/features/m132-runlog-alignment/STATUS.md`, `docs/features/m132-runlog-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0 intake docs only; zero app code changes, no branch created)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 1 — Discovery (`01-discovery.md`, full read-only contract audit of all new controllers, DTOs, enums, validation rules, and error shapes on `origin/m1.32-runlog`).

### Checkpoint 2 — 2026-12-16 17:15
- **Phase:** 5 — Test Checklist
- **Last completed:** Completed Phases 1–5 autonomously (`WI-1`–`WI-5` -> `IN_REVIEW`), passed `npm run verify`, `npm run test:ci` (116/116 files, 530/530 tests, 75.93% stmts), and `npm run build`; wrote `04-implementation-notes.md` and `05-manual-test-cases.md` (21 cases, all `Not Run`).
- **In progress:** Awaiting Phase 5 review & explicit Phase 6 authorization.
- **Files touched:** 18 modified files + 23 new files across `src/app/` and `docs/features/m132-runlog-alignment/` + `docs/BACKLOG.md` (all uncommitted; 0 commits, 0 pushes).
- **Uncommitted changes:** yes (all Phase 1–5 code and docs uncommitted on `feature/m132-runlog-alignment`)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 6 — Commit & Push (stage, commit, push `feature/m132-runlog-alignment`, check CI/Sonar, and prepare PR title/summary).

### Checkpoint 3 — 2026-12-16 20:40
- **Phase:** 6 — Commit & Push
- **Last completed:** Committed 5 focused Conventional Commits on `feature/m132-runlog-alignment` and pushed to `origin/feature/m132-runlog-alignment`. Marked `WI-1`–`WI-5`, `STATUS.md`, and `BACKLOG.md` Row `#35` `DONE`.
- **In progress:** None (ready for PR into `development`).
- **Files touched:** All feature implementation, unit tests, and lifecycle docs committed cleanly.
- **Uncommitted changes:** no
- **Next exact step:** User creates PR `feature/m132-runlog-alignment` → `development` and executes `05-manual-test-cases.md` once backend `m1.32-runlog` is running.

### Checkpoint 4 — 2026-12-18 22:00
- **Phase:** 5 — Test Checklist (`WI-6` post-merge `master` @ `eb827aa` alignment)
- **Last completed:** Implemented `WI-6.1`–`WI-6.4` (`ipoCreditDate`, all 16 `CorporateActionType`s, `StagedCorporateActionsPanel` `PagedModel` + `skippedNotHeldCodes`, `<ui-date-picker>` across all 3 `m132` panels + `GET /movements` broker/holder filters), verified `typecheck`, `lint`, `format:check`, `541/541` Vitest tests, and `build` (all PASS), and updated all 7 lifecycle docs (`01-discovery.md` through `05-manual-test-cases.md`, `WORK-ITEMS.md`, `STATUS.md`).
- **In progress:** Awaiting Phase 5 Gate approval before Phase 6 Commit & Push.
- **Files touched:** 13 `src/app/` files + 7 `docs/features/m132-runlog-alignment/` files (all uncommitted).
- **Uncommitted changes:** yes
- **Next exact step:** Upon `APPROVE`, proceed to Phase 6 Commit & Push on `feature/m132-runlog-alignment`.

### Checkpoint 5 — 2026-12-18 22:03
- **Phase:** 6 — Commit & Push
- **Last completed:** Marked `WI-6` and `STATUS.md` `DONE`, committing and pushing all `WI-6` code and lifecycle doc updates to `origin/feature/m132-runlog-alignment`.
- **In progress:** none
- **Files touched:** 13 `src/app/` files + 7 `docs/features/m132-runlog-alignment/` files
- **Uncommitted changes:** no (after push)
- **Next exact step:** Monitor GitHub Actions CI & Sonar on the `feature/m132-runlog-alignment` PR into `development`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 0 Intake `STATUS.md` for `m132-runlog-alignment`. |
| 1.1 | 2026-12-16 | Recorded autonomous Phases 1–5 completion and Checkpoint 2. |
| 1.2 | 2026-12-16 | Phase 6 Commit & Push completed; marked `STATUS.md` DONE (Checkpoint 3). |
| 1.3 | 2026-12-18 | Added `WI-6` (`master` @ `eb827aa` alignment) across all lifecycle docs; paused at Phase 5 Gate (Checkpoint 4). |

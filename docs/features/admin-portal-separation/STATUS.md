# Status — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

| Field | Value |
|---|---|
| Slug | `admin-portal-separation` |
| Track | Feature (UI Architecture & Admin Portal Separation) |
| YouTrack | — |
| Branch | `feature/admin-portal-separation` (branched from verified `origin/development` at `fbf6e7a`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-14 23:12 |

## Goal
Move the entire Admin Console into a **standalone Admin Portal (`/admin/*`)** within the same Angular repository, cleanly separated from the consumer user app shell (`HeaderComponent`), and move all admin-only Transactions & Corporate Actions operations out of `/investments-tracking` into the Admin Portal without losing any feature:
1. **Standalone Admin Portal Shell (`/admin/*`):** Top-level route outside `HeaderComponent` (guarded by `authGuard`, `blockDemoGuard`, `superUserGuard`) with its own Admin sidebar, top bar (admin badge, user email, sign-out, `"← Back to WealthLens"`), and dedicated child routes for all existing and newly moved admin capabilities:
   - `/admin/tax-jobs` (Tax Jobs & Job Failures)
   - `/admin/corporate-actions` (moved from `/investments-tracking`: Create, Edit Priority, Global Perform, Delete)
   - `/admin/holdings-instruments` (Holdings, Instrument Aliases, ISIN Validity, Stock Code Fold, Bond Facts, Fund Shares)
   - `/admin/holding-rebuild` (Holding Rebuild + Admin Trade Amendments via `HoldingRebuildService.amendUserTrade`)
   - `/admin/charges` (Charges Admin)
   - `/admin/gazette-watch` (Gazette Watch)
   - `/admin/dpdp-privacy` (DPDP Privacy Admin)
2. **Clean User-Only `/investments-tracking` (`@MeApi` only):** Remove `Add Action` tab and inline admin controls (`Add`, `Edit Priority`, `Global Perform`, `Delete`) from `TempCorporateTabsComponent` / `CorporateActionListComponent`, keeping Pending Trades, Corporate Actions catalog + Apply to My Holdings, My Trade Amendments, and Holding Corrections.
3. **New-Tab Cross-Links for `SUPER_USER`s:** Clicking `"Open Corporate Actions in Admin Portal ↗"` on `/investments-tracking` (or `"Admin Portal ↗"` in the user header menu) opens the target Admin Portal route in a **new browser tab** (`target="_blank" rel="noopener noreferrer"`).

## Scope & Constraints
- **Same repository, single deployment (Option A):** Lazy-loaded `/admin/*` portal inside `wealthlens-fe` (no multi-project workspace / CI / Docker split).
- **Zero feature loss:** Every existing admin capability in `AdminConsoleComponent` and every admin corporate-action capability in `investments-tracking` must be preserved in `/admin/*`.
- **No backend changes:** Consume existing `@MeApi` and `@AdminApi` endpoints only.
- **Rule 7 waiver:** Approved (feature-scoped Vitest `*.spec.ts` unit tests executed via `npm run test:ci`).
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).
- **Base commit:** `origin/development` at `fbf6e7a` (includes merged PR #57 `w540-master-alignment`).

## Approval Log
| Phase | Status | Date | Notes |
|---|---|---|---|
| 0 — Intake | APPROVED | 2026-12-14 | Approved with Rule 7 waiver and Admin `amendUserTrade()` in scope. |
| 1 — Discovery | APPROVED | 2026-12-14 | Approved autonomous execution through Phase 5 (no Git stage/commit/push/PR). |
| 2 — Planning | DONE | 2026-12-14 | Completed `02-plan.md` & `WORK-ITEMS.md`. |
| 3 — Design | DONE | 2026-12-14 | Completed `03-design.md`. |
| 4 — Development | DONE | 2026-12-14 | Implemented `WI-1`–`WI-3` + verified `verify`, `test:ci` (109/109 files, 505/505 tests), `build` (`04-implementation-notes.md`). |
| 5 — Test Checklist | APPROVED | 2026-12-14 | Approved after removing `/investments-tracking` cross-link banner (Header `Admin` link is sole main-app entry point). |
| 6 — Commit & Push | DONE | 2026-12-14 | Committed implementation + lifecycle docs and pushed `feature/admin-portal-separation`. |

## Checkpoints

### Checkpoint 1 — 2026-12-14 22:18
- **Phase:** 0 — Intake
- **Last completed:** Verified `origin/development` at `fbf6e7a`, created `docs/features/admin-portal-separation/{STATUS,WORK-ITEMS}.md`, and added Row `#31` to `docs/BACKLOG.md`.
- **In progress:** Awaiting Phase 0 Intake approval.
- **Files touched:** `docs/features/admin-portal-separation/STATUS.md`, `docs/features/admin-portal-separation/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0 intake docs only; no app code touched, no branch created)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 1 — Discovery (`01-discovery.md`, read-only audit of `AdminConsoleComponent`, `HeaderComponent`, `TempCorporateTabsComponent`, `CorporateActionListComponent`, `AddCorporateActionComponent`, `HoldingRebuildService`, and cross-tab auth behavior).

### Checkpoint 2 — 2026-12-14 22:24
- **Phase:** 1 — Discovery
- **Last completed:** Completed read-only audit and wrote `01-discovery.md` covering routing/guards, all 6 existing `AdminConsoleComponent` tabs, 6 `isSuperUserRole()` blocks in `CorporateActionListComponent`, `TempCorporateTabsComponent`, `HeaderComponent` nav links, `HoldingRebuildService.amendUserTrade()`, and cross-tab auth/deep-link behavior.
- **In progress:** Awaiting Phase 1 Discovery approval.
- **Files touched:** `docs/features/admin-portal-separation/{01-discovery,STATUS}.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0–1 docs only; zero app code changes, no branch created)
- **Next exact step:** Upon `APPROVE`, proceed to Phase 2 — Planning (`02-plan.md` + `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-14 22:36
- **Phase:** Phases 2–5 (Planning, Design, Development, Manual Test Checklist)
- **Last completed:** Completed `02-plan.md`, `WORK-ITEMS.md`, `03-design.md`; created `feature/admin-portal-separation` from `origin/development` (`fbf6e7a`); implemented `WI-1`–`WI-3`; ran `npm run format:changed`, `npm run verify`, `npm run test:ci` (109/109 files, 505/505 tests, 77.29% lines), and `npm run build`; wrote `04-implementation-notes.md` and `05-manual-test-cases.md` (16 cases, all `Not Run`).
- **In progress:** Awaiting Phase 5 review & Phase 6 authorization.
- **Files touched:** 6 new files + 10 modified app/spec files + `docs/features/admin-portal-separation/*` + `docs/BACKLOG.md`
- **Uncommitted changes:** yes (nothing staged, committed, pushed, or PR'd per explicit instructions)
- **Next exact step:** Stop and await Thiru's review and explicit authorization before any Git staging, commit, push, or PR actions.

### Checkpoint 4 — 2026-12-14 23:12
- **Phase:** 6 — Commit & Push
- **Last completed:** Removed `/investments-tracking` cross-link banner per review feedback, re-verified (`verify`, `test:ci` 109/109 files & 505/505 tests & 77.29% lines, `build`), marked `WI-1`–`WI-4`, `STATUS.md`, and `BACKLOG.md` Row `#31` as `DONE`, committing and pushing `feature/admin-portal-separation`.
- **In progress:** None
- **Files touched:** `src/` (16 files) + `docs/features/admin-portal-separation/*` + `docs/BACKLOG.md`
- **Uncommitted changes:** no (committed & pushed)
- **Next exact step:** User creates and merges PR from `feature/admin-portal-separation` → `development`, and runs manual test cases (`05-manual-test-cases.md`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created Phase 0 Intake `STATUS.md` for `admin-portal-separation`. |
| 1.1 | 2026-12-14 | Completed Phase 1 Discovery (`01-discovery.md`) and recorded Checkpoint 2. |
| 1.2 | 2026-12-14 | Completed Phases 2–5 autonomously; recorded Checkpoint 3 and stopped before any Git commit/push/PR. |

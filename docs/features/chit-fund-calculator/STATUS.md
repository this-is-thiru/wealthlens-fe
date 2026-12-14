# Status — Chit Fund Calculator

| Field | Value |
|---|---|
| Slug | `chit-fund-calculator` |
| Track | Feature |
| YouTrack | — (not provided) |
| Branch | `feature/chit-fund-calculator` (from `origin/development` at `7ff891a`; upstream tracking removed so a bare push can't target `development`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-14 17:06 |

## Goal
Deliver the backend's monthly chit fund calculator in the UI, then raise a PR against `development`.

## Backend source (read-only)
- Repo: `/Users/pthirumalayadav/IdeaProjects/wealthlens` (local checkout currently on `m1.31.1-runlog`; chit work is **merged to `master`** via PR #125, commit `d109343b`).
- Endpoint found: `POST /chits/monthly` in `FinancesController` (`@PublicApi`) — request `ChitMonthlyRequest`, response `ChitMonthlyResponse` (schedule, totals, prize reconciliation, XNPV, rate status).
- Docs: `docs/chit-fund-build/{README,MVP,REVIEW,WORK-ITEMS}.md`, `docs/chit-fund-calculator-proposal.md`, `docs/modules/finance.md` (on `master`/`chit-fund-mvp-master` only).
- Related existing FE feature: `docs/features/finances-helper-alignment/` (calculators).

## Approval log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-14 | APPROVED | Defaults accepted (slug, scope, backend read from `origin/master`) |
| 1 — Discovery | 2026-12-14 | APPROVED | Q1–Q3 not answered explicitly; recommended options adopted as ⚠️ assumptions in the plan |
| 2 — Planning | 2026-12-14 | APPROVED | Plan and work items approved with assumptions A1–A6 |
| 3 — Design | 2026-12-14 | APPROVED | Wireframes and flow approved |
| 4 — Development | 2026-12-14 | APPROVED | Build, lint, format, typecheck, 493 tests pass |
| 5 — Manual Test Checklist | 2026-12-14 | APPROVED | Approved together with Phase 6 commit, push, and PR |
| 6 — Commit & Push | 2026-12-14 | APPROVED | Committing, pushing `feature/chit-fund-calculator`, and raising PR against `development` |

## Open questions
| # | Question | For | Status |
|---|---|---|---|
| 1 | YouTrack ID (or omit)? | Thiru | OPEN |
| 2 | Slug `chit-fund-calculator` OK? | Thiru | OPEN |
| 3 | Scope: only `POST /chits/monthly` (MVP) — confirm no other chit endpoints are wanted. | Thiru | OPEN |
| 4 | Read the backend from `master` (via `git show`), not the checked-out branch — OK? | Thiru | OPEN |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-14 12:45
- **Phase:** 0 — Intake
- **Last completed:** Located backend chit code; created feature folder, STATUS.md, BACKLOG row
- **In progress:** none
- **Files touched:** `docs/features/chit-fund-calculator/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only, on `development` — no branch yet, no commit)
- **Next exact step:** On `APPROVE`, write `01-discovery.md` from backend `master` chit sources (read-only)

### Checkpoint 2 — 2026-12-14 13:10
- **Phase:** 1 — Discovery
- **Last completed:** `01-discovery.md` written from backend `origin/master`
- **In progress:** none
- **Files touched:** `docs/features/chit-fund-calculator/01-discovery.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only, on `development`)
- **Next exact step:** On `APPROVE`, scan the existing `finances` feature and write `02-plan.md` + `WORK-ITEMS.md`

### Checkpoint 3 — 2026-12-14 13:30
- **Phase:** 2 — Planning
- **Last completed:** `02-plan.md` and `WORK-ITEMS.md` (5 work items, 12 sub-items, all TODO)
- **In progress:** none
- **Files touched:** `docs/features/chit-fund-calculator/{02-plan.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only, on `development`)
- **Next exact step:** On `APPROVE`, create `docs/design-system.md` check (exists) and write `03-design.md` wireframes

### Checkpoint 4 — 2026-12-14 13:45
- **Phase:** 3 — Design
- **Last completed:** `03-design.md` (wireframes, flow diagram); `docs/design-system.md` already existed, unchanged
- **In progress:** none
- **Files touched:** `docs/features/chit-fund-calculator/{03-design.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only, on `development`)
- **Next exact step:** On `APPROVE`, create `feature/chit-fund-calculator` from latest `development`, then start WI-1.1

### Checkpoint 5 — 2026-12-14 14:00
- **Phase:** 4 — Development
- **Last completed:** Created branch `feature/chit-fund-calculator` from latest `origin/development`; carried the docs over. BACKLOG row renumbered to #30 because #26–#29 were added upstream.
- **In progress:** none (WI-1.1 next)
- **Files touched:** `docs/BACKLOG.md`, `docs/features/chit-fund-calculator/*`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** WI-1.1 add chit types to `finances.model.ts`

### Checkpoint 6 — 2026-12-14 14:10
- **Phase:** 4 — Development
- **Last completed:** WI-1.1, WI-1.2 (chit types in `finances.model.ts`; `FinancesService.calculateMonthlyChit()`)
- **In progress:** WI-2.1 (not started writing the component)
- **Files touched:** `src/app/features/finances/models/finances.model.ts`, `src/app/features/finances/services/finances.service.ts`, docs
- **Uncommitted changes:** yes
- **Next exact step:** WI-2.1 create `chit-fund-calculator.component.{ts,html}`

### Checkpoint 7 — 2026-12-14 15:10
- **Phase:** 4 — Development
- **Last completed:** WI-1 to WI-5.2 (model, service, component, host tab, pipeline checks, implementation notes). lint, format, typecheck, build, test:ci (493 tests) all pass.
- **In progress:** none
- **Files touched:** see `04-implementation-notes.md`
- **Uncommitted changes:** yes (all work is uncommitted on `feature/chit-fund-calculator`)
- **Next exact step:** On `APPROVE`, write `05-manual-test-cases.md`

### Checkpoint 8 — 2026-12-14 15:40
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** `05-manual-test-cases.md` (76 cases: P1 33, P2 29, P3 14)
- **In progress:** none
- **Files touched:** `docs/features/chit-fund-calculator/{05-manual-test-cases.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (all work, on `feature/chit-fund-calculator`)
- **Next exact step:** On `APPROVE`, Phase 6: show `git status` and diff summary, propose commit message(s)

### Checkpoint 9 — 2026-12-14 14:21
- **Phase:** 5 — Manual Test Checklist (updated for `W-563` MIRR + `xirr.interpretation`)
- **Last completed:** Reopened & updated `01-discovery.md`–`05-manual-test-cases.md` + `finances.model.ts` + `chit-fund-calculator.component.{ts,html}` for `mirrAssumptions`/`mirr` and `xirr.interpretation`; `verify` and `build` pass, `test:ci` running/passing
- **In progress:** none
- **Files touched:** `finances.model.ts`, `chit-fund-calculator.component.{ts,html}`, `docs/features/chit-fund-calculator/*`
- **Uncommitted changes:** yes (on `feature/chit-fund-calculator`)
- **Next exact step:** On `APPROVE`, proceed to Phase 6 (show `git status` + diff summary, propose commit message(s), commit & push after approval)

### Checkpoint 10 — 2026-12-14 17:06
- **Phase:** 6 — Commit & Push
- **Last completed:** Phase 5 approved; verified lint, format, typecheck, dev build, and `test:ci`; marked WI-5, STATUS, and BACKLOG DONE
- **In progress:** Commit, push `feature/chit-fund-calculator`, raise PR against `development`, and check CI/Sonar
- **Files touched:** `docs/features/chit-fund-calculator/{STATUS.md,WORK-ITEMS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** no (after Phase 6 commits)
- **Next exact step:** Monitor PR review and merge into `development`

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.8 | 2026-12-14 | Phase 5 approved; Phase 6 commit, push, and PR; Checkpoint 10 |
| 1.7 | 2026-12-14 | Added `W-563` MIRR & `xirr.interpretation` across Phases 1–5; Checkpoint 9 |
| 1.6 | 2026-12-14 | Phase 4 approved; Phase 5 checklist, Checkpoint 8 |
| 1.5 | 2026-12-14 | Phase 4 implemented; Checkpoint 7 |
| 1.4 | 2026-12-14 | Phase 3 approved; Phase 4 started, branch created, Checkpoint 5 |
| 1.3 | 2026-12-14 | Phase 2 approved; Phase 3 design, Checkpoint 4 |
| 1.2 | 2026-12-14 | Phase 1 approved; Phase 2 plan and work items, Checkpoint 3 |
| 1.0 | 2026-12-14 | Created in Phase 0 |
| 1.1 | 2026-12-14 | Phase 0 approved; Phase 1 discovery added, Checkpoint 2 |

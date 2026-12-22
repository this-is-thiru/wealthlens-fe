# Status — Zoneless Change Detection — Signals Migration

| Field | Value |
|---|---|
| Slug | `zoneless-signals-migration` |
| Track | Chore |
| YouTrack | — |
| Branch | `chore/zoneless-signals-migration` (local, from `origin/development` @ `0d482ec`) |
| Current phase | 5 — Manual Test Checklist |
| Phase status | AWAITING APPROVAL |
| Last updated | 2026-12-22 19:05 |

## Goal
API results and other async updates must render immediately, including inside `<app-expansion-panel>`, with no extra click needed.

Root cause: the app runs on Angular 21, which bootstraps **zoneless** when `main.ts` doesn't call
`provideZoneChangeDetection()`. Views then refresh only on signal writes, `async` pipe emissions, `markForCheck()`
or DOM events. Components that store `subscribe`/`setTimeout`/Promise results in **plain class fields**
change silently and only show up on the user's next click.

Decision (Thiru, 2026-12-22): **full signals migration**, staying zoneless (no `provideZoneChangeDetection` fallback),
on a **new branch + PR** separate from `feature/tax-filing-ux-admin-split`.

## Scope
- In: every component, directive and service in `src/app` whose template-bound state is updated asynchronously
  outside a signal; initial scan flags ~35 files (heaviest: portfolio-analytics, broker-tradebook-upload,
  add-corporate-action, staged-corporate-actions-panel, property-sales-panel, portfolio-stocks,
  itr-profile-references-panel).
- In: matching spec updates so `test:ci` stays green.
- Out: visual or behavioural changes, new UI, backend changes. (`tax-filing.component.ts` was excluded until PR #70 merged; now migrated.)

## Approval log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-22 | Approach + branch chosen by Thiru | Full signals migration, new branch + PR |
| 0 — Intake | 2026-12-22 | APPROVED | — |
| 1 — Discovery | 2026-12-22 | APPROVED | Full scope (Group A + B, 182 values); dev guard approved; remove zone.js if audit passes; tax-filing excluded |
| 2–4 | 2026-12-22 | Autonomous (pre-authorized) | Plan, design, implementation + verification executed without intermediate gates per Thiru's authorization |
| 5 — Manual Test Checklist | — | AWAITING APPROVAL | All cases Not Run |

## Open questions
| # | Question | For | Status |
|---|---|---|---|
| 1 | Remove `zone.js` from `angular.json` polyfills in this chore, or as a follow-up? | Thiru | RESOLVED — remove if audit passes; audit passed, removed |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-22 17:55
- **Phase:** 0 — Intake
- **Last completed:** Root cause confirmed (Angular 21 zoneless default + plain-field async state); branch created; feature folder + backlog row added
- **In progress:** none
- **Files touched:** `docs/features/zoneless-signals-migration/STATUS.md`, `docs/features/zoneless-signals-migration/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** Phase 1 — write `01-discovery.md`: exact inventory per file (field, async source, template usage), plus app-wide patterns (expansion panels, services holding state, `ChangeDetectorRef` use, spec conventions)

### Checkpoint 2 — 2026-12-22 18:20
- **Phase:** 1 — Discovery
- **Last completed:** `01-discovery.md`. AST inventory: 87 broken bound fields in 17 files (Group A), 95 `markForCheck`-patched fields in 24 files (Group B)
- **In progress:** none
- **Files touched:** `docs/features/zoneless-signals-migration/01-discovery.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only)
- **Next exact step:** Phase 2 — write `02-plan.md` (conversion rules, per-area work items, guard decision) and fill `WORK-ITEMS.md`

### Checkpoint 3 — 2026-12-22 19:30
- **Phase:** 2–5 (autonomous) — now at 5, Manual Test Checklist
- **Last completed:** 180/182 values migrated in 29 files (+ temp-corporate-tabs, settings activeTab, RateLimitCountdown); zone.js removed after audit; dev guard via `provideAppChangeDetection`; regression specs; `verify`, `test:ci` (120 files / 562 tests), prod build all PASS; 02–05 docs, WORK-ITEMS, backlog updated
- **In progress:** none
- **Files touched:** see `04-implementation-notes.md` → Files (91 paths)
- **Uncommitted changes:** yes — nothing staged or committed (git restriction)
- **Next exact step:** Thiru runs `05-manual-test-cases.md` (restart dev server first); then Phase 6 commit/push/PR only after explicit approval

### Checkpoint 4 — 2026-12-22 19:05
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Follow-up F1. Branch already contains PR #70; `tax-filing.component.ts` converted (`activeTab`, 3 `*Expanded` flags) + 2 regression specs. Analyzers report 0 residual across the app; `verify`, `test:ci` (120 files / 568 tests) and prod build PASS
- **In progress:** none
- **Files touched:** `tax-filing.component.ts/.html/.spec.ts`, 02/04/05 docs, WORK-ITEMS, STATUS
- **Uncommitted changes:** yes. Earlier changes show as staged in the index (not staged by Claude); the new tax-filing edits are unstaged
- **Next exact step:** Thiru runs `05-manual-test-cases.md`; then Phase 6 commit/push/PR only after explicit approval

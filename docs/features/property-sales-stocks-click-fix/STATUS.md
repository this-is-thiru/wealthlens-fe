# Status — Property Sales, Portfolio Stocks & `(clicked)` Alignment

| Field | Value |
|---|---|
| Slug | `property-sales-stocks-click-fix` |
| Track | Feature |
| YouTrack | — (not provided) |
| Branch | `feature/property-sales-stocks-click-fix` (from `development`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-17 02:06 |

## Goal
Deliver all four audit steps together in one cohesive PR against `development`:
1. Fix all broken `(clicked)` → `(click)` bindings on `<ui-button>` across Property Sales, Broker Import, and 7 ITR tax-filing panels (65+ bindings total).
2. Align Property Sales with backend (`this-is-thiru/wealthlens`, commit `04e90c2`): fix improvements payload fields (`improvedOn`, `costRupees`), omit own acquisition expenses for gift/will/inheritance/etc., add missing acquisition modes (`PARTITION`, `LIQUIDATION`, `DISSOLUTION`), enforce sale date strictly after acquired date, fix empty-state `message` input, add `agreement` & `valuation` (pre-2001), all 8 expense types, and previous-owner expenses & improvements.
3. Align Portfolio Stocks with backend: replace misleading Bought/Sold/Net ₹ columns with accurate Quantity + Broker/Holder/Asset Type columns, add summary totals + `/stocks/download` export, fix search placeholder/behavior, fix `SELL` filter & 0-held filtering, key expanded rows by composite `(stockCode, broker, holder)`, add debounce + `switchMap` request cancellation, and fix the 3000px expansion panel height cutoff. (Note: `X-Held-Trades` CORS header exposure is a backend-only fix and will be documented as a backend gap, not modified here.)
4. Improve Property Sales layout: group form into Property, Purchase, Sale, and Optional sections (conditional fields), inline field errors, and show holding period, total expenses, improvements, details view, and plain-English mode labels in the table.

Supersedes backlog item #28 (`itr-workspace-click-handlers-fix`).

## Backend source (read-only)
- Repository: `this-is-thiru/wealthlens` at commit `04e90c2` (16 Dec 2026).
- Frontend audit findings provided directly in the intake request; will verify exact DTOs, enums, validation rules, and endpoints in Phase 1 Discovery.

## Approval log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-17 | APPROVED | Slug/scope approved; Rule 7 feature-scoped Vitest waiver approved; autonomous through Phase 5 authorized |
| 1 — Discovery | 2026-12-17 | APPROVED | Autonomous execution authorized through Phase 5 |
| 2 — Planning | 2026-12-17 | APPROVED | Autonomous execution authorized through Phase 5 |
| 3 — Design | 2026-12-17 | APPROVED | Autonomous execution authorized through Phase 5 |
| 4 — Development | 2026-12-17 | APPROVED | All work items implemented; typecheck, lint, format:check, 519 tests, build pass |
| 5 — Manual Test Checklist | 2026-12-17 | APPROVED | 27 manual test cases + UI follow-ups + app-wide `<ui-date-picker>` rollout approved |
| 6 — Commit & Push | 2026-12-17 | APPROVED | Committing and pushing `feature/property-sales-stocks-click-fix` |

## Open questions
| # | Question | For | Status |
|---|---|---|---|
| 1 | YouTrack ID (or omit)? | Thiru | OPEN |
| 2 | Slug `property-sales-stocks-click-fix` and single-PR scope (all 4 steps together) OK? | Thiru | OPEN |
| 3 | Test spec files: `.agents/rules/feature-lifecycle.md` Rule 7 says no `*.spec.ts` files (use Phase 5 manual checklist), while the audit mentions "add a test that clicks a real button". Should we keep Rule 7 or add/update unit tests? | Thiru | OPEN |
| 4 | Confirm backend read-only access method for Phase 1 (GitHub `this-is-thiru/wealthlens@04e90c2` via `gh` / local path if available). | Thiru | OPEN |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-17 00:56
- **Phase:** 0 — Intake
- **Last completed:** Created feature folder (`STATUS.md`, `WORK-ITEMS.md`) and added row #36 to `docs/BACKLOG.md`
- **In progress:** none (awaiting Phase 0 approval)
- **Files touched:** `docs/features/property-sales-stocks-click-fix/STATUS.md`, `docs/features/property-sales-stocks-click-fix/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes
- **Next exact step:** On `APPROVE`, begin Phase 1 Discovery — inspect all `(clicked)` bindings, Property Sales, Portfolio Stocks, and backend `this-is-thiru/wealthlens@04e90c2` contracts, then write `01-discovery.md`.

### Checkpoint 2 — 2026-12-17 01:18
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Phases 1–5 complete (Discovery, Plan, Design, Implementation of all 4 workstreams, automated verification: typecheck/lint/format:check/519 Vitest tests/production build all PASS, `04-implementation-notes.md`, `05-manual-test-cases.md` with 27 cases all `Not Run`)
- **In progress:** none (stopped before Phase 6 Commit & Push per user instructions)
- **Files touched:** 9 HTML templates for `(clicked)` fixes, `portfolio-workflows.model.ts`, `portfolio-workflows.service.ts`, `property-sales-panel.component.{ts,html,spec.ts}`, `portfolio-stocks.component.{ts,html,spec.ts}`, `expansion-panel.component.html`, `asset-request.model.ts`, `transaction.service.ts`, `docs/BACKLOG.md`, `docs/features/property-sales-stocks-click-fix/*`
- **Uncommitted changes:** yes (intentionally unstaged/uncommitted per Git restrictions)
- **Next exact step:** Await Thiru's review and manual verification; proceed to Phase 6 Commit & Push only when explicitly approved.

### Checkpoint 3 — 2026-12-17 01:36
- **Phase:** 5 — Manual Test Checklist (updated after UI review feedback)
- **Last completed:** Created shared `<ui-date-picker>` (`src/app/shared/ui/date-picker/`), fixed PrimeNG table `text-right`/`text-center` alignment in `styles.scss`, aligned Corporate Actions price-only `BUYBACK` effect & missing backend `04e90c2` timeline dates (`announcementDate`, `windowOpens`, `windowCloses`, `windowSettles`); re-verified `typecheck`, `lint`, `format:check`, `522/522` Vitest tests, and `build` (all PASS).
- **In progress:** none
- **Files touched:** `src/styles.scss`, `src/app/core/prime-ng.module.ts`, `src/app/shared/ui/index.ts`, `src/app/shared/ui/date-picker/*`, `portfolio-stocks.component.{ts,html}`, `property-sales-panel.component.{ts,html}`, `corporate-action-effect.{ts,spec.ts}`, `corporate-action-list.component.{ts,html}`, `04-implementation-notes.md`, `STATUS.md`
- **Uncommitted changes:** yes (intentionally unstaged/uncommitted per Git restrictions)
- **Next exact step:** Await Thiru's review and `APPROVE` to proceed to Phase 6 Commit & Push.

### Checkpoint 4 — 2026-12-17 01:46
- **Phase:** 5 — Manual Test Checklist (app-wide `<ui-date-picker>` rollout complete)
- **Last completed:** Replaced all 33 remaining native `type="date"` inputs across 13 components (`broker-import-panel`, `broker-tradebook-upload`, `trade-amendments-panel`, `add-corporate-action`, `portfolio-analytics`, `held-assets-panel`, `itr-diagnostics-panel`, `itr-profile-references-panel`, `tax-profiles-panel`, `admin-instruments-panel`, `admin-console`, `broker-charges`, `chit-fund-calculator`) with `<ui-date-picker>`; verified `0` native `type="date"` inputs remain in `src/` and all checks (`lint`, `format:check`, `522/522` Vitest tests, `build`) pass with zero warnings.
- **In progress:** none
- **Files touched:** 13 feature components (`.ts` + `.html`), `STATUS.md`
- **Uncommitted changes:** yes (nothing staged or committed per Git restrictions)
- **Next exact step:** Await Thiru's review and `APPROVE` to proceed to Phase 6 Commit & Push.

### Checkpoint 5 — 2026-12-17 02:06
- **Phase:** 6 — Commit & Push
- **Last completed:** Marked `STATUS.md` and `docs/BACKLOG.md` row #36 DONE; committing 3 focused commits and pushing `feature/property-sales-stocks-click-fix` to `origin`.
- **In progress:** none
- **Files touched:** All feature, UI, test, and lifecycle documentation files
- **Uncommitted changes:** no (after push)
- **Next exact step:** Thiru creates and reviews PR `feature/property-sales-stocks-click-fix` → `development` once GitHub Actions CI & Sonar quality gate pass.

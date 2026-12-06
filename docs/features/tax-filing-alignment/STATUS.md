# Status — Tax Filing Alignment

| Field | Value |
|---|---|
| Slug | `tax-filing-alignment` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/tax-filing-alignment` (branched from `origin/development` at `9deda76`) |
| Current phase | 6 — Commit & Push |
| Phase status | IN PROGRESS |
| Last updated | 2026-12-06 18:59 |

## Goal
Audit and align `src/app/features/tax-filing/` (pages, components, services, models, utils, routes, specs) against `https://github.com/this-is-thiru/wealthlens` (`master` branch) and `docs/design-system.md` — verifying all `/api/v1/{public,me}/tax/*` (and related capital-gains / ITR / profile / export) contracts, eliminating silent mock-data fallbacks for real users, enforcing Demo-mode isolation and mutation guards, integrating verified `AccountHolderService` (`accountHolderId`) where required, and enforcing design-system, accessibility, RxJS cleanup, and SonarQube standards while keeping the backend strictly read-only.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported endpoints/fields.
- **In scope (frontend):**
  1. `src/app/features/tax-filing/**` (all pages, components, services, models, utils, routes, and specs).
  2. Audit all backend tax controllers, DTOs, enums, and query/path contracts in Phase 1 Discovery.
  3. Log any missing backend fields/endpoints in `docs/features/tax-filing-alignment/backend-requests.md` if discovered.
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - `@AdminApi` (`SUPER_USER`) endpoints unless explicitly approved into scope after Phase 1.
  - Re-opening already-delivered features (`auth`, `investments-tracking`, `home-notifications`, `portfolio-analytics`, `privacy-settings`, `broker-charges`, `account-holders-management`).
- **Dependencies, Risks & Assumptions:**
  - Base branch `origin/development` verified at `9deda76` (includes merged PR #41 `account-holders-management` and reusable `AccountHolderService`).
  - Risk: `tax-filing` may have stale endpoint paths, DTO/enum mismatches, free-text `accountHolder` instead of `accountHolderId`, client-side tax calculations presented without disclaimers, or Demo/real-user leakage — Phase 1 will audit exact backend vs. frontend parity.
  - Visual consistency: strictly reuse `docs/design-system.md` `@theme` tokens, verified Lucide icons, and `ui-*` primitives.
  - Docker-free local development (Rule 11): local verification via `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarCloud run exclusively in GitHub Actions.

## Acceptance Criteria
1. All audited `tax-filing` API calls, models, and enums match backend `master` verbatim.
2. Real authenticated users never silently see mock data on API failure; explicit loading, empty, error (RFC 9457), and Demo-mode states are handled cleanly.
3. Design-system tokens, accessibility (`scope="col"`, `<label for>`, `type="button"`, ARIA live regions/dialogs), responsiveness, and subscription cleanup (`takeUntilDestroyed`) meet project & SonarCloud standards (`0` new issues, `<= 3%` duplication).
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
5. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Q0 feature-scoped Rule 7 unit-test waiver granted |
| 1 — Discovery | 2026-12-06 | APPROVED | All three decisions (Q1 Option A, Q2, Q3) confirmed |
| 2 — Planning | 2026-12-06 | APPROVED | `02-plan.md` and all 7 work items (`WI-1.1`–`WI-5.1`) approved |
| 3 — Design | 2026-12-06 | APPROVED | 3-tab wireframes, architecture, Demo state machine, tokens/icons, and a11y approved |
| 4 — Development | 2026-12-06 | APPROVED | All 7 work items (`WI-1.1`–`WI-5.1`) and verification results (72/72 files, 333/333 tests, 77.83% lines) approved |
| 5 — Manual Test Checklist | 2026-12-06 | APPROVED | All 22 manual test cases (`TC-TF-01`–`TC-TF-22`, `Not Run`) approved |
| 6 — Commit & Push | 2026-12-06 | IN PROGRESS | 4 approved Conventional Commits pushed to `origin/feature/tax-filing-alignment`; awaiting PR, CI/SonarCloud, and manual test execution (22 cases `Not Run`) |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | Scope: Option A (Recommended) — harden existing `TaxFilingComponent` + integrate core `/api/v1/me/tax/*` (Taxpayer Profiles, Server Capital Gains, Held Assets + Excel) while deferring full 30+ endpoint ITR Workspace to a follow-up feature; OR Option B — harden existing component only? | Thiru | CONFIRMED (Option A) |
| Q2 | Remove fabricated `getMockCurrentPrice()` for real users in Tax-Loss Harvesting (Demo mode only) and show an honest "Live prices required" prompt with Settings CTA when Google Sheets pricing is unavailable (Recommended)? | Thiru | CONFIRMED |
| Q3 | If Option A is chosen, organize `/tax-filing` with `ui-tabs` (`Capital Gains & Tax Summary`, `Taxpayer Profiles`, `Held Assets by Term`) (Recommended)? | Thiru | CONFIRMED (3 tabs) |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 17:48
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/tax-filing-alignment/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#13` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/tax-filing-alignment/STATUS.md`, `docs/features/tax-filing-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch `feature/tax-filing-alignment` from `origin/development` `9deda76` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (and `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of backend `master` tax controllers/DTOs/enums and frontend `src/app/features/tax-filing/**`) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 17:51
- **Phase:** 1 — Discovery
- **Last completed:** Completed strictly read-only audit of all 10 backend `taxplanning` controllers (`/api/v1/{me,admin}/tax/*`), core DTOs/enums (`TaxpayerProfile*`, `CapitalGainsView`, `HeldAssetsView`, `AssesseeKind`, `ResidentialStatus`, `DisabilitySeverity`), and frontend `src/app/features/tax-filing/**`; authored `01-discovery.md`.
- **In progress:** none
- **Files touched:** `docs/features/tax-filing-alignment/01-discovery.md`, `docs/features/tax-filing-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and `Q1`–`Q3` decisions), then proceed to Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 18:03
- **Phase:** 2 — Planning
- **Last completed:** Verified `ComputedTax.Bucket`, `Money` (`amountInRupees`), and `CapitalGainsInput.BucketFacts` on backend `master`, authored `02-plan.md`, and populated `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`).
- **In progress:** none
- **Files touched:** `docs/features/tax-filing-alignment/02-plan.md`, `docs/features/tax-filing-alignment/WORK-ITEMS.md`, `docs/features/tax-filing-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then proceed to Phase 3 — Design (`03-design.md`).

### Checkpoint 4 — 2026-12-06 18:05
- **Phase:** 3 — Design
- **Last completed:** Authored `03-design.md` with component/API flow diagram, low-fidelity wireframes for all 3 tabs (`Capital Gains & Tax Summary`, `Taxpayer Profiles`, `Held Assets by Term`), Demo vs Authenticated state machine, verified `@theme` tokens & Lucide icons, and accessibility/responsive specs.
- **In progress:** none
- **Files touched:** `docs/features/tax-filing-alignment/03-design.md`, `docs/features/tax-filing-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then create `feature/tax-filing-alignment` from verified `origin/development` (`9deda76`) and begin Phase 4 — Development (`WI-1.1`–`WI-5.1`).

### Checkpoint 5 — 2026-12-06 18:16
- **Phase:** 4 — Development
- **Last completed:** Branched `feature/tax-filing-alignment` from verified `origin/development` (`9deda76`), implemented all 7 work items (`WI-1.1`–`WI-5.1`), verified `npm run verify`, `npm run test:ci` (72/72 files, 333/333 tests, 77.83% lines), and `npm run build`, and authored `04-implementation-notes.md`.
- **In progress:** none
- **Files touched:** `src/app/features/tax-filing/**`, `docs/features/tax-filing-alignment/{04-implementation-notes,WORK-ITEMS,STATUS}.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/tax-filing-alignment`; no commits or pushes)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then create `docs/features/tax-filing-alignment/05-manual-test-cases.md` in Phase 5 — Manual Test Checklist.

### Checkpoint 6 — 2026-12-06 18:55
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Authored `05-manual-test-cases.md` with 22 manual test cases (`TC-TF-01`–`TC-TF-22`, all `Not Run`) across all 9 required areas (Server Capital Gains & FY rate consistency, Taxpayer Profiles, Held Assets + `.xlsx`, Demo & real-user isolation, live-price unavailability CTA, RFC 9457 error/empty states, a11y/responsive, and regression).
- **In progress:** none
- **Files touched:** `docs/features/tax-filing-alignment/05-manual-test-cases.md`, `docs/features/tax-filing-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/tax-filing-alignment`; no commits or pushes)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then proceed to Phase 6 — Commit & Push Preparation (read-only Git review).

### Checkpoint 7 — 2026-12-06 18:56
- **Phase:** 6 — Commit & Push (Review)
- **Last completed:** Completed read-only Git review, diff inspection, and security/hygiene scan on `feature/tax-filing-alignment` (`9deda76`); verified 6 pruned stale suppressions in `eslint-suppressions.json` and proposed 4 focused Conventional Commits.
- **In progress:** Awaiting explicit `APPROVE` for Git mutations and push.
- **Files touched:** `docs/features/tax-filing-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/tax-filing-alignment`; no commits or pushes)
- **Next exact step:** Wait for Thiru's explicit `APPROVE`, then mark `STATUS.md` & `BACKLOG.md` `DONE`, execute the 4 commits, push `origin/feature/tax-filing-alignment`, and prepare the PR description.

### Checkpoint 8 — 2026-12-06 18:58
- **Phase:** 6 — Commit & Push (Revised Review)
- **Last completed:** Addressed Phase 6 `REVISE` feedback: verified exact 21-file 1-to-1 manifest across all 4 proposed commits, ran `git diff --check`, confirmed zero staged files, retained all 22 manual test cases as `Not Run`, and updated post-commit status policy so `STATUS.md` and `BACKLOG.md` stay `IN PROGRESS` (not `DONE`) until manual tests and PR merge complete.
- **In progress:** Awaiting explicit `APPROVE` to execute the 4 commits and push `origin/feature/tax-filing-alignment`.
- **Files touched:** `docs/features/tax-filing-alignment/STATUS.md`
- **Uncommitted changes:** yes (21 files total on `feature/tax-filing-alignment`; 0 commits ahead of `9deda76`, 0 staged)
- **Next exact step:** Wait for Thiru's explicit `APPROVE`, then update `STATUS.md`/`BACKLOG.md` to `6 — Commit & Push | IN PROGRESS`, create the 4 commits, push `origin/feature/tax-filing-alignment`, and prepare the PR description.

### Checkpoint 9 — 2026-12-06 18:59
- **Phase:** 6 — Commit & Push
- **Last completed:** Set `STATUS.md` and `docs/BACKLOG.md` Row `#13` to `6 — Commit & Push | IN PROGRESS` (intentionally not `DONE` while manual tests remain `Not Run` and PR is unmerged), created the 4 approved Conventional Commits (21 files total), pushed exclusively to `origin/feature/tax-filing-alignment`, and prepared the PR description targeting `development`.
- **In progress:** Awaiting PR creation/merge, CI/SonarCloud verification, and manual test execution (`TC-TF-01`–`TC-TF-22`, all `Not Run`).
- **Files touched:** `docs/features/tax-filing-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** no (clean working tree after Commit 4)
- **Next exact step:** User reviews PR description, opens PR `feature/tax-filing-alignment` → `development`, reviews CI/SonarCloud, and executes manual checklist.

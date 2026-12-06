# Status — Broker Charges Alignment

| Field | Value |
|---|---|
| Slug | `broker-charges-alignment` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/broker-charges-alignment` (branched from `origin/development` at `f909525`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-06 16:27 |

## Goal
Audit and align `src/app/features/broker-charges/` (`broker-charges.component`, `broker-charges.service`, `broker-charges.model`, `charge-deductibility.util`, routes, specs) against `https://github.com/this-is-thiru/wealthlens` (`master` branch) and `docs/design-system.md` — verifying all `/api/v1/{public,me}/charges/*` contracts (`ChargeSimulationController`, `ChargeScheduleController`, `ChargeAccountController`, `UserChargesController`, `AmcCycleController`), eliminating any silent mock-data fallbacks for authenticated users, confirming Demo-mode isolation, and enforcing design-system, accessibility, and lifecycle standards while keeping the backend strictly read-only.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported endpoints/fields.
- **In scope (frontend):**
  1. `src/app/features/broker-charges/` (`pages/broker-charges/*`, `services/broker-charges.service.*`, `models/broker-charges.model.ts`, `utils/charge-deductibility.util.*`, `broker-charges.routes.ts`).
  2. Backend controllers to audit in Phase 1:
     - `ChargeSimulationController`
     - `ChargeScheduleController`
     - `ChargeAccountController`
     - `UserChargesController`
     - `AmcCycleController`
     - Admin controllers (`ChargeSchedulePublishingController`, `UserChargesAdminController`) — audit boundaries to confirm keeping `@AdminApi` (`SUPER_USER`) out of scope for this user-facing PR.
- **Backend Requests Log (`backend-requests.md`):** If Phase 1 discovers missing backend fields/endpoints needed by the UI, document them in `docs/features/broker-charges-alignment/backend-requests.md` without modifying backend code.
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - `@AdminApi` (`SUPER_USER`) schedule publishing or admin user-charge endpoints unless explicitly approved into scope after Phase 1.
  - Re-opening already-delivered features (`auth`, `investments-tracking`, `home-notifications`, `portfolio-analytics`, `privacy-settings`).
- **Dependencies, Risks & Assumptions:**
  - Base branch `origin/development` verified at `f909525` (includes merged PR #39).
  - Risk: frontend may currently use client-side hardcoded broker fee tables or mock fallbacks instead of live `/api/v1/{public,me}/charges/*` endpoints — Phase 1 will audit exact backend vs. frontend parity.
  - Visual consistency: strictly reuse `docs/design-system.md` tokens and `ui-*` primitives.
  - Docker-free local development (Rule 11): local verification via `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarQube run exclusively in GitHub Actions.

## Acceptance Criteria
1. All audited `broker-charges` API calls and models match backend `master` (`ApiZones.java`) verbatim.
2. Real authenticated users never silently see mock data on API failure; explicit loading, empty, error, and Demo-mode states are handled cleanly.
3. Design-system tokens, accessibility (`scope="col"`, `<label for>`, `type="button"`, ARIA live regions), responsiveness, and subscription cleanup (`takeUntilDestroyed`) meet project & SonarCloud standards (`0` new issues, `<= 3%` duplication).
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
5. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Q0 feature-scoped Rule 7 unit-test waiver granted |
| 1 — Discovery | 2026-12-06 | APPROVED | All three decisions (Q1–Q3) confirmed |
| 2 — Planning | 2026-12-06 | APPROVED | All 8 work items (`WI-1.1`–`WI-5.1`) and dependency order approved |
| 3 — Design | 2026-12-06 | APPROVED | Architecture, wireframes, contracts, security, a11y, and testing strategy approved |
| 4 — Development | 2026-12-06 | APPROVED | All 8 work items (`WI-1.1`–`WI-5.1`) and verification results approved |
| 5 — Manual Test Checklist | 2026-12-06 | APPROVED | All 22 manual test cases (`TC-BC-01`–`TC-BC-22`, `Not Run`) approved |
| 6 — Commit & Push | 2026-12-06 | DONE | 4 approved Conventional Commits pushed to `origin/feature/broker-charges-alignment`; PR ready for `development` |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | Keep the existing Admin & Operations Console strictly gated behind `authService.isSuperUser()` and fix its `/api/v1/admin/charges/*` contracts (recommended), OR remove/hide it from `/broker-charges`? | Thiru | CONFIRMED (Keep & strictly gate behind `isSuperUser()`) |
| Q2 | Backend `ChargeCatalogueResponse` has no `deductibleForCapitalGains` field (`BE-BC-01`). Replace fabricated deductibility with honest `ChargeCategory`-based breakdown (`STATUTORY` vs other charges) + log `BE-BC-01` (recommended), OR show `—` until backend adds the field? | Thiru | CONFIRMED (Honest `ChargeCategory` breakdown + `BE-BC-01`) |
| Q3 | Wire the "Link Demat Account" modal's Account Holder input to a `<select>` populated from `AccountHolderService` so it sends `accountHolderId` (required by `ChargeAccountRequest`)? | Thiru | CONFIRMED (`AccountHolderService` `<select>` with full states) |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 15:16
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/broker-charges-alignment/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#11` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/broker-charges-alignment/STATUS.md`, `docs/features/broker-charges-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch `feature/broker-charges-alignment` from `origin/development` `f909525` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (and `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of backend `master` `brokercharges` controllers/DTOs and frontend `src/app/features/broker-charges/`) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 15:20
- **Phase:** 1 — Discovery
- **Last completed:** Completed strictly read-only audit of all 7 backend `brokercharges` controllers, DTOs, entities, and enums on `this-is-thiru/wealthlens` (`master`) against `src/app/features/broker-charges/**`; documented all contract, DTO, enum, role-gating, Demo-mode, and a11y gaps in `01-discovery.md`.
- **In progress:** none
- **Files touched:** `docs/features/broker-charges-alignment/01-discovery.md`, `docs/features/broker-charges-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and `Q1`–`Q3` decisions), then proceed to Phase 2 — Planning (`02-plan.md`, `WORK-ITEMS.md`, and `backend-requests.md`).

### Checkpoint 3 — 2026-12-06 15:24
- **Phase:** 2 — Planning
- **Last completed:** Verified backend `AccountHolderController` (`GET /api/v1/me/portfolio/account-holders`), wrote `02-plan.md`, populated `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`), and logged optional backend request `BE-BC-01` in `backend-requests.md`.
- **In progress:** none
- **Files touched:** `docs/features/broker-charges-alignment/02-plan.md`, `docs/features/broker-charges-alignment/WORK-ITEMS.md`, `docs/features/broker-charges-alignment/backend-requests.md`, `docs/features/broker-charges-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then proceed to Phase 3 — Design (`03-design.md`).

### Checkpoint 4 — 2026-12-06 15:31
- **Phase:** 3 — Design
- **Last completed:** Audited `docs/design-system.md` tokens and authored `03-design.md` with architecture/data-flow diagram, ASCII wireframes, `SUPER_USER`/lazy-init state machine, half-open date validation, token replacement table, a11y/Sonar checklist, and testing strategy.
- **In progress:** none
- **Files touched:** `docs/features/broker-charges-alignment/03-design.md`, `docs/features/broker-charges-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then create `feature/broker-charges-alignment` from verified `origin/development` (`f909525`) and begin Phase 4 — Development (`WI-1.1` through `WI-5.1`).

### Checkpoint 5 — 2026-12-06 15:47
- **Phase:** 4 — Development
- **Last completed:** Created `feature/broker-charges-alignment` from `origin/development` (`f909525`), completed all 8 work items (`WI-1.1`–`WI-5.1`), verified `npm run verify`, `npm run test:ci` (68/68 files, 302/302 tests, 74.63% lines), and `npm run build`, and wrote `04-implementation-notes.md`.
- **In progress:** none
- **Files touched:** `src/app/core/services/account-holder.service.ts`, `src/app/core/services/account-holder.service.spec.ts`, `src/app/features/broker-charges/**`, `docs/features/broker-charges-alignment/04-implementation-notes.md`, `docs/features/broker-charges-alignment/WORK-ITEMS.md`, `docs/features/broker-charges-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/broker-charges-alignment`)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then create `docs/features/broker-charges-alignment/05-manual-test-cases.md` in Phase 5 — Manual Test Checklist.

### Checkpoint 6 — 2026-12-06 16:05
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Authored `05-manual-test-cases.md` with 22 structured test cases (`TC-BC-01`–`TC-BC-22`, all `Not Run`) across API alignment, Account Holder integration, honest ChargeCategory breakdown, Admin security/lazy loading, Demo isolation, validation/errors, accessibility/responsive UI, and regression.
- **In progress:** none
- **Files touched:** `docs/features/broker-charges-alignment/05-manual-test-cases.md`, `docs/features/broker-charges-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/broker-charges-alignment`)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then perform read-only Phase 6 — Commit & Push Preparation (Git status, diff, security scan, and proposed Conventional Commits).

### Checkpoint 7 — 2026-12-06 16:27
- **Phase:** 6 — Commit & Push
- **Last completed:** Restored no-op `eslint-suppressions.json`, updated `STATUS.md` and `docs/BACKLOG.md` (`DONE`), created the 4 approved Conventional Commits on `feature/broker-charges-alignment`, pushed to `origin/feature/broker-charges-alignment`, and prepared PR targeting `development`.
- **In progress:** none
- **Files touched:** `docs/features/broker-charges-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** no (clean working tree after Commit 4)
- **Next exact step:** User reviews CI/SonarCloud results and creates/merges PR `feature/broker-charges-alignment` → `development` (22 manual test cases remain `Not Run`).

# Status — ITR Filing Workspace

| Field | Value |
|---|---|
| Slug | `itr-workspace` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/itr-workspace` (branched from `origin/development` at `9864ecf`) |
| Current phase | 6 — Commit & Push |
| Phase status | IN PROGRESS |
| Last updated | 2026-12-06 20:38 |

## Goal
Deliver the **ITR Filing Workspace** UI aligned to the remaining user-facing `@MeApi` controllers in `com.thiru.wealthlens.taxplanning` (`/api/v1/me/tax/*`) on `this-is-thiru/wealthlens` (`master`) — covering Taxpayer Profile reference entities (family members, employers, bank accounts, landlords, lenders), multi-revision ITR Workspaces & Drafts with `If-Match` ETag optimistic concurrency, Salary Workbook Import (preview + apply), Document Upload/Parse/Confirm (Form-16 / AIS), Tax Computation & Regime/Election Comparison, ITR Form Selection, Computation History & PDF Reports, and Profile Erasure (`202 Accepted` receipt safeguard) — scoped into clean, maintainable increments confirmed after Phase 1 Discovery.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported endpoints/fields.
- **Backend controllers to audit in Phase 1 Discovery (read-only):**
  1. `TaxProfileReferenceController` (`/profiles/{profileId}/{family-members,employers,bank-accounts,landlords,lenders}`)
  2. `DraftController` (workspaces, drafts, `If-Match: "rev-N"` ETag updates, status transitions, primary draft, revisions)
  3. `SalaryImportController` (`/drafts/{draftId}/salary-import` preview + `If-Match` apply)
  4. `DraftComputationController` (compute, first-figure, compare-regimes, compare-elections, forecast, employer-estimate, tds-projection, reconciliation, department-figures, calendar, completeness, onboarding, claims, claim-integrity, document-checklist, itr-form, optimise, computations listing, PDF report)
  5. `DocumentController` (`/documents` upload, parse, confirm)
  6. `ErasureController` (`POST /profiles/{profileId}/erasure` → `202 Accepted` `ErasureReceipt`)
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`).
  - Re-opening already-delivered features (`auth`, `investments-tracking`, `home-notifications`, `portfolio-analytics`, `privacy-settings`, `broker-charges`, `account-holders-management`, `tax-filing-alignment`).
- **Dependencies, Risks & Assumptions:**
  - Base branch `origin/development` verified at `9864ecf` (includes merged PR #42 `tax-filing-alignment` with `TaxFilingService`, `TaxProfilesPanelComponent`, and `HeldAssetsPanelComponent`).
  - Risk: The full ITR Workspace spans 30+ endpoints with optimistic locking (`If-Match` ETags + `409 Conflict` resolution) and destructive profile erasure (`202 Accepted`) — Phase 1 Discovery will map every controller/DTO so Phase 2 can confirm whether to deliver in a focused vertical slice (e.g., Milestone 1: Workspaces, Drafts, Compute, Regime Comparison, ITR Form, PDF Reports & Profile Erasure) vs all 30+ endpoints.
  - Visual consistency: strictly reuse `docs/design-system.md` `@theme` tokens, verified Lucide icons, and `ui-*` primitives.
  - Docker-free local development (Rule 11): local verification via `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarCloud run exclusively in GitHub Actions.

## Acceptance Criteria
1. All in-scope `/api/v1/me/tax/*` endpoints, DTOs, enums, `If-Match` ETag headers, and `409 Conflict` / RFC 9457 errors match backend `master` verbatim.
2. Strict Demo-mode isolation: Demo mode blocks all mutations (including draft saves, uploads, and profile erasure) with zero unintended HTTP calls; real users never see silent mock fallbacks.
3. Destructive Profile Erasure (`202 Accepted`) enforces explicit confirmation and receipt display/copy before closing or refreshing.
4. Accessibility (`scope="col"`, `<label for>`, `type="button"`, ARIA live regions/dialogs), responsiveness, `@theme` tokens, and `takeUntilDestroyed` meet project & SonarCloud standards.
5. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
6. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Approved with `Q0` feature-scoped Rule 7 unit-test waiver GRANTED |
| 1 — Discovery | 2026-12-06 | APPROVED | Approved with `Q1` Option A (Milestone 1), `Q2` Option A (4th tab in `/tax-filing`), `Q3` (all 4 erasure safeguards) |
| 2 — Planning | 2026-12-06 | APPROVED | Approved `02-plan.md` and `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`) |
| 3 — Design | 2026-12-06 | APPROVED | Approved `03-design.md` and authorized Phase 4 Development |
| 4 — Development | 2026-12-06 | APPROVED | Approved Phase 4 implementation (`WI-1.1`–`WI-5.1`) and passing local verification |
| 5 — Test Checklist | 2026-12-06 | APPROVED | Approved `05-manual-test-cases.md` (24 cases, all `Not Run`) |
| 6 — Commit & Push | 2026-12-06 | IN PROGRESS | Read-only Git audit & commit manifest prepared; awaiting explicit commit/push approval (manual tests `Not Run`, PR not merged) |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | Milestone scoping: Option A (Milestone 1: Workspaces/Drafts + `If-Match`/`409`, Compute/Regime Comparison/ITR Form/Completeness/Checklist, Computation History + PDF Report, Profile Erasure; defer Reference CRUD, Salary Import, Document Upload/Parse, extra diagnostics to Milestone 2 `itr-workspace-imports-refs`) | Thiru | RESOLVED — Option A |
| Q2 | Navigation placement: Option A — 4th tab **`ITR Workspace`** inside `/tax-filing` `ui-tabs` | Thiru | RESOLVED — Option A |
| Q3 | Profile Erasure confirmation UX: pre-erasure PDF reminder + typed profile-name confirmation + Danger `ConfirmDialogService` + `202 Accepted` `ErasureReceipt` + Copy Receipt | Thiru | RESOLVED — APPROVED |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 19:12
- **Phase:** 0 — Intake
- **Last completed:** Populated `docs/features/itr-workspace/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#14` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace/STATUS.md`, `docs/features/itr-workspace/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch `feature/itr-workspace` from `origin/development` `9864ecf` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (and `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of the 6 backend `taxplanning` ITR Workspace controllers, DTOs, enums, `If-Match` concurrency, and erasure safeguards) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 19:23
- **Phase:** 1 — Discovery
- **Last completed:** Completed strictly read-only audit of all 6 backend `taxplanning` ITR Workspace controllers (51 endpoints), core DTOs/enums, `If-Match: "rev-N"` ETag & `409 Conflict` contract, `DraftStatus` state machine, and `ErasureReceipt` (`202 Accepted`) safeguard; wrote `docs/features/itr-workspace/01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace/01-discovery.md`, `docs/features/itr-workspace/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and decisions on `Q1`–`Q3`), then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 19:50
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval (`Q1` Option A, `Q2` Option A, `Q3` approved), created `docs/features/itr-workspace/02-plan.md` (architecture, 18-endpoint Milestone 1 contract, `If-Match`/`409` concurrency matrix, Demo-mode matrix, 4-safeguard erasure spec, verification strategy) and granular `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace/02-plan.md`, `docs/features/itr-workspace/WORK-ITEMS.md`, `docs/features/itr-workspace/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md` with wireframes, component/API flow, concurrency & erasure state machines, token/icon audit, and responsive/a11y specs).

### Checkpoint 4 — 2026-12-06 19:53
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval, created `docs/features/itr-workspace/03-design.md` (architecture diagram, 4th-tab & 3 sub-panel wireframes, `If-Match`/`409` concurrency & 4-safeguard erasure state machines, `@theme` token & verified Lucide icon audit, a11y & responsive specs); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace/03-design.md`, `docs/features/itr-workspace/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then create working branch `feature/itr-workspace` from verified `origin/development` (`9864ecf`) and begin Phase 4 — Development starting with `WI-1.1`.

### Checkpoint 5 — 2026-12-06 20:05
- **Phase:** 4 — Development
- **Last completed:** Created `feature/itr-workspace` from `origin/development` (`9864ecf`), implemented all 6 work items (`WI-1.1`–`WI-5.1` across 12 new files + 3 updated files), verified `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify` (0 errors/warnings), `npm run test:ci` (76/76 files, 351/351 tests), and `npm run build` (0 warnings); wrote `04-implementation-notes.md`, updated `WORK-ITEMS.md`, `STATUS.md`, and `BACKLOG.md`.
- **In progress:** none
- **Files touched:** `itr-workspace.model.ts`, `itr-workspace.service.{ts,spec.ts}`, `itr-workspace-panel/*`, `itr-computation-panel/*`, `itr-profile-erasure-panel/*`, `tax-filing.component.{ts,html,spec.ts}`, `04-implementation-notes.md`, `WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/itr-workspace`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then begin Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).

### Checkpoint 6 — 2026-12-06 20:36
- **Phase:** 5 — Test Checklist
- **Last completed:** Recorded Phase 4 approval, created `docs/features/itr-workspace/05-manual-test-cases.md` with 24 manual test cases (`TC-IW-01`–`TC-IW-24`, all explicitly marked `Not Run`) covering all 18 Milestone 1 endpoints, `If-Match`/`409` concurrency, `DraftStatus` locks, computation/PDF export, all 4 profile-erasure safeguards, Demo vs. authenticated isolation, RFC 9457 errors, a11y, responsiveness, and regression; updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace/05-manual-test-cases.md`, `docs/features/itr-workspace/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/itr-workspace`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then prepare Phase 6 — Commit & Push (read-only Git status, diff check, and commit manifest proposal — no commits or push until separately approved).

### Checkpoint 7 — 2026-12-06 20:38
- **Phase:** 6 — Commit & Push (Preparation — Read-Only)
- **Last completed:** Recorded Phase 5 approval, verified branch/base (`feature/itr-workspace` at `9864ecf` = `origin/development`), zero staged files, `git diff --check` clean, complete 23-file working-tree inventory, scope/security review, and prepared 4 focused Conventional Commits manifest; kept feature status `IN PROGRESS` (all 24 manual test cases `Not Run`, PR unmerged).
- **In progress:** Awaiting explicit `APPROVE` to execute commits and push `origin/feature/itr-workspace`.
- **Files touched:** `docs/features/itr-workspace/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (23 total files on `feature/itr-workspace`; 0 staged, 0 committed, 0 pushed)
- **Next exact step:** Wait for Thiru's explicit `APPROVE` on the commit manifest, then execute the 4 commits in order and push `origin/feature/itr-workspace`.

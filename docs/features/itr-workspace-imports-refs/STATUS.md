# Status — ITR Workspace Milestone 2: References, Imports & Diagnostics

| Field | Value |
|---|---|
| Slug | `itr-workspace-imports-refs` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/itr-workspace-imports-refs` (branched from verified `origin/development` at `ff509f5`) |
| Current phase | 5 — Test Checklist |
| Phase status | AWAITING APPROVAL |
| Last updated | 2026-12-06 21:18 |

## Goal
Deliver **Milestone 2 of the ITR Filing Workspace** (`itr-workspace-imports-refs`) aligned to the remaining user-facing `@MeApi` `/api/v1/me/tax/*` controllers on `this-is-thiru/wealthlens` (`master`) that were intentionally deferred from Milestone 1 (`itr-workspace`):
1. **`TaxProfileReferenceController`** (`/profiles/{profileId}` — 15 endpoints): CRUD management for **Family Members**, **Employers**, **Landlords**, **Lenders**, and **Bank Accounts**.
2. **`SalaryImportController`** (`/drafts/{draftId}/salary-import` — 2 endpoints): Multipart salary workbook dry-run **Preview** and **`If-Match: "rev-N"` Apply** (with `409 Conflict` `DraftConflict` recovery).
3. **`DocumentController`** (`/documents` — 3 endpoints): Multipart tax document **Upload** (`FORM_16`, `FORM_130`, `FORM_122`, `FORM_123`, `FORM_168` PDFs + `TRACES_STATEMENT` UTF-8 text), **Parse** inspection, and **Confirm** workflow.
4. **Remaining `DraftController` & `DraftComputationController` diagnostics:** `GET /declarations/{taxYear}` and advanced diagnostic endpoints (`first-figure`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`).

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported fields/endpoints.
- **Dependency on Milestone 1 (`itr-workspace`):** Builds on top of `ItrWorkspaceService` and the 4th tab **`ITR Workspace`** in `/tax-filing` (`feature/itr-workspace` at `f87f024`, awaiting PR creation/merge into `origin/development`).
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`).
  - Re-opening already-delivered Milestone 1 contracts except clean extension points to host Milestone 2 panels.
- **Quality & Safety Constraints:**
  - Strict quoted `If-Match: "rev-N"` and non-destructive `409 Conflict` handling on `SalaryImportController` `/apply`.
  - Strict file-type & size validation on multipart uploads (`SalaryImportController` & `DocumentController`).
  - Strict Demo-mode mutation blocking (zero HTTP write/upload calls in Demo mode) and zero silent mock fallback for authenticated users.
  - Visual consistency: strictly reuse `docs/design-system.md` `@theme` tokens, registered PascalCase Lucide icons, and `ui-*` primitives.
  - Docker-free local verification (Rule 11): `npm run verify`, `npm run test:ci`, and `npm run build` locally; Docker/SonarCloud run exclusively in GitHub Actions.

## Acceptance Criteria
1. All approved Milestone 2 `/api/v1/me/tax/*` endpoints, DTOs, enums, multipart payloads, `If-Match` headers, and RFC 9457 / `409 Conflict` errors match backend `master` verbatim.
2. Strict Demo-mode isolation (read previews only; all CRUD, uploads, imports, and confirmations blocked client-side with zero HTTP calls).
3. Accessibility (`scope="col"`, `<label for>`, `type="button"`, ARIA live regions), responsiveness, `@theme` tokens, and `takeUntilDestroyed` meet project & SonarCloud standards.
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
5. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Approved with `Q0` (Rule 7 waiver GRANTED) and `Q1` (branch from `origin/development` after `itr-workspace` PR merges) |
| 1 — Discovery | 2026-12-06 | APPROVED | Approved with `Q2` Option A (20 core interactive endpoints) and `Q3` Option A (4 section sub-tabs inside Tab 4) |
| 2 — Planning | 2026-12-06 | APPROVED | Approved `02-plan.md` and `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`) |
| 3 — Design | 2026-12-06 | APPROVED | Approved `03-design.md`; Phase 4 authorized after PR #43 merge (`ff509f5`) |
| 4 — Development | 2026-12-06 | APPROVED | Approved `WI-1.1`–`WI-5.1` and passing local verification (80/80 files, 364/364 tests) |
| 5 — Test Checklist | 2026-12-06 | PENDING | Created 20 manual test cases (`TC-M2-01`–`TC-M2-20`, all `Not Run`) in `05-manual-test-cases.md` |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | Base branch strategy at Phase 4: branch `feature/itr-workspace-imports-refs` from `origin/development` after `itr-workspace` PR merges | Thiru | RESOLVED — Post-merge `origin/development` |
| Q2 | Milestone 2 Scope: Option A — 20 interactive endpoints (`TaxProfileReferenceController` 15 + `SalaryImportController` 2 + `DocumentController` 3); defer 13 diagnostics to Milestone 3 (`itr-workspace-diagnostics`) | Thiru | RESOLVED — Option A |
| Q3 | UI Placement: Option A — 4 section sub-tabs inside Tab 4 `ITR Workspace` (`Drafts & Compute` \| `Profile References` \| `Salary Import` \| `Documents`) | Thiru | RESOLVED — Option A |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 20:49
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/itr-workspace-imports-refs/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#15` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-imports-refs/STATUS.md`, `docs/features/itr-workspace-imports-refs/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (with `Q0` and `Q1` decisions), then begin Phase 1 — Discovery (strictly read-only audit of `TaxProfileReferenceController`, `SalaryImportController`, `DocumentController`, `GET /declarations/{taxYear}`, and the remaining `DraftComputationController` diagnostic DTOs/contracts) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 20:52
- **Phase:** 1 — Discovery
- **Last completed:** Recorded Phase 0 approval (`Q0` GRANTED, `Q1` branch from `origin/development` after `itr-workspace` PR merges), completed strictly read-only audit of `TaxProfileReferenceController` (15 endpoints + exact DTOs/enums/validation regex), `SalaryImportController` (2 multipart endpoints + `If-Match`/`409` contract), `DocumentController` (3 endpoints + `DocumentType` & `ParseView`/`ConfirmationRequest`), and 13 remaining diagnostic endpoints; wrote `01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-imports-refs/01-discovery.md`, `docs/features/itr-workspace-imports-refs/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and decisions on `Q2` and `Q3`), then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 20:55
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval (`Q2` Option A, `Q3` Option A), created `docs/features/itr-workspace-imports-refs/02-plan.md` (20-endpoint architecture, 4 section sub-tabs inside Tab 4, multipart/`If-Match`/`409`/validation/Demo matrices) and granular `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-imports-refs/02-plan.md`, `docs/features/itr-workspace-imports-refs/WORK-ITEMS.md`, `docs/features/itr-workspace-imports-refs/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md` with wireframes, state diagrams, token/icon audit, and responsive/a11y specs).

### Checkpoint 4 — 2026-12-06 20:57
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval, created `docs/features/itr-workspace-imports-refs/03-design.md` (4 section sub-tab shell, 3 panel wireframes, Salary Import `If-Match`/`409` & Document Upload/Parse/Confirm state machines, verified `@theme` tokens & 20 PascalCase Lucide icons, a11y & responsive specs); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-imports-refs/03-design.md`, `docs/features/itr-workspace-imports-refs/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3 AND confirmation that Milestone 1 (`itr-workspace`) PR is merged into `origin/development` (per `Q1`), then branch `feature/itr-workspace-imports-refs` from latest `origin/development` and begin Phase 4 — Development (`WI-1.1`–`WI-5.1`).

### Checkpoint 5 — 2026-12-06 20:57
- **Phase:** 3 — Design (APPROVED — Phase 4 Gate Held)
- **Last completed:** Recorded Phase 3 approval and verified GitHub + `origin/development` (`9864ecf`): no PR exists yet for `feature/itr-workspace` (`f87f024`), so `Q1` prerequisite is not yet satisfied. Stopped cleanly with no branch created and no application code modified.
- **In progress:** none (waiting on Milestone 1 PR creation/merge into `origin/development` and explicit Phase 4 authorization)
- **Files touched:** `docs/features/itr-workspace-imports-refs/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Milestone 1 (`itr-workspace`) PR to be opened, pass CI/SonarCloud, and merge into `origin/development`, then re-verify `origin/development` and wait for Thiru's explicit Phase 4 authorization.

### Checkpoint 6 — 2026-12-06 21:15
- **Phase:** 4 — Development
- **Last completed:** Branched `feature/itr-workspace-imports-refs` from verified `origin/development` (`ff509f5`), implemented all 6 work items (`WI-1.1`–`WI-5.1`: 12 new files + 3 updated files), verified `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify` (0 errors/warnings), `npm run test:ci` (80/80 files, 364/364 tests), and `npm run build` (0 warnings); wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `BACKLOG.md`.
- **In progress:** none
- **Files touched:** `itr-workspace-m2.model.ts`, `itr-workspace-m2.service.{ts,spec.ts}`, `itr-profile-references-panel/*`, `itr-salary-import-panel/*`, `itr-documents-panel/*`, `itr-workspace-panel.{ts,html,spec.ts}`, `04-implementation-notes.md`, `WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/itr-workspace-imports-refs`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then begin Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).

### Checkpoint 7 — 2026-12-06 21:18
- **Phase:** 5 — Test Checklist
- **Last completed:** Recorded Phase 4 approval, created `docs/features/itr-workspace-imports-refs/05-manual-test-cases.md` with 20 manual test cases (`TC-M2-01`–`TC-M2-20`, all explicitly marked `Not Run`) covering all 20 Milestone 2 endpoints, masked bank validation, Salary Import `If-Match`/`409`, Document upload/lookup/parse/confirm, Demo vs. authenticated isolation, RFC 9457 errors, a11y, responsiveness, and Milestone 1 regression; updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-imports-refs/05-manual-test-cases.md`, `docs/features/itr-workspace-imports-refs/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/itr-workspace-imports-refs`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then prepare Phase 6 — Commit & Push (read-only Git review and commit manifest proposal).

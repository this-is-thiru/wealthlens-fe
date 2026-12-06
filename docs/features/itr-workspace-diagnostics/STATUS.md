# Status — ITR Workspace Milestone 3: Declarations & Diagnostics

| Field | Value |
|---|---|
| Slug | `itr-workspace-diagnostics` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/itr-workspace-diagnostics` (branched from verified `origin/development` at `ac2aa9d`) |
| Current phase | 5 — Test Checklist |
| Phase status | AWAITING APPROVAL |
| Last updated | 2026-12-06 21:58 |

## Goal
Deliver **Milestone 3 of the ITR Filing Workspace** (`itr-workspace-diagnostics`) aligned to the final **13 user-facing `@MeApi` `/api/v1/me/tax/*` endpoints** on `this-is-thiru/wealthlens` (`master`) that were deferred from Milestones 1 and 2 — completing 100% of the user-facing `taxplanning` ITR Workspace surface:
1. **Declarations (`DraftController` — 1 endpoint):**
   - `GET /declarations/{taxYear}`
2. **Planning, Reconciliation & Diagnostic Views (`DraftComputationController` — 12 endpoints):**
   - `POST /profiles/{profileId}/workspaces/{taxYear}/first-figure`
   - `POST /drafts/{draftId}/compare-elections`
   - `POST /drafts/{draftId}/optimise`
   - `GET /drafts/{draftId}/forecast`
   - `GET /drafts/{draftId}/employer-estimate`
   - `GET /drafts/{draftId}/tds-projection`
   - `GET /drafts/{draftId}/reconciliation`
   - `GET /drafts/{draftId}/department-figures`
   - `GET /drafts/{draftId}/calendar`
   - `GET /drafts/{draftId}/onboarding`
   - `GET /drafts/{draftId}/claims`
   - `GET /drafts/{draftId}/claim-integrity`

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported fields/endpoints.
- **Verified base branch:** `origin/development` at `ac2aa9d` (includes merged PR #43 Milestone 1 and PR #44 Milestone 2).
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`).
  - Re-opening already-delivered Milestone 1 and Milestone 2 contracts except clean extension inside Tab 4 (`ItrWorkspacePanelComponent`).
- **Quality & Safety Constraints:**
  - Strict Demo-mode mutation blocking (`first-figure`, `compare-elections`, `optimise`) and read-only demo fixtures with 0 unintended HTTP calls; zero silent mock fallback for authenticated users.
  - Visual consistency: strictly reuse `docs/design-system.md` `@theme` tokens, verified PascalCase Lucide icons, and `ui-*` primitives.
  - Docker-free local verification (Rule 11): `npm run verify`, `npm run test:ci`, and `npm run build` locally; Docker/SonarCloud run exclusively in GitHub Actions.

## Acceptance Criteria
1. All 13 Milestone 3 `/api/v1/me/tax/*` endpoints, request/response DTOs, enums, and RFC 9457 error shapes match backend `master` verbatim.
2. Strict Demo-mode isolation (read fixtures only; all `POST` diagnostic mutations blocked client-side with 0 HTTP calls) and zero silent fallback for authenticated users.
3. Accessibility (`scope="col"`, `<label for>`, `type="button"`, `role="tablist"`/`role="tab"`, `role="alert"`), responsiveness, `@theme` tokens, and `takeUntilDestroyed` meet project & SonarCloud standards.
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
5. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Approved with `Q0` feature-scoped Rule 7 unit-test waiver GRANTED |
| 1 — Discovery | 2026-12-06 | APPROVED | Approved with `Q1` Option A (5th section sub-tab `Diagnostics & Planning` hosting `ItrDiagnosticsPanelComponent`) |
| 2 — Planning | 2026-12-06 | APPROVED | Approved `02-plan.md` and `WORK-ITEMS.md` (`WI-1.1`–`WI-3.1`) |
| 3 — Design | 2026-12-06 | APPROVED | Approved `03-design.md` and authorized Phase 4 Development |
| 4 — Development | 2026-12-06 | APPROVED | Approved `WI-1.1`–`WI-3.1` and passing local verification (82/82 files, 370/370 tests) |
| 5 — Test Checklist | 2026-12-06 | PENDING | Created 18 manual test cases (`TC-M3-01`–`TC-M3-18`, all `Not Run`) in `05-manual-test-cases.md` |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | UI Placement: Option A — 5th section sub-tab **`Diagnostics & Planning`** inside Tab 4 `ItrWorkspacePanelComponent` hosting standalone `ItrDiagnosticsPanelComponent` with 4 grouped tool tabs | Thiru | RESOLVED — Option A |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 21:40
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/itr-workspace-diagnostics/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#16` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-diagnostics/STATUS.md`, `docs/features/itr-workspace-diagnostics/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch from verified `origin/development` `ac2aa9d` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (with `Q0` decision), then begin Phase 1 — Discovery (strictly read-only audit of all 13 Milestone 3 backend endpoints & DTOs on backend `master`) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 21:43
- **Phase:** 1 — Discovery
- **Last completed:** Recorded Phase 0 approval (`Q0` GRANTED), completed strictly read-only audit of all 13 Milestone 3 endpoints (`GET /declarations/{taxYear}`, `POST first-figure`, `POST compare-elections`, `POST optimise`, and 9 `GET` diagnostic endpoints including required `employment` query param on `employer-estimate` & `tds-projection` and `cashFloor` rupee-string validation on `DraftOptimisationRequest`); wrote `01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-diagnostics/01-discovery.md`, `docs/features/itr-workspace-diagnostics/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and `Q1` choice), then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 21:45
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval (`Q1` Option A), created `docs/features/itr-workspace-diagnostics/02-plan.md` (13-endpoint API-to-UI mapping, `ItrDiagnosticsService` + `ItrDiagnosticsPanelComponent` contracts, validation/error/Demo matrices) and granular `WORK-ITEMS.md` (`WI-1.1`–`WI-3.1`); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-diagnostics/02-plan.md`, `docs/features/itr-workspace-diagnostics/WORK-ITEMS.md`, `docs/features/itr-workspace-diagnostics/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md` with wireframes for all 4 grouped tool tabs, token/icon audit, and a11y/responsive specs).

### Checkpoint 4 — 2026-12-06 21:47
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval, created `docs/features/itr-workspace-diagnostics/03-design.md` (5th section sub-tab shell, wireframes for all 4 grouped tool tabs covering all 13 endpoints, verified `@theme` tokens & 14 PascalCase Lucide icons, a11y & responsive specs); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-diagnostics/03-design.md`, `docs/features/itr-workspace-diagnostics/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then branch `feature/itr-workspace-diagnostics` from verified `origin/development` (`ac2aa9d`) and begin Phase 4 — Development (`WI-1.1`–`WI-3.1`).

### Checkpoint 5 — 2026-12-06 21:55
- **Phase:** 4 — Development
- **Last completed:** Branched `feature/itr-workspace-diagnostics` from verified `origin/development` (`ac2aa9d`), implemented all 4 work items (`WI-1.1`–`WI-3.1`: 6 new files + 3 updated files), verified `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify` (0 errors/warnings), `npm run test:ci` (82/82 files, 370/370 tests), and `npm run build` (0 warnings); wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `BACKLOG.md`.
- **In progress:** none
- **Files touched:** `itr-workspace-m3.model.ts`, `itr-diagnostics.service.{ts,spec.ts}`, `itr-diagnostics-panel/*`, `itr-workspace-panel.{ts,html,spec.ts}`, `04-implementation-notes.md`, `WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/itr-workspace-diagnostics`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then begin Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).

### Checkpoint 6 — 2026-12-06 21:58
- **Phase:** 5 — Test Checklist
- **Last completed:** Recorded Phase 4 approval, created `docs/features/itr-workspace-diagnostics/05-manual-test-cases.md` with 18 manual test cases (`TC-M3-01`–`TC-M3-18`, all explicitly marked `Not Run`) covering all 13 Milestone 3 endpoints, validation, Demo `GET` fixtures vs `POST` blocks, authenticated zero-fallback integrity, RFC 9457 errors, a11y, responsiveness, and Milestone 1–2 regression; updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/itr-workspace-diagnostics/05-manual-test-cases.md`, `docs/features/itr-workspace-diagnostics/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/itr-workspace-diagnostics`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then prepare Phase 6 — Commit & Push (strictly read-only Git review and commit manifest proposal).

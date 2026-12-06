# Status — Portfolio Advanced Workflows

| Field | Value |
|---|---|
| Slug | `portfolio-advanced-workflows` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/portfolio-advanced-workflows` (branched from verified `origin/development` at `e8c2b88`) |
| Current phase | 6 — Commit & Push |
| Phase status | IN PROGRESS |
| Last updated | 2026-12-06 22:46 |

## Goal
Deliver the remaining user-facing `@MeApi` portfolio workflows aligned to `this-is-thiru/wealthlens` (`master`):
1. **`BrokerImportController`** — broker tradebook / contract-note import workflows.
2. **`OutsourcedTradeMoveController`** — moving/reclassifying outsourced trades.
3. **`PropertySaleController`** — real-estate / property sale capital-gains entries.
4. **`ProfitAndLossRebuildController`** — triggering / inspecting realized P&L rebuilds.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported fields/endpoints.
- **Verified base branch:** `origin/development` at `e8c2b88` (includes merged PR #45 `itr-workspace-diagnostics`).
- **Queued subsequent features (out of scope for this PR):**
  - `finances-helper-alignment` (Row `#18`: `FinancesController`, `HelperController`, `PrivacyPageController`)
  - `admin-operations-console` (Row `#19`: `@AdminApi` `SUPER_USER` controllers)
- **Quality & Safety Constraints:**
  - Strict Demo-mode mutation/upload blocking (0 HTTP write calls) and authenticated zero-fallback integrity.
  - Visual consistency: strictly reuse `docs/design-system.md` `@theme` tokens, verified PascalCase Lucide icons, and `ui-*` primitives.
  - Docker-free local verification (Rule 11): `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarCloud run exclusively in GitHub Actions.

## Acceptance Criteria
1. All in-scope endpoints, DTOs, multipart/request payloads, enums, and RFC 9457 error shapes match backend `master` verbatim.
2. Strict Demo-mode isolation and zero silent mock fallback for authenticated users.
3. Accessibility (`scope="col"`, `<label for>`, `type="button"`, `role="alert"`), responsiveness, `@theme` tokens, and `takeUntilDestroyed` meet project & SonarCloud standards.
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
5. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Approved with `Q0` feature-scoped Rule 7 unit-test waiver GRANTED |
| 1 — Discovery | 2026-12-06 | APPROVED | Approved with `Q1` Option A placements and `ProfitAndLossRebuildController` excluded to Feature #19 |
| 2 — Planning | 2026-12-06 | APPROVED | Approved `02-plan.md` and `WORK-ITEMS.md` (`WI-1.1`–`WI-4.1`) |
| 3 — Design | 2026-12-06 | APPROVED | Approved `03-design.md` and authorized Phase 4 Development |
| 4 — Development | 2026-12-06 | APPROVED | Approved `WI-1.1`–`WI-4.1` and passing local verification (85/85 files, 380/380 tests) |
| 5 — Test Checklist | 2026-12-06 | APPROVED | Approved `05-manual-test-cases.md` (16 cases, all `Not Run`) |
| 6 — Commit & Push | 2026-12-06 | IN PROGRESS | Read-only Git audit & commit manifest prepared; awaiting explicit commit/push approval |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | UI Placement: Option A — Broker Import in `/upload-transactions`, Outsourced Trade Move in `AccountHoldersPanelComponent`, Property Sales in `/investments` | Thiru | RESOLVED — Option A |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 22:24
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/portfolio-advanced-workflows/STATUS.md` and `WORK-ITEMS.md`; updated `docs/BACKLOG.md` with Row `#17` (`portfolio-advanced-workflows`) and queued Rows `#18` (`finances-helper-alignment`) and `#19` (`admin-operations-console`).
- **In progress:** none
- **Files touched:** `docs/features/portfolio-advanced-workflows/STATUS.md`, `docs/features/portfolio-advanced-workflows/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch from verified `origin/development` `e8c2b88` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (with `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of `BrokerImportController`, `OutsourcedTradeMoveController`, `PropertySaleController`, and `ProfitAndLossRebuildController` on backend `master`) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 22:29
- **Phase:** 1 — Discovery
- **Last completed:** Verified `origin/development` at `e8c2b88`, audited all 4 portfolio controllers and DTOs/enums on backend `master`: confirmed 6 `@MeApi` endpoints across `BrokerImportController` (2), `OutsourcedTradeMoveController` (1), and `PropertySaleController` (3), verified `DATE_FORMAT = "yyyy-MM-dd"` and plain-text responses, and reassigned `@AdminApi` `ProfitAndLossRebuildController` to Feature #19 (`admin-operations-console`); wrote `01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/portfolio-advanced-workflows/01-discovery.md`, `docs/features/portfolio-advanced-workflows/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and `Q1` choice), then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 22:33
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval (`Q1` Option A, `ProfitAndLossRebuildController` excluded to Feature #19), created `docs/features/portfolio-advanced-workflows/02-plan.md` (6-endpoint architecture, Option A placements, validation/Demo/a11y matrices) and granular `WORK-ITEMS.md` (`WI-1.1`–`WI-4.1`); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/portfolio-advanced-workflows/02-plan.md`, `docs/features/portfolio-advanced-workflows/WORK-ITEMS.md`, `docs/features/portfolio-advanced-workflows/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md` with wireframes for all 3 placements, token/icon audit, and a11y/responsive specs).

### Checkpoint 4 — 2026-12-06 22:35
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval, created `docs/features/portfolio-advanced-workflows/03-design.md` (wireframes for Broker Import in `/upload-transactions`, Move Outsourced Trades in `AccountHoldersPanelComponent`, Property Sales Create/List/Delete with conditional `previousOwner` in `/investments`, verified `@theme` tokens & 12 Lucide icons, a11y & responsive specs); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/portfolio-advanced-workflows/03-design.md`, `docs/features/portfolio-advanced-workflows/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then branch `feature/portfolio-advanced-workflows` from verified `origin/development` (`e8c2b88`) and begin Phase 4 — Development (`WI-1.1`–`WI-4.1`).

### Checkpoint 5 — 2026-12-06 22:43
- **Phase:** 4 — Development
- **Last completed:** Branched `feature/portfolio-advanced-workflows` from verified `origin/development` (`e8c2b88`), implemented all 5 work items (`WI-1.1`–`WI-4.1`: 9 new files + 9 updated files), verified `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify` (0 errors/warnings), `npm run test:ci` (85/85 files, 380/380 tests), and `npm run build` (0 warnings); wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `BACKLOG.md`.
- **In progress:** none
- **Files touched:** `portfolio-workflows.model.ts`, `portfolio-workflows.service.{ts,spec.ts}`, `account-holder.service.{ts,spec.ts}`, `broker-import-panel/*`, `upload-transactions.component.{ts,html}`, `account-holders-panel.component.{ts,html,spec.ts}`, `property-sales-panel/*`, `investments.component.{ts,html}`, `04-implementation-notes.md`, `WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/portfolio-advanced-workflows`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then begin Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).

### Checkpoint 6 — 2026-12-06 22:45
- **Phase:** 5 — Test Checklist
- **Last completed:** Recorded Phase 4 approval, created `docs/features/portfolio-advanced-workflows/05-manual-test-cases.md` with 16 manual test cases (`TC-PW-01`–`TC-PW-16`, all explicitly marked `Not Run`) covering all 6 `@MeApi` endpoints, Danger confirmations, conditional `previousOwner`, Demo vs. authenticated isolation, RFC 9457 errors, a11y, responsiveness, and regression; updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/portfolio-advanced-workflows/05-manual-test-cases.md`, `docs/features/portfolio-advanced-workflows/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/portfolio-advanced-workflows`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then prepare Phase 6 — Commit & Push (strictly read-only Git review and commit manifest proposal).

### Checkpoint 7 — 2026-12-06 22:46
- **Phase:** 6 — Commit & Push (Preparation — Read-Only)
- **Last completed:** Recorded Phase 5 approval, verified branch/base (`feature/portfolio-advanced-workflows` at `e8c2b88` = `origin/development`), zero staged files, `git diff --check` exit code `0`, complete 26-file working-tree inventory, scope/security review, and prepared 4 focused Conventional Commits manifest; kept feature status `IN PROGRESS` (all 16 manual test cases `Not Run`, PR unmerged).
- **In progress:** Awaiting explicit `APPROVE` to execute commits and push `origin/feature/portfolio-advanced-workflows`.
- **Files touched:** `docs/features/portfolio-advanced-workflows/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (26 total files on `feature/portfolio-advanced-workflows`; 0 staged, 0 committed, 0 pushed)
- **Next exact step:** Wait for Thiru's explicit `APPROVE` on the commit manifest, then execute the 4 commits in order and push `origin/feature/portfolio-advanced-workflows`.

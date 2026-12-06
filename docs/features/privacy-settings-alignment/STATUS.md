# Status — Privacy & Settings Alignment

| Field | Value |
|---|---|
| Slug | `privacy-settings-alignment` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/privacy-settings-alignment` (branched from `origin/development` at `b410006`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-06 15:01 |

## Goal
Audit and align the Settings page (`src/app/shared/components/settings/`) and DPDP Privacy / User Rights integrations against `https://github.com/this-is-thiru/wealthlens` (`master` branch) and `docs/design-system.md` — covering TimeZone settings, DPDP Breach Notices (`GET /api/v1/me/privacy/breach-notices`, explicitly deferred from `home-notifications-alignment`), Privacy Rights/Consent, Grievances, and Account Erasure (`@MeApi` and optional `SUPER_USER` admin views if warranted), while keeping the backend strictly read-only.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported endpoints/fields.
- **In scope (frontend):**
  1. `src/app/shared/components/settings/` (`settings.component.{ts,html,spec.ts}`).
  2. Directly related privacy/settings API services, models, and sub-components (scoped per `service-structure` conventions).
  3. DPDP Privacy & Settings backend controllers to audit in Phase 1:
     - `TimeZoneController` (`/api/v1/me/settings/...`)
     - `UserBreachNoticeController` (`/api/v1/me/privacy/breach-notices`)
     - `PrivacyController` & `PrivacyPageController` (`/api/v1/public/privacy/...`, `/api/v1/me/privacy/...`)
     - `GrievanceController` (`/api/v1/me/privacy/grievances...`)
     - `AccountErasureController` (`/api/v1/me/privacy/erasure...`)
     - Admin controllers (`BreachNoticeController`, `GrievanceQueueController`, `AccountErasureAdminController`) — audit to decide whether admin queues belong in this PR or a separate admin feature.
- **Backend Requests Log (`backend-requests.md`):** If Phase 1 discovers missing backend fields/capabilities needed by the UI, document them in `docs/features/privacy-settings-alignment/backend-requests.md` without modifying backend code.
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - Re-opening already-delivered features (`auth`, `investments-tracking`, `home-notifications`, `portfolio-analytics`).
  - Admin moderation queues (`SUPER_USER`) unless explicitly approved in scope after Phase 1 Discovery.
- **Dependencies, Risks & Assumptions:**
  - Base branch `origin/development` verified at `b410006` (includes merged PR #38).
  - High sensitivity: Account Erasure is destructive/irreversible (or has a cooling-off period) — Phase 1 must verify exact backend confirmation, cancellation, and session-cleanup rules.
  - Demo mode (`demo@wealthlens.com`) must never fire destructive erasure/grievance/settings mutations against the backend.
  - Visual consistency: strictly reuse `docs/design-system.md` tokens and `ui-*` primitives.
  - Docker-free local development (Rule 11): local verification via `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarQube run exclusively in GitHub Actions.

## Acceptance Criteria
1. All audited Settings & DPDP Privacy endpoints match backend `master` contracts (`ApiZones.java`) verbatim.
2. DPDP Breach Notices (`GET /api/v1/me/privacy/breach-notices`), TimeZone settings, Privacy/Grievance, and Account Erasure flows (per approved Phase 1/2 scope) handle loading, empty, error, confirmation, and Demo-mode isolation cleanly.
3. Design-system tokens, accessibility (`scope="col"`, `<label for>`, `type="button"`, live regions), responsiveness, and subscription cleanup meet project & SonarCloud standards (`0` new issues, `<= 3%` duplication).
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
5. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Scope and feature-scoped Rule 7 unit-test waiver (`Q0`) approved |
| 1 — Discovery | 2026-12-06 | APPROVED | Confirmed Q1 (Admin out of scope), Q2 (Account Erasure typed email + Danger dialog + receipt capture/copy before sign-out), Q3 (`ui-tabs` with 3 tabs) |
| 2 — Planning | 2026-12-06 | APPROVED | `02-plan.md` and `WORK-ITEMS.md` (`WI-1`–`WI-5`, 7 sub-items) approved |
| 3 — Design | 2026-12-06 | APPROVED | `03-design.md` approved; proceeding to Phase 4 — Development |
| 4 — Development | 2026-12-06 | APPROVED | All 7/7 work items complete; `verify`, `test:ci` (67/67 files, 292/292 tests), and `build` verified |
| 5 — Test Checklist | 2026-12-06 | APPROVED | 18 manual test cases (`8 P0`, `7 P1`, `3 P2`) approved; all remain `Not Run` pending manual browser execution |
| 6 — Commit & Push | 2026-12-06 | APPROVED | 4 Conventional Commits approved and pushed exclusively to `origin/feature/privacy-settings-alignment` (PR targeting `development`) |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Feature-scoped Rule 7 unit-test waiver (`*.spec.ts` via `npm run test:ci` in Phase 4) | Thiru | GRANTED |
| Q1 | Keep `@AdminApi` (`SUPER_USER`) DPDP admin controllers out of scope | Thiru | RESOLVED — YES |
| Q2 | Account Erasure UX: typed email + Danger dialog + display/copy receipt before session clear | Thiru | RESOLVED — YES |
| Q3 | Organize `/settings` with `ui-tabs` (Account & Preferences · Privacy & DPDP Rights · Danger Zone) | Thiru | RESOLVED — YES |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 08:15
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/privacy-settings-alignment/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#10` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/privacy-settings-alignment/STATUS.md`, `docs/features/privacy-settings-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch `feature/privacy-settings-alignment` from `origin/development` `b410006` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (and `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of backend `master` privacy/settings controllers & DTOs and frontend `src/app/shared/components/settings/`) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 13:05
- **Phase:** 1 — Discovery
- **Last completed:** Audited all user-facing & admin privacy/settings backend controllers and DTOs on `this-is-thiru/wealthlens` (`master`, read-only) and frontend `src/app/shared/components/settings/` + `app.routes.ts`; wrote `01-discovery.md` (`PS-1`–`PS-4`, `Q1`–`Q3`); updated `STATUS.md` and `docs/BACKLOG.md`. Confirmed zero blocking backend gaps.
- **In progress:** none
- **Files touched:** `docs/features/privacy-settings-alignment/01-discovery.md`, `docs/features/privacy-settings-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified and no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 and decisions on `Q1`–`Q3`, then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 14:42
- **Phase:** 2 — Planning
- **Last completed:** Wrote `02-plan.md` (3-tab `ui-tabs` architecture, all 6 verified user-facing backend contracts, Account Erasure receipt/safety flow, defensive Demo guards, `takeUntilDestroyed`, `@theme` tokens, a11y/regression plan) and populated `WORK-ITEMS.md` (`WI-1`–`WI-5`, 7 sub-items, all `TODO`); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/privacy-settings-alignment/02-plan.md`, `docs/features/privacy-settings-alignment/WORK-ITEMS.md`, `docs/features/privacy-settings-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified and no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md` with wireframes, Account Erasure flow, and `docs/design-system.md` audit).

### Checkpoint 4 — 2026-12-06 14:44
- **Phase:** 3 — Design
- **Last completed:** Created `docs/features/privacy-settings-alignment/03-design.md` (Mermaid component/API data-flow diagram, Account Erasure `stateDiagram-v2`, low-fidelity wireframes for Account & Preferences / Privacy & DPDP Rights / Danger Zone, responsive & a11y matrix, and `docs/design-system.md` audit); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/privacy-settings-alignment/03-design.md`, `docs/features/privacy-settings-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified and no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then begin Phase 4 — Development: create `feature/privacy-settings-alignment` from verified `origin/development` (`b410006`) and execute `WI-1.1` through `WI-5.2` in order.

### Checkpoint 5 — 2026-12-06 14:55
- **Phase:** 4 — Development
- **Last completed:** Branched `feature/privacy-settings-alignment` from `origin/development` (`b410006`); implemented `WI-1.1` through `WI-5.2` (`privacy-settings.models.ts`, `PrivacySettingsService`, `PrivacyRightsPanelComponent`, `AccountErasurePanelComponent`, 3-tab `SettingsComponent`, unit tests, and `04-implementation-notes.md`); verified `npm run format:changed`, `npm run verify`, `npm run test:ci` (67/67 files, 292/292 tests, 74.20% line coverage), and `npm run build` all pass.
- **In progress:** none
- **Files touched:** `src/app/shared/components/settings/{models/privacy-settings.models.ts,services/privacy-settings.service.{ts,spec.ts},components/privacy-rights-panel/privacy-rights-panel.component.{ts,spec.ts},components/account-erasure-panel/account-erasure-panel.component.{ts,spec.ts},settings.component.{ts,html,spec.ts}}`, `eslint-suppressions.json`, `docs/features/privacy-settings-alignment/{04-implementation-notes.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (all changes uncommitted on `feature/privacy-settings-alignment`; awaiting Phase 4 review before Phase 5)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then begin Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).

### Checkpoint 6 — 2026-12-06 14:58
- **Phase:** 5 — Test Checklist
- **Last completed:** Created `docs/features/privacy-settings-alignment/05-manual-test-cases.md` (18 manual test cases: 8 P0, 7 P1, 3 P2; 13 Live Backend/API + 5 Manual Browser UI, all `Not Run`); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/privacy-settings-alignment/05-manual-test-cases.md`, `docs/features/privacy-settings-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 4 code/tests + Phase 0–5 docs uncommitted on `feature/privacy-settings-alignment`; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then begin Phase 6 — Commit & Push Preparation (read-only Git review and Conventional Commit proposal).

### Checkpoint 7 — 2026-12-06 15:01
- **Phase:** 6 — Commit & Push
- **Last completed:** Restored no-op `eslint-suppressions.json`; created the 4 approved Conventional Commits on `feature/privacy-settings-alignment` (based on `origin/development` `b410006`) and pushed exclusively to `origin/feature/privacy-settings-alignment`. Updated `STATUS.md` and `docs/BACKLOG.md`. Note: 18 manual test cases in `05-manual-test-cases.md` remain `Not Run`.
- **In progress:** none
- **Files touched:** `docs/features/privacy-settings-alignment/STATUS.md`, `docs/BACKLOG.md` (included in Commit 4)
- **Uncommitted changes:** no
- **Next exact step:** Thiru creates PR (`feature/privacy-settings-alignment` → `development`) to trigger GitHub Actions CI/CD, Docker smoke test, and SonarCloud quality gate, and executes the 18 manual test cases in `05-manual-test-cases.md`.

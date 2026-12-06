# Status — Account Holders Management UI

| Field | Value |
|---|---|
| Slug | `account-holders-management` |
| Track | Feature |
| YouTrack | — (omitted) |
| Branch | `feature/account-holders-management` (branched from `origin/development` at `db1f996`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-06 17:35 |

## Goal
Deliver a complete user-facing **Account Holders Management UI** built on `AccountHolderService` and aligned to `AccountHolderController` (`/api/v1/me/portfolio/account-holders`) on `this-is-thiru/wealthlens` (`master`) — supporting listing holders, registering a new holder (`POST`), renaming an existing holder (`PUT /{id}`), and merging one holder into another (`POST /{id}/merge`) with explicit destructive-merge confirmation safeguards, Demo-mode mutation blocking, RFC 9457 error handling, accessibility, and design-system token compliance.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported endpoints/fields.
- **In scope (frontend):**
  1. `src/app/core/services/account-holder.service.ts` (+ spec): extend with `register`, `rename`, and `merge` operations matching `AccountHolderController` verbatim.
  2. Account Holders Management UI component(s) & entry point (exact placement — e.g. Settings tab vs dedicated section — confirmed in Phase 1 Discovery / Phase 2 Planning).
  3. Safe confirmation workflow for irreversible `merge` operations, inline validation, loading/empty/error states, and Demo-mode mutation guards.
- **Out of scope / Exclusions:**
  - Any backend modifications or invented API contracts.
  - Admin-only endpoints or cross-user account holder management.
  - Re-opening already-delivered features except minimal navigation/entry-point wiring if approved.
- **Dependencies, Risks & Assumptions:**
  - Base branch `origin/development` verified at `db1f996` (includes `AccountHolderService` from PR #40).
  - Risk: `POST /{id}/merge` reassigns trades/imports/charge accounts/tax profiles from one holder to another and is irreversible — requires strict confirmation UX and clear warnings.
  - Visual consistency: strictly reuse `docs/design-system.md` tokens and `ui-*` primitives.
  - Docker-free local development (Rule 11): local verification via `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarCloud run exclusively in GitHub Actions.

## Acceptance Criteria
1. All `GET`, `POST`, `PUT /{id}`, and `POST /{id}/merge` contracts match `AccountHolderController` and its DTOs on backend `master` verbatim.
2. Irreversible merge action requires explicit confirmation (e.g., `ui-confirm-dialog` / Danger confirmation) naming source and target holders and preventing self-merge.
3. Demo mode cleanly displays demo holders and blocks all mutations (`register`, `rename`, `merge`) with zero unintended HTTP calls.
4. Real authenticated users see RFC 9457 error details on API failure with no silent mock fallback.
5. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; GitHub Actions CI/CD, Docker smoke test, and SonarCloud pass on the PR.
6. Complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-06 | APPROVED | Q0 feature-scoped Rule 7 unit-test waiver granted |
| 1 — Discovery | 2026-12-06 | APPROVED | Q1 (Option A: Settings → Account & Preferences) and Q2 (Danger ConfirmDialogService) confirmed |
| 2 — Planning | 2026-12-06 | APPROVED | `02-plan.md` and all 6 work items (`WI-1.1`–`WI-4.1`) approved |
| 3 — Design | 2026-12-06 | APPROVED | Architecture, wireframes, merge state machine, verified tokens/icons, and a11y spec approved |
| 4 — Development | 2026-12-06 | APPROVED | All 6 work items (`WI-1.1`–`WI-4.1`) and verification results (318/318 tests, 75.02% lines) approved |
| 5 — Manual Test Checklist | 2026-12-06 | APPROVED | All 20 manual test cases (`TC-AH-01`–`TC-AH-20`, `Not Run`) approved |
| 6 — Commit & Push | 2026-12-06 | DONE | 3 approved Conventional Commits pushed to `origin/feature/account-holders-management`; PR ready for `development` |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | Placement in `/settings`: Option A — `app-expansion-panel` inside **Account & Preferences** tab (Recommended), OR Option B — 4th tab **Account Holders** in `ui-tabs`? | Thiru | CONFIRMED (Option A — below Account panel, keep 3 tabs) |
| Q2 | Use `ConfirmDialogService` (`tone: 'danger'`) naming source holder, target holder, and irreversible merge impact before calling `POST /{id}/merge` (Recommended)? | Thiru | CONFIRMED (Danger ConfirmDialogService with full impact details) |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-06 16:37
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/account-holders-management/STATUS.md` and `WORK-ITEMS.md`; added backlog row `#12` to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/account-holders-management/STATUS.md`, `docs/features/account-holders-management/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created — will branch `feature/account-holders-management` from `origin/development` `db1f996` at Phase 4)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (and `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of backend `AccountHolderController`, DTOs, service rules, error codes, and frontend entry points) and write `01-discovery.md`.

### Checkpoint 2 — 2026-12-06 16:41
- **Phase:** 1 — Discovery
- **Last completed:** Completed strictly read-only audit of backend `AccountHolderController`, `AccountHolders`, `AccountHolderRows`, `ChargeAccountHolderRows`, and all DTOs on `this-is-thiru/wealthlens` (`master`) plus frontend `AccountHolderService` and `SettingsComponent`; authored `01-discovery.md`.
- **In progress:** none
- **Files touched:** `docs/features/account-holders-management/01-discovery.md`, `docs/features/account-holders-management/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and `Q1`–`Q2` decisions), then proceed to Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 16:44
- **Phase:** 2 — Planning
- **Last completed:** Authored `02-plan.md` and populated `WORK-ITEMS.md` (`WI-1.1`–`WI-4.1`) covering `AccountHolderService` extensions, `AccountHoldersPanelComponent` under **Settings → Account & Preferences**, Danger `ConfirmDialogService` merge safeguards, Demo isolation, validation, and unit tests.
- **In progress:** none
- **Files touched:** `docs/features/account-holders-management/02-plan.md`, `docs/features/account-holders-management/WORK-ITEMS.md`, `docs/features/account-holders-management/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then proceed to Phase 3 — Design (`03-design.md`).

### Checkpoint 4 — 2026-12-06 16:47
- **Phase:** 3 — Design
- **Last completed:** Verified registered Lucide icons (`lucide-icons.ts`) and `ConfirmDialogService` API, and authored `03-design.md` covering component/API flow, wireframes for all states, merge confirmation state machine, `own: true` rules, `@theme` token mapping, accessibility, and RFC 9457 error handling.
- **In progress:** none
- **Files touched:** `docs/features/account-holders-management/03-design.md`, `docs/features/account-holders-management/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then create `feature/account-holders-management` from verified `origin/development` (`db1f996`) and execute Phase 4 — Development (`WI-1.1`–`WI-4.1`).

### Checkpoint 5 — 2026-12-06 17:24
- **Phase:** 4 — Development
- **Last completed:** Branched `feature/account-holders-management` from verified `origin/development` (`db1f996`), implemented all 6 work items (`WI-1.1`–`WI-4.1`), verified `npm run verify`, `npm run test:ci` (69/69 files, 318/318 tests, 75.02% lines), and `npm run build`, and authored `04-implementation-notes.md`.
- **In progress:** none
- **Files touched:** `src/app/core/services/account-holder.service.{ts,spec.ts}`, `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.{ts,html,spec.ts}`, `src/app/shared/components/settings/settings.component.{ts,html}`, `docs/features/account-holders-management/{04-implementation-notes,WORK-ITEMS,STATUS}.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/account-holders-management`; no commits or pushes)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then create `docs/features/account-holders-management/05-manual-test-cases.md` in Phase 5 — Manual Test Checklist.

### Checkpoint 6 — 2026-12-06 17:32
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Authored `05-manual-test-cases.md` with 20 manual test cases (`TC-AH-01`–`TC-AH-20`, all `Not Run`) covering placement, list states, register, rename, merge safeguards, broker-import conflict rollback, Demo isolation, a11y/responsive, and Settings regression.
- **In progress:** none
- **Files touched:** `docs/features/account-holders-management/05-manual-test-cases.md`, `docs/features/account-holders-management/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/account-holders-management`; no commits or pushes)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then perform read-only Phase 6 — Commit & Push Preparation (Git status, diff, security scan, and proposed Conventional Commits).

### Checkpoint 7 — 2026-12-06 17:33
- **Phase:** 6 — Commit & Push (Review)
- **Last completed:** Completed read-only Git review, diff inspection, and security/hygiene scan on `feature/account-holders-management` (`db1f996`); identified 1 no-op file (`eslint-suppressions.json`) to restore and proposed 3 focused Conventional Commits.
- **In progress:** Awaiting explicit `APPROVE` for Git mutations and push.
- **Files touched:** `docs/features/account-holders-management/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (on `feature/account-holders-management`; no commits or pushes)
- **Next exact step:** Wait for Thiru's explicit `APPROVE`, then restore `eslint-suppressions.json`, mark `STATUS.md` & `BACKLOG.md` `DONE`, execute the 3 commits, push `origin/feature/account-holders-management`, and prepare the PR description.

### Checkpoint 8 — 2026-12-06 17:35
- **Phase:** 6 — Commit & Push
- **Last completed:** Restored no-op `eslint-suppressions.json`, marked `STATUS.md` and `docs/BACKLOG.md` `DONE`, created the 3 approved Conventional Commits on `feature/account-holders-management`, pushed exclusively to `origin/feature/account-holders-management`, and prepared the PR description targeting `development`.
- **In progress:** none
- **Files touched:** `docs/features/account-holders-management/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** no (clean working tree after Commit 3)
- **Next exact step:** User reviews PR description, opens PR `feature/account-holders-management` → `development`, and reviews CI/SonarCloud results (all 20 manual test cases remain `Not Run`).

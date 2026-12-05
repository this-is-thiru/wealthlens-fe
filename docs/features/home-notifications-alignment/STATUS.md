# Status — Home & Notifications Alignment

| Field | Value |
|---|---|
| Slug | `home-notifications-alignment` |
| Track | Feature |
| YouTrack | — (omitted by decision) |
| Branch | `feature/home-notifications-alignment` (branched from `origin/development` at `7abe9d1`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-06 01:58 |

## Goal
Audit and align `src/app/features/home/` (`home`, `hero-scene`, `feature-story`, `product-reveal`), `src/app/features/notifications/` (`notifications`), and directly related `NotificationService` (`src/app/core/services/notification.service.ts`) + `NotificationToastComponent` (`src/app/shared/components/notification-toast/`) against `https://github.com/this-is-thiru/wealthlens` (`master` branch) and `docs/design-system.md` — fixing any backend/API mismatches, design-system token violations, accessibility/responsive issues, subscription/timer leaks, and UI defects while keeping the backend strictly read-only.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch) — strictly read-only; never modify backend code or invent unsupported endpoints/capabilities.
- **In scope:**
  1. `src/app/features/home/` (`home.component`, `hero-scene`, `feature-story`, `product-reveal`, `story-step.model`, `home.routes`, specs).
  2. `src/app/features/notifications/` (`notifications.component`, specs).
  3. `src/app/core/services/notification.service.ts` (and spec if added/updated).
  4. `src/app/shared/components/notification-toast/` (`notification-toast.component`, spec).
- **Rule 7 waiver:** Feature-scoped unit-test waiver (`*.spec.ts` executed via `npm run test:ci` in Phase 4) GRANTED. No broader testing or quality-gate exemptions.
- **Out of scope / Exclusions:**
  - Backend modifications or frontend workarounds for unsupported backend capabilities.
  - Unrelated refactoring outside `home`, `notifications`, `NotificationService`, and `NotificationToastComponent`.
  - Re-opening already-delivered features (`auth`, `investments-tracking`).
- **Dependencies, Risks & Assumptions:**
  - Base branch `origin/development` verified at `7abe9d1` (includes merged PR #36).
  - Phase 1 will verify whether backend `master` exposes any notification/home endpoints or whether notifications are client-only, plus audit all auth/public/privacy/routing integrations on Home.
  - All visual updates must strictly reuse `docs/design-system.md` tokens and `ui-*` primitives.
  - Docker-free local development (Rule 11): local verification via `npm run verify`, `npm run test:ci`, `npm run build`; Docker/SonarQube run in GitHub Actions.

## Acceptance Criteria
1. All audited `home` and `notifications` components/services align with backend `master` capabilities (no invented endpoints; supported endpoints integrated cleanly if any exist).
2. Design-system tokens, accessibility (`aria-*`, keyboard navigation, semantic landmarks, reduced motion), responsive layouts, and lifecycle cleanup (`ngOnDestroy`) meet project & SonarCloud standards.
3. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; CI/CD, Docker smoke test, and SonarCloud quality gate pass with 0 new issues.
4. Complete Phase 0–6 lifecycle docs and manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-05 | APPROVED | Scope (`home`, `notifications`, `NotificationService`, `NotificationToastComponent`), read-only backend, and Rule 7 waiver accepted |
| 1 — Discovery | 2026-12-06 | APPROVED | Approved with Q1 (defer DPDP Breach Notices to Privacy/Settings), Q2 (external `.html`/`.css` Toast refactor), Q3 (100-item cap), and account-isolated `localStorage` lifecycle |
| 2 — Planning | 2026-12-06 | APPROVED | `02-plan.md` and `WORK-ITEMS.md` (WI-1–WI-4, 8 sub-items) approved |
| 3 — Design | 2026-12-06 | APPROVED | `03-design.md` approved; proceeding to Phase 4 — Development |
| 4 — Development | 2026-12-06 | APPROVED | All 8/8 work items complete; `verify`, `test:ci` (267/267), and `build` verified |
| 5 — Test Checklist | 2026-12-06 | APPROVED | 25 manual browser test cases (`10 P0`, `12 P1`, `3 P2`) approved; all remain `Not Run` pending manual browser execution |
| 6 — Commit & Push | 2026-12-06 | APPROVED | 4 Conventional Commits approved and pushed exclusively to `origin/feature/home-notifications-alignment` (PR targeting `development`) |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q1 | DPDP Breach Notices (`N5` — `GET /api/v1/me/privacy/breach-notices`) | Thiru | RESOLVED — DEFERRED to dedicated Privacy/Settings feature |
| Q2 | Orphaned `notification-toast.component.html` & `.css` (`N1`) | Thiru | RESOLVED — Move real template & styles into external `.html`/`.css` |
| Q3 | Notification history cap (`N3`) | Thiru | RESOLVED — Cap at 100 items in account-isolated `localStorage` |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-05 22:45
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/home-notifications-alignment/STATUS.md` and `WORK-ITEMS.md`; added backlog row #8 to `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/home-notifications-alignment/STATUS.md`, `docs/features/home-notifications-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; feature branch `feature/home-notifications-alignment` will be created from `origin/development` `7abe9d1` at Phase 4)
- **Next exact step:** On `APPROVE`, start Phase 1 — Discovery (read-only): audit `this-is-thiru/wealthlens` (`master`) and frontend `home`, `notifications`, `NotificationService`, and `NotificationToastComponent`, and write `docs/features/home-notifications-alignment/01-discovery.md`.

### Checkpoint 2 — 2026-12-05 22:57
- **Phase:** 1 — Discovery
- **Last completed:** Audited all backend controllers on `this-is-thiru/wealthlens` (`master`, read-only) and frontend `home`, `notifications`, `NotificationService`, and `NotificationToastComponent`; wrote `01-discovery.md` (H1–H5, N1–N5, Q1–Q3); updated `STATUS.md` and `BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/home-notifications-alignment/01-discovery.md`, `docs/features/home-notifications-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified and no branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` and decisions on `Q1`–`Q3`, then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).

### Checkpoint 3 — 2026-12-06 01:36
- **Phase:** 2 — Planning
- **Last completed:** Wrote `02-plan.md` and `WORK-ITEMS.md` (WI-1–WI-4, 8 sub-items, all `TODO`) covering account-isolated `localStorage` notification lifecycle via `AuthService`, external Toast refactor, Notifications page hardening, and Home cleanup/a11y/tokens; updated `STATUS.md` and `BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/home-notifications-alignment/02-plan.md`, `docs/features/home-notifications-alignment/WORK-ITEMS.md`, `docs/features/home-notifications-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified and no branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md` aligned to `docs/design-system.md`).

### Checkpoint 4 — 2026-12-06 01:38
- **Phase:** 3 — Design
- **Last completed:** Created `docs/features/home-notifications-alignment/03-design.md` (Mermaid notification lifecycle `stateDiagram-v2`, account-isolated `{ owner, items }` `localStorage` & `AuthService` integration design, Toast & Notifications low-fidelity wireframes with ARIA/responsive callouts, Home cleanup/a11y/reduced-motion design, and `docs/design-system.md` token audit); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/home-notifications-alignment/03-design.md`, `docs/features/home-notifications-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified and no branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then begin Phase 4 — Development: create `feature/home-notifications-alignment` from verified `origin/development` (`7abe9d1`) and implement `WI-1.1` through `WI-4.2` in order.

### Checkpoint 5 — 2026-12-06 01:51
- **Phase:** 4 — Development
- **Last completed:** Created branch `feature/home-notifications-alignment` from `origin/development` (`7abe9d1`); completed `WI-1.1` through `WI-4.2` (`NotificationService`, `AuthService`, `NotificationToastComponent`, `NotificationsComponent`, `HomeComponent`, `FeatureStoryComponent`, `ProductRevealComponent`, unit tests, and `04-implementation-notes.md`); verified `npm run verify`, `npm run test:ci` (61/61 files, 267/267 tests, 70.76% line coverage), and `npm run build` all pass.
- **In progress:** none
- **Files touched:** `src/app/core/services/notification.service.{ts,spec.ts}`, `src/app/core/services/auth.service.{ts,spec.ts}`, `src/app/core/interceptors/auth.interceptor.spec.ts`, `src/app/shared/components/notification-toast/notification-toast.component.{ts,html,css,spec.ts}`, `src/app/features/notifications/notifications.component.{ts,spec.ts}`, `src/app/features/home/pages/home/home.component.{ts,html,spec.ts}`, `src/app/features/home/components/feature-story/feature-story.component.{ts,spec.ts}`, `src/app/features/home/components/product-reveal/product-reveal.component.{ts,spec.ts}`, `eslint-suppressions.json`, `docs/features/home-notifications-alignment/{04-implementation-notes.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (all changes uncommitted on `feature/home-notifications-alignment`; awaiting Phase 4 review before Phase 5)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then begin Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).

### Checkpoint 6 — 2026-12-06 01:53
- **Phase:** 5 — Test Checklist
- **Last completed:** Created `docs/features/home-notifications-alignment/05-manual-test-cases.md` (25 manual browser test cases: 10 P0, 12 P1, 3 P2 across Notification Persistence, Auth Lifecycle, Toast, Notifications Page, Home, and Regression); updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/home-notifications-alignment/05-manual-test-cases.md`, `docs/features/home-notifications-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 4 code/tests + Phase 0–5 docs uncommitted on `feature/home-notifications-alignment`; no commits or pushes)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then begin Phase 6 — Commit & Push: show `git status`, diff summary, and propose Conventional Commit(s) for explicit approval before committing/pushing.

### Checkpoint 7 — 2026-12-06 01:58
- **Phase:** 6 — Commit & Push
- **Last completed:** Created the 4 approved Conventional Commits on `feature/home-notifications-alignment` (based on `origin/development` `7abe9d1`) and pushed exclusively to `origin/feature/home-notifications-alignment`. Updated `STATUS.md` and `docs/BACKLOG.md`. Note: 25 manual browser test cases in `05-manual-test-cases.md` remain `Not Run`.
- **In progress:** none
- **Files touched:** `docs/features/home-notifications-alignment/STATUS.md`, `docs/BACKLOG.md` (included in Commit 4)
- **Uncommitted changes:** no
- **Next exact step:** Thiru creates PR (`feature/home-notifications-alignment` → `development`) to trigger GitHub Actions CI/CD, Docker smoke test, and SonarCloud quality gate, and executes the 25 manual browser test cases in `05-manual-test-cases.md`.

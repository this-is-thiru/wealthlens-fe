# Status — Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

| Field | Value |
|---|---|
| Slug | `ui-panel-controls-and-upload-ux` |
| Track | Feature (Pure UI / UX) |
| YouTrack | — (omitted) |
| Branch | `feature/ui-panel-controls-and-upload-ux` *(to be created in Phase 4 from verified `origin/development` at `bf09b63`; `w540-pending-trades-rebuild-alignment` kept untouched)* |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-13 21:44 |

## Goal
Deliver two cohesive, purely frontend UX enhancements (zero backend changes or new API assumptions):
1. **Part A — Floating Right-Side Page Quick Actions (`ExpansionPanelRegistryService` + `<app-page-quick-actions>`):**
   - Mounted once in `app.component.html`.
   - Every `<app-expansion-panel>` automatically registers on init and unregisters on destroy.
   - Displays a compact floating right-edge side tab **only when the active page has ≥ 2 expansion panels** (`/investments-tracking`, `/broker-charges`, `/portfolio-analytics`, `/tax-filing`, `/settings`).
   - Toggles **Expand All / Collapse All** across all independent panels on that page, structured as an extensible action rail for future page-level quick tools.
2. **Part B — Auto-Hide "Set Import Start Date" Once Configured (Pure UI):**
   - User-scoped `localStorage` tracking keyed by `(userEmail, brokerName, accountHolderId)` (via `StorageService`, cleared on sign-out).
   - Marks configured on: (a) successful `PUT /broker-import-starts`, (b) `400` *"already set"* response on `PUT`, and (c) any successful `POST /transactions/broker-imports` (including `0 recorded, N already recorded`).
   - Clears stale flag and surfaces the 1-click **Set Import Start Date** shortcut if a missing-start-date `400` occurs.
   - Documented limitation accepted: no backend `GET /broker-import-starts` endpoint exists, so a brand-new browser or cleared storage shows the trigger once until first save/import.
3. **Part C — 4 Additional Upload Tradebook Simplifications:**
   - Hide the Account Holder dropdown when only `Self` exists; render a compact read-only `Account: Self` pill instead.
   - Detect broker-header mismatches (e.g. Zerodha vs Upstox `.xlsx`) and offer a 1-click **`Switch to <BROKER>`** button with automatic re-parse (no going back to Step 1 or re-dropping file).
   - Display a **`BUY / SELL` count summary** above the live preview table.
   - Reset/re-check the Import Start Date panel whenever Broker or Account Holder changes.

## Scope & Constraints
- **Pure UI:** Zero backend changes; no invented or assumed API endpoints.
- **Verified base branch:** `origin/development` at `bf09b63` (PR #54 merged); `feature/w540-pending-trades-rebuild-alignment` remains untouched and separate.
- **Rule 7 waiver:** GRANTED (feature-scoped Vitest unit-test waiver; all `*.spec.ts` executed via `npm run test:ci`).
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).
- **Design consistency:** Strictly reuse existing theme tokens, Lucide icons, and shared UI primitives from `docs/design-system.md`.

## Approval Log
| Phase | Status | Date | Notes |
|---|---|---|---|
| 0 — Intake | APPROVED | 2026-12-13 | Approved scope (Part A + Part B + 4 simplifications), branch base (`origin/development` `bf09b63`), and Rule 7 Vitest waiver recorded. |
| 1 — Discovery | APPROVED | 2026-12-13 | Read-only audit complete (`01-discovery.md`). |
| 2 — Planning | APPROVED | 2026-12-13 | `02-plan.md` and `WORK-ITEMS.md` (`WI-1`–`WI-5`) complete. |
| 3 — Design | APPROVED | 2026-12-13 | `03-design.md` wireframes, Mermaid flows, and state matrix complete. |
| 4 — Development | APPROVED | 2026-12-13 | 7 commits (`c8a4f6c`..`99c5524`) verified; `test:ci` 100/100 files, 444/444 tests; `04-implementation-notes.md` complete. |
| 5 — Test Checklist | APPROVED | 2026-12-13 | `05-manual-test-cases.md` complete (14 cases, all **Not Run**). |
| 6 — Commit & Push | DONE | 2026-12-13 | Option A approved: docs committed, `origin/development` (`bd08133`) merged & re-verified, branch pushed. |

## Checkpoints

### Checkpoint 1 — 2026-12-13 16:58
- **Phase:** 0 — Intake
- **Last completed:** Verified backend `BrokerImportController.java` (read-only: `POST` + `PUT` only, no `GET`), created `docs/features/ui-panel-controls-and-upload-ux/{STATUS.md,WORK-ITEMS.md}`, and added Row `#29` to `docs/BACKLOG.md`. Zero application code modified; no Git branch created; `w540-pending-trades-rebuild-alignment` untouched.
- **In progress:** none
- **Files touched:** `docs/features/ui-panel-controls-and-upload-ux/{STATUS.md,WORK-ITEMS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0 intake docs only)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0, then begin Phase 1 — Read-Only Discovery (`01-discovery.md`) auditing `ExpansionPanelComponent`, `app.component`, `AuthService` sign-out flow, `StorageService`, `BrokerTradebookUploadComponent`, and `broker-tradebook-preview.util.ts`.


### Checkpoint 2 — 2026-12-13 17:13
- **Phase:** 1 — Discovery
- **Last completed:** Recorded Phase 0 approval; audited `ExpansionPanelComponent`, `AppComponent` (discovered inline `template:` in `app.component.ts` rather than `app.component.html`), `AuthService.clearLocalSession()`, `StorageService`, `broker-tradebook-preview.util.ts`, `BrokerTradebookUploadComponent`, and backend `BrokerImportController.java` (`POST`/`PUT` only); wrote `01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`. Zero application code modified; no Git branch created; `w540-pending-trades-rebuild-alignment` untouched.
- **In progress:** none
- **Files touched:** `docs/features/ui-panel-controls-and-upload-ux/{01-discovery.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0–1 docs only)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1, then proceed to Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).


### Checkpoint 3 — 2026-12-13 17:17
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval; wrote `02-plan.md` and populated `WORK-ITEMS.md` (`WI-1`–`WI-5`: 4 independently buildable, testable, and committable code units + final verification), and updated `STATUS.md` and `docs/BACKLOG.md`. Documentation-only; zero application code modified; no Git branch created; `w540-pending-trades-rebuild-alignment` untouched.
- **In progress:** none
- **Files touched:** `docs/features/ui-panel-controls-and-upload-ux/{02-plan.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0–2 docs only)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then proceed to Phase 3 — Design (`03-design.md`).


### Checkpoint 4 — 2026-12-13 17:20
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval; created `03-design.md` (ASCII wireframes for floating right-side Page Quick Actions dock, single-holder `Account: Self` pill, auto-hidden Start Date state, header mismatch 1-click switch, and `BUY/SELL` summary bar; Mermaid lifecycle & state diagrams; accessibility/token matrix; WI-1..WI-5 traceability); updated `STATUS.md` and `docs/BACKLOG.md`. Documentation-only; zero application code modified; no Git branch created; `w540-pending-trades-rebuild-alignment` untouched.
- **In progress:** none
- **Files touched:** `docs/features/ui-panel-controls-and-upload-ux/{03-design.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0–3 docs only)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then create `feature/ui-panel-controls-and-upload-ux` from verified `origin/development` (`bf09b63`) and execute Phase 4 — Development (`WI-1`–`WI-5`).


### Checkpoint 5 — 2026-12-13 17:26
- **Phase:** 4 — Development (`WI-1` committed)
- **Last completed:** Created `feature/ui-panel-controls-and-upload-ux` from `origin/development` (`bf09b63`), implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-1** (`c8a4f6c`: `feat(ui): add ExpansionPanelRegistryService and floating right-side PageQuickActions dock`, 10 files).
- **In progress:** `WI-2.1` (`BrokerImportStartStateService` + `AuthService.clearLocalSession()` cleanup)
- **Files touched:** Committed in `c8a4f6c`; uncommitted lifecycle docs only.
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-2.1`.


### Checkpoint 6 — 2026-12-13 17:30
- **Phase:** 4 — Development (`WI-2` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-2** (`2eb688e`: `feat(upload): add user-scoped BrokerImportStartStateService with sign-out cleanup`, 4 files).
- **In progress:** `WI-3.1` (`suggestedBroker`, `buyCount`, `sellCount` in `broker-tradebook-preview.util.ts`)
- **Files touched:** Committed in `2eb688e`; uncommitted lifecycle docs only.
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-3.1`.


### Checkpoint 7 — 2026-12-13 17:34
- **Phase:** 4 — Development (`WI-3` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-3** (`bc0e230`: `feat(upload): detect suggested broker on mismatch and count BUY/SELL rows in preview`, 2 files).
- **In progress:** `WI-4.1` (`BrokerTradebookUploadComponent` Start-Date auto-hide + 4 simplifications + specs)
- **Files touched:** Committed in `bc0e230`; uncommitted lifecycle docs only.
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-4.1`.


### Checkpoint 8 — 2026-12-13 17:38
- **Phase:** 4 — Development
- **Last completed:** Implemented, independently verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed all 4 code work items on `feature/ui-panel-controls-and-upload-ux` (`c8a4f6c` WI-1, `2eb688e` WI-2, `bc0e230` WI-3, `a1fa6a8` WI-4); final `test:ci` **100/100 files, 443/443 tests, 76.44% line coverage** (up from 75.81% on `bf09b63`); wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `docs/BACKLOG.md`. Not pushed; no PR opened; `w540-pending-trades-rebuild-alignment` untouched.
- **In progress:** none
- **Files touched:** Committed in `c8a4f6c` (10 files), `2eb688e` (4 files), `bc0e230` (2 files), `a1fa6a8` (3 files); uncommitted lifecycle docs (`docs/features/ui-panel-controls-and-upload-ux/*`, `docs/BACKLOG.md`).
- **Uncommitted changes:** yes (lifecycle docs only; 4 local code commits on `feature/ui-panel-controls-and-upload-ux`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 9 — 2026-12-13 19:15
- **Phase:** 4 — Development (Error-Only Start Date Trigger Revision)
- **Last completed:** Removed proactive `"First time for <BROKER>? Set Import Start Date"` header trigger from Step 1 so the Import Start Date form opens **only** when triggered from a missing-start-date upload error (`editStep1(true)`), added close `×` button + spec assertion, verified (`npm run verify`, `npm run test:ci` **100/100 files, 444/444 tests**, `npm run build` PASS), committed as `cb88351`, and updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `broker-tradebook-upload.component.{html,spec.ts}` (committed in `cb88351`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 6 local code commits on `feature/ui-panel-controls-and-upload-ux`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 10 — 2026-12-13 21:22
- **Phase:** 4 — Development (Auto-Guided Start Date Flow & Auto-Return to Step 2)
- **Last completed:** Widened missing-import-start detection to match backend `"No import start is set ... PUT /api/v1/me/portfolio/broker-import-starts first"`, auto-guided user straight into the Start Date form (preserving the dropped file) with clear guidance copy, and automatically returned to Step 2 after saving (`returnToUploadAfterStartSave`); verified (`npm run verify`, `npm run test:ci` **100/100 files, 444/444 tests**, `npm run build` PASS); committed as `99c5524`; updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `broker-tradebook-upload.component.{ts,html,spec.ts}` (committed in `99c5524`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 7 local code commits on `feature/ui-panel-controls-and-upload-ux`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 11 — 2026-12-13 21:33
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Recorded Phase 4 approval; created `05-manual-test-cases.md` with 14 manual test cases (`TC-UX-01`–`TC-UX-14`: 8 P0, 6 P1, all **Not Run**) covering the floating right-side Page Quick Actions dock, error-triggered auto-guided Start Date → Step 2 return flow, user-scoped storage & sign-out cleanup, single-holder `Account: Self` pill, 1-click `Switch to <BROKER>`, `BUY/SELL` summary, a11y, responsiveness, and regression; updated `STATUS.md` and `docs/BACKLOG.md`. Documentation-only; zero code changes; all 7 local commits preserved untouched.
- **In progress:** none
- **Files touched:** `docs/features/ui-panel-controls-and-upload-ux/{05-manual-test-cases.md,STATUS.md}`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 7 local code commits on `feature/ui-panel-controls-and-upload-ux`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then proceed to Phase 6 — Read-Only Git Audit & Commit/Push Preparation.


### Checkpoint 12 — 2026-12-13 21:44
- **Phase:** 6 — Commit & Push (Option A Execution)
- **Last completed:** Marked `WI-1`–`WI-5`, `STATUS.md`, and `docs/BACKLOG.md` Row `#29` as `DONE`; committing the 8 lifecycle documentation files before merging `origin/development` (`bd08133`), re-verifying (`verify`, `test:ci`, `build`), and pushing `feature/ui-panel-controls-and-upload-ux`.
- **In progress:** Merge `origin/development` (`bd08133`) + post-merge verification + push.
- **Files touched:** 8 lifecycle documentation files (`docs/BACKLOG.md`, `docs/features/ui-panel-controls-and-upload-ux/*`).
- **Uncommitted changes:** no (about to commit)
- **Next exact step:** Merge `origin/development` (`bd08133`), resolve the 6 overlapping files cleanly, re-run `npm run verify`, `npm run test:ci`, `npm run build`, and push `feature/ui-panel-controls-and-upload-ux`.

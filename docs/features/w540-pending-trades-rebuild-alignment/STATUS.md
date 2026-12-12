# Status — W-540 Unified Pending Trades, Holding Rebuild, Corporate Action Legs & Fyers Guard (`w540-pending-trades-rebuild-alignment`)

| Field | Value |
|---|---|
| Slug | `w540-pending-trades-rebuild-alignment` |
| Track | Feature |
| YouTrack | — (`W-540` / `W-545` / `W-546` / `W-509` backend series) |
| Branch | `feature/w540-pending-trades-rebuild-alignment` (created from verified `origin/development` at `bf09b63`) |
| Current phase | 6 — Commit & Push |
| Phase status | AWAITING APPROVAL |
| Last updated | 2026-12-13 |

## Goal
Deliver all newly audited backend capabilities and UX improvements in one coordinated, independently-committable feature delivery:
1. **Fyers CSV Excel-Resave Guard:** Pre-upload detection & warning in `BrokerTradebookUploadComponent` when a Fyers `.csv` appears to have been opened and re-saved in Excel (`\r\n` CRLF, stripped `AM/PM`, stripped `.00` decimals, or evaluated `="..."` order IDs) + updated Fyers helper note.
2. **Unified Pending Trades (`W-540b2`):** Wire all 4 `@MeApi` `/api/v1/me/pending-trades` endpoints (`list`, `resolve`, `resolveGroup`, `release`) with all 4 resolutions (`RECORD`, `RECORD_CORRECTED` with qty/price/note editor, `NOT_A_TRADE`, `SAME_TRADE`), replacing/unifying the split Temporary Transactions + Held Trades UI.
3. **Corporate Action Facts & Typed Legs (`W-540c2`) + Perform Result (`W-540d3b`):** Update `CorporateAction` models/UI for `CorporateActionLegDto` (`TO_INSTRUMENT`, `CASH_PER_UNIT`, `FACE_VALUE_TO`, `CALL`, `LAPSE`) and structured `CorporateActionPerformResult` JSON response on `PUT /api/v1/me/corporate-actions/perform` (verified path; frontend already calls it, only the response typing is stale — see `01-discovery.md` Finding F2).
4. **Holding Rebuild Admin & User Holding Corrections (`W-540d1a`, `W-540d2a`, `W-540d2b`, `W-540d4`):** Add `/admin` Holding Rebuild tab (dry-run differences + execute rebuild), user-facing Holding Corrections history (`GET /api/v1/me/holding-corrections`), and stale-draft indicator in Tax Filing if exposed on draft DTOs.
5. **App-Wide Shared `<ui-select>` Standardization (pending `Q2` confirmation):** Create reusable `<ui-select>` wrapper around PrimeNG `<p-select>` and replace remaining native `<select>` elements app-wide.

## Scope & Constraints
- **Backend source of truth:** `this-is-thiru/wealthlens` (`master` at `b71fcd9` + `m1.29-runlog` pinned at `c040c49` per `Q1` approval) — strictly read-only; zero backend changes. ⚠️ `origin/m1.29-runlog` has since moved to `d3f39b56` (4 commits ahead) — see `01-discovery.md` §6 `Q1-OPEN`.
- **Verified base branch:** `origin/development` at `bf09b63` (includes merged PR #54).
- **Rule 7 waiver (`Q0`):** GRANTED — feature-scoped Vitest unit-test waiver (`*.spec.ts` executed via `npm run test:ci`).
- **`Q2` (shared `<ui-select>`):** GRANTED — include app-wide standardization of the 16 files / 45 native `<select>` elements, wrapping PrimeNG's already-installed `SelectModule`.
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).

## Approval Log
| Phase | Status | Date | Notes |
|---|---|---|---|
| 0 — Intake | APPROVED | 2026-12-13 | `Q0` (Rule 7 waiver): YES. `Q1` (backend branch target): include `m1.29-runlog` pinned at `c040c49`. `Q2` (app-wide `<ui-select>`): YES. |
| 1 — Discovery | APPROVED | 2026-12-13 | `Q1-OPEN`: stay pinned at `c040c49`, do not move to `d3f39b56`. `R1`: stop calling legacy `held-trades`/`temporary-transactions` endpoints — migrate to `pending-trades`. `R2`: client-side patch the `SKIPPED` perform message. `R3`: free-text email lookup for Holding Rebuild, with validation/normalization/error-handling/confirmation. |
| 2 — Planning | APPROVED | 2026-12-13 | `OQ-1`: Holding Corrections placed in a new tab within `TempCorporateTabsComponent`. `OQ-2`: Tax Filing cross-panel recalculate wiring deferred to Phase 4 — UI-level banner/action still required. `A3`: Corporate Action perform response handling approved as interpreted (JSON success typed as `CorporateActionPerformResult`; legacy-text fallback is error-path only). |
| 3 — Design | APPROVED | 2026-12-13 | `03-design.md` written — ASCII wireframes for all 7 screens, Mermaid screen-flow diagram covering all 8 journeys, full `WI-x.x` traceability, no new design-system tokens. |
| 4 — Development | APPROVED | 2026-12-13 | All 29 work items implemented on `feature/w540-pending-trades-rebuild-alignment` (base `bf09b63`), uncommitted. `npm run verify`, `npm run test:ci` (482/482), `npm run build`, and the R1 legacy-call grep all pass (independently re-verified). The two pre-existing findings (`broker-charges` signal/`ngModel` bug, `itr-workspace-panel` `(clicked)` handlers) are **not** fixed in this feature — logged as separate backlog chores (`#27`, `#28`) per Thiru's decision. |
| 5 — Manual Test Checklist | APPROVED | 2026-12-13 | `05-manual-test-cases.md` written — 130 cases (47 P1 / 65 P2 / 18 P3) covering all 8 journeys, all 7 screens, validation, API integration, backend–UI compatibility, error handling, security, UI/responsive/a11y, and regression. All results `Not Run` — no case executed yet. |
| 6 — Commit & Push (audit) | APPROVED | 2026-12-13 | Read-only Git/scope/secrets audit passed (independently re-verified): branch exactly on `origin/development` (`bf09b63`, 0 ahead/0 behind), zero secret-pattern hits, zero debug/TODO leftovers, zero out-of-scope files beyond one expected `eslint-suppressions.json` pruning entry, demo-account guard confirmed untouched, 482/482 tests + clean build + clean `npm run verify` reconfirmed fresh. Authorized to stage and commit locally (push/PR/merge still withheld). |

## Checkpoints

### Checkpoint 1 — 2026-12-12 23:49
- **Phase:** 0 — Intake
- **Last completed:** Verified `origin/development` is at `bf09b63` (PR #54 merged), audited 40 commits on backend `master` (`b71fcd9`) + 19 commits on `m1.29-runlog` (`c040c49`), created `docs/features/w540-pending-trades-rebuild-alignment/{STATUS.md,WORK-ITEMS.md}`, and added Row `#26` to `docs/BACKLOG.md`. Zero application code modified; no Git branch created.
- **In progress:** none
- **Files touched:** `docs/features/w540-pending-trades-rebuild-alignment/{STATUS.md,WORK-ITEMS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0 intake docs only)
- **Next exact step:** Wait for Thiru's `APPROVE` and answers to `Q0`, `Q1`, `Q2`, then begin Phase 1 — Discovery (`01-discovery.md`) auditing every backend endpoint, DTO, enum, and error shape verbatim.

### Checkpoint 2 — 2026-12-13
- **Phase:** 1 — Discovery
- **Last completed:** Phase 0 approved (`Q0`=YES, `Q1`=include `m1.29-runlog` pinned at `c040c49`, `Q2`=YES). Cloned backend `this-is-thiru/wealthlens` read-only into the scratchpad (outside this repo) and audited, at `c040c49b`: `PendingTradeController`/`Service`/`Release` + DTOs/enums; `CorporateActionAdminController`/`CorporateActionController`/`UserCorporateActionController` + `CorporateActionLegDto`/`CorporateActionLegShapes`/`CorporateActionPerformResult`; `HoldingRebuildAdminController`/`HoldingCorrectionController` + DTOs/enums; the `V48__pending_trades.sql` migration; the `W-540d4` draft-staleness diff (`DraftHoldingsChanged`); and `FyersTradebook.java`'s exact parse rules. Cross-checked `origin/m1.29-runlog` HEAD (now `d3f39b56`, 4 commits past the approved pin — flagged, not audited). In parallel, audited current frontend state via a forked agent: `temp-corporate-tabs`/`temp-transactions-table`/`held-trades-table`, `corporate-action.model.ts`/`corporate-action.service.ts`, `admin-console` (confirmed no existing "P&L Rebuild"/"Holding Rebuild" tab), `itr-workspace.model.ts` (`staleness` field unused), the 16-file/45-occurrence native `<select>` inventory, `shared/ui/input.component.ts` as the `ui-select` pattern to mirror, and `broker-tradebook-upload.component.ts`'s file-pick entry point. Wrote `docs/features/w540-pending-trades-rebuild-alignment/01-discovery.md` (6 sections, 5 sub-features, Mermaid state/ER diagrams, 4 open questions, 2 assumptions). Updated this `STATUS.md` and `docs/BACKLOG.md`. Zero application code modified; no Git branch created; no backend code modified (clone was read-only and lives outside this repo in the session scratchpad).
- **In progress:** none
- **Files touched:** `docs/features/w540-pending-trades-rebuild-alignment/{01-discovery.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 1 discovery + status/backlog docs only)
- **Next exact step:** Wait for Thiru's review of `01-discovery.md` and either `APPROVE` (begin Phase 2 — Planning: scan existing app conventions, then write `02-plan.md` + populate `WORK-ITEMS.md`) or `REVISE: <feedback>`.

### Checkpoint 3 — 2026-12-13
- **Phase:** 2 — Planning
- **Last completed:** Phase 1 approved with binding decisions `Q1-OPEN` (stay pinned `c040c49`), `R1` (stop calling legacy `held-trades`/`temporary-transactions`), `R2` (client-side patch the `SKIPPED` redrive message), `R3` (free-text email lookup for Holding Rebuild, with validation/normalization/error-handling/confirmation). Scanned existing app conventions: `app.routes.ts` (flat per-feature routes, no new routes needed), `AdminConsoleComponent`'s `AdminTab`/`TabItem`/`signal` pattern, `HeldTradesTableComponent`/`TempTransactionsTableComponent`'s list+resolve+confirm shape, `core/utils/http-error.util.ts`'s `extractErrorMessage`, `ConfirmDialogService`, `ui-input`'s CVA wrapper pattern (template for `ui-select`), `corporate-action.service.ts` (confirmed Finding F2's stale `performBatchCorporateActions` return type), `corporate-action.model.ts`, `itr-workspace.model.ts`'s `DraftView`/`DraftStaleness` (confirmed Finding F3 — `holdingsChanged` is additive, not a reuse of the unused `staleness` field), `itr-workspace-panel.component.ts` (owns `selectedDraft()`, the correct home for the new banner), and re-confirmed the 16-file/45-occurrence native `<select>` inventory against the live tree. Wrote `02-plan.md` (user journeys, screen inventory, per-screen detail incl. field→API mapping/validation/states/confirmations for all 7 screens, data/state, roles/messages/confirmations/responsiveness/accessibility, out of scope, 2 open questions) and populated `WORK-ITEMS.md` with 7 parent / 22 sub work items in dependency order, each with a concrete acceptance criterion (`WI-5.4` marked `BLOCKED` pending `OQ-1`). Updated this `STATUS.md` and `docs/BACKLOG.md`. Zero application code modified; no Git branch created; no backend code modified.
- **In progress:** none
- **Files touched:** `docs/features/w540-pending-trades-rebuild-alignment/{02-plan.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 2 planning + status/backlog docs only)
- **Next exact step:** Wait for Thiru's review of `02-plan.md`/`WORK-ITEMS.md` and either `APPROVE` (begin Phase 3 — Design: `docs/design-system.md` already exists, so write `03-design.md` directly — wireframes per screen + screen-flow diagram, modelled on the existing pages identified in this plan) or `REVISE: <feedback>`.

### Checkpoint 4 — 2026-12-13
- **Phase:** 3 — Design
- **Last completed:** Phase 2 approved with binding decisions `OQ-1` (Holding Corrections → new tab in `TempCorporateTabsComponent`), `OQ-2` (Tax Filing cross-panel wiring deferred to Phase 4, UI-level banner/action preserved), `A3` (perform response handling approved as interpreted — error-path-only text fallback). Confirmed `docs/design-system.md` already exists (v1.0) and pulled its exact token/component names for reuse (no new tokens). Read `temp-corporate-tabs.component.html` (tab host pattern) and `held-trades-table.component.html` (header-toolbar/banner/loading/empty/`p-table` pattern) to ground wireframes precisely. Wrote `03-design.md`: ASCII wireframes for all 7 screens (Pending Trades + row/group resolution, Corporate Action legs/perform-result, Holding Rebuild dry-run+confirmed-execute, Holding Corrections, Tax Filing staleness banner, Fyers resave guard, `ui-select` states), a Mermaid screen-flow diagram covering all 8 journeys, a full `WI-x.x` → design-section traceability table (all 29 work items covered), and an open-questions/assumptions section (no new open questions; 2 carried assumptions, non-blocking). Unblocked `WI-5.4` in `WORK-ITEMS.md` now that `OQ-1` is resolved. Updated this `STATUS.md` and `docs/BACKLOG.md`. Zero application code modified; no Git branch created; no backend code modified.
- **In progress:** none
- **Files touched:** `docs/features/w540-pending-trades-rebuild-alignment/{03-design.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 3 design + work-items/status/backlog docs only)
- **Next exact step:** Wait for Thiru's review of `03-design.md` and either `APPROVE` (begin Phase 4 — Development: create the working branch per `git-safety.md` from verified `origin/development` at `bf09b63`, then work through `WORK-ITEMS.md` in dependency order) or `REVISE: <feedback>`.

### Checkpoint 5 — 2026-12-13
- **Phase:** 4 — Development
- **Last completed:** Phase 3 approved. Created `feature/w540-pending-trades-rebuild-alignment` from verified `origin/development` at `bf09b63`. Implemented all 29 work items (WI-1 through WI-7) per `01-discovery.md`/`02-plan.md`/`03-design.md` — see `04-implementation-notes.md` for the full per-item breakdown. Fixed two build errors relayed from a live dev-server run (`ariaLabel ?? null` → `?? undefined`; unused `DecimalPipe` import). Ran real verification: `npx eslint src --prune-suppressions` (pruned 5 stale entries), `npm run verify` (clean), `npm run test:ci` (482/482 passing, after fixing 6 new-code lint violations, a mistyped test fixture, 2 missing Lucide icon registrations — a real pre-existing-would-be runtime bug (`RefreshCw`/`History` never added to `LUCIDE_ICONS`) — and 2 of my own incorrect test assertions), `npm run build` (clean), and the R1 legacy-call grep (0 matches). Added two previously-missing spec files (`pending-trades-table`, `corporate-action-perform-form`). Updated `WORK-ITEMS.md` (29/29 DONE), this `STATUS.md`, and `docs/BACKLOG.md`. Two pre-existing, out-of-scope findings reported but not fixed (signal-via-`ngModel` bug in `broker-charges`; `(clicked)` typo in `itr-workspace-panel`). No commits, no push, no PR.
- **In progress:** none
- **Files touched:** 53 modified, 6 deleted, 29 new (88 total) application/test files; `docs/features/w540-pending-trades-rebuild-alignment/{04-implementation-notes.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes (all of Phase 4 remains working-tree only, per execution constraints)
- **Next exact step:** Wait for Thiru's review of the Phase 4 Gate Report and either `APPROVE` (begin Phase 5 — Manual Test Checklist) or `REVISE: <feedback>`.

### Checkpoint 6 — 2026-12-13
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Phase 4 approved, with the decision to log the two pre-existing findings (`broker-charges` signal/`ngModel` bug, `itr-workspace-panel` `(clicked)` handlers) as separate backlog chores rather than fix them in this feature — added rows `#27` (`broker-charges-signal-fix`) and `#28` (`itr-workspace-click-handlers-fix`) to `docs/BACKLOG.md` at Phase 0 — Intake / NOT STARTED, no folders created (logging only). Wrote `docs/features/w540-pending-trades-rebuild-alignment/05-manual-test-cases.md` from `docs/templates/MANUAL-TEST-CASES.md`: 130 test cases (47 P1 / 65 P2 / 18 P3) across Functional (all 8 user journeys J1–J8, all 7 screens), Validation, API Integration & Data, Backend–UI Compatibility, Error Handling (400/401/403/404/409/500/network/slow/double-submit), Security (route auth, sensitive-data leakage, XSS, token expiry, demo-account blocking), UI Consistency/Responsiveness/Accessibility, and Regression. Named the 5 highest-risk areas to test first (Holding Rebuild execute, Pending Trades resolution validation, R1 legacy-endpoint absence, demo-account blocking, `<ui-select>` keyboard accessibility). Every case's Status is explicitly `Not Run` — none executed. Updated this `STATUS.md` and `docs/BACKLOG.md` (row `#26` → Phase 5 / AWAITING APPROVAL, plus the two new chore rows). `WORK-ITEMS.md` unchanged (all 29 items remain `DONE` from Phase 4 — nothing in this phase altered that). Zero application code modified; no Git branch created beyond the existing `feature/w540-pending-trades-rebuild-alignment`; no commit, no push, no PR.
- **In progress:** none
- **Files touched:** `docs/features/w540-pending-trades-rebuild-alignment/{05-manual-test-cases.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (all of Phase 4's code + this phase's docs remain working-tree only)
- **Next exact step:** Wait for Thiru's review of the Phase 5 Gate Report and either `APPROVE` (begin Phase 6 — Commit & Push: show `git status` + diff summary, propose commit message(s) and target branch, wait for explicit per-commit `APPROVE` before committing/pushing) or `REVISE: <feedback>`.

### Checkpoint 7 — 2026-12-13
- **Phase:** 6 — Commit & Push
- **Last completed:** Phase 5 approved. Ran a complete read-only Phase 6 audit (branch/HEAD identity, ancestry vs. `origin/development`, full diff secret-pattern scan, scope check for out-of-scope/config/workflow files, demo-account-guard integrity check, fresh re-run of `npm run test:ci`/`npm run build`/`npm run verify`) — all clean, reported to Thiru, who authorized staging and a **local-only** commit (no push/PR/merge). Staged and committed in two commits, matching this repo's established `feat`+`docs` convention (see e.g. `941c4e6`/`573109b` on `development`):
  - `722ca85` — `feat(pending-trades): unify pending trades, holding rebuild and corporate action legs` — all 82 application/test files (53 modified, 6 deleted, 23 new, under `src/`, plus `eslint-suppressions.json`'s one pruned stale entry).
  - *(this commit)* — `docs(pending-trades): add lifecycle docs, checklist, and backlog for w540-pending-trades-rebuild-alignment` — the full `docs/features/w540-pending-trades-rebuild-alignment/` folder (`01-discovery.md` through `05-manual-test-cases.md`, `STATUS.md`, `WORK-ITEMS.md`) + `docs/BACKLOG.md` (row `#26` phase/status, plus chore rows `#27`/`#28`).
  Working tree is clean after both commits. `origin/development`, `staging`, `release` untouched; nothing pushed; no PR; no merge. All 130 manual test cases remain `Not Run` (unchanged by this phase — committing records the checklist, it does not execute it).
- **In progress:** none
- **Files touched:** see the two commits above; docs-only in this checkpoint's own commit.
- **Uncommitted changes:** no — working tree clean on `feature/w540-pending-trades-rebuild-alignment` as of this checkpoint.
- **Next exact step:** Wait for Thiru's explicit separate approval before `git push` (no PR creation without a further explicit instruction either).

### Checkpoint 8 — 2026-12-13
- **Phase:** 6 — Commit & Push
- **Last completed:** Phase 6 audit + local commits approved; Thiru granted push authorization. Pushed `feature/w540-pending-trades-rebuild-alignment` to `origin` (`git push -u origin feature/w540-pending-trades-rebuild-alignment`) — the repo's pre-push hook re-ran `npm run typecheck` and `npm run test:ci` fresh (482/482 passing again) before allowing the push through. Verified afterward: `git rev-parse HEAD` and `git rev-parse origin/feature/w540-pending-trades-rebuild-alignment` both resolve to `7587877` (exact match); both `722ca85` and `7587877` confirmed present on the remote branch; `origin/development` still `bf09b63` and `origin/release` still `ff288cc` (`origin/staging` unchanged alongside it) — no protected branch touched; working tree clean. No PR created, no merge. All 130 manual test cases remain `Not Run`.
- **In progress:** none
- **Files touched:** none (push is a git-only action); this checkpoint itself is an uncommitted doc update. `docs/BACKLOG.md` row `#26` already reads Phase `6 — Commit & Push` / `AWAITING APPROVAL` from the prior docs commit (`7587877`) — no further change needed there; it moves to `DONE` only once the full Phase 6 close-out (work items marked DONE, final checkpoint) is approved.
- **Uncommitted changes:** yes — this `STATUS.md` checkpoint is not yet committed/pushed (only the push itself was explicitly authorized that round).
- **Next exact step:** Await Thiru's next instruction — e.g. commit+push this verification checkpoint, open a PR, or begin a separate chore for `#27`/`#28`.

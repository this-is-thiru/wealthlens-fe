# Status — Admin Dead-Letter, Stock Code Fold & ISIN Alignment

| Field | Value |
|---|---|
| Slug | `admin-isin-alignment` |
| Track | Feature (Feature B — `W-488`, `W-521`, `W-522`, `W-523`, `W-532`) |
| YouTrack | — (omitted) |
| Branch | `feature/admin-isin-alignment` (branched from verified `origin/development` at `e3a21f7`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-09 23:04 |

## Goal
Deliver the remaining backend `master` (`e6b33b5`) enhancements in the WealthLens Angular UI (restoring **100% backend API parity**):
1. **4 New `@AdminApi` Endpoints (`/admin`):**
   - `GET /api/v1/admin/tax/jobs/failures` & `DELETE /api/v1/admin/tax/jobs/failures/{id}` (`TaxJobController`, `W-488`) — paginated dead-letter job failures queue + dismiss action in the **Tax Jobs** tab.
   - `PUT /api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity` (`InstrumentAliasAdminController`, `W-521`) — edit `validFrom` / `validTo` dates on registered ISIN aliases (plus `validFrom` / `validTo` on alias registration & registry table).
   - `POST /api/v1/admin/portfolio/stock-codes/{stockCode}/fold` (`StockCodeAdminController`, `W-532`) — Danger-confirmed Stock Code Fold operation returning 11-table moved counts in **Holdings & Instruments**.
2. **ISIN Fields & Enum Across Portfolio & Corporate Actions (`W-521`, `W-522`, `W-523`):**
   - `CorporateActionType.ISIN_CHANGE`, `toIsin`, and `DemergerStockDto.isin` in corporate action models, creation form, and list display.
   - Optional `isin` on `AssetRequest` and `TransactionResponse` (manual/bulk trades & transaction tables).
   - `HoldingsReconciliation.Line.isinNotice` warning surfaced cleanly in Holdings Reconciliation UI.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch at `e6b33b5`) — strictly read-only.
- **Verified base branch:** `origin/development` at `e3a21f7` (includes merged PR #52).
- **Quality & Safety Constraints:**
  - Strict `SUPER_USER` + non-Demo isolation on all `@AdminApi` calls; Danger confirmation dialogs on irreversible admin mutations (`fold`, dismiss where appropriate).
  - Visual consistency: strictly reuse `@theme` tokens, `ui-*` primitives, verified PascalCase Lucide icons, and existing `/admin` & `/investments-tracking` patterns from `docs/design-system.md`.
  - Docker-free local verification (Rule 11): `npm run verify`, `npm run test:ci`, `npm run build`.
  - Independent self-contained commits per Work Item in Phase 4.

## Acceptance Criteria
1. All 4 new `@AdminApi` endpoints match backend `master` DTOs verbatim and are wired in `/admin` with proper pagination, validation, and confirmations.
2. `ISIN_CHANGE`, `toIsin`, `DemergerStockDto.isin`, `AssetRequest.isin`, `TransactionResponse.isin`, and `HoldingsReconciliation.Line.isinNotice` are typed and surfaced in their respective views.
3. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally with no coverage regression; complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-09 | APPROVED | Approved intake with `Q0` Rule 7 unit-test waiver GRANTED |
| 1 — Discovery | 2026-12-09 | APPROVED | Approved `01-discovery.md` covering all 4 new `@AdminApi` endpoints and ISIN contracts on `master` (`e6b33b5`) |
| 2 — Planning | 2026-12-09 | APPROVED | Approved `02-plan.md` & `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`) |
| 3 — Design | 2026-12-09 | APPROVED | Approved `03-design.md` |
| 4 — Development | 2026-12-09 | APPROVED | Approved Phase 4 (`ce9a5f7`, `009aa69`, `e028e12`, `95ece20`; `test:ci` 94/94 files, 434/434 tests, 76.05% vs 76.02% baseline) |
| 5 — Manual Test Checklist | 2026-12-09 | APPROVED | Approved `05-manual-test-cases.md` (`TC-AI-01`–`TC-AI-16`, all `Not Run`) |
| 6 — Commit & Push | 2026-12-09 | APPROVED | Committed 8 lifecycle docs (Commit 5) and pushed `feature/admin-isin-alignment` (5 commits total) to `origin`; awaiting PR creation & merge |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` updated/executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-09 22:19
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/admin-isin-alignment/STATUS.md` and `WORK-ITEMS.md` based on verified `origin/development` (`e3a21f7`) and backend `master` (`e6b33b5`); updated `docs/BACKLOG.md` (marked Row `#23` `DONE` after PR #52 merge, added Row `#24` at `0 — Intake | AWAITING APPROVAL`).
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/STATUS.md`, `docs/features/admin-isin-alignment/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (with `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of all 4 new `@AdminApi` controllers/DTOs and ISIN fields on backend `master` vs existing frontend components) and write `01-discovery.md`.


### Checkpoint 2 — 2026-12-09 22:24
- **Phase:** 1 — Discovery
- **Last completed:** Recorded Phase 0 approval (`Q0` GRANTED), audited all 4 new `@AdminApi` endpoints (`TaxJobController`, `InstrumentAliasAdminController`, `StockCodeAdminController`), `InstrumentAliasService` validity/overlap rules, `StockCodeFoldService` 11-table fold rules, `CorporateActionService` `ISIN_CHANGE`/`toIsin`/`DemergerStockDto.isin` validation rules, and `HoldingsReconciliation.Line.isinNotice` on backend `master` (`e6b33b5`) vs `origin/development` (`e3a21f7`); wrote `01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/01-discovery.md`, `docs/features/admin-isin-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1, then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md` split into independently committable items).


### Checkpoint 3 — 2026-12-09 22:27
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval, audited existing frontend models & components (`corporate-action.model.ts`, `transactions-response.model.ts`, `portfolio-analytics-api.models.ts`, `admin-instruments-panel.component.ts`), wrote `02-plan.md` and populated `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1` split into 4 independently buildable/testable units), and updated `STATUS.md` and `docs/BACKLOG.md`. Zero code modified; no branch created.
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/{02-plan.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md`).


### Checkpoint 4 — 2026-12-09 22:29
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval, created `docs/features/admin-isin-alignment/03-design.md` (Mermaid interaction flow, 5 ASCII wireframes with numbered callouts, and state/responsiveness/accessibility/security matrix reusing existing `docs/design-system.md` tokens and components), and updated `STATUS.md` and `docs/BACKLOG.md`. Zero code modified; no branch created.
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/{03-design.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then branch `feature/admin-isin-alignment` from verified `origin/development` (`e3a21f7`) and begin Phase 4 — Development (`WI-1.1`–`WI-5.1`, committing each independently verified WI).


### Checkpoint 5 — 2026-12-09 22:41
- **Phase:** 4 — Development (`WI-1` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-1** (`ce9a5f7`: `feat(admin): add Tax Job Failures dead-letter queue and dismiss action`, 6 files).
- **In progress:** `WI-2.1` (Admin ISIN Validity & Stock Code Fold)
- **Files touched:** `admin-operations.model.ts`, `admin-operations.service.{ts,spec.ts}`, `admin-console.component.{ts,html,spec.ts}` (committed in `ce9a5f7`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-2.1` (ISIN validity registration/inline editing + 5th Stock Code Fold sub-tab).


### Checkpoint 6 — 2026-12-09 22:46
- **Phase:** 4 — Development (`WI-2` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-2** (`009aa69`: `feat(admin): add ISIN validity dates and Stock Code Fold sub-tab`, 6 files).
- **In progress:** `WI-3.1` (Corporate Actions `ISIN_CHANGE`, `toIsin` & `DemergerStock.isin`)
- **Files touched:** `admin-instruments.model.ts`, `admin-instruments.service.{ts,spec.ts}`, `admin-instruments-panel.component.{ts,html,spec.ts}` (committed in `009aa69`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-3.1` (Corporate Actions `ISIN_CHANGE`, conditional `toIsin`, `DemergerStock.isin`, and list/effect display).


### Checkpoint 7 — 2026-12-09 22:50
- **Phase:** 4 — Development (`WI-3` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-3** (`e028e12`: `feat(corporate-actions): support ISIN_CHANGE, conditional toIsin, and demerger ISIN`, 7 files).
- **In progress:** `WI-4.1` (Portfolio Trades `isin` & Holdings Reconciliation `isinNotice`)
- **Files touched:** `corporate-action.model.ts`, `add-corporate-action.component.{ts,html,spec.ts}`, `corporate-action-effect.{ts,spec.ts}`, `corporate-action-list.component.ts` (committed in `e028e12`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-4.1` (optional `isin` on trade models + `isinNotice` warning callout in Holdings Reconciliation).


### Checkpoint 8 — 2026-12-09 22:55
- **Phase:** 4 — Development
- **Last completed:** Implemented, independently verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed all 4 code work items on `feature/admin-isin-alignment` (`ce9a5f7` WI-1, `009aa69` WI-2, `e028e12` WI-3, `95ece20` WI-4); final `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci` (**94/94 files, 434/434 tests (+6 new), 76.05% line coverage vs 76.02% baseline on `origin/development` `e3a21f7`**), and `npm run build` all PASSED; wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `docs/BACKLOG.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** Committed in `ce9a5f7` (6 files), `009aa69` (6 files), `e028e12` (7 files), `95ece20` (5 files); uncommitted lifecycle docs (`docs/features/admin-isin-alignment/*`, `docs/BACKLOG.md`).
- **Uncommitted changes:** yes (lifecycle docs only; all 4 code commits local on `feature/admin-isin-alignment`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 9 — 2026-12-09 22:58
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Recorded Phase 4 approval, created `docs/features/admin-isin-alignment/05-manual-test-cases.md` (`TC-AI-01`–`TC-AI-16`: 11 P0, 5 P1, all `Not Run`), and updated `STATUS.md` and `docs/BACKLOG.md`. Zero application code modified; 4 implementation commits preserved untouched (`ce9a5f7`, `009aa69`, `e028e12`, `95ece20`); not pushed.
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/{05-manual-test-cases.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (lifecycle docs only; not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then proceed to Phase 6 — Commit & Push Preparation (strictly read-only Git audit and docs commit manifest).


### Checkpoint 10 — 2026-12-09 23:03
- **Phase:** 6 — Commit & Push (Preparation — Read-Only Git Audit)
- **Last completed:** Recorded Phase 5 approval, verified branch `feature/admin-isin-alignment` (`ahead 4, behind 0` of `origin/development` `e3a21f7`), verified all 4 implementation commits (`ce9a5f7`, `009aa69`, `e028e12`, `95ece20`: 24 files, `+1191 / -16`), confirmed `git diff --check` clean on both commit history and working tree, audited all 8 uncommitted lifecycle doc files, confirmed all 16 manual test cases remain `Not Run` and protected branches remain untouched, and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (8 lifecycle doc files only; nothing staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's explicit `APPROVE` to mark `WORK-ITEMS.md` `DONE`, execute Commit 5 (8 docs files), and push `feature/admin-isin-alignment` with `git push -u origin feature/admin-isin-alignment`.


### Checkpoint 11 — 2026-12-09 23:04
- **Phase:** 6 — Commit & Push (Execution)
- **Last completed:** Marked `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`) `DONE`, set `STATUS.md` `DONE`, updated `docs/BACKLOG.md` (Row `#24` `6 — Commit & Push | IN PROGRESS`), committing the 8 audited lifecycle doc files (Commit 5) and pushing `feature/admin-isin-alignment` (5 commits total) to `origin`.
- **In progress:** none
- **Files touched:** `docs/features/admin-isin-alignment/*`, `docs/BACKLOG.md` (committed in Commit 5)
- **Uncommitted changes:** no
- **Next exact step:** Verify remote branch, GitHub Actions CI & SonarCloud status, and deliver the complete PR title, URL, and description targeting `development`; stop and wait for Thiru's approval/merge.

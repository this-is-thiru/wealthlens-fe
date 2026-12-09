# Status — AccountType & holdsPortfolio Removal + P&L Holder Filter

| Field | Value |
|---|---|
| Slug | `account-type-holds-portfolio-removal` |
| Track | Feature (Breaking Backend Alignment — `W-505a` / `W-505b`) |
| YouTrack | — (omitted) |
| Branch | `fix/account-type-holds-portfolio-removal` (branched from verified `origin/development` at `69d80a5`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-09 21:47 |

## Goal
Align the WealthLens Angular frontend to breaking `W-505a` / `W-505b` changes on backend `master` (`e6b33b5`):
1. **Remove `accountType` (`SELF` / `OUTSOURCED`):** Remove `accountType` from all models, manual/bulk transaction payloads (`AssetRequest` now throws `400 BadRequestException` if `accountType` is sent), `BrokerImportController` (`POST /api/v1/me/portfolio/broker-imports` removed `@RequestParam("accountType")`), and `AssetResponse` / `TransactionResponse`.
2. **Remove `holdsPortfolio` from Taxpayer Profiles:** Remove `holdsPortfolio` from `TaxpayerProfileRequest` (backend now throws `400 BadRequestException` if sent), `TaxpayerProfileResponse`, and `/tax-filing` profile UI; rely strictly on `accountHolderId`.
3. **P&L by Account Holder (`W-505a`):** Update `ProfitAndLossResponse` (remove `outSourcedRealisedProfits`, add `accountHolderId` & `accountHolder`) and wire optional `accountHolderId` query parameter on `GET /api/v1/me/portfolio/profit-and-loss`.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` branch at `e6b33b5`) — strictly read-only.
- **Verified base branch:** `origin/development` at `69d80a5` (includes merged PR #51).
- **Out of scope for Feature A (deferred to Feature B):** The 4 new `@AdminApi` endpoints (`Tax Jobs` failures, ISIN validity, Stock Code Fold) and new ISIN fields (`ISIN_CHANGE`, `toIsin`, `isin`, `isinNotice`).
- **Quality & Safety Constraints:**
  - Preserve strict Demo-mode isolation and authenticated zero-fallback integrity.
  - Visual consistency: reuse existing `@theme` tokens and `ui-*` primitives from `docs/design-system.md`.
  - Docker-free local verification (Rule 11): `npm run verify`, `npm run test:ci`, `npm run build`.

## Acceptance Criteria
1. Zero requests anywhere in the frontend send `accountType` or `holdsPortfolio`, preventing `400 BadRequestException` on transaction uploads, broker imports, and taxpayer profile CRUD.
2. Dead `AccountType` enum, `accountType` fields, `holdsPortfolio` controls/fields, and `outSourcedRealisedProfits` bindings are cleanly removed.
3. `GET /api/v1/me/portfolio/profit-and-loss` supports optional `accountHolderId` and displays `accountHolder` / `accountHolderId` cleanly.
4. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally; complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-09 | APPROVED | Approved intake with `Q0` Rule 7 unit-test waiver GRANTED |
| 1 — Discovery | 2026-12-09 | APPROVED | Approved `01-discovery.md` + `Q1` full Feature A scope (models/services, broker import dropdown, Move Outsourced removal, P&L Rebuild removal) |
| 2 — Planning | 2026-12-09 | APPROVED | Approved `02-plan.md` with 5 adjustments (merged `WI-1`+`WI-2` for commit independence, empty-holder `omit`/`null` guards, non-blocking dropdown error, confirmed non-persisted `activeTab`, network smoke check) |
| 3 — Design | 2026-12-09 | APPROVED | Approved lightweight `03-design.md` with per-WI commit requirement |
| 4 — Development | 2026-12-09 | APPROVED | Approved Phase 4 (`707f5bd`, `eb0455c`, `da36b9e`) + follow-up `f0a6031` (legacy `ACCOUNT TYPE` rejection); `test:ci` 94/94 files, 428/428 tests, 76.02% vs 75.99% baseline |
| 5 — Manual Test Checklist | 2026-12-09 | APPROVED | Approved `05-manual-test-cases.md` (`TC-AT-01`–`TC-AT-10`, all `Not Run`) |
| 6 — Commit & Push | 2026-12-09 | APPROVED | Committed 8 lifecycle docs (Commit 5) and pushed `fix/account-type-holds-portfolio-removal` (5 commits total) to `origin`; awaiting PR creation & merge |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` updated/executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |
| Q1 | Include removing the 2 deleted controllers (`OutsourcedTradeMoveController` + `ProfitAndLossRebuildController`) and switching Broker Import / Import Start Date from `accountHolder` name to `accountHolderId` in Feature A? | Thiru | ANSWERED (Yes — included in Feature A) |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-09 18:33
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/account-type-holds-portfolio-removal/STATUS.md` and `WORK-ITEMS.md` based on verified `origin/development` (`69d80a5`) and backend `master` (`e6b33b5`); updated `docs/BACKLOG.md` (marked Row `#22` `DONE` after PR #51 merge, added Row `#23` at `0 — Intake | AWAITING APPROVAL`).
- **In progress:** none
- **Files touched:** `docs/features/account-type-holds-portfolio-removal/STATUS.md`, `docs/features/account-type-holds-portfolio-removal/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (with `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only codebase + backend `master` audit of every `accountType`, `holdsPortfolio`, `outSourcedRealisedProfits`, and `profit-and-loss` reference) and write `01-discovery.md`.


### Checkpoint 2 — 2026-12-09 18:39
- **Phase:** 1 — Discovery
- **Last completed:** Recorded Phase 0 approval (`Q0` GRANTED), audited all breaking changes on backend `master` (`e6b33b5`) against `origin/development` (`69d80a5`), discovered `holdsPortfolio` is already absent from production requests, uncovered `accountHolder` → `accountHolderId` mismatch in Broker Import / Import Start Date and 2 deleted controllers (`OutsourcedTradeMoveController` and `ProfitAndLossRebuildController`), wrote `01-discovery.md`, and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/account-type-holds-portfolio-removal/01-discovery.md`, `docs/features/account-type-holds-portfolio-removal/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1 (and confirmation on `Q1`), then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md`).


### Checkpoint 3 — 2026-12-09 18:54
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval (`Q1` answered Yes), verified `BrokerImportController` (`Optional<String> accountHolderId`) & `BrokerImportStartRequest` (`String accountHolderId` = `null` for own account) contracts, verified no separate P&L Rebuild route/nav exists outside `AdminConsoleComponent`, wrote `02-plan.md` and `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1` split into 4 separately committable items), and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/account-type-holds-portfolio-removal/{02-plan.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md`).


### Checkpoint 4 — 2026-12-09 21:11
- **Phase:** 3 — Design (Lightweight)
- **Last completed:** Recorded Phase 2 approval + all 5 adjustments in `WORK-ITEMS.md` (merged `WI-1`+`WI-2` into self-contained `WI-1` so every commit compiles and passes tests independently; verified `AdminConsoleComponent.activeTab` is in-memory signal only), created lightweight `03-design.md`, and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/account-type-holds-portfolio-removal/{03-design.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then branch `fix/account-type-holds-portfolio-removal` from verified `origin/development` (`69d80a5`) and begin Phase 4 — Development (`WI-1.1`–`WI-4.1`).


### Checkpoint 5 — 2026-12-09 21:20
- **Phase:** 4 — Development (`WI-1` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci` 94/94 files / 431/431 tests, `npm run build`), and committed **WI-1** (`707f5bd`: `fix(portfolio): remove AccountType and switch broker import to accountHolderId`, 8 files).
- **In progress:** `WI-2.1` (Remove deleted "Move Outsourced" workflow)
- **Files touched:** `asset-request.model.ts`, `transaction.service.{ts,spec.ts}`, `upload-transactions.component.{ts,html,spec.ts}`, `upload-validation.util.{ts,spec.ts}` (committed in `707f5bd`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-2.1` (remove `moveOutsourcedFromOwn()` and "Move Outsourced" UI/specs).


### Checkpoint 6 — 2026-12-09 21:23
- **Phase:** 4 — Development (`WI-2` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-2** (`eb0455c`: `fix(settings): remove retired Move Outsourced workflow`, 5 files).
- **In progress:** `WI-3.1` (Remove deleted Admin P&L Rebuild tab & service method)
- **Files touched:** `account-holder.service.{ts,spec.ts}`, `account-holders-panel.component.{ts,html,spec.ts}` (committed in `eb0455c`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Implement, verify, and commit `WI-3.1` (remove `ProfitAndLossRebuildResponse`, `rebuildProfitAndLoss()`, and the P&L Rebuild tab in `/admin`).


### Checkpoint 7 — 2026-12-09 21:28
- **Phase:** 4 — Development
- **Last completed:** Implemented, independently verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed all 3 code work items on `fix/account-type-holds-portfolio-removal` (`707f5bd` WI-1, `eb0455c` WI-2, `da36b9e` WI-3); final `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci` (**94/94 files, 427/427 tests, 76.01% line coverage**), and `npm run build` all PASSED; wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `docs/BACKLOG.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** Committed in `707f5bd` (8 files), `eb0455c` (5 files), `da36b9e` (6 files); uncommitted lifecycle docs (`docs/features/account-type-holds-portfolio-removal/*`, `docs/BACKLOG.md`).
- **Uncommitted changes:** yes (lifecycle docs only; all code changes committed locally on `fix/account-type-holds-portfolio-removal`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 8 — 2026-12-09 21:38
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Verified backend `AssetRequestParser.java` explicitly rejects legacy `ACCOUNT TYPE` column (`400 BadRequestException`), added matching client-side rejection + spec in separate commit `f0a6031` (`npm run verify`, `test:ci` **94/94 files, 428/428 tests, 76.02% line coverage vs 75.99% baseline on `origin/development` `69d80a5`**, `build` PASS), updated `04-implementation-notes.md`, created `05-manual-test-cases.md` (`TC-AT-01`–`TC-AT-10`, all `Not Run`), and updated `STATUS.md` and `docs/BACKLOG.md`. Still no push or PR.
- **In progress:** none
- **Files touched:** `upload-validation.util.{ts,spec.ts}` (committed in `f0a6031`); uncommitted docs (`04-implementation-notes.md`, `05-manual-test-cases.md`, `STATUS.md`, `docs/BACKLOG.md`).
- **Uncommitted changes:** yes (lifecycle docs only; 4 local code commits on `fix/account-type-holds-portfolio-removal`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then proceed to Phase 6 — Commit & Push Preparation (read-only Git audit + docs commit manifest before pushing).


### Checkpoint 9 — 2026-12-09 21:46
- **Phase:** 6 — Commit & Push (Preparation — Read-Only Git Audit)
- **Last completed:** Recorded Phase 5 approval, verified branch `fix/account-type-holds-portfolio-removal` (`ahead 4` of `origin/development` `69d80a5`: `707f5bd`, `eb0455c`, `da36b9e`, `f0a6031`), confirmed `git diff --check` clean with 8 uncommitted lifecycle doc files and zero secrets or out-of-scope changes, and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/account-type-holds-portfolio-removal/STATUS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (8 lifecycle doc files only; not staged, committed, or pushed)
- **Next exact step:** Wait for Thiru's explicit `APPROVE` to mark work items `DONE`, execute Commit 5 (8 docs files), and push `fix/account-type-holds-portfolio-removal` with `git push -u origin fix/account-type-holds-portfolio-removal`.


### Checkpoint 10 — 2026-12-09 21:47
- **Phase:** 6 — Commit & Push (Execution)
- **Last completed:** Marked `WORK-ITEMS.md` (`WI-1.1`–`WI-4.1`) `DONE`, set `STATUS.md` `DONE`, updated `docs/BACKLOG.md` (Row `#23` `6 — Commit & Push | IN PROGRESS`), committing the 8 lifecycle docs (Commit 5) and pushing `fix/account-type-holds-portfolio-removal` (5 commits total) to `origin`.
- **In progress:** none
- **Files touched:** `docs/features/account-type-holds-portfolio-removal/*`, `docs/BACKLOG.md` (committed in Commit 5)
- **Uncommitted changes:** no
- **Next exact step:** Report all 5 commit hashes, push result, GitHub Actions CI & SonarCloud status, and proposed PR title/description targeting `development`; stop and wait for Thiru to create the PR (or approve).

# Status — Simplify Upload Transactions (Broker Tradebook Only + File Preview, Archive Excel Template Component)

| Field | Value |
|---|---|
| Slug | `broker-tradebook-upload-simplify` |
| Track | Feature / UX Simplification |
| YouTrack | — (omitted) |
| Branch | `feature/broker-tradebook-upload-simplify` (branched from verified `origin/development` at `72f5b76`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-11 13:10 |

## Goal
Simplify `UploadTransactionsComponent` on `/investments-tracking` into a clean, single-purpose **Broker Tradebook Import** experience:
1. **Remove Duplicate `<app-broker-import-panel>`:** Eliminate the redundant second Broker Import panel so there is one single source of truth for Broker Tradebook imports and Import Start Date.
2. **Archive Excel Template Upload (Do Not Delete Code):** Extract the Excel template upload/preview/download code into a standalone `ExcelTemplateUploadComponent` (removing the bulky "Official Template Columns" badge strip), and **stop rendering it** in `UploadTransactionsComponent` (no mode tabs needed).
3. **Clean 3-Step Broker Tradebook Flow + File Preview (`BrokerTradebookUploadComponent`):**
   - **Step 1 — Broker & Holder:** Broker selector (`ZERODHA`, `UPSTOX`, `FYERS` + `NSE`/`BSE` exchange for Fyers), optional `accountHolderId` dropdown (empty = own account), and collapsible one-time Import Start Date.
   - **Step 2 — Drop File & Preview:** Drag/drop or browse `.xlsx` (Zerodha/Upstox) or `.csv` (Fyers) and render an in-browser **File Preview** table (headers, row count, sheet selector if multi-sheet `.xlsx`, search/truncation, and graceful parse-error handling) before importing.
   - **Step 3 — Import:** Progress indicator, result summary, held-trade banner refresh, and `uploadComplete` emission.
4. **Slim Shell Architecture (`UploadTransactionsComponent`):** Reduce `UploadTransactionsComponent` to a clean ~80-line shell holding `<app-expansion-panel>`, shared pre-upload blocker banners (Pending Temporary Transactions & Open Held Trades), and `<app-broker-tradebook-upload>`.

## Scope & Constraints
- **Backend source of truth:** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`) — strictly read-only; zero backend changes.
- **Verified base branch:** `origin/development` at `72f5b76` (includes merged PR #53).
- **Non-destructive archival:** Preserve all Excel template upload code cleanly in its own standalone component (compiles cleanly; not rendered in `UploadTransactionsComponent`).
- **Quality & Safety Constraints:**
  - Preserve strict Demo-mode isolation, pre-upload blockers (pending temp txns & open held trades), and `accountHolderId` (`omit` in multipart / `null` in JSON) contracts.
  - Visual consistency: strictly reuse `@theme` tokens, `<app-expansion-panel>`, `ui-*` primitives, and `xlsx` (already installed — no new dependencies).
  - Docker-free local verification (Rule 11): `npm run verify`, `npm run test:ci`, `npm run build`.

## Acceptance Criteria
1. Excel template upload code is cleanly extracted into standalone `ExcelTemplateUploadComponent` (not deleted, compiles cleanly, "Official Template Columns" strip removed) and is not rendered inside `UploadTransactionsComponent`.
2. Duplicate `<app-broker-import-panel>` rendering and mode switcher tabs are removed from `UploadTransactionsComponent`.
3. `BrokerTradebookUploadComponent` delivers a clean 3-step flow (**1. Broker & Holder → 2. Drop File & Preview → 3. Import**) with client-side File Preview for Zerodha `.xlsx`, Upstox `.xlsx`, and Fyers `.csv`.
4. `UploadTransactionsComponent` is reduced to a clean shell holding `<app-expansion-panel>`, shared blocker banners, and `<app-broker-tradebook-upload>`.
5. `npm run verify`, `npm run test:ci`, and `npm run build` pass locally with no coverage regression; complete Phase 0–6 lifecycle docs and Phase 5 manual test checklist delivered.

## Approval Log
| Phase | Date | Result | Notes |
|---|---|---|---|
| 0 — Intake | 2026-12-10 | APPROVED | Approved revised intake with `Q0` Rule 7 unit-test waiver GRANTED |
| 1 — Discovery | 2026-12-10 | APPROVED | Approved `01-discovery.md` covering Zerodha/Upstox/Fyers tradebook headers & duplicate panel audit |
| 2 — Planning | 2026-12-10 | APPROVED | Approved `02-plan.md` & `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1`) |
| 3 — Design | 2026-12-10 | APPROVED | Approved `03-design.md` |
| 4 — Development | 2026-12-10 | PENDING | Implemented, independently verified & committed `WI-1` (`ae61db8`), `WI-2` (`1283966`), `WI-3` (`695647d`), `WI-4` (`b54d56a`); `verify`, `test:ci` (97/97 files, 430/430 tests, 75.79% vs 76.05% baseline), `build` (-31 kB chunk) PASS; ready for review |

## Open Questions
| # | Question | For | Status |
|---|---|---|---|
| Q0 | Grant feature-scoped Rule 7 unit-test waiver (`*.spec.ts` updated/executed via `npm run test:ci` in Phase 4), matching prior features? | Thiru | GRANTED |

## Checkpoints
<!-- Newest at the bottom. Never edit or delete old checkpoints. -->

### Checkpoint 1 — 2026-12-10 00:07
- **Phase:** 0 — Intake
- **Last completed:** Created `docs/features/broker-tradebook-upload-simplify/STATUS.md` and `WORK-ITEMS.md` based on verified `origin/development` (`72f5b76`); updated `docs/BACKLOG.md` (marked Row `#24` `DONE` after PR #53 merge, added Row `#25` at `0 — Intake | AWAITING APPROVAL`).
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/STATUS.md`, `docs/features/broker-tradebook-upload-simplify/WORK-ITEMS.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 0 (with `Q0` confirmation), then begin Phase 1 — Discovery (strictly read-only audit of `UploadTransactionsComponent`, `BrokerImportPanelComponent`, `upload-validation.util.ts`, and broker tradebook file formats on backend `master`) and write `01-discovery.md`.


### Checkpoint 2 — 2026-12-10 00:16
- **Phase:** 0 — Intake (Revised)
- **Last completed:** Incorporated Thiru's UI simplification decisions into `STATUS.md`: remove duplicate `<app-broker-import-panel>`, remove mode tabs (no Excel template shown), remove "Official Template Columns" strip, split into `ExcelTemplateUploadComponent` (archived standalone) + `BrokerTradebookUploadComponent` (3-step flow: `1. Broker & Holder → 2. Drop File & Preview → 3. Import`) + slim `UploadTransactionsComponent` shell.
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/STATUS.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on revised Phase 0 (with `Q0` confirmation), then begin Phase 1 — Discovery (`01-discovery.md`).


### Checkpoint 3 — 2026-12-10 00:19
- **Phase:** 1 — Discovery
- **Last completed:** Recorded Phase 0 approval (`Q0` GRANTED), audited `investments.component.html` bindings (`[expanded]`, `(uploadComplete)`), confirmed `BrokerImportPanelComponent` is only used inside `UploadTransactionsComponent`, and verified exact backend header signatures for `ZerodhaTradebook.java`, `UpstoxTradebook.java` (3 layouts + transition notice), and `FyersTradebook.java` (UTF-8 CSV + label lines + `="..."` IDs) on `master` (`e6b33b5`); wrote `01-discovery.md` and updated `STATUS.md` and `docs/BACKLOG.md`.
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/{01-discovery.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 1, then begin Phase 2 — Planning (`02-plan.md` and `WORK-ITEMS.md` split into independently buildable & testable work items).


### Checkpoint 4 — 2026-12-10 00:24
- **Phase:** 2 — Planning
- **Last completed:** Recorded Phase 1 approval, wrote `02-plan.md` and populated `WORK-ITEMS.md` (`WI-1.1`–`WI-5.1` split into 4 independently buildable & committable units: preview parser util, archived `ExcelTemplateUploadComponent`, new 3-step `BrokerTradebookUploadComponent` with File Preview, and slim `UploadTransactionsComponent` shell), and updated `STATUS.md` and `docs/BACKLOG.md`. Zero code modified; no branch created.
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/{02-plan.md,WORK-ITEMS.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 2, then begin Phase 3 — Design (`03-design.md`).


### Checkpoint 5 — 2026-12-10 00:26
- **Phase:** 3 — Design
- **Last completed:** Recorded Phase 2 approval, created `docs/features/broker-tradebook-upload-simplify/03-design.md` (Mermaid component-split diagram, 3-step Broker Tradebook + File Preview wireframe, archival note for `ExcelTemplateUploadComponent`, and state/responsiveness/a11y matrix), and updated `STATUS.md` and `docs/BACKLOG.md`. Zero code modified; no branch created.
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/{03-design.md,STATUS.md}`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (docs only; no application code modified; no Git branch created)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 3, then branch `feature/broker-tradebook-upload-simplify` from verified `origin/development` (`72f5b76`) and begin Phase 4 — Development (`WI-1.1`–`WI-5.1`).


### Checkpoint 6 — 2026-12-10 00:30
- **Phase:** 4 — Development (`WI-1` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-1** (`ae61db8`: `feat(upload): add broker tradebook file preview parser utility`, 2 files).
- **In progress:** `WI-2.1` (Archive Excel Template upload into standalone `ExcelTemplateUploadComponent`)
- **Files touched:** `broker-tradebook-preview.util.{ts,spec.ts}` (committed in `ae61db8`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Create, verify, and commit `ExcelTemplateUploadComponent` (`WI-2.1`).


### Checkpoint 7 — 2026-12-10 00:34
- **Phase:** 4 — Development (`WI-2` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-2** (`1283966`: `refactor(upload): archive Excel template upload into standalone component`, 3 files).
- **In progress:** `WI-3.1` (Create `BrokerTradebookUploadComponent` with 3-step flow & File Preview)
- **Files touched:** `excel-template-upload.component.{ts,html,spec.ts}` (committed in `1283966`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Create, verify, and commit `BrokerTradebookUploadComponent` (`WI-3.1`).


### Checkpoint 8 — 2026-12-10 00:38
- **Phase:** 4 — Development (`WI-3` committed)
- **Last completed:** Implemented, verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed **WI-3** (`695647d`: `feat(upload): add 3-step BrokerTradebookUploadComponent with live file preview`, 3 files).
- **In progress:** `WI-4.1` (Slim `UploadTransactionsComponent` shell)
- **Files touched:** `broker-tradebook-upload.component.{ts,html,spec.ts}` (committed in `695647d`)
- **Uncommitted changes:** yes (lifecycle docs only)
- **Next exact step:** Refactor `upload-transactions.component.{ts,html,spec.ts}` into the slim shell (`WI-4.1`), verify, and commit.


### Checkpoint 9 — 2026-12-10 00:42
- **Phase:** 4 — Development
- **Last completed:** Implemented, independently verified (`npm run verify`, `npm run test:ci`, `npm run build`), and committed all 4 code work items on `feature/broker-tradebook-upload-simplify` (`ae61db8` WI-1, `1283966` WI-2, `695647d` WI-3, `b54d56a` WI-4); pruned 10 legacy ESLint suppressions; `investments-component` chunk shrunk `223.51 kB` → `192.52 kB` (-31 kB); `test:ci` **97/97 files, 430/430 tests, 75.79% line coverage** (vs `76.05%` baseline on `origin/development` `72f5b76`); wrote `04-implementation-notes.md` and updated `WORK-ITEMS.md`, `STATUS.md`, and `docs/BACKLOG.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** Committed in `ae61db8` (2 files), `1283966` (3 files), `695647d` (3 files), `b54d56a` (4 files); uncommitted lifecycle docs (`docs/features/broker-tradebook-upload-simplify/*`, `docs/BACKLOG.md`).
- **Uncommitted changes:** yes (lifecycle docs only; all 4 code commits local on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 10 — 2026-12-10 21:00
- **Phase:** 4 — Development (UI/UX Polish Revised)
- **Last completed:** Applied all 5 UI/UX polish improvements (updated Fyers note, compact 1-row Step 1 toolbar, tighter dropzone, hidden empty footer / removed redundant Clear button, BUY/SELL badges + right-aligned `tabular-nums` + conditional search bar in preview table), verified (`npm run verify`, `npm run test:ci` **97/97 files, 431/431 tests, 75.81% line coverage**, `npm run build` PASS), committed as `7e2aaff`, and updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `upload-validation.util.ts`, `broker-tradebook-upload.component.{ts,html,spec.ts}` (committed in `7e2aaff`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 5 local code commits on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`).


### Checkpoint 11 — 2026-12-10 21:09
- **Phase:** 4 — Development (PrimeNG `<p-select>` Dropdown Parity)
- **Last completed:** Upgraded Account Holder dropdown in `BrokerTradebookUploadComponent` from native `<select>` to PrimeNG `<p-select>` (`styleClass="w-full text-sm"`, `appendTo="body"`), verified (`npm run verify`, `npm run test:ci`, `npm run build` PASS), committed as `fbd98b1`, and updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `broker-tradebook-upload.component.{ts,html}` (committed in `fbd98b1`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 6 local code commits on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`). App-wide shared `<ui-select>` standardization queued as a dedicated follow-up chore after this PR merges.


### Checkpoint 12 — 2026-12-10 21:25
- **Phase:** 4 — Development (Step Badges, Control Alignment & Spacing Polish)
- **Last completed:** Unified Step 1 & Step 2 headers with circular numbered badges (`1` and `2`, matching `temp-transactions-table.component.html`), wrapped Step 2 in a matching `bg-surface-alt` card, matched Broker/Exchange segmented controls (`h-[42px]`) to PrimeNG `<p-select>` height, anchored the Import Start Date toggle in the Step 1 header, grouped the expanded Start Date form in a `bg-surface` inset card with `Import Start Date` label and flush `size="md"` Save button, verified (`npm run verify`, `npm run test:ci`, `npm run build` PASS), committed as `b0eb14d`, and updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `broker-tradebook-upload.component.html` (committed in `b0eb14d`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 7 local code commits on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`). App-wide shared `<ui-select>` standardization queued as a dedicated follow-up chore after this PR merges.


### Checkpoint 13 — 2026-12-10 22:37
- **Phase:** 4 — Development (Warning Tone for 0-Recorded / Duplicate Imports)
- **Last completed:** Updated `TransactionService.interpretUploadResponse()` to classify `0 recorded` summaries as `tone: 'warn'` (`Already imported` when `already recorded > 0`, or `No new transactions recorded` when `0`) and passed `result.title` into `BrokerTradebookUploadComponent.notify()` so both `<ui-alert tone="warning">` and `NotificationService` toasts/history render amber/yellow warning styling instead of green success; added unit tests in `transaction.service.spec.ts` and `broker-tradebook-upload.component.spec.ts`; verified (`npm run verify`, `npm run test:ci` **97/97 files, 432/432 tests**, `npm run build` PASS); committed as `a3c92f5`; updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `transaction.service.{ts,spec.ts}`, `broker-tradebook-upload.component.{ts,spec.ts}` (committed in `a3c92f5`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 8 local code commits on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`). App-wide shared `<ui-select>` standardization queued as a dedicated follow-up chore after this PR merges.


### Checkpoint 14 — 2026-12-11 13:04
- **Phase:** 4 — Development (Guided 2-Step Progressive Flow & `Self` Default Holder)
- **Last completed:** Converted `BrokerTradebookUploadComponent` into a guided 2-step progressive flow (`brokerName` unselected by default, Step 2 locked until `Continue to Upload`, collapsed Step 1 summary bar with `Change`, `Import Another File` preventing duplicate re-submits, pre-import summary caption, `Change Broker` on header mismatch, 1-click `Set Import Start Date` on missing-start-date 400 error) and removed `My Own Account (Default)` so Account Holder defaults directly to backend `Self` (with `Self` fallback on API error); verified (`npm run verify`, `npm run test:ci` **97/97 files, 434/434 tests**, `npm run build` PASS); committed as `573109b`; updated `04-implementation-notes.md`. Not pushed; no PR opened.
- **In progress:** none
- **Files touched:** `broker-tradebook-upload.component.{ts,html,spec.ts}` (committed in `573109b`); `04-implementation-notes.md`, `STATUS.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 9 local code commits on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 4, then proceed to Phase 5 — Manual Test Checklist (`05-manual-test-cases.md`). App-wide shared `<ui-select>` standardization queued as a dedicated follow-up chore after this PR merges.


### Checkpoint 15 — 2026-12-11 13:07
- **Phase:** 5 — Manual Test Checklist
- **Last completed:** Recorded Phase 4 approval; created `05-manual-test-cases.md` with 17 manual test cases (`TC-BU-01`–`TC-BU-17`: 7 P0, 10 P1, all **Not Run**) covering guided 2-step flow, live File Preview, `Self` & non-own holder `<p-select>`, duplicate `0 recorded` amber warning alert/toast, missing-start-date shortcut, API contracts, security, a11y, and regression; updated `STATUS.md` and `docs/BACKLOG.md`. Documentation-only; zero code changes; no commits or pushes.
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/{05-manual-test-cases.md,STATUS.md}`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes (lifecycle docs only; 9 local code commits on `feature/broker-tradebook-upload-simplify`, not pushed)
- **Next exact step:** Wait for Thiru's `APPROVE` on Phase 5, then proceed to Phase 6 — Read-Only Git Audit & Commit/Push Preparation.


### Checkpoint 16 — 2026-12-11 13:09
- **Phase:** 6 — Commit & Push Preparation (Read-Only Git Audit)
- **Last completed:** Recorded Phase 5 approval; audited `feature/broker-tradebook-upload-simplify` (`573109b`, 9 commits ahead of `origin/development` `72f5b76`, 15 code files `+2417 / -2209`, `git diff --check` clean, 0 secrets/unrelated files, protected branches untouched, 8 uncommitted lifecycle doc files); updated `STATUS.md` and `docs/BACKLOG.md`. Nothing staged, committed, or pushed.
- **In progress:** none
- **Files touched:** `docs/features/broker-tradebook-upload-simplify/STATUS.md`, `docs/BACKLOG.md`.
- **Uncommitted changes:** yes (8 lifecycle doc files only; 9 implementation commits local on `feature/broker-tradebook-upload-simplify`)
- **Next exact step:** Wait for Thiru's explicit `APPROVE` to commit the 8 lifecycle doc files (`docs(upload): add lifecycle docs, checklist, and backlog for broker-tradebook-upload-simplify`) and push `feature/broker-tradebook-upload-simplify` (`git push -u origin feature/broker-tradebook-upload-simplify`).


### Checkpoint 17 — 2026-12-11 13:10
- **Phase:** 6 — Commit & Push (DONE)
- **Last completed:** Marked `WI-1`–`WI-5`, `STATUS.md`, and `docs/BACKLOG.md` Row `#25` as `DONE`; committed the 8 lifecycle documentation files (`docs(upload): add lifecycle docs, checklist, and backlog for broker-tradebook-upload-simplify`) and pushed `feature/broker-tradebook-upload-simplify` to `origin`.
- **In progress:** none
- **Files touched:** 8 lifecycle documentation files committed on `feature/broker-tradebook-upload-simplify`.
- **Uncommitted changes:** no
- **Next exact step:** User creates & merges PR `feature/broker-tradebook-upload-simplify` → `development` after verifying CI/SonarCloud; next queued chore is shared `<ui-select>` standardization app-wide.

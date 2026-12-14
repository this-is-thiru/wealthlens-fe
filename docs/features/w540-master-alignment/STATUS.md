# Status — W-540 Master Backend Alignment (`w540-master-alignment`)

| Field | Value |
|---|---|
| Slug | `w540-master-alignment` |
| Track | Feature (Backend Alignment) |
| YouTrack | — (`W-540f`, `W-540g`, `W-540j`, `W-540k`, `W-540m`, `W-540o`, `W-561` on backend `master` `e514944`) |
| Branch | `feature/w540-master-alignment` (branched from verified `origin/development` at `7ff891a`) |
| Current phase | 6 — Commit & Push |
| Phase status | DONE |
| Last updated | 2026-12-14 20:33 |

## Goal
Align `wealthlens-fe` with all newly merged backend `master` (`e514944`) changes since `c040c49`:
1. **Retire Removed Legacy Endpoints (`W-540m`):** Remove dead `TransactionService` methods calling deleted `/temporary-transactions` and `/held-trades` controllers, and migrate `TaxFilingComponent.loadTemporary()` to `PendingTradeService`.
2. **Pending Trades Buyback Tender & Offsetting Pair (`W-540f`):** Support `INSIDE_TENDER_WINDOW`, `OFFSETTING_PAIR`, `TENDER` resolution, and `acceptedQuantity` in `pending-trade.model.ts` & `PendingTradesTableComponent`.
3. **Buyback Optional Ex-Date (`W-561`) & Fyers `-`/Alphanumeric IDs (`W-540g`):** Allow `BUYBACK` corporate actions without an `exDate` in `AddCorporateActionComponent`, and update Fyers format hint in `upload-validation.util.ts`.
4. **Holdings Reconciliation `replayedQuantity` & `likelyCauses` (`W-540o`):** Surface `replayedQuantity` and `ReconciliationCause` badges in `HoldingsReconciliationPanelComponent`, and replace the remaining native `<select>` with `<ui-select>`.
5. **Trade Amendments (`W-540k`) & `TransactionResponse` Updates:** Add `intradayProfit`/`voidedAt` on `TransactionsResponse`, wire `POST /api/v1/me/transactions/{id}/amendments`, `GET /api/v1/me/transactions/amendments`, and `@AdminApi` `POST /api/v1/admin/users/{email}/transactions/{id}/amendments`, and expose Trade Void/Amend + Audit History UI.

## Scope & Constraints
- **Backend source of truth:** `this-is-thiru/wealthlens` `master` at `e514944` (read-only).
- **Out of scope:** `POST /api/v1/public/finances/chits/monthly` (`origin/feature/chit-fund-calculator` already exists on origin); unmerged `m1.31.1-runlog` (`61d4ad0`) endpoints.
- **Rule 7 waiver:** Autonomous feature delivery with Vitest `*.spec.ts` executed via `npm run test:ci`.
- **Rule 11 compliance:** 100% Docker-free local verification (`npm run verify`, `npm run test:ci`, `npm run build`).
- **Autonomous Stopping Point:** Complete Phase 5 (`05-manual-test-cases.md`, all **Not Run**) and STOP before Phase 6.

## Checkpoints

### Checkpoint 1 — 2026-12-14 19:32
- **Phase:** Phases 0–3 (Intake, Discovery, Planning, Design)
- **Last completed:** Audited backend `master` (`e514944` vs `c040c49`, 27 commits), created `feature/w540-master-alignment` from `origin/development` (`7ff891a`), wrote `01-discovery.md`, `02-plan.md`, `WORK-ITEMS.md`, `03-design.md`, and added Row `#30` to `docs/BACKLOG.md`.
- **In progress:** `WI-1.1` (Retire removed `/temporary-transactions` & `/held-trades` methods and migrate `TaxFilingComponent`)
- **Files touched:** `docs/features/w540-master-alignment/{STATUS,WORK-ITEMS,01-discovery,02-plan,03-design}.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** yes (Phase 0–3 docs)
- **Next exact step:** Implement, verify, and commit `WI-1.1`.

### Checkpoint 2 — 2026-12-14 19:52
- **Phase:** Phases 4–5 (Development & Manual Test Checklist)
- **Last completed:** Committed `WI-1` (`390effd`), `WI-2` (`2cc7b79`), `WI-3` (`1014adf`), `WI-4` (`318d729`); verified `npm run verify`, `npm run test:ci` (107/107 files, 495/495 tests, 77.27% lines), and `npm run build`; wrote `04-implementation-notes.md` and `05-manual-test-cases.md` (16 cases, all `Not Run`).
- **In progress:** Awaiting Phase 5 review & Phase 6 authorization.
- **Files touched:** `docs/features/w540-master-alignment/{04-implementation-notes,05-manual-test-cases,WORK-ITEMS,STATUS}.md`, `docs/BACKLOG.md` (plus 4 implementation commits on `feature/w540-master-alignment`)
- **Uncommitted changes:** yes (lifecycle documentation in `docs/`)
- **Next exact step:** Stop and await Thiru's `APPROVE` to proceed to Phase 6 — Commit & Push.

### Checkpoint 3 — 2026-12-14 20:33
- **Phase:** 6 — Commit & Push
- **Last completed:** Marked `WI-1`–`WI-5`, `STATUS.md`, and `BACKLOG.md` Row `#30` as `DONE`; committing lifecycle docs and pushing `feature/w540-master-alignment` to `origin`.
- **In progress:** None
- **Files touched:** `docs/features/w540-master-alignment/{STATUS,WORK-ITEMS}.md`, `docs/BACKLOG.md`
- **Uncommitted changes:** no (committed & pushed)
- **Next exact step:** User creates and merges PR from `feature/w540-master-alignment` → `development`, and executes manual test cases (`05-manual-test-cases.md`).

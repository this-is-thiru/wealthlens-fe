# Discovery — Transactions & Corporate Actions UX Simplification (`transactions-corporate-actions-ux`)

| Field | Value |
|---|---|
| Slug | `transactions-corporate-actions-ux` |
| Track | Feature (Pure UI/UX Simplification — Zero Backend Changes) |
| Base Commit | `origin/development` (`392bec3`, includes merged PR #60 `upload-progress-and-api-sanitization`) |
| Date | 2026-12-16 |

---

## 1. Plain-Language Overview
After moving Admin Corporate Actions controls into the standalone Admin Portal (`/admin/corporate-actions`) and aligning upload progress/sanitization, the user-facing **Transactions & Corporate Actions** panel (`/investments-tracking` → `TempCorporateTabsComponent`) still has 5 UX friction points:
1. **4 technical tabs (`Pending Trades`, `Corporate Actions`, `Corrections`, `Amendments`)** — users rarely distinguish between *Corrections* (read-only holding rebuild log) and *Amendments* (voiding/editing a trade).
2. **Corporate Actions tab is upside-down** — users must scroll past two tall info cards (*Registry overview* + admin-oriented *Execution order*) and the full catalog table just to reach the primary user action (**Apply corporate actions for a quarter**). Also contains stale copy referencing *"the Temporary tab"*.
3. **Pending Trades lacks inline guidance** — the primary `Release` button stays enabled even when `totalElements === 0` with no tooltip; `AWAITING_CORPORATE_ACTION` rows don't link directly to the Corporate Actions tab; the empty state has no quick shortcuts to other actions.
4. **Trade Amendments requires manually typing a raw UUID** — `TradeAmendmentsPanelComponent` asks users to type a `Transaction ID` UUID (`UUID of recorded transaction`) even though `TransactionService.getUserTransactions(email)` already exists and returns every recorded `TransactionsResponse` (`id`, `stockCode`, `transactionType`, `quantity`, `price`, `transactionDate`, `brokerName`, `voidedAt`).
5. **Cross-tab refresh & post-upload focus gaps** — `TempCorporateTabsComponent.refresh()` only refreshes `PendingTradesTableComponent` (not `TradeAmendmentsPanelComponent` or `HoldingCorrectionsListComponent`), and doesn't auto-focus `Pending Trades` when an upload finishes with rows on hold.

---

## 2. Verified Frontend & Backend Contracts (Zero Backend Changes)

| Area | Existing Service / Method | Endpoint (`@MeApi`) | Verified Fields / Behavior |
|---|---|---|---|
| Pending Trades | `PendingTradeService.list()`, `getOpenPendingCount()`, `resolve()`, `resolveGroup()`, `release()` | `GET/POST /api/v1/me/portfolio/pending-trades*` | 6 reasons (`AWAITING_CORPORATE_ACTION`, `INSIDE_TENDER_WINDOW`, `RESEMBLES_RECORDED`, `OFFSETTING_PAIR`, `WAITING_BEHIND`, `REFUSED_ON_RELEASE`), 5 resolutions (`RECORD`, `RECORD_CORRECTED`, `TENDER`, `NOT_A_TRADE`, `SAME_TRADE`). |
| Corporate Actions | `CorporateActionService.getAllCorporateActions()`, `performBatchCorporateActions()` | `GET /api/v1/me/corporate-actions`, `PUT /api/v1/me/corporate-actions/perform` | Returns `CorporateActionPerformResult` (`PERFORMED` / `ALREADY_PERFORMED` / `SKIPPED`). |
| Holding Corrections | `PendingTradeService.listCorrections()` | `GET /api/v1/me/portfolio/holding-corrections` | Read-only paginated audit log of rebuild lot/gain deltas. |
| Trade Amendments | `TransactionService.amendTrade()`, `getTradeAmendments()` | `POST /api/v1/me/portfolio/transactions/{id}/amendments`, `GET .../amendments` | `VOID` or `AMEND` (`quantity?`, `price?`, `transactionDate?`, `reason`). Backend rejects already-voided or corporate-action-derived trades. |
| Recorded Trades (for Trade Picker) | `TransactionService.getUserTransactions(email)` (`transaction.service.ts:148`) | `GET /api/v1/me/portfolio/transactions` (paginated via `fetchAllPages`) | Returns `TransactionsResponse[]` with `id`, `stockCode`, `stockName`, `brokerName`, `transactionType`, `quantity`, `price`, `transactionDate`, `voidedAt`. Filter out `t.voidedAt != null` in the picker! |

---

## 3. Component-by-Component Gap Analysis

1. **`TempCorporateTabsComponent` (`temp-corporate-tabs.component.{ts,html}`):**
   - Consolidate 4 tabs into **3 task-oriented tabs**:
     - `pending` → **Pending Trades** (amber badge when `> 0`)
     - `corporate-actions` (`list-actions`) → **Corporate Actions** (*Apply for Quarter* on top → compact catalog below)
     - `fixes` (`amendments`) → **Trade Fixes & History** (Void/Amend form with trade picker + sub-toggle between **Amendment History** and **Holding Rebuild Corrections**)
   - Wire `goToCorporateActions` output from `PendingTradesTableComponent` to switch to `list-actions`.
   - Wire `goToFixes` output from `PendingTradesTableComponent` empty state to switch to `amendments`.
   - Refresh all active child components (`pendingTradesTable`, `tradeAmendmentsPanel`, `holdingCorrectionsList`) inside `refresh()`, and auto-switch to `pending` when `pendingTradeCount` transitions from `0` to `> 0` after an upload.
2. **`CorporateActionListComponent` (`corporate-action-list.component.html`):**
   - When `adminMode === false` (user catalog mode on `/investments-tracking`), hide the admin-focused *Execution order* card (`L61–108`) and fix the stale `"Temporary tab"` copy (`L2–6`).
   - Keep full two-card overview (`Registry overview` + `Execution order`) intact when `adminMode === true` in `/admin/corporate-actions`.
3. **`PendingTradesTableComponent` (`pending-trades-table.component.{ts,html}`):**
   - Disable `Release` button when `totalElements === 0` (or `releasing || !!resolvingKey`) and add `appTooltip="Re-check waiting trades and move ready rows into your portfolio"`.
   - On rows where `trade.reasonCode === 'AWAITING_CORPORATE_ACTION'`, render a compact 1-click **"Apply Corporate Actions →"** button emitting `applyCorporateActions`.
   - Enhance the empty state (`trades.length === 0`) with compact quick links (**Apply Corporate Actions** and **Fix a Recorded Trade**).
4. **`TradeAmendmentsPanelComponent` (`trade-amendments-panel.component.{ts,html}`):**
   - Load recorded transactions via `TransactionService.getUserTransactions(email)` (excluding already-voided rows where `voidedAt != null`).
   - Provide a searchable **Pick a Recorded Trade** selector (`STOCK · BUY/SELL · Qty @ ₹Price · Date · Broker`) that auto-fills `transactionId` + a toggle `"Enter UUID manually"` as fallback (and if `getUserTransactions()` fails, fall back gracefully to manual UUID input with a non-blocking inline note).
   - Host an optional embedded sub-toggle (or let `TempCorporateTabsComponent` render the sub-toggle cleanly between **Amendment History** and **Holding Rebuild Corrections** under the **Trade Fixes & History** tab).

---

## 4. Risks & Mitigations
- **Risk — Large transaction history in Trade Picker:** Filter client-side with a search input and cap displayed picker rows (e.g. top 50 matching trades, sorted newest-first) so the dropdown stays instant even for accounts with 1,000+ trades.
- **Risk — Breaking `/admin/corporate-actions`:** Keep `CorporateActionListComponent`'s *Execution order* card visible whenever `adminMode === true` (only hide in `adminMode === false`).
- **Risk — Existing specs on `TempCorporateTabsComponent` & `TradeAmendmentsPanelComponent`:** Update unit tests for the new 3-tab structure, trade picker selection/fallback, and `PendingTradesTableComponent` `Release` disabled state & `AWAITING_CORPORATE_ACTION` shortcut.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Completed Phase 1 read-only discovery of all 5 components and `TransactionService.getUserTransactions()`. |

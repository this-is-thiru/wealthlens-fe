# Plan — Transactions & Corporate Actions UX Simplification (`transactions-corporate-actions-ux`)

| Field | Value |
|---|---|
| Slug | `transactions-corporate-actions-ux` |
| Track | Feature (Pure UI/UX Simplification — Zero Backend Changes) |
| Base Commit | `origin/development` (`392bec3`) |
| Date | 2026-12-16 |

---

## 1. Implementation Plan

### WI-1 — 3-Tab Consolidation, Primary Action First & Full Cross-Tab Refresh
1. **`TempCorporateTabsComponent`** (`temp-corporate-tabs.component.{ts,html,spec.ts}`):
   - Consolidate `Tab` union to `'pending' | 'list-actions' | 'amendments'` with clear labels:
     - `'pending'` → **Pending Trades** (badge when `pendingTradeCount > 0`)
     - `'list-actions'` → **Corporate Actions**
     - `'amendments'` → **Trade Fixes & History**
   - Inside `'list-actions'`: render `<app-corporate-action-perform-form>` **above** `<app-corporate-action-list [adminMode]="false">`.
   - Inside `'amendments'` (**Trade Fixes & History**): keep `<app-trade-amendments-panel>` on top, plus a clean sub-toggle (`historyView: 'amendments' | 'corrections'`) or dedicated collapsible section displaying `<app-holding-corrections-list>` so both Amendment Audit Log and Holding Rebuild Corrections are immediately accessible without a separate top-level tab.
   - Wire `(applyCorporateActions)="onTabChange('list-actions')"` and `(goToTradeFixes)="onTabChange('amendments')"` from `<app-pending-trades-table>`.
   - Update `refresh()`: refresh `pendingTradesTable`, `tradeAmendmentsPanel`, `holdingCorrectionsList`, and `loadPendingTradeCount()`. When an upload causes `pendingTradeCount` to increase from `0` to `> 0`, switch `activeTab` to `'pending'` automatically.
2. **`CorporateActionListComponent`** (`corporate-action-list.component.html`):
   - Replace stale `"from the Temporary tab"` copy with `"using the Apply Corporate Actions form above"` (in user mode) / `"per user and broker"` (in admin mode).
   - Hide the admin-focused *Execution order* card (`L61–108`) when `!canManageActions` (`adminMode === false`) so the read-only catalog stays compact underneath *Apply corporate actions for a quarter*.

### WI-2 — Self-Guided `PendingTradesTableComponent`
- Disable the `Release` button when `totalElements === 0 || releasing || !!resolvingKey` and add `appTooltip="Re-check waiting trades and move ready rows into your portfolio"`.
- Add `@Output() applyCorporateActions = new EventEmitter<void>()` and `@Output() goToTradeFixes = new EventEmitter<void>()`.
- On rows with `trade.reasonCode === 'AWAITING_CORPORATE_ACTION'`, show a compact 1-click **"Apply Corporate Actions →"** button emitting `applyCorporateActions`.
- In the empty state (`trades.length === 0`), show quick-action buttons (**Apply Corporate Actions** and **Fix a Recorded Trade**) emitting `applyCorporateActions` / `goToTradeFixes`.

### WI-3 — Searchable Trade Picker in `TradeAmendmentsPanelComponent`
- Inject `TransactionService` (already injected) and load recorded trades via `getUserTransactions(email)` on init and `refresh()`.
- Filter out already-voided trades (`t.voidedAt != null`) and sort newest-first (`transactionDate` desc).
- Add a searchable **Pick a Recorded Trade** input + compact selectable list (capped at 50 matching rows for instant rendering) showing `STOCK · BUY/SELL · Qty @ ₹Price · Date · Broker`.
- Clicking a trade auto-fills `transactionId` and displays a selected-trade summary pill (with a **Change** button).
- Provide a clean `"Enter Transaction ID manually"` toggle so power users (or fallback if `getUserTransactions()` errors) can still paste a raw UUID directly.

---

## 2. Out of Scope
- Backend changes or new API endpoints.
- Changes to `/admin/*` Admin Portal routes or `AdminCorporateActionsComponent` (`adminMode = true` behavior stays unchanged).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 2 implementation plan for `transactions-corporate-actions-ux`. |

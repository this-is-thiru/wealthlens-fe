# Phase 5 — Manual Test Checklist: Investments Tracking Components & Held Trades Alignment

> **Branch:** `feature/investments-tracking-alignment`  
> **Automated verification already completed (Phase 4):** `npm run verify` PASS · `npm run test:ci` PASS (60/60 files, 248/248 tests) · `npm run build` PASS.  
> **Manual execution status:** All manual cases below are **Not Run** pending human/browser verification against a live WealthLens backend.

---

## 1. Held Trades Resolution (`MT-01` – `MT-07`)

| ID | Priority | Ref | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `MT-01` | P0 | `WI-3.1`, `WI-3.2`, `C5`, `Q2` | Held Trades tab badge & initial paginated load | Account has >= 1 open held trade (`HELD` / `WAITING`); signed in on `/investments-tracking` | Inspect **Transactions & Corporate Actions** panel and click **Held Trades** tab | `Held Trades` tab shows live open-count badge; `GET /api/v1/me/portfolio/held-trades?page=0&size=20` returns `200`; rows display Stock, Side, Date, Qty, Price, Broker/Holder, Source/File/Row, Status (`HELD` warning badge or `WAITING` neutral badge), and Reason | Not Run |
| `MT-02` | P0 | `WI-3.1`, `WI-2.1`, `C5` | Resolve `HELD` trade as `SAME_TRADE` | At least 1 `HELD` row + 1 `WAITING` row behind it | Click **Same Trade** on the `HELD` row → cancel dialog first (verify no API call) → click **Same Trade** again → confirm | Confirmation dialog uses `danger` tone; `POST /api/v1/me/portfolio/held-trades/{id}/answers` sends `{ "answer": "SAME_TRADE" }`; `200 text/plain` summary shown in `ui-alert`; `WAITING` rows behind it auto-release; badge count, Temporary tab, Portfolio Stocks, and Upload Transactions blockers all refresh | Not Run |
| `MT-03` | P0 | `WI-3.1`, `WI-2.1`, `C5` | Resolve `HELD` trade as `DIFFERENT_TRADE` | At least 1 `HELD` row | Click **Different Trade** → confirm (`accent` tone) | `POST .../answers` sends `{ "answer": "DIFFERENT_TRADE" }`; trade is recorded; `ui-alert` shows server summary (`warning` if another waiting row became newly `HELD`, else `success`); holdings & upload blockers refresh | Not Run |
| `MT-04` | P0 | `WI-3.1`, `Q2` | `WAITING` rows are strictly read-only | Account has >= 1 `WAITING` row | Inspect action column of `WAITING` row | No **Same Trade** / **Different Trade** buttons rendered; displays `"Waiting behind earlier row"`; zero `POST .../answers` calls possible | Not Run |
| `MT-05` | P1 | `WI-3.1`, `Q2` | Server-side pagination (`size=20`) & empty state | Account with > 20 open held trades, then account with 0 open held trades | Navigate **Next** / **Previous** pages; also verify 0-row account | `page=0&size=20` → `page=1&size=20` requests fire accurately; footer displays `Page X of Y (N open)`; 0-row state renders `ui-empty-state` (`No held trades`) | Not Run |
| `MT-06` | P1 | `WI-3.1`, `WI-2.1` | Held trade answer failure (`400` V2 refusal / `409` collision) | Trigger V2 refusal (e.g. selling more units than held) or simulate `409 Conflict` | Submit `DIFFERENT_TRADE` | Danger `ui-alert` displays RFC 9457 `ProblemDetail.detail` (or `Concurrent trade collision` for `409`); row remains `HELD` and buttons re-enable | Not Run |
| `MT-07` | P1 | `WI-3.1` | Load failure & Retry button | Simulate `500` on `GET /api/v1/me/portfolio/held-trades` | Open **Held Trades** tab → click **Retry** after restoring backend | Danger `ui-alert` renders error with **Retry** button; clicking **Retry** reloads page cleanly | Not Run |

---

## 2. Temporary Transactions & Redrive (`MT-08` – `MT-11`)

| ID | Priority | Ref | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `MT-08` | P0 | `WI-4.3`, `WI-3.3` | Apply quarterly corporate actions & redrive temporary rows | Account has pending temporary transactions and pending corporate action | On **Temporary** tab, select quarter/year/broker → click apply → click **Redrive** | `PUT /api/v1/me/corporate-actions/perform?allBrokers=...` and `POST /api/v1/me/portfolio/temporary-transactions/redrive` succeed; `PortfolioStocksComponent` refreshes AND `UploadTransactionsComponent` clears its pending-temp blocker | Not Run |
| `MT-09` | P1 | `WI-4.3`, `M3` | `409 Conflict` handling on perform & redrive | Simulate `409` on `perform` or `redrive` | Trigger perform / redrive | Danger `ui-alert` shows `Concurrent trade collision` and retry guidance; loading state resets cleanly | Not Run |
| `MT-10` | P1 | `WI-4.3`, `M3` | Open held trades blocking corporate action perform (`400`) | Account has open held trade for stock/broker with pending corporate action | Trigger quarterly corporate action perform | Danger `ui-alert` displays backend `400` message naming held trades blocker | Not Run |
| `MT-11` | P2 | `WI-4.3`, `M1` | Subscription cleanup on navigation | Slow/pending temporary-transactions request | Navigate away from `/investments-tracking` while loading | Active request unsubscribes cleanly with zero console errors | Not Run |

---

## 3. Corporate Actions (`MT-12` – `MT-19`)

| ID | Priority | Ref | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `MT-12` | P0 | `WI-4.1`, `C1`, `C3` | Register `BONUS` with `allotmentDate` & whole-number ratio | Signed in as **`SUPER_USER`** on **Add Action** tab; DevTools Network open | Leave `allotmentDate` blank → submit (blocked); fill `exDate`, `recordDate`, `allotmentDate`, `ratio = 1:1`, submit | Blank `allotmentDate` blocked client-side; valid submit sends `POST /api/v1/admin/corporate-actions` with **`allotmentDate`** (NO `date` property) and `ratio: "1:1"`; backend returns `200` | Not Run |
| `MT-13` | P0 | `WI-4.1`, `WI-4.2`, `C1` | Register `DIVIDEND` with `actionPrice` (no `dividendAmount`) & verify display | Signed in as **`SUPER_USER`** | Select `DIVIDEND`, enter amount `8.50`, submit; inspect row in **All Actions** & detail modal | Payload sends **`actionPrice: "8.5"`** (NO `dividendAmount`); Terms column shows `₹8.50 / share`; detail modal effect shows `+ ₹850 cash` | Not Run |
| `MT-14` | P0 | `WI-4.1`, `WI-4.2`, `C2`, `C3` | `STOCK_SPLIT` `new:old` ratio convention & whole-number validation | Signed in as **`SUPER_USER`** | Select `STOCK_SPLIT`; enter decimal `1.5:1` (rejected); enter `10:1` (check helper text: 1 old → 10 new); submit; open detail modal | Decimal ratio rejected client-side; `10:1` accepted; detail modal effect preview shows `100` shares → **`1,000` shares** at **`₹10.00 / share`** (matching backend `SplitRatio.java` `new:old`) | Not Run |
| `MT-15` | P0 | `WI-4.1`, `C3` | `DEMERGER` whole-number share ratio & cost split sum = 100 | Signed in as **`SUPER_USER`** | Select `DEMERGER`; enter `demergerPriceRatio = 80:10` (rejected); enter `demergerRatio = 1:10`, `demergerPriceRatio = 86.49:13.51`, 1 resulting company → submit | Non-100 cost split rejected client-side; valid `86.49:13.51` succeeds and detail modal illustrates cost split accurately | Not Run |
| `MT-16` | P0 | `WI-4.1`, `C1` | Valid `AssetType` enum options only (no `OTHER`) | Signed in as **`SUPER_USER`** on **Add Action** tab | Open **Asset type** dropdown | Lists only `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE` — `OTHER` is absent | Not Run |
| `MT-17` | P1 | `WI-4.2`, `C1` | Detail modal timeline shows `Allotment date` | Open detail modal for an action with `allotmentDate` | Inspect timeline section | Displays `Ex-date`, `Record date`, and `Allotment date` (from `action.allotmentDate`) | Not Run |
| `MT-18` | P1 | `WI-4.2`, `C4` | `SUPER_USER` edits priority, executes `NAME_OR_SYMBOL_CHANGE`, and deletes action | Signed in as **`SUPER_USER`** on **All Actions** tab | Edit priority (`PATCH /admin/corporate-actions/{id}`), execute `NAME_OR_SYMBOL_CHANGE` (`PUT /admin/corporate-actions/perform`), delete a test action (`DELETE /admin/corporate-actions/{id}`) | All three admin operations succeed, confirm dialogs work, and holdings/list refresh cleanly | Not Run |
| `MT-19` | P1 | `WI-4.1` | Duplicate type/priority & `recordDate < exDate` rejection | Signed in as **`SUPER_USER`** | Submit action with `recordDate < exDate`, or duplicate stock+recordDate+type/priority | Blocked client-side with clear `ui-alert` validation message; no API call fired | Not Run |

---

## 4. Authorization (`SUPER_USER` vs Regular User) (`MT-20` – `MT-21`)

| ID | Priority | Ref | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `MT-20` | P0 | `WI-3.2`, `WI-4.2`, `C4`, `Q1` | Non-`SUPER_USER` sees zero admin Corporate Action controls | Signed in as standard user (non-`SUPER_USER`) | Open **Transactions & Corporate Actions** panel, **All Actions** tab, and a `NAME_OR_SYMBOL_CHANGE` detail modal | **Add Action** tab is hidden; Registry overview & empty state **Add action** buttons are hidden; inline **Edit Priority** button is hidden; **Delete** and **Apply directly / Apply now** buttons are hidden; browsing & viewing details work normally | Not Run |
| `MT-21` | P0 | `WI-3.2`, `WI-4.2`, `C4`, `Q1` | `SUPER_USER` sees all admin Corporate Action controls | Signed in as `SUPER_USER` | Inspect tabs, **All Actions** table, and `NAME_OR_SYMBOL_CHANGE` detail modal | **Add Action** tab, **Add action** CTA, inline **Edit Priority**, **Delete**, and **Apply now** are all visible and functional | Not Run |

---

## 5. Independent `PortfolioStocksComponent` (`MT-22` – `MT-26`)

| ID | Priority | Ref | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `MT-22` | P0 | `WI-5.1`, `WI-2.2`, `P3`, `Q3` | Non-blocking `X-Held-Trades` warning banner | Account has open held trades so `GET /api/v1/me/portfolio/stocks` returns header `X-Held-Trades: N` (`N > 0`) | Open **Portfolio Stocks** panel | Warning `ui-alert` (`Holdings may be incomplete`) displays exact count `N`; holdings table and row expansion remain fully interactive (non-blocking) | Not Run |
| `MT-23` | P0 | `WI-5.1`, `P1` | Stale drill-down transaction cache cleared on `refresh()` | Expand a stock row (e.g. `INFY`) to load its transactions; then upload a new trade / resolve a held trade / click **Refresh** | Click **Refresh** (or trigger `uploadComplete` / `dataChanged`) and re-expand `INFY` | Previously cached `stockTransactions` and `expandedRows` are cleared on refresh; re-expanding `INFY` fetches fresh transactions from `POST /api/v1/me/portfolio/transactions/search` | Not Run |
| `MT-24` | P0 | `WI-5.1`, `P2` | Strict Broker filter excludes empty-broker rows | Holdings list contains rows with `brokerName = 'ZERODHA'` and rows with empty `brokerName` | Select `ZERODHA` in the **Broker** dropdown | Only rows with `brokerName === 'ZERODHA'` appear; rows with empty `brokerName` are excluded | Not Run |
| `MT-25` | P1 | `WI-5.1`, `P4` | Inline load error & Retry button | Simulate `500` on `GET /api/v1/me/portfolio/stocks` | Load page → restore backend → click **Retry** | Danger `ui-alert` (`Could not load portfolio stocks`) displays RFC 9457 error + **Retry** button; clicking **Retry** loads holdings cleanly | Not Run |
| `MT-26` | P1 | `WI-5.1` | Independent operation without Held Trades / Temp dependencies | Account with `X-Held-Trades` absent or `0` | Search, filter by Asset Type/Broker/Side, Reset filters, sort columns, expand row & verify buy/sell summary | No `X-Held-Trades` banner shown; all filters, sorting, and drill-down summaries work independently | Not Run |

---

## 6. API, Network, Security, A11y & Regression (`MT-27` – `MT-32`)

| ID | Priority | Ref | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `MT-27` | P0 | `WI-2.1`, `WI-2.2`, `WI-4.1` | Verify exact endpoints, headers, and zero unknown JSON fields | DevTools Network tab open | Exercise Held Trades list/answer, Corporate Action create/edit/delete/perform, Temporary redrive, and Portfolio Stocks | All paths match `/api/v1/me/...` or `/api/v1/admin/...`; `Authorization: Bearer` present; no `date` or `dividendAmount` in `POST /admin/corporate-actions`; `X-Held-Trades` read on `/stocks` | Not Run |
| `MT-28` | P0 | `WI-2.1`, `WI-3.3` | Demo / Guest account (`demo@wealthlens.com`) read-only guards | Signed in as demo account | Inspect **Held Trades** tab and **Portfolio Stocks**; attempt mutating actions | `getHeldTradesPage` returns empty list (no backend call); `answerHeldTrade` blocked client-side with `403`; `getAllHoldingsWithMeta` returns mock holdings with `heldTradesCount: 0` | Not Run |
| `MT-29` | P1 | `WI-3.3`, `C5` | `InvestmentsComponent` reads email from `AuthService` & syncs all 3 panels | Signed in normally (no stale `localStorage` reliance) | Complete an upload → resolve a held trade → redrive temp rows | All 3 panels (`UploadTransactions`, `TempCorporateTabs`, `PortfolioStocks`) stay synchronized without manual page reload | Not Run |
| `MT-30` | P1 | `WI-3`–`WI-5`, `M2` | Design-system consistency & table accessibility | Desktop & mobile viewports (`375px`, `768px`, `1280px`); keyboard-only navigation | Inspect all `<th>` elements (`scope="col"`), keyboard Tab/Arrow navigation across `ui-tabs`, confirm dialogs, and responsive layouts | Zero hard-coded colour regressions; all tables scroll horizontally on mobile; confirm dialogs trap focus & close on `Escape` | Not Run |
| `MT-31` | P1 | Regression | `UploadTransactionsComponent` (PR #35) unaffected | Signed in on `/investments-tracking` | Test Excel Template mode & Broker Tradebook mode after resolving held trades/temp rows | Upload blockers clear immediately when held trades / temp rows reach 0; both upload modes function identically to PR #35 | Not Run |
| `MT-32` | P2 | Regression | Other app routes unaffected | Signed in | Navigate across Home, Portfolio Analytics, Tax Filing, Broker Charges, and back to Investments Tracking | Zero console errors or regressions in shared `ui-*` components or `TransactionService` | Not Run |

---

## Summary & Risk-Prioritized Execution Order

| Priority | Count |
|---|---|
| **P0 (Critical)** | 18 |
| **P1 (High)** | 12 |
| **P2 (Medium)** | 2 |
| **Total** | **32** |

### Riskiest Areas to Test First
1. **Corporate Action Payloads & Split Math (`MT-12`–`MT-16`):** Previously sent unknown fields (`date`, `dividendAmount`, `OTHER`) and inverted `STOCK_SPLIT` (`old:new` vs `new:old`).
2. **Held Trades Resolution & Cross-Panel Sync (`MT-01`–`MT-04`, `MT-29`):** Brand-new `HeldTradesTableComponent` workflow + auto-release of `WAITING` rows + clearing upload blockers.
3. **`SUPER_USER` Role Gating (`MT-20`, `MT-21`):** Confirm regular users see zero admin-only controls while `SUPER_USER` retains full access.
4. **Portfolio Stocks Cache Reset & `X-Held-Trades` (`MT-22`–`MT-24`):** Verify non-blocking header warning, strict broker filter, and fresh per-stock drill-downs after refresh.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 5 Manual Test Checklist (32 cases across 6 sections, all initially `Not Run`). |

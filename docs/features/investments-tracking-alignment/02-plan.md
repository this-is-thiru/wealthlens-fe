# Phase 2 — Plan: Investments Tracking Components & Held Trades Alignment

> **Approved Phase 1 Decisions:**
> - **Q1 (`C4`):** Hide Admin-only Corporate Action controls (`Add Action` tab, inline `Edit Priority`, `Delete`, and admin single-action `Apply now`) for non-`SUPER_USER` users.
> - **Q2 (`C5`):** Add a dedicated **`Held Trades`** tab inside `temp-corporate-tabs` with live open-count badge, server-side pagination (`size=20`), answerable `HELD` rows (`SAME_TRADE` / `DIFFERENT_TRADE`), read-only `WAITING` rows, and full post-resolution refresh.
> - **Q3 (`P3`):** Display a non-blocking warning `ui-alert` in `portfolio-stocks` whenever `GET /api/v1/me/portfolio/stocks` returns `X-Held-Trades > 0`.
> - **Boundary constraint:** Keep `portfolio-stocks` cleanly separated in its own work item & commit so it can be reviewed independently from Temp / Corporate Actions / Held Trades.
> - **Branching:** Create `feature/investments-tracking-alignment` from verified `origin/development` (`eeeeb53`) at the start of Phase 4.

---

## 1. Existing App Reuse Inventory

| Concern | Existing Asset | Reuse Plan |
|---|---|---|
| Outer panels & tabs | `app-expansion-panel`, `ui-tabs` (`variant="segmented"`, supports `badge`) | Reuse in `temp-corporate-tabs` (adding `Held Trades` tab + live badge) and `portfolio-stocks` |
| Primitives | `ui-alert`, `ui-badge`, `ui-button`, `ui-empty-state`, `ui-modal`, `ui-spinner`, `ConfirmDialogService` | Reuse across Held Trades resolution, error/warning banners, confirm dialogs, and inline retry |
| Table & Icons | PrimeNG `p-table`, `lucide-icon`, `appTooltip` | Reuse for Held Trades list, Temporary Transactions, Corporate Actions, and Portfolio Stocks |
| Services & Utils | `TransactionService`, `CorporateActionService`, `AuthService`, `NotificationService`, `extractErrorMessage`, `PagedResponse<T>` | Extend `TransactionService` with `getHeldTradesPage()`, `answerHeldTrade()`, and `getAllHoldingsWithMeta()`; fix `CorporateActionDto` model & validation |

---

## 2. End-to-End User Journeys

### Journey A — Held Trades Resolution (`held-trades-table` inside `temp-corporate-tabs`)
1. User opens Investments Tracking → **Transactions & Corporate Actions** panel.
2. `temp-corporate-tabs` fetches both pending temporary count and open held-trades count (`GET /api/v1/me/portfolio/held-trades?page=0&size=1`), showing live badges on `Temporary` and `Held Trades`.
3. User clicks the **Held Trades** tab → loads `GET /api/v1/me/portfolio/held-trades?page=0&size=20`.
4. Table displays each row in execution order: Stock (`stockCode` / `stockName`), Side (`BUY`/`SELL` badge), Date, Qty, Price, Broker & Holder, Source (`BROKER_IMPORT`/`BY_HAND` + file/row), Status (`HELD` amber badge vs `WAITING` neutral badge), and Reason.
5. For `HELD` rows, user sees two actions:
   - **Same Trade** (`SAME_TRADE` — drops duplicate & keeps idempotency key) → confirmation dialog (`ConfirmDialogService`) → `POST /api/v1/me/portfolio/held-trades/{id}/answers` with `{ answer: 'SAME_TRADE' }`.
   - **Different Trade** (`DIFFERENT_TRADE` — records as a distinct trade) → confirmation dialog → `POST /api/v1/me/portfolio/held-trades/{id}/answers` with `{ answer: 'DIFFERENT_TRADE' }`.
6. For `WAITING` rows, buttons are hidden/replaced with clear read-only status (`"Waiting for earlier held trade"`).
7. On `200 text/plain` response: shows dismissible `ui-alert` (`tone="success"` or `tone="warning"` if a waiting row became newly held), reloads Held Trades page, emits `dataChanged` → refreshes Temporary Transactions, Portfolio Stocks, AND `UploadTransactionsComponent` pre-upload blockers (`checkPreUploadBlockers()`).
8. On `400` / `404` / `409 Conflict` / `429` / `5xx`: displays RFC 9457 `ProblemDetail.detail` in `ui-alert` (`tone="danger"`), keeps the row `HELD` cleanly.

### Journey B — Temporary Transactions & Quarterly Corporate Action Perform (`temp-transactions-table`)
1. User reviews temporary transactions (`GET /api/v1/me/portfolio/temporary-transactions`).
2. User applies pending quarterly corporate actions (`PUT /api/v1/me/corporate-actions/perform?allBrokers=...`) and redrives temporary transactions (`POST /api/v1/me/portfolio/temporary-transactions/redrive`).
3. Errors including `409 Conflict` (collision retry) and `400` (open held trades blocking corporate action/redrive) surface clear RFC 9457 messages (`M3`).
4. On success, emits `actionApplied` → refreshes Portfolio Stocks AND `UploadTransactionsComponent` blockers.

### Journey C — Corporate Actions Registry & Admin Creation (`corporate-action-list` & `add-corporate-action`)
1. All authenticated users can browse, filter, and inspect corporate actions (`GET /api/v1/me/corporate-actions`, `GET /api/v1/me/corporate-actions/{id}`).
   - Timeline displays `Ex-date`, `Record date`, and `Allotment date` (`action.allotmentDate`, fixing `C1`).
   - Effect preview (`corporate-action-effect.ts`) computes **`STOCK_SPLIT`** using backend `new:old` (`10:1` → 10x shares, fixing `C2`) and **`DIVIDEND`** using `action.actionPrice` (fixing `C1`).
2. Only **`SUPER_USER`** accounts see:
   - `Add Action` tab in `temp-corporate-tabs` (`C4`)
   - Inline `Edit Priority` button (`PATCH /api/v1/admin/corporate-actions/{id}`) (`C4`)
   - `Delete` button (`DELETE /api/v1/admin/corporate-actions/{id}`) (`C4`)
   - Single-action `Apply now` button (`PUT /api/v1/admin/corporate-actions/perform`, for `NAME_OR_SYMBOL_CHANGE` only) (`C4`).
3. `add-corporate-action` strictly matches `CorporateActionDto.java`:
   - Sends `allotmentDate` (NOT `date`; required for `BONUS`), `actionPrice` (string, NOT `dividendAmount`), and valid `AssetType` values (no `OTHER`) (`C1`).
   - Explains & validates `STOCK_SPLIT` as `new:old` whole numbers (`[1-9][0-9]*:[1-9][0-9]*`), `BONUS` & `DEMERGER` share ratios as whole numbers `> 0`, and `demergerPriceRatio` percentages summing to `100` (`C2`, `C3`).

### Journey D — Portfolio Stocks (`portfolio-stocks` — Independent Boundary)
1. Loads holdings via `GET /api/v1/me/portfolio/stocks` observing HTTP headers (`X-Held-Trades`).
2. If `X-Held-Trades > 0`, displays a non-blocking warning `ui-alert` (`tone="warning"`) informing the user that holdings exclude `N` open held trades (`P3`, `Q3`).
3. Expanding a stock fetches per-stock transactions (`POST /api/v1/me/portfolio/transactions/search`). Calling `refresh()` clears `stockTransactions` and `expandedRows` so drill-downs never show stale data (`P1`).
4. Broker filter strictly requires `h.brokerName === this.filterBroker` (no leaking empty `brokerName` rows, `P2`).
5. Typed `AssetResponse` mapping, inline `ui-alert` + Retry on load error, and `ngOnDestroy` subscription cleanup (`P4`).

---

## 3. Screen & Component Inventory

| Component / File | Track | Change Summary |
|---|---|---|
| `src/app/shared/models/asset-request.model.ts` | Shared | Expand `HeldTradeResponse`, `HeldTradeAnswer`, `HeldTradeStatus`, `HeldTradeSource`, `HeldTradeAnswerRequest`, `AssetHoldingResponse` |
| `src/app/shared/models/corporate-action.model.ts` | Temp/CA | Replace `date` with `allotmentDate`; ensure strict match to `CorporateActionDto` / `CorporateActionResponse` (`C1`) |
| `src/app/core/services/transaction.service.ts` | Shared | Add `getHeldTradesPage()`, `answerHeldTrade()`, `getAllHoldingsWithMeta()` (`X-Held-Trades` header) with demo-mode guards |
| `src/app/features/investments-tracking/components/held-trades-table/` *(new)* | Held Trades | Standalone `HeldTradesTableComponent` (`GET /held-trades?page&size`, `POST /held-trades/{id}/answers`, confirm dialog, server pagination, `HELD` vs `WAITING` states, `OnDestroy`) |
| `src/app/features/investments-tracking/components/temp-corporate-tabs/` | Temp/CA/HT | Add `Held Trades` tab + live badge (`Q2`), hide `Add Action` tab for non-`SUPER_USER` (`Q1`), remove hard-coded hex `#EAB308` (`M2`), add `OnDestroy` (`M1`) |
| `src/app/features/investments-tracking/components/temp-transactions-table/` | Temp/CA | Add `OnDestroy` (`M1`), improve `409 Conflict` / held-trade error messaging (`M3`) |
| `src/app/features/investments-tracking/components/add-corporate-action/` | Temp/CA | Fix `C1` (`allotmentDate`, `actionPrice`, valid `AssetType`), `C2` (`new:old` split ratio), `C3` (whole-number ratios, demerger price sum=100, `BONUS` `allotmentDate`), `OnDestroy` (`M1`) |
| `src/app/features/investments-tracking/components/corporate-action-list/` | Temp/CA | Fix `C1` (`allotmentDate` timeline, `actionPrice` dividend effect), `C2` (`new:old` split effect), `C4` (`SUPER_USER` guards on edit priority & single-action execute), `OnDestroy` (`M1`) |
| `src/app/features/investments-tracking/pages/investments/` | Wiring | Use `AuthService.getUserEmail()` (`C5`), wire `UploadTransactionsComponent` `@ViewChild` to refresh pre-upload blockers when `tempCorporateTabs` resolves data, remove hard-coded hex colours (`M2`) |
| `src/app/features/investments-tracking/components/portfolio-stocks/` | **Portfolio Stocks (Independent)** | Fix `P1` (clear drill-down cache on refresh), `P2` (strict broker filter), `P3` (`X-Held-Trades` non-blocking warning `ui-alert`), `P4` (typed `AssetHoldingResponse`, inline error + retry, `OnDestroy`) |

---

## 4. Field → API & Validation Mapping

### 4.1 Held Trades
- **List:** `GET /api/v1/me/portfolio/held-trades?page=<p>&size=20` → `PagedResponse<HeldTradeResponse>`
- **Answer:** `POST /api/v1/me/portfolio/held-trades/{id}/answers` with `{ answer: 'SAME_TRADE' | 'DIFFERENT_TRADE' }` (`responseType: 'text'`)
- **Demo guard:** `demo@wealthlens.com` → `getHeldTradesPage()` returns empty page; `answerHeldTrade()` returns `403`.

### 4.2 Corporate Action Creation (`POST /api/v1/admin/corporate-actions`)
- `stockCode`: trimmed uppercase, required, no leading/trailing spaces
- `type`: `BONUS | STOCK_SPLIT | DEMERGER | DIVIDEND | BUYBACK | RIGHTS_ISSUANCE | NAME_OR_SYMBOL_CHANGE`
- `assetType`: `EQUITY | MUTUAL_FUND | BOND | GOLD_BOND | FD | INSURANCE` (no `OTHER`)
- `exDate`, `recordDate`: `yyyy-MM-dd` required (`recordDate >= exDate`)
- `allotmentDate`: `yyyy-MM-dd` (required when `type === 'BONUS'`; optional for others)
- `ratio`:
  - `STOCK_SPLIT`, `BONUS`: whole numbers `^[1-9]\d{0,8}:[1-9]\d{0,8}$` (`new:old` for split, `new:held` for bonus)
  - `BUYBACK`, `RIGHTS_ISSUANCE`: positive ratio `a:b`
- `actionPrice`: positive numeric string (required for `DIVIDEND`; optional positive for `BUYBACK`/`RIGHTS_ISSUANCE`)
- `demergerDetail`: `demergerRatio` whole numbers `new:held`, `demergerPriceRatio` two positive numbers summing to `100` (tolerance `0.01`), `demergerStocks` length `1`

---

## 5. Finding-to-Work-Item Traceability

| Finding | Work Item |
|---|---|
| `C1` (`date`→`allotmentDate`, `dividendAmount`→`actionPrice`, invalid `OTHER`) | `WI-1.2`, `WI-4.1`, `WI-4.2` |
| `C2` (inverted `STOCK_SPLIT` `new:old` ratio) | `WI-4.1`, `WI-4.2` |
| `C3` (whole-number ratios, demerger price sum=100, `BONUS` `allotmentDate`) | `WI-4.1` |
| `C4` (`SUPER_USER` role guards on admin controls) | `WI-3.2`, `WI-4.2` |
| `C5` (Held Trades resolution UI + `investments` blocker refresh + `AuthService`) | `WI-1.1`, `WI-2.1`, `WI-3.1`, `WI-3.2`, `WI-3.3` |
| `P1`–`P4` (`portfolio-stocks` cache, broker filter, `X-Held-Trades`, inline error/types/`OnDestroy`) | `WI-2.2`, `WI-5.1`, `WI-5.2` |
| `M1`–`M3` (`OnDestroy` cleanup, design-system tokens, `409` error handling) | `WI-3.2`, `WI-3.3`, `WI-4.1`, `WI-4.2`, `WI-4.3`, `WI-5.1` |

---

## 6. Out of Scope
- Admin Instrument Alias management UI (`/api/v1/admin/portfolio/instrument-aliases`).
- Modifying `upload-transactions` internals (already merged in PR #35; only calling its existing public `checkPreUploadBlockers()` from `investments.component.ts`).
- Any backend modifications.

---

## 7. Open Questions
None — all Phase 1 decisions (`Q1`–`Q3`) are resolved.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 2 Plan covering all 5 components, Held Trades resolution UI, `portfolio-stocks` independent track, and full `C1`–`C5`/`P1`–`P4`/`M1`–`M3` traceability. |

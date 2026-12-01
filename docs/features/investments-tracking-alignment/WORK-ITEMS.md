# Work Items — Investments Tracking Components & Held Trades Alignment

> Created in Phase 2 in strict build order. Only one sub-item `IN_PROGRESS` at a time.
> `WI-5` (`portfolio-stocks`) is kept cleanly isolated for independent review.
> Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`

## WI-1 — Models & Contracts Alignment
- **Status:** `DONE`
- **Sub-items:**
  - `WI-1.1` (`DONE`) — Expand `src/app/shared/models/asset-request.model.ts` with full `HeldTradeResponse`, `HeldTradeAnswer` (`SAME_TRADE | DIFFERENT_TRADE`), `HeldTradeStatus` (`HELD | WAITING | SAME_TRADE`), `HeldTradeSource` (`BROKER_IMPORT | BY_HAND`), `HeldTradeAnswerRequest`, and typed `AssetHoldingResponse`.
  - `WI-1.2` (`DONE`) — Align `src/app/shared/models/corporate-action.model.ts` to backend `CorporateActionDto` / `CorporateActionResponse`: replace `date` with `allotmentDate`, keep `actionPrice`, and align `assetType` to backend `AssetType` (`C1`).

## WI-2 — `TransactionService` Held Trades & Holdings Header Support
- **Status:** `DONE`
- **Sub-items:**
  - `WI-2.1` (`DONE`) — Add `getHeldTradesPage(email, page, size)` (`GET /api/v1/me/portfolio/held-trades`) and `answerHeldTrade(email, id, answer)` (`POST /api/v1/me/portfolio/held-trades/{id}/answers`, `responseType: 'text'`) with demo-account guards.
  - `WI-2.2` (`DONE`) — Add `getAllHoldingsWithMeta(email)` observing HTTP response headers on `GET /api/v1/me/portfolio/stocks` to expose `{ holdings: AssetHoldingResponse[]; heldTradesCount: number }` from `X-Held-Trades` (`P3`).

## WI-3 — Held Trades Resolution UI & Tab/Page Wiring
- **Status:** `DONE`
- **Sub-items:**
  - `WI-3.1` (`DONE`) — Create standalone `HeldTradesTableComponent` (`src/app/features/investments-tracking/components/held-trades-table/`): paginated `p-table` (`size=20`), `HELD` vs `WAITING` badges, `Same Trade` / `Different Trade` buttons with `ConfirmDialogService`, loading/empty/success/error states, RFC 9457/`409` handling, `OnDestroy` cleanup (`C5`, `Q2`).
  - `WI-3.2` (`DONE`) — Update `TempCorporateTabsComponent`: add `Held Trades` tab with live open-count badge (`Q2`), hide `Add Action` tab for non-`SUPER_USER` users (`Q1`, `C4`), propagate `dataChanged` and refresh both Temporary & Held Trades, replace hard-coded `#EAB308` with design-system tokens (`M2`), add `OnDestroy` (`M1`).
  - `WI-3.3` (`DONE`) — Update `InvestmentsComponent`: read email via `AuthService.getUserEmail()` (`C5`), call `uploadTransactions?.checkPreUploadBlockers()` when `tempCorporateTabs` emits `dataChanged` (`C5`), and replace hard-coded hex colours with design-system tokens (`M2`).

## WI-4 — Corporate Actions & Temporary Transactions Alignment
- **Status:** `DONE`
- **Sub-items:**
  - `WI-4.1` (`DONE`) — Fix `AddCorporateActionComponent`: send `allotmentDate` (required for `BONUS`) and `actionPrice` (remove `date` & `dividendAmount`), replace `OTHER` with valid `AssetType` options (`C1`), fix `STOCK_SPLIT` ratio wording & validation to backend `new:old` whole numbers (`C2`), enforce whole-number ratios for `BONUS`/`DEMERGER` and `demergerPriceRatio` summing to `100` (`C3`), and add `OnDestroy` (`M1`).
  - `WI-4.2` (`DONE`) — Fix `CorporateActionListComponent` & `corporate-action-effect.ts`: fix `STOCK_SPLIT` (`new:old`), `DIVIDEND` (`actionPrice`), and timeline `allotmentDate` (`C1`, `C2`); enforce `SUPER_USER` visibility/guards on inline `Edit Priority` and single-action `Apply now` (`C4`, `Q1`); add `OnDestroy` (`M1`).
  - `WI-4.3` (`DONE`) — Harden `TempTransactionsTableComponent`: add `OnDestroy` subscription cleanup (`M1`) and clear `409 Conflict` / held-trade blocker error guidance on perform & redrive (`M3`).

## WI-5 — `portfolio-stocks` Independent Alignment
- **Status:** `DONE`
- **Sub-items:**
  - `WI-5.1` (`DONE`) — Update `PortfolioStocksComponent`: clear `stockTransactions` cache & `expandedRows` on `refresh()` (`P1`), fix strict broker filter (`P2`), consume `getAllHoldingsWithMeta()` and display non-blocking warning `ui-alert` when `X-Held-Trades > 0` (`P3`, `Q3`), use typed `AssetHoldingResponse`, add inline error `ui-alert` + Retry and `OnDestroy` cleanup (`P4`).
  - `WI-5.2` (`DONE`) — Update `portfolio-stocks.component.spec.ts` covering `P1`–`P4` (cache reset on refresh, strict broker filter, `X-Held-Trades` warning, error retry, `OnDestroy`).

## WI-6 — Unit Tests & Pipeline Verification (Rule 7 Waiver)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-6.1` (`DONE`) — Add/update unit tests for `TransactionService` (held trades list/answer + `X-Held-Trades` header), `HeldTradesTableComponent`, `TempCorporateTabsComponent` (Held Trades tab + `SUPER_USER` gating), `AddCorporateActionComponent` (`C1`–`C3`), `CorporateActionListComponent` + `corporate-action-effect.spec.ts` (`C1`, `C2`, `C4`), `TempTransactionsTableComponent` (`M1`, `M3`), and `InvestmentsComponent`.
  - `WI-6.2` (`DONE`) — Run `npm run verify`, `npm run test:ci`, and `npm run build`; write `04-implementation-notes.md`.

# Phase 1 — Discovery: W-540 Master Backend Alignment (`w540-master-alignment`)

- **Feature slug:** `w540-master-alignment` (Row `#30`)
- **Backend source audited:** `this-is-thiru/wealthlens` `master` at `e514944` (compared against prior audit `c040c49`, 27 commits)
- **Frontend baseline:** `origin/development` at `7ff891a` (includes PR #55 & PR #56)

---

## 1. Summary of Backend Changes vs Current Frontend

| # | Backend Commit / Ticket | Backend Change (`master` `e514944`) | Current Frontend Gap | Action Needed |
|---|---|---|---|---|
| **1** | `W-540m` (`401b3f8`) | **Deleted** `HeldTradeController` (`/api/v1/me/portfolio/held-trades`), `TemporaryTransactionsController` (`/api/v1/me/portfolio/temporary-transactions`), `HeldTradeResponse`, `HeldTradeAnswerRequest`, `RedriveResult`. | `TransactionService` still exposes 5 dead methods (`getHeldTradesPage`, `answerHeldTrade`, `getOpenHeldTradesCount`, `getTemporaryTransactions`, `redriveTemporaryTransactions`) and `TaxFilingComponent.loadTemporary()` still calls `getTemporaryTransactions()` (404!). | Remove the 5 dead methods & deleted DTOs; migrate `TaxFilingComponent.loadTemporary()` to `PendingTradeService.listPending()` (`GET /pending-trades?status=PENDING`). |
| **2** | `W-540f` (`721fa8e`) | `PendingReasonCode` added `INSIDE_TENDER_WINDOW`, `OFFSETTING_PAIR`; `PendingTradeResolution` added `TENDER`; `PendingTradeResolutionRequest` added `Double acceptedQuantity`. | `pending-trade.model.ts` and `PendingTradesTableComponent` lack `INSIDE_TENDER_WINDOW`, `OFFSETTING_PAIR`, `TENDER`, and `acceptedQuantity` input. | Add enum values & `acceptedQuantity`, add `Tender` choice when `reasonCode === 'INSIDE_TENDER_WINDOW'`, validate `acceptedQuantity >= 0`. |
| **3** | `W-561` (`cc70f74`) | Buyback corporate action can be entered **without an `exDate`**. | `AddCorporateActionComponent` unconditionally requires `exDate` for all types (`if (!this.exDate)`). | Make `exDate` optional for `BUYBACK` (require at least `exDate` or `recordDate`), keep `exDate` required for all other types. |
| **4** | `W-540g` (`2ed1437`) | `FyersTradebook` now accepts `Product type` `Delivery` or `-` and alphanumeric order IDs (`="[A-Za-z0-9]+"`). | `upload-validation.util.ts` Fyers spec note is fine/brief; preview parser already supports `-` and `="([^"]*)"`. | Update `BROKER_FORMAT_SPECS.FYERS.note` to mention `Delivery`/`-` and alphanumeric IDs cleanly. |
| **5** | `W-540o` (`de4d729`) | `HoldingsReconciliation.AppSide` added `replayedQuantity`; `HoldingsReconciliation.Line` added `likelyCauses: List<ReconciliationCause>` (`PENDING_ROW`, `V1_OR_FLOWLESS_TRADE`, `ACTION_NOT_APPLIED`, `TRANSFER_NOT_RECORDED`, `UNEXPLAINED`). | `portfolio-analytics-api.models.ts` & `HoldingsReconciliationPanelComponent` ignore `replayedQuantity` and `likelyCauses`; also still uses a raw `<select id="recon-broker">`. | Add `replayedQuantity` & `likelyCauses` to models + UI badges/table cell; upgrade `<select id="recon-broker">` to `<ui-select>`. |
| **6** | `W-540k` (`d4d257a`) | Added `@MeApi` `TradeAmendmentController` (`POST /api/v1/me/transactions/{id}/amendments`, `GET /api/v1/me/transactions/amendments`), `@AdminApi` `TradeAmendmentAdminController` (`POST /api/v1/admin/users/{email}/transactions/{id}/amendments`), `AmendmentKind` (`VOID`, `AMEND`), `TradeAmendmentRequest`/`Response`, and `TransactionResponse.intradayProfit` / `voidedAt`. | Not yet modelled or wired anywhere in UI. | Add models + service methods (`amendTrade`, `getTradeAmendments`, `adminAmendTrade`) + clean Trade Amendments panel/actions in `TempCorporateTabsComponent` (or Transactions) and Admin Console. |
| **—** | `W-563` (`FinancesController`) | `POST /api/v1/public/finances/chits/monthly` | Separate `origin/feature/chit-fund-calculator` branch already exists. | **Out of scope** (avoid duplicating/conflicting with existing branch). |

---

## 2. Verified Backend Endpoint Contracts (`master` `e514944`)

| Method | Path | Auth | Request / Params | Response |
|---|---|---|---|---|
| `POST` | `/api/v1/me/transactions/{id}/amendments` | `@MeApi` | `{ kind: 'VOID' \| 'AMEND', reason: string, quantity?: number, price?: number, transactionDate?: 'yyyy-MM-dd' }` | `TradeAmendmentResponse` (`id`, `transactionId`, `kind`, `before`, `after`, `reason`, `at`) |
| `GET` | `/api/v1/me/transactions/amendments` | `@MeApi` | `?page=0&size=20` | `PagedModel<TradeAmendmentResponse>` |
| `POST` | `/api/v1/admin/users/{email}/transactions/{id}/amendments` | `@AdminApi` (`SUPER_USER`) | Same `TradeAmendmentRequest` | `TradeAmendmentResponse` |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Completed Phase 1 discovery comparing backend `master` (`e514944`) against `wealthlens-fe` (`7ff891a`). |

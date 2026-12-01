# Phase 1 — Discovery: Investments Tracking Components & Held Trades Alignment

> **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Frontend scope:** `portfolio-stocks`, `temp-corporate-tabs`, `temp-transactions-table`, `add-corporate-action`, `corporate-action-list`, new **Held Trades resolution UI** inside `temp-corporate-tabs`, `investments` parent page wiring, `CorporateActionService`, `TransactionService`, and related models.  
> **Base branch dependency:** Verified `origin/development` is at `eeeeb53` (includes merged PR #35 `upload-transactions-alignment`).

---

## 1. Plain-Language Feature Summary

The Investments Tracking page lets a user:
1. **Inspect Portfolio Stocks (`portfolio-stocks`):** View current aggregated holdings (`GET /api/v1/me/portfolio/stocks`), filter/search by stock/asset type/broker/side, and expand any stock to inspect its underlying transactions (`POST /api/v1/me/portfolio/transactions/search`). When open held trades exist, the backend attaches an `X-Held-Trades` response header to signal holdings may be incomplete until answered.
2. **Resolve Held Trades (`held-trades` — new tab inside `temp-corporate-tabs`):** Review trades held back during broker imports or manual/template uploads because they resemble an existing trade (`HELD`) or sit chronologically behind a held trade for the same `(stockCode, brokerName, accountHolder)` (`WAITING`). Answering a `HELD` trade (`SAME_TRADE` = drop duplicate & keep idempotency key; `DIFFERENT_TRADE` = record it) automatically releases and records `WAITING` rows behind it in execution order.
3. **Review & Redrive Temporary Transactions (`temp-transactions-table`):** View transactions held back for pending corporate actions (`GET /api/v1/me/portfolio/temporary-transactions`), apply pending quarterly corporate actions (`PUT /api/v1/me/corporate-actions/perform`), and redrive held transactions into the portfolio (`POST /api/v1/me/portfolio/temporary-transactions/redrive`).
4. **Browse & Administer Corporate Actions (`corporate-action-list` & `add-corporate-action`):** All signed-in users can browse corporate actions (`GET /api/v1/me/corporate-actions`, `GET /api/v1/me/corporate-actions/{id}`). Only **`SUPER_USER`** accounts can add (`POST`), re-prioritize (`PATCH`), delete (`DELETE`), or directly execute (`PUT /perform`) corporate actions under `/api/v1/admin/corporate-actions`.

---

## 2. Backend Endpoint Inventory (Authoritative `master`)

| Method | Path | Controller | Auth / Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/me/portfolio/stocks` | `PortfolioController.getAllStocks` | `@MeApi` | Current portfolio holdings (`List<AssetResponse>`); sets `X-Held-Trades` header when open held trades > 0 |
| `POST` | `/api/v1/me/portfolio/transactions/search?page=0&size=200` | `TransactionController` | `@MeApi` | Paginated transaction search (`{ queryFilters }`) used for per-stock drill-down |
| `GET` | `/api/v1/me/portfolio/temporary-transactions` | `TemporaryTransactionsController` | `@MeApi` | List pending temporary transactions (`List<TransactionResponse>`) |
| `POST` | `/api/v1/me/portfolio/temporary-transactions/redrive` | `TemporaryTransactionsController` | `@MeApi` | Redrive temporary transactions (`RedriveResult`; retries collisions, may return `409` or `400`) |
| `GET` | `/api/v1/me/portfolio/held-trades?page=0&size=20` | `HeldTradeController.heldTrades` | `@MeApi` | Paginated list (`PagedModel<HeldTradeResponse>`) of OPEN held trades (`HELD` & `WAITING`) in execution order |
| `POST` | `/api/v1/me/portfolio/held-trades/{id}/answers` | `HeldTradeController.answer` | `@MeApi` | Answer a `HELD` trade (`{ answer: "SAME_TRADE" \| "DIFFERENT_TRADE" }`) → `text/plain` summary |
| `GET` | `/api/v1/me/corporate-actions?page=0&size=200[&ids=...]` | `CorporateActionController` | `@MeApi` | Paginated corporate actions (`PagedModel<CorporateActionResponse>`) |
| `GET` | `/api/v1/me/corporate-actions/{id}` | `CorporateActionController` | `@MeApi` | Single corporate action details (`CorporateActionResponse`) |
| `PUT` | `/api/v1/me/corporate-actions/perform?allBrokers=false\|true` | `UserCorporateActionController` | `@MeApi` | User applies pending quarterly corporate actions (`CorporateActionPerformDto`) |
| `POST` | `/api/v1/admin/corporate-actions` | `CorporateActionAdminController` | `@AdminApi` + `SUPER_USER` | Register a new corporate action (`CorporateActionDto` → `text/plain`) |
| `PATCH` | `/api/v1/admin/corporate-actions/{id}` | `CorporateActionAdminController` | `@AdminApi` + `SUPER_USER` | Update priority (`{ priority: number }` → `text/plain`) |
| `DELETE` | `/api/v1/admin/corporate-actions/{id}` | `CorporateActionAdminController` | `@AdminApi` + `SUPER_USER` | Delete corporate action (`200 void`) |
| `PUT` | `/api/v1/admin/corporate-actions/perform` | `CorporateActionAdminController` | `@AdminApi` + `SUPER_USER` | Admin direct execute (`NAME_OR_SYMBOL_CHANGE` only; `STOCK_SPLIT` explicitly rejected with `400` directing to `/me/corporate-actions/perform`) |

---

## 3. Per-Domain Contracts, Enums & Validation Rules

### 3.1 Held Trades (`HeldTradeController`, `HeldTradeRelease`)
- **`HeldTradeResponse`:**
  | Field | Type | Notes |
  |---|---|---|
  | `id` | `string` | Held trade ID (used in `POST /held-trades/{id}/answers`) |
  | `status` | `'HELD' \| 'WAITING' \| 'SAME_TRADE'` | `GET` returns only `HELD` and `WAITING`. Only **`HELD`** rows can be answered; `WAITING` rows auto-release once the `HELD` row ahead of them is answered |
  | `source` | `'BROKER_IMPORT' \| 'BY_HAND'` | Origin of the held row |
  | `reason` | `string` | Human-readable explanation (resembled trade details or V2 refusal reason) |
  | `resemblesId` | `string \| null` | Existing transaction ID it resembles (when applicable) |
  | `fileName` | `string \| null` | Source file name |
  | `fileRow` | `number \| null` | 1-based row number in source file |
  | `stockCode`, `stockName` | `string` | Instrument identifiers |
  | `brokerName` | `'ZERODHA' \| 'UPSTOX' \| 'FYERS'` | Broker |
  | `accountHolder` | `string` | Account holder |
  | `transactionType` | `'BUY' \| 'SELL'` | Trade side |
  | `transactionDate` | `string` (`yyyy-MM-dd`) | Trade date |
  | `quantity`, `price` | `number` | Quantity & unit price |
- **`HeldTradeAnswerRequest`:** `{ answer: 'SAME_TRADE' | 'DIFFERENT_TRADE' }` (`@NotNull`).
- **Response (`200 text/plain`):** e.g. `"<description> dropped as a trade already recorded; <n> waiting rows recorded"` or `"<description> recorded; <n> waiting rows recorded[; <next held msg>]"`.
- **Errors:** `400` if row is not answerable (`WAITING`) or V2 refuses recording (`DIFFERENT_TRADE` stays `HELD` on refusal); `404` if not found; `409` on concurrent trade collision; `401`/`403`/`5xx` RFC 9457 `ProblemDetail`.

### 3.2 Corporate Actions (`CorporateActionDto`, `CorporateActionResponse`, `SplitRatio`)
- **`CorporateActionType`:** `DIVIDEND`, `BONUS`, `STOCK_SPLIT`, `BUYBACK`, `RIGHTS_ISSUANCE`, `DEMERGER`, `NAME_OR_SYMBOL_CHANGE`.
- **Filterable (hold trades until performed):** `BONUS`, `STOCK_SPLIT`, `DEMERGER`.
- **`AssetType`:** `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE`, `LAND_OR_BUILDING` (**no `OTHER`**).
- **Strict JSON fields (`fail-on-unknown-properties: true`):**
  - `id`, `stockCode` (required, no leading/trailing spaces), `stockName`, `toStockCode` (no leading/trailing spaces), `toStockName`, `type` (`@NotNull`), `assetType` (default `EQUITY`), `description`, `actionPrice` (`string` — used for dividend/buyback/rights price), `ratio` (`string`), `priority` (`int`), `demergerDetail`, `exDate` (`yyyy-MM-dd`, required), `recordDate` (`yyyy-MM-dd`, required), **`allotmentDate`** (`yyyy-MM-dd`, **required to perform `BONUS`** per Indian Income-tax Act holding-period rule).
  - **DO NOT SEND:** `date` and `dividendAmount` do **not exist** on backend `CorporateActionDto` → rejected with `400`!
- **Ratio validation rules (backend `SplitRatio` & `CorporateActionService`):**
  - **`STOCK_SPLIT`:** **`new:old`** (whole numbers `[1-9][0-9]{0,8}:[1-9][0-9]{0,8}`, e.g. `2:1` doubles shares and halves price; `10:1` turns 1 share into 10 shares).
  - **`BONUS`:** **`new:held`** (whole numbers above 0, e.g. `1:1` = 1 bonus per 1 held).
  - **`DEMERGER`:** `demergerRatio` = **`new:held`** whole numbers above 0 (e.g. `1:10`); `demergerPriceRatio` = percentages summing to **100** (main first, e.g. `86.49:13.51`); exactly 1 demerged stock currently supported (`demergerStocks.size() == 1`).
- **Batch Perform (`PUT /api/v1/me/corporate-actions/perform?allBrokers=true|false`):**
  - `CorporateActionPerformDto`: `{ month: 'JANUARY'|'APRIL'|'JULY'|'OCTOBER', year: number, brokerName?: BrokerName }`.
  - Blocks (`400`) if open held trades exist for the affected stock & broker (`heldTradeService.requireNoneOpenFor`).

### 3.3 Temporary Transactions & Portfolio Stocks
- **`GET /api/v1/me/portfolio/temporary-transactions`:** `TransactionResponse[]` (carries `transactionId`, `status: 'TEMPORARY' | 'PROCESSED'`, `charges: ChargeNote | null`).
- **`POST /api/v1/me/portfolio/temporary-transactions/redrive`:** `RedriveResult` (`{ succeeded: string[], failed: Record<string, string>, stillFiltered: string[], filteredOut: string[], message: string }`). Retries collisions (`409` if exhausted).
- **`GET /api/v1/me/portfolio/stocks`:** `AssetResponse[]` + optional **`X-Held-Trades`** response header.

---

## 4. Lifecycle Flow (Mermaid)

```mermaid
flowchart TD
    Upload["Upload / Broker Import"] -->|Ambiguous row| HT["Held Trades Tab (HELD / WAITING)"]
    Upload -->|Pending CA| Temp["Temporary Tab (TEMPORARY)"]

    HT -->|"POST /held-trades/{id}/answers (SAME_TRADE | DIFFERENT_TRADE)"| Rel["HeldTradeRelease: drop or record + auto-release WAITING rows"]
    Rel --> RefreshAll["Refresh Held Trades, Temporary, Portfolio Stocks & Upload Blockers"]

    Temp -->|"PUT /me/corporate-actions/perform"| Perf["Apply quarterly BONUS / SPLIT / DEMERGER"]
    Perf -->|"POST /temporary-transactions/redrive"| Redrive["Move cleared rows to Portfolio"]
    Redrive --> RefreshAll

    Admin["SUPER_USER"] -->|"POST/PATCH/DELETE/PUT /admin/corporate-actions"| CA["Corporate Actions Registry"]
```

---

## 5. Backend vs Frontend Audit Findings

### Critical Breaking Bugs (`C1`–`C5`)
| ID | Severity | Component / File | Finding |
|---|---|---|---|
| **C1** | 🔴 Critical | `add-corporate-action.component.ts`, `corporate-action.model.ts`, `corporate-action-list.component.ts`, `corporate-action-effect.ts` | **Unknown JSON fields (`400`) & missing `allotmentDate`:** Form sends `date` (backend expects `allotmentDate`, required for `BONUS`) and `dividendAmount` (backend uses `actionPrice: string`); offers `assetType: 'OTHER'` (invalid backend enum); timeline & effect preview read `action.date` / `action.dividendAmount` instead of `action.allotmentDate` / `action.actionPrice`. |
| **C2** | 🔴 Critical | `add-corporate-action.component.ts:105-108`, `corporate-action-effect.ts:60-70` | **Inverted `STOCK_SPLIT` ratio (`old:new` vs backend `new:old`):** Both the form helper text and effect preview treat split ratio as `old:new` (`1:10` = 10x shares), whereas backend `SplitRatio.java` strictly uses `new:old` (`10:1` = 10x shares, whole numbers only). |
| **C3** | 🟠 High | `add-corporate-action.component.ts:219-221,329-336` | **Incomplete corporate-action validation:** Allows decimals in `BONUS`/`STOCK_SPLIT`/`DEMERGER` share ratios (backend rejects non-whole numbers), does not enforce `demergerPriceRatio` summing to `100`, and does not require `allotmentDate` for `BONUS`. |
| **C4** | 🟠 High | `temp-corporate-tabs.component.ts`, `corporate-action-list.component.ts`, `add-corporate-action.component.ts` | **Missing `SUPER_USER` guards on Admin endpoints (`403`):** Only `deleteAction` checks `isSuperUserRole()`. Regular users still see the **Add Action** tab (`POST /admin/...`), inline **Edit Priority** (`PATCH /admin/...`), and **Apply now** single execution (`PUT /admin/.../perform`), all of which fail with `403`. |
| **C5** | 🟠 High | `temp-corporate-tabs`, `investments.component.ts` | **No Held Trades resolution UI & missing blocker refresh:** No UI exists to view/answer `HELD`/`WAITING` trades (`GET /held-trades`, `POST /held-trades/{id}/answers`), and `investments.component.ts` reads `localStorage.getItem('userEmail')` directly instead of `AuthService.getUserEmail()` and does not refresh `UploadTransactionsComponent` blockers when temp/held trades are resolved. |

### `portfolio-stocks` Independent Findings (`P1`–`P4`)
| ID | Severity | Location | Finding |
|---|---|---|---|
| **P1** | 🟠 High | `portfolio-stocks.component.ts:124-126,233` | **Stale transaction drill-down cache on refresh:** `refresh()` reloads holdings but never clears `stockTransactions` or `expandedRows`, so expanded rows keep showing old trades after uploads/redrives/corporate actions. |
| **P2** | 🟡 Medium | `portfolio-stocks.component.ts:139-145` | **Broker filter bug:** `if (this.filterBroker && h.brokerName && h.brokerName !== this.filterBroker)` lets rows with empty `brokerName` pass through even when a specific broker is selected. |
| **P3** | 🟡 Medium | `portfolio-stocks.component.ts` & `transaction.service.ts:481-487` | **Missing `X-Held-Trades` header awareness:** `getAllHoldings()` discards HTTP headers, ignoring backend's `X-Held-Trades` header warning that holdings are incomplete while held trades remain open. |
| **P4** | 🟡 Medium | `portfolio-stocks.component.ts` | **Missing inline error state, `OnDestroy` cleanup, and typed `AssetResponse`:** Uses `any`, leaves subscriptions uncleaned on destroy, and shows only a transient toast on load failure (no inline `ui-alert` + retry). |

### Medium Cross-Cutting Gaps (`M1`–`M3`)
| ID | Severity | Location | Finding |
|---|---|---|---|
| **M1** | 🟡 Medium | `temp-transactions-table`, `add-corporate-action`, `corporate-action-list`, `temp-corporate-tabs` | Missing `OnDestroy` subscription cleanup across all components (potential leaks on navigation). |
| **M2** | 🟡 Medium | `temp-corporate-tabs.component.html:7`, `investments.component.html:7,18` | Hard-coded hex colours (`#EAB308`, `#0F0F0F`, `#121212`) instead of design-system tokens. |
| **M3** | 🟡 Medium | `temp-transactions-table.component.ts` | `redriveTransactions()` does not surface a dedicated `409 Conflict` collision retry message or held-trade blocker context clearly. |

---

## 6. Open Questions & Recommendations for Thiru (before Phase 2)

| ID | Question | Recommendation |
|---|---|---|
| **Q1** | **Admin-only Corporate Action controls (`C4`):** For non-`SUPER_USER` users, should we **hide** the **Add Action** tab, inline priority edit button, and admin single-action execute button (matching `deleteAction`), or show them disabled with a tooltip? | **Hide Admin-only actions (`Add Action` tab, edit priority, delete, single-action admin execute) for non-`SUPER_USER` users** so regular users only see actions they are authorized to use (zero confusing `403` dead ends). |
| **Q2** | **Held Trades default tab & pagination (`C5`):** Inside `temp-corporate-tabs`, should **Held Trades** appear as a dedicated tab with a live badge count (`Temporary` · `Held Trades` · `All Actions` · `[Add Action if SUPER_USER]`), paginated via `page`/`size` (e.g. `20` per page)? | **Yes — dedicated `Held Trades` tab with live open count badge and server pagination (`size=20`)**, with clear visual distinction between answerable `HELD` rows (`Same Trade` / `Different Trade` buttons + confirmation) and read-only `WAITING` rows. |
| **Q3** | **Portfolio Stocks `X-Held-Trades` banner (`P3`):** When `GET /api/v1/me/portfolio/stocks` returns `X-Held-Trades > 0`, should `portfolio-stocks` display a concise `ui-alert` (`tone="warning"`) informing the user that holdings exclude open held trades? | **Yes — show a non-blocking warning `ui-alert`** in `portfolio-stocks` when `X-Held-Trades > 0`. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 1 Discovery audit of `this-is-thiru/wealthlens` (`master`) against all 5 pending `investments-tracking` components, Held Trades, `CorporateActionService`, and `TransactionService`. |

# Phase 1 — Discovery: Upload Transactions UI & Backend Alignment

> **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Frontend target scope:** `src/app/features/investments-tracking/components/upload-transactions/`, `src/app/core/services/transaction.service.ts`, `src/app/shared/models/asset-request.model.ts`  
> **PR #34 dependency check (verified via GitHub API):** `feature/auth-ui-hardening` (PR #34) is **`state=closed` / `merged=True`** into `development` at commit `fc54dbd`. Ready to branch `feature/upload-transactions-alignment` from `origin/development` (`fc54dbd`) at Phase 4.

---

## 1. Plain-Language Feature Summary

### What it does
Allows an authenticated WealthLens user to record stock/mutual-fund/bond/FD/insurance investment transactions into their portfolio in bulk (by uploading an Excel `.xlsx` workbook matching the WealthLens template) or individually (manual transaction API), and download the official Excel upload template.

### Business rules
1. **Excel-only template upload:** Bulk template uploads accept `.xlsx` files only (Apache POI `XSSFWorkbook`, max `21 MB` per file / `22 MB` per request) and require a `quarter` query parameter (`Q1`, `Q2`, `Q3`, or `Q4`).
2. **Pre-upload blockers (server-enforced):**
   - If the user has **pending temporary transactions** (held back for an unapplied corporate action), new uploads are rejected (`400`) until those are resolved/redriven.
   - If the user has **open held trades** (ambiguous trades waiting for user answers at `/api/v1/me/portfolio/held-trades`), new uploads are rejected (`400`) until answered.
3. **Blank rows & strict headers:** The backend Excel parser automatically skips completely empty/formatted blank rows (`AssetRequestParserImpl.hasAnyValue(row)`), and rejects any cell that has a value under a column with no header.
4. **Idempotency & deduplication:**
   - **Bulk uploads:** Each row receives a deterministic key (`upload-trade:<fingerprint>:<occurrence>`). Two identical rows in the *same* file are treated as two separate trades (occurrence `1` and `2`); re-uploading the same or overlapping file deduplicates already-recorded rows and reports them as `repeated`.
   - **Manual transactions (`/transaction` & `/transaction/v2`):** Optional client `idempotencyKey` (exact match, no expiry window). When omitted, the backend derives a fingerprint with a `60s` deduplication window (`app.portfolio.idempotency.window-seconds: 60`).
5. **Corporate actions & held trades during upload:**
   - Rows affected by an unapplied corporate action are held in Temporary Transactions (`; held back for a corporate action: [<ids>]`).
   - Rows needing user clarification (e.g., ambiguous broker/symbol resolution) are held as Held Trades (`, <n> held for your answer at GET /api/v1/me/portfolio/held-trades`).
6. **Concurrency collision handling:** Optimistic-lock / deadlock collisions retry up to 5 times server-side; if still colliding, the backend returns `409 Conflict` asking the client to retry.
7. **Broker-trade exclusion:** `AssetType.LAND_OR_BUILDING` is explicitly refused on broker trade/upload paths (`NOT_A_BROKER_TRADE`).
8. **Guest / Demo mode (frontend-only):** Read-only guest (`demo@wealthlens.com`) cannot upload or add transactions (`403` client guard).

### Who can use it
- **Template download & field list:** Public (`@PublicApi` — no auth required).
- **Bulk upload, manual transaction, broker tradebook import, held trades:** Authenticated users (`@MeApi` — valid JWT required; scoped to the caller's email from JWT).

### Typical scenarios
1. User downloads the official Excel template (`GET /api/v1/public/templates`), fills in trades for a quarter, selects `Q1`–`Q4`, previews/validates rows locally, and uploads.
2. User re-uploads a corrected or overlapping quarterly file — previously recorded rows are safely skipped (`repeated`) and only new rows are recorded.
3. User uploads a file while pending temporary transactions or open held trades exist — server returns `400` explaining the blocker.
4. User's upload records some rows and holds others for corporate actions or held-trade answers — UI surfaces a clear warning with next steps.

---

## 2. Backend Endpoint Inventory

*(All paths resolved via `ApiZones.java`: `/api/v1/{public|me|admin}/{module}`.)*

| Method | Path | Controller | Auth / Role | Purpose | Currently Used by UI? |
|---|---|---|---|---|---|
| `GET` | `/api/v1/public/templates` | `HelperController.getTemplate` | Public (`@PublicApi`) | Download Excel template (`transactions-template.xlsx`) | ❌ **BROKEN** — UI calls `/api/v1/me/templates/excel` (`404`) |
| `GET` | `/api/v1/public/templates/fields` | `HelperController.getTemplateFields` | Public (`@PublicApi`) | JSON `string[]` of canonical Excel header names (`ExcelHeaders.getTransactionHeaders()`) | ❌ Not used (UI hardcodes header list) |
| `POST` | `/api/v1/me/portfolio/transactions/uploads?quarter=Q1\|Q2\|Q3\|Q4` | `PortfolioController.uploadTransactions` | Authenticated (`@MeApi`) | Bulk upload `.xlsx` transactions for a quarter | ✅ Yes (`TransactionService.uploadTransactions`) |
| `POST` | `/api/v1/me/portfolio/transaction` | `PortfolioController.addTransaction` | Authenticated (`@MeApi`) | Add single transaction (V1 — caller-supplied charges) | ❌ Not used (service uses V2) |
| `POST` | `/api/v1/me/portfolio/transaction/v2` | `PortfolioController.addTransactionV2` | Authenticated (`@MeApi`) | Add single transaction (V2 — authoritative server-side broker charge calculation) | ⚠️ In `TransactionService.addTransaction`, 0 UI callers |
| `GET` | `/api/v1/me/portfolio/temporary-transactions` | `PortfolioController.getTemporaryTransactions` | Authenticated (`@MeApi`) | Check pending temporary transactions blocking upload | ✅ Yes (`UploadTransactionsComponent.ngOnInit`) |
| `POST` | `/api/v1/me/portfolio/transactions/broker-imports` | `BrokerImportController.importTradebook` | Authenticated (`@MeApi`) | Direct import of raw broker tradebook (CSV/XLSX) for `ZERODHA`, `UPSTOX`, `FYERS` as V2 trades | ❌ Not in UI (**New backend capability**) |
| `PUT` | `/api/v1/me/portfolio/broker-import-starts` | `BrokerImportController.setImportStart` | Authenticated (`@MeApi`) | Set/update per-broker tradebook import start configuration | ❌ Not in UI (**New backend capability**) |
| `GET` | `/api/v1/me/portfolio/held-trades` | `HeldTradeController.listHeldTrades` | Authenticated (`@MeApi`) | Paginated list (`PagedModel<HeldTradeResponse>`) of open held trades blocking uploads | ❌ Not in UI (**New backend capability**) |
| `POST` | `/api/v1/me/portfolio/held-trades/{id}/answers` | `HeldTradeController.answerHeldTrade` | Authenticated (`@MeApi`) | Submit user answer to resolve a held trade | ❌ Not in UI (**New backend capability**) |

---

## 3. Per-Endpoint Contracts, Enums & Errors

### 3.1 `GET /api/v1/public/templates`
- **Request:** No query params or body.
- **Response:** `200 OK`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="transactions-template.xlsx"`.
- **Errors:** `500` RFC 9457 `ProblemDetail` if workbook generation fails.

### 3.2 `GET /api/v1/public/templates/fields`
- **Request:** No query params or body.
- **Response:** `200 OK`, `application/json`, `string[]` (ordered list of canonical column headers from `ExcelHeaders.getTransactionHeaders()`).

### 3.3 `POST /api/v1/me/portfolio/transactions/uploads`
- **Query Params:**
  | Param | Type | Required | Allowed Values |
  |---|---|---|---|
  | `quarter` | `string` | Yes | `Q1`, `Q2`, `Q3`, `Q4` |
- **Body (`multipart/form-data`):**
  | Field | Type | Required | Constraints |
  |---|---|---|---|
  | `file` | `MultipartFile` | Yes | `.xlsx` (OOXML, Apache POI `XSSFWorkbook`), max file size `21 MB`, max request size `22 MB` |
- **Response (`200 OK`, `text/plain`):**
  ```text
  From <filename>, quarter <Q>: <recorded> recorded, <repeated> already recorded by an earlier upload[, <held> held for your answer at GET /api/v1/me/portfolio/held-trades][; held back for a corporate action: [<ids>]]
  ```
- **Errors (RFC 9457 `ProblemDetail` — `{ type, title, status, detail, instance }`):**
  | Status | Condition / Meaning |
  |---|---|
  | `400` | Invalid/missing `quarter`; corrupt/non-`.xlsx` file; cell in headerless column (`"Row X has a value in column Y, which has no header"`); invalid enum / date / negative price / non-positive quantity / `LAND_OR_BUILDING` / future `transactionDate` / whitespace in `stockCode`; pending temporary transactions exist; open held trades exist (`heldTradeService.requireNoneOpen`). |
  | `401` | Missing/expired/invalid JWT. |
  | `403` | Authenticated user lacks permission. |
  | `404` | Portfolio not found for user. |
  | `409` | `TradeCollisionException`: `"Another trade was being recorded at the same moment; this one was not recorded — send it again"`. |
  | `413` | File exceeds `21 MB` (`max-file-size`) or request exceeds `22 MB`. |
  | `415` | Unsupported media type. |
  | `429` | Rate limit exceeded (includes `Retry-After` / `detail`). |
  | `500` | Unexpected server error; `ProblemDetail.detail` includes `"Quote X-Request-Id <uuid>"` for support correlation. |

### 3.4 `POST /api/v1/me/portfolio/transaction` (V1) & `POST /api/v1/me/portfolio/transaction/v2` (V2)
- **Request (`application/json`, Jackson `fail-on-unknown-properties: true`):** `AssetRequest`
  | Field | Type | Required | Validation / Notes |
  |---|---|---|---|
  | `idempotencyKey` | `string` | No | Optional client key; exact match deduplication (no time window). If omitted, backend uses derived fingerprint with `60s` window. |
  | `email` | `string` | No | Optional; if non-blank, must match JWT caller email. |
  | `stockCode` | `string` | Yes | Must not have leading or trailing whitespace. |
  | `stockName` | `string` | No | Optional display name. |
  | `exchangeName` | `string` | No | e.g., `NSE`, `BSE`. |
  | `brokerName` | `BrokerName` | Yes | `UPSTOX`, `FYERS`, `ZERODHA`. |
  | `assetType` | `AssetType` | Yes | `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE` (`LAND_OR_BUILDING` refused on broker trade paths). |
  | `price` | `number` | Yes | `>= 0` (`0` allowed for free allotments/bonuses). |
  | `quantity` | `number` | Yes | `> 0`. |
  | `transactionType` | `TransactionType` | Yes | `BUY`, `SELL`. |
  | `accountType` | `AccountType` | No | `SELF`, `OUTSOURCED` (default `SELF`). |
  | `accountHolder` | `string` | No | Holder name. |
  | `orderId` | `string` | No | Broker order ID. |
  | `segment` | `TradeSegment` | No | `DELIVERY`, `INTRADAY`, `FUTURES`, `OPTIONS`, `NA` (default `DELIVERY`). |
  | `brokerCharges` | `number` | No | Used in V1; V2 computes authoritative broker charges server-side. |
  | `miscCharges` | `number` | No | Optional miscellaneous charges. |
  | `comment` | `string` | No | Optional user note. |
  | `maturityDate` | `string` (`yyyy-MM-dd`) | No | Applicable to bonds/FDs. |
  | `transactionDate` | `string` (`yyyy-MM-dd`) | Yes | Cannot be in the future. |
  | `orderTimeQuantities` | `OrderTimeQuantity[]` | No | `[{ orderExecutionTime?: string, quantity: number }]`. |
  | `timezoneId` | `string` | No | IANA zone ID (default `Asia/Kolkata` / IST). |
  - **DO NOT SEND in JSON:** `tempTransactionId` and `orderExecutionDateTime` are `@JsonIgnore` on backend; `orderExecutionTimestamp` does **not exist** on backend. Sending any of these fails with `400` under `fail-on-unknown-properties: true`.
- **Response (`200 OK`, `text/plain`):** Confirmation string.
- **Errors:** Same RFC 9457 `ProblemDetail` set (`400`, `401`, `403`, `409`, `429`, `500`).

### 3.5 Backend Enums (Authoritative)
| Enum | Values |
|---|---|
| `BrokerName` | `UPSTOX`, `FYERS`, `ZERODHA` |
| `AssetType` | `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE`, `LAND_OR_BUILDING` *(refused on broker trade/upload)* |
| `TransactionType` | `BUY`, `SELL` |
| `TradeSegment` | `DELIVERY`, `INTRADAY`, `FUTURES`, `OPTIONS`, `NA` |
| `AccountType` | `SELF`, `OUTSOURCED` |
| `UploadQuarter` | `Q1`, `Q2`, `Q3`, `Q4` |

### 3.6 Broker Tradebook Direct Import & Held Trades Contracts (Authoritative)

#### `POST /api/v1/me/portfolio/transactions/broker-imports` (`BrokerImportController.importTrades`, `@MeApi`)
Imports raw, unmodified broker tradebook exports directly through **V2** (`addImportedTradeV2`, server-side authoritative broker charge calculation), **beside** the Excel template upload at `/transactions/uploads`.
- **Body (`multipart/form-data`):**
  | Field | Type | Required | Constraints / Notes |
  |---|---|---|---|
  | `file` | `MultipartFile` | Yes | **Zerodha:** `.xlsx` (equity or MF tradebook) · **Upstox:** `.xlsx` (equity 2022–23 or MF 2023–24 / 2025–26 layouts) · **Fyers:** `.csv` (UTF-8, 11-column header; currently `SELL` rows only). Max file size `21 MB` (frontend aligned to `20 MB`). |
  | `brokerName` | `BrokerName` | Yes | `ZERODHA`, `UPSTOX`, `FYERS` |
  | `accountHolder` | `string` | Yes | Non-blank holder name (broker files do not carry holder) |
  | `accountType` | `AccountType` | Yes | `SELF`, `OUTSOURCED` |
  | `exchangeName` | `string` | Conditional | **Required for `FYERS` only** (`NSE` or `BSE`, because Fyers CSV omits exchange); **refused (`400`)** for `ZERODHA` and `UPSTOX` (their files carry exchange per row). |
- **Pre-import checks (server-enforced, all-or-nothing before recording):**
  1. Valid broker file layout & cell formats.
  2. **Import Start Date prerequisite:** `BrokerImportStartService.startOf(email, brokerName, accountHolder)` must exist (`PUT /api/v1/me/portfolio/broker-import-starts`); any trade dated before `startsOn` rejects the whole file (`400`).
  3. **Instrument Alias Registry:** Every ISIN / Scrip Code / Symbol must be registered at `/api/v1/admin/portfolio/instrument-aliases`; missing aliases reject the file (`400`) naming the row and unregistered instrument.
  4. **No performed corporate action after trade date:** Refuses the file (`400`) if a corporate action with a later record date was already performed.
  5. **No pending temporary transactions** and **no open held trades** (`heldTradeService.requireNoneOpen`).
- **Response (`200 OK`, `text/plain`):**
  ```text
  From <filename>: <recorded> recorded, <repeated> already recorded by an earlier import or upload[, <held> held for your answer at GET /api/v1/me/portfolio/held-trades]
  ```
- **Partial-stop behaviour on V2 refusal:** If a later row fails V2 business rules (e.g., selling more units than held), the backend stops at that row and returns `400` stating how many rows were already recorded/repeated; re-sending after fixing skips already-recorded rows via per-row idempotency (`import-trade:<fingerprint>:<occurrence>`).

#### `PUT /api/v1/me/portfolio/broker-import-starts` (`BrokerImportController.setStart`, `@MeApi`)
Sets the one-time import start date for a `(brokerName, accountHolder)` pair so older hand-entered trades cannot be re-imported.
- **Request (`application/json`):** `BrokerImportStartRequest`
  | Field | Type | Required | Format / Constraints |
  |---|---|---|---|
  | `brokerName` | `BrokerName` | Yes | `ZERODHA`, `UPSTOX`, `FYERS` |
  | `accountHolder` | `string` | Yes | Non-blank |
  | `startsOn` | `string` | Yes | `yyyy-MM-dd` (`LocalDate`) |
- **Response (`200 OK`, `text/plain`):** `"Imports from <broker> for <holder> start on <yyyy-MM-dd>"` (idempotent if called again with the exact same date).
- **Errors:** `400 Bad Request` if already set to a *different* date (`"Imports from <broker> for <holder> already start on <startsOn>; a different date is a correction, not a change made here"`).
- **Backend note:** There is **no `GET /api/v1/me/portfolio/broker-import-starts`** endpoint; start dates are set-once and cannot be queried or mutated to another date via API.

#### `GET /api/v1/me/portfolio/held-trades` (`HeldTradeController.heldTrades`, `@MeApi`)
- **Query Params:** Standard Spring `Pageable` (`page`, `size`). Returns only **OPEN** held trades (`HELD` and `WAITING`), sorted in execution order.
- **Response (`200 OK`, `application/json`):** `PagedModel<HeldTradeResponse>` (`{ content: HeldTradeResponse[], page: { size, number, totalElements, totalPages } }`).
- **Pre-upload check usage:** Calling `?page=0&size=1` yields `page.totalElements` = exact open held-trade count checked by `heldTradeService.requireNoneOpen(...)`.
- **Companion endpoint (deferred to dedicated feature per D2):** `POST /api/v1/me/portfolio/held-trades/{id}/answers`.

### 3.7 Complementary Import Modes Comparison
| Dimension | Excel Template Upload (`/transactions/uploads`) | Broker Tradebook Import (`/transactions/broker-imports`) |
|---|---|---|
| **Purpose** | Manually prepared WealthLens template `.xlsx` (all asset types, segments, custom charges, maturity dates, comments) | Raw, unmodified exports from Zerodha, Upstox, or Fyers processed directly via V2 |
| **File format** | `.xlsx` only | Zerodha `.xlsx`, Upstox `.xlsx`, Fyers `.csv` (`SELL` rows only) |
| **Inputs** | `quarter` (`Q1`–`Q4`), `file` | `brokerName`, `accountHolder`, `accountType`, `exchangeName` (Fyers only), `file` |
| **Prerequisite** | None | `PUT /api/v1/me/portfolio/broker-import-starts` (set once per broker + holder) |
| **Blockers** | Pending temporary transactions, open held trades | Pending temporary transactions, open held trades, unregistered alias, performed corporate action after trade date |
| **Idempotency** | `upload-trade:<fingerprint>:<occurrence>` | `import-trade:<fingerprint>:<occurrence>` |

---

## 4. Upload Lifecycle & Blocker Flow

```mermaid
flowchart TD
    A[User opens Upload Transactions] --> B{Pre-checks}
    B --> B1[GET temporary-transactions]
    B --> B2[GET held-trades - currently missing in UI]
    B1 --> C{Pending temp rows or open held trades?}
    B2 --> C
    C -- Yes --> D[Block upload & show guidance]
    C -- No --> E[Select quarter Q1-Q4 + .xlsx file]
    E --> F[Client SheetJS parse & pre-validation]
    F -- Errors found --> G[Show row/column issues; block upload]
    F -- Valid --> H[POST /api/v1/me/portfolio/transactions/uploads?quarter=Q]
    H --> I{HTTP Response}
    I -- 200 OK --> J{Parse text/plain summary}
    J -- All recorded / repeated --> K[Success banner]
    J -- Held for corporate action --> L[Warn banner: Temporary tab -> redrive]
    J -- Held for user answer --> M[Warn banner: Held Trades -> answer]
    I -- 409 Conflict --> N[Warn/Error: Collision, retry upload]
    I -- 400/401/403/404/413/415/429/500 --> O[RFC 9457 ProblemDetail error banner]
```

---

## 5. Backend vs Frontend Audit Findings

### Critical Breaking Bugs (`B1`–`B5`)
| ID | Severity | Location | Finding |
|---|---|---|---|
| **B1** | 🔴 Critical | `transaction.service.ts:424-427` | **Template download is 100% broken (`404`).** Calls `GET /api/v1/me/templates/excel`, but backend `HelperController` serves it at `GET /api/v1/public/templates` (`@PublicApi`, no `/excel`). |
| **B2** | 🔴 Critical | `asset-request.model.ts:18-42` | **Model mismatch breaks strict JSON deserialization (`fail-on-unknown-properties: true`).** Includes `@JsonIgnore` `tempTransactionId` and non-existent `orderExecutionTimestamp`; types `segment` as `'DELIVERY' \| 'INTRADAY' \| 'F_AND_O'` instead of backend `TradeSegment` (`'DELIVERY' \| 'INTRADAY' \| 'FUTURES' \| 'OPTIONS' \| 'NA'`). |
| **B3** | 🟠 High | `upload-transactions.component.html:164-170` | **Outdated/misleading blank-row warning.** Warns users that empty rows in the used range will fail with `"No enum constant ... BrokerName"`, but backend `AssetRequestParserImpl` (`W-276 C2a`) already skips blank rows via `hasAnyValue(row)`. |
| **B4** | 🟠 High | `upload-transactions.component.ts` (`parseSheet`) | **Incomplete client pre-upload validation.** Does not validate optional `SEGMENT` (`DELIVERY/INTRADAY/FUTURES/OPTIONS/NA`), `ACCOUNT TYPE` (`SELF/OUTSOURCED`), `ASSET TYPE === LAND_OR_BUILDING` refusal, `quantity <= 0`, `price < 0`, future `transactionDate`, leading/trailing whitespace on `STOCK CODE`, or values in headerless columns. |
| **B5** | 🟠 High | `transaction.service.ts:205-260` | **`interpretUploadResponse()` mishandles held trades.** Backend responses containing `", <n> held for your answer at GET /api/v1/me/portfolio/held-trades"` fall through to green `success` instead of `warn` with held-trade count/guidance. Component also does not pre-check open held trades (`GET /api/v1/me/portfolio/held-trades`) that cause server `400` upload blocks. |

### Medium Gaps & UI Defects (`G1`–`G7`)
| ID | Severity | Location | Finding |
|---|---|---|---|
| **G1** | 🟡 Medium | `upload-transactions.component.ts` & `transaction.service.ts:308-313` | **File size limit mismatch:** Frontend hard-caps at **10 MB**, whereas backend `application.yaml` allows **21 MB** (`max-file-size: 21MB`). |
| **G2** | 🟡 Medium | `transaction.service.ts:356-420` | **Missing `409 Conflict` handling:** `classifyUploadError()` has no `case 409:` for `TradeCollisionException`; falls through to generic `'unknown'`. |
| **G3** | 🟡 Medium | `upload-transactions.component.ts` (`ngOnDestroy`) | **Subscription & timer leak:** `ngOnDestroy()` is empty — does not unsubscribe active upload/template/temp-check subscriptions or clear the `1500ms` progress-reset `setTimeout`. |
| **G4** | 🟡 Medium | `upload-transactions.component.ts` (`handleDownloadTemplate`) | **Template download UX:** Hardcodes filename `template.xlsx` (ignoring `Content-Disposition` / `transactions-template.xlsx`), has no loading state, and no disabled guard against double-click. |
| **G5** | 🟡 Medium | `transaction.service.ts:127-150` | **`addTransaction()` contract hygiene:** Takes unused `email` param (only used for guest check), has 0 UI callers, and does not provide an optional `idempotencyKey` helper or document V1 vs V2 semantics cleanly. |
| **G6** | 🟡 Medium | `upload-transactions.component.ts` (`parseSheet`) | **`STOCK CODE` hidden in preview:** Excluded via `excludedColumns` despite being a required identifier subject to backend whitespace validation. |
| **G7** | 🟡 Medium | `transaction.service.ts:407-414` | **5xx support ID stripped:** `classifyUploadError()` discards `ProblemDetail.detail` on `status >= 500`, hiding backend's `"Quote X-Request-Id <uuid>"` support correlation message. |

### Unsupported / New Backend Capabilities Not Yet in UI (`N1`–`N3`)
| ID | Backend Capability | Status |
|---|---|---|
| **N1** | **Broker Tradebook Direct Import** (`POST /api/v1/me/portfolio/transactions/broker-imports` + `PUT /api/v1/me/portfolio/broker-import-starts`) — supports raw Zerodha, Upstox, Fyers CSV/XLSX tradebooks directly. | Supported on backend; **not yet in UI**. |
| **N2** | **Held Trades List & Resolution** (`GET /api/v1/me/portfolio/held-trades` + `POST /api/v1/me/portfolio/held-trades/{id}/answers`). | Supported on backend; **not yet in UI**. |
| **N3** | **Dynamic Template Headers** (`GET /api/v1/public/templates/fields`). | Supported on backend; UI currently hardcodes headers. |

---

## 6. Gaps, Risks & Decisions Needed

### Decisions Resolved by Thiru (Approved for Phase 2)
| ID | Decision | Final Resolution |
|---|---|---|
| **D1** | **Broker Tradebook Direct Import (`N1`)** | **INCLUDE** alongside Excel Template Upload as a second independent mode (`ZERODHA` `.xlsx`, `UPSTOX` `.xlsx`, `FYERS` `.csv` + `NSE`/`BSE` exchange + import start date prerequisite). |
| **D2** | **Held Trades (`N2`)** | **PRE-UPLOAD CHECK + WARNING ONLY** (`GET .../held-trades?page=0&size=1` + warning banner/counts). Full Held Trades answer UI deferred to a separate feature. |
| **D3** | **Max file size (`G1`)** | **20 MB** consistently across both import modes (below backend's `21 MB` limit). |
| **D4** | **`STOCK CODE` in preview (`G6`)** | **SHOW IT** in the Excel Template Upload preview table. |

### Open Risks / Dependencies
- **PR #34 merge gate (RESOLVED):** Verified merged into `development` (`fc54dbd`). Phase 4 will branch `feature/upload-transactions-alignment` directly from `origin/development` (`fc54dbd`).
- **CSV compatibility note:** Backend `POST /api/v1/me/portfolio/transactions/uploads` strictly requires `.xlsx` (Apache POI `XSSFWorkbook`). CSV is **only** supported via `BrokerImportController` (`/broker-imports`) for **Fyers** tradebooks (currently `SELL` rows only) — never add a frontend CSV workaround for `/transactions/uploads`.
- **Import Start Date immutability:** Backend `PUT /api/v1/me/portfolio/broker-import-starts` is set-once with no `GET` endpoint; UI will provide an inline setup control and surface server `400` feedback cleanly without inventing a read endpoint.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | Initial Phase 1 Discovery audit of `this-is-thiru/wealthlens` (`master`) vs `upload-transactions`, `TransactionService`, and `AssetRequest`. |
| 1.1 | 2026-12-02 | Verified PR #34 merged into `development` (`fc54dbd`); updated Phase 4 branch dependency status. |
| 1.2 | 2026-12-02 | Expanded §3.6–3.7 with full `BrokerImportController`, `BrokerImportStartService`, and `HeldTradeController` contracts and complementary modes comparison; recorded approved D1–D4 decisions. |

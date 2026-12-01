# Work Items — Upload Transactions UI & Backend Alignment

> Created in Phase 2 in strict build order. Only one sub-item `IN_PROGRESS` at a time.
> Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`

## WI-1 — Models & Shared Validation Contracts
- **Status:** `DONE`
- **Sub-items:**
  - `WI-1.1` (`DONE`) — Align `src/app/shared/models/asset-request.model.ts`: remove `@JsonIgnore` `tempTransactionId` and non-existent `orderExecutionTimestamp`, fix `TradeSegment` (`DELIVERY | INTRADAY | FUTURES | OPTIONS | NA`), export canonical backend enums (`BrokerName`, `AssetType`, `TransactionType`, `AccountType`, `FyersExchange`), `MAX_UPLOAD_FILE_SIZE_BYTES` (`20 MB`), `BrokerImportRequest`, `BrokerImportStartRequest`, and `HeldTradeSummary`.
  - `WI-1.2` (`DONE`) — Create pure validation helper `upload-validation.util.ts`: Excel template sheet validation (`B3` skip blank rows, `B4` optional `SEGMENT`/`ACCOUNT TYPE`, `LAND_OR_BUILDING` refusal, `quantity > 0`, `price >= 0`, future `transactionDate`, `STOCK CODE` whitespace, headerless column values, `D4` show `STOCK CODE`) and broker-specific file extension/size validation (`ZERODHA`/`UPSTOX` `.xlsx`, `FYERS` `.csv`, `20 MB` cap).

## WI-2 — `TransactionService` API Alignment & Error Handling
- **Status:** `DONE`
- **Sub-items:**
  - `WI-2.1` (`DONE`) — Fix `downloadTemplate()` (`B1`, `G4`): call `GET /api/v1/public/templates` with `observe: 'response', responseType: 'blob'` and extract filename from `Content-Disposition` (fallback `transactions-template.xlsx`).
  - `WI-2.2` (`DONE`) — Add `importBrokerTradebook()`, `setBrokerImportStart()`, and `getOpenHeldTradesCount()` (`GET /api/v1/me/portfolio/held-trades?page=0&size=1`, returning `0` in demo mode) with guest `demo@wealthlens.com` guards and Fyers-only `exchangeName` enforcement.
  - `WI-2.3` (`DONE`) — Harden `interpretUploadResponse()` (`B5` + broker-import wording distinguishing success, corporate-action holds, and held-trades-for-answer warnings) and `classifyUploadError()` (`G1` `20 MB` message, `G2` `409 Conflict` collision retry, `G7` preserve `ProblemDetail.detail` / `Quote X-Request-Id` on `5xx`), and document/align `addTransaction()` (`G5`).

## WI-3 — Unified `UploadTransactionsComponent` UI (Excel Template + Broker Tradebook)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-3.1` (`DONE`) — Wire `OnInit` / `OnDestroy` lifecycle cleanup (`G3`: unsubscribe active observables + clear `1500ms` timer), shared pre-upload blocker checks (`pendingTempCount` + `openHeldTradesCount`), and mode switcher (`Excel Template` | `Broker Tradebook`) using existing design-system tokens/components.
  - `WI-3.2` (`DONE`) — Update Excel Template mode: integrate `upload-validation.util.ts` (`B3`, `B4`, `D4`), update `20 MB` limit/copy (`D3`), add template download loading/disabled state (`G4`), and block upload when `openHeldTradesCount > 0`.
  - `WI-3.3` (`DONE`) — Implement Broker Tradebook Import mode: broker selector (`ZERODHA` / `UPSTOX` / `FYERS`), account holder, account type (`SELF` / `OUTSOURCED`), conditional Fyers exchange selector (`NSE` / `BSE`), broker-specific file picker/dropzone (`.xlsx` vs `.csv`, `20 MB`), inline **Set Import Start Date** section (`PUT /api/v1/me/portfolio/broker-import-starts`), upload progress, and shared result/error banners.

## WI-4 — Automated Unit Tests & Pipeline Verification (Rule 7 Waiver)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-4.1` (`DONE`) — Update/add unit tests in `transaction.service.spec.ts` covering `GET /api/v1/public/templates`, `importBrokerTradebook()` (Zerodha/Upstox/Fyers + exchange guard + guest guard), `setBrokerImportStart()`, `getOpenHeldTradesCount()`, `interpretUploadResponse()` (held trades, corporate actions, broker import wording), and `classifyUploadError()` (`409`, `5xx` request ID, `20 MB`).
  - `WI-4.2` (`DONE`) — Update/add unit tests in `upload-transactions.component.spec.ts` (and `upload-validation.util.spec.ts`) covering both modes, `20 MB` cap, `STOCK CODE` preview, blank-row skipping, full `B4` validation matrix, held-trades blocker, Fyers exchange visibility, import start date flow, and `ngOnDestroy` cleanup.
  - `WI-4.3` (`DONE`) — Run local verification gates (`npm run verify`, `npm run test:ci`, `npm run build`) and write `04-implementation-notes.md`.

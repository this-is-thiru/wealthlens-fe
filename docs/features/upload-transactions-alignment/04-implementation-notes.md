# Phase 4 — Implementation Notes: Upload Transactions UI & Backend Alignment

> **Branch:** `feature/upload-transactions-alignment` (based on verified `origin/development` `fc54dbd`)  
> **Backend source (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Local verification:** `npm run verify` PASS · `npm run test:ci` PASS (**59/59 files, 240/240 tests**) · `npm run build` PASS

---

## 1. What Was Built

### WI-1 — Models & Pure Validation Helper
- **`src/app/shared/models/asset-request.model.ts`:**
  - Removed backend `@JsonIgnore` field `tempTransactionId` and non-existent `orderExecutionTimestamp` (`B2`).
  - Replaced invalid `segment` literal `'F_AND_O'` with backend `TradeSegment` (`'DELIVERY' | 'INTRADAY' | 'FUTURES' | 'OPTIONS' | 'NA'`).
  - Exported canonical backend enum unions & arrays (`BrokerName`, `AssetType`, `ALLOWED_TRADE_ASSET_TYPES`, `TransactionType`, `AccountType`, `FyersExchange`), `MAX_UPLOAD_FILE_SIZE_BYTES` (`20 MB`, `D3`), `BrokerImportRequest`, `BrokerImportStartRequest`, and `HeldTradeSummary`.
- **`src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.ts` (new):**
  - Pure template & broker file validation (`validateTemplateFile`, `validateBrokerFile`, `BROKER_FORMAT_SPECS`) enforcing `20 MB` cap and broker-specific extensions (`ZERODHA`/`UPSTOX` `.xlsx`, `FYERS` `.csv`).
  - Pure `parseTemplateSheet()` aligned to backend `AssetRequestParserImpl` & `PortfolioService.validateAssetRequest`: skips blank rows silently (`B3`), keeps `STOCK CODE` visible in preview (`D4`), and flags headerless column values, required/optional enum violations (`BROKER NAME`, `ASSET TYPE` including explicit `LAND_OR_BUILDING` refusal, `TRANSACTION TYPE`, `SEGMENT`, `ACCOUNT TYPE`), `STOCK CODE` leading/trailing whitespace, `QUANTITY <= 0`, `PRICE < 0`, future `TRANSACTION DATE`, and non-serial text dates (`B4`).

### WI-2 — `TransactionService` API Alignment & Error Handling
- **`src/app/core/services/transaction.service.ts`:**
  - Fixed `downloadTemplate()` (`B1`, `G4`) from broken `/api/v1/me/templates/excel` to `GET /api/v1/public/templates` with `{ observe: 'response', responseType: 'blob' }`, extracting filename from `Content-Disposition` (fallback `transactions-template.xlsx`).
  - Added `importBrokerTradebook()` (`POST /api/v1/me/portfolio/transactions/broker-imports`) with guest guard (`demo@wealthlens.com` → `403`), required field checks, and strict Fyers-only `exchangeName` handling (omitted for Zerodha/Upstox).
  - Added `setBrokerImportStart()` (`PUT /api/v1/me/portfolio/broker-import-starts`) with guest guard.
  - Added `getOpenHeldTradesCount()` (`GET /api/v1/me/portfolio/held-trades?page=0&size=1`, returning `0` in demo mode).
  - Updated `interpretUploadResponse()` (`B5`) to handle both Excel Template and Broker Tradebook responses, clearly distinguishing clean `success` vs `warn` for corporate-action holds and/or `N held for your answer at GET /api/v1/me/portfolio/held-trades`.
  - Updated `classifyUploadError()` with `20 MB` `too-large` wording (`D3`), `409 Conflict` (`TradeCollisionException`) retry guidance (`G2`), and `5xx` preservation of `ProblemDetail.detail` (`Quote X-Request-Id`, `G7`).
  - Documented `addTransaction()` V2 & `idempotencyKey` (`60s` server window) semantics (`G5`).

### WI-3 — Unified `UploadTransactionsComponent` UI
- **`upload-transactions.component.ts` & `.html`:**
  - Added `ui-tabs` (`variant="segmented"`) mode switcher between **Excel Template** (`template`) and **Broker Tradebook** (`broker`).
  - Wired `ngOnInit` / `ngOnDestroy` (`G3`) to check both `pendingTempCount` and `openHeldTradesCount` (`D2`), unsubscribe all active subscriptions, and clear `1500ms` progress-reset timers.
  - **Excel Template mode:** `20 MB` cap/copy (`D3`), `Download Template` loading/disabled guard (`G4`), `STOCK CODE` visible in preview (`D4`), outdated blank-row warning removed (`B3`), backend-aligned `rowIssues` validation (`B4`), keyboard-accessible dropzone, and shared blocker guards.
  - **Broker Tradebook mode:** Broker (`ZERODHA`/`UPSTOX`/`FYERS`), Account Type (`SELF`/`OUTSOURCED`), Account Holder (`ui-input`), conditional Fyers Exchange (`NSE`/`BSE`) + `SELL`-only note, collapsible **Set Import Start Date** card respecting backend set-once immutability, broker-specific raw file dropzone (no forced template conversion), progress bar, and shared result/error `ui-alert` banners.

### WI-4 — Automated Unit Tests & Verification (Rule 7 Waiver)
- Updated `src/app/core/services/transaction.service.spec.ts` and `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.spec.ts`.
- Added `src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.spec.ts`.
- Pruned obsolete ESLint suppressions (`eslint-suppressions.json`).

---

## 2. Files Created / Modified
- **Created:**
  - `src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.ts`
  - `src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.spec.ts`
  - `docs/features/upload-transactions-alignment/04-implementation-notes.md`
- **Modified:**
  - `src/app/shared/models/asset-request.model.ts`
  - `src/app/core/services/transaction.service.ts`
  - `src/app/core/services/transaction.service.spec.ts`
  - `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.ts`
  - `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.html`
  - `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.spec.ts`
  - `eslint-suppressions.json` (pruned obsolete suppressions)
  - `docs/features/upload-transactions-alignment/WORK-ITEMS.md`, `STATUS.md`, `docs/BACKLOG.md`

---

## 3. Local Verification Results

| Check | Command | Result | Details |
|---|---|---|---|
| Lint, Format, Typecheck | `npm run verify` | ✅ PASS | 0 ESLint errors/warnings, 15 changed files Prettier-formatted, `ngc` + `tsc` clean |
| Unit Tests & Coverage | `npm run test:ci` | ✅ PASS | **59/59 test files, 240/240 tests passed** (`asset-request.model.ts` 100%, `upload-validation.util.ts` 92.36%, `upload-transactions.component.ts` 76.48%, `transaction.service.ts` 71.02%) |
| Production Build | `npm run build` | ✅ PASS | `dist/wealthlens` built cleanly in 17.0s (0 errors) |

---

## 4. Deviations, Limitations & Follow-Ups
- **Deviations from plan:** None.
- **Known backend constraints respected (no workarounds added):**
  - `PUT /api/v1/me/portfolio/broker-import-starts` has no `GET` endpoint and is set-once per `(brokerName, accountHolder)`.
  - Fyers CSV parser (`FyersTradebook.java`) currently supports `SELL` rows only.
  - `/transactions/uploads` strictly requires `.xlsx`.
- **Follow-ups (out of scope per D2):** Dedicated feature for full Held Trades list & answer resolution UI (`POST /api/v1/me/portfolio/held-trades/{id}/answers`).

---

## 5. How to Run Locally
1. `npm start` (Angular dev server on `http://localhost:4200`).
2. Sign in with a non-demo account, navigate to **Investments Tracking → Upload Transactions**.
3. Test both **Excel Template** and **Broker Tradebook** tabs against a running WealthLens backend.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 4 implementation notes after completing WI-1 through WI-4 and passing all local verification gates. |

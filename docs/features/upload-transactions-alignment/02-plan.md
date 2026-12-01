# Phase 2 — Plan: Upload Transactions UI & Backend Alignment

> **Approved decisions:**
> - **D1 (Broker Tradebook Import):** **INCLUDE** alongside Excel Template Upload as a second independent mode inside `UploadTransactionsComponent`.
> - **D2 (Held Trades):** **PRE-UPLOAD CHECK + WARNING ONLY** (`GET /api/v1/me/portfolio/held-trades?page=0&size=1` + warning banner/counts on upload response). Full Held Trades resolution/answer UI (`POST .../answers`) is deferred to a dedicated feature.
> - **D3 (Max file size):** **20 MB** (`20 * 1024 * 1024` bytes) consistently across both import modes (below backend's `21 MB` limit).
> - **D4 (`STOCK CODE` in preview):** **SHOW** `STOCK CODE` in the Excel Template Upload preview table.
> - **PR #34 dependency:** Verified merged into `origin/development` at `fc54dbd`. Branch `feature/upload-transactions-alignment` will be created from `origin/development` (`fc54dbd`) at the start of Phase 4.

---

## 1. Existing App Audit (Reuse Inventory)

| Area | Existing Asset | Reuse Plan |
|---|---|---|
| Container & Layout | `app-expansion-panel` (`src/app/shared/components/expansion-panel/`) | Keep as outer wrapper for `UploadTransactionsComponent` |
| Shared UI primitives | `ui-tabs`, `ui-button`, `ui-alert`, `ui-badge`, `ui-empty-state`, `ui-input` (`src/app/shared/ui/`) | Reuse for mode switcher (`Excel Template` / `Broker Tradebook`), banners, action buttons, badges, and form inputs |
| Icons & Tooltips | `lucide-icon`, `appTooltip` | Reuse existing icon names and tooltips |
| Table | PrimeNG `p-table` (`PrimeNgModule`) | Keep for Excel Template preview table (now showing `STOCK CODE`) |
| HTTP & Errors | `TransactionService`, `extractErrorMessage`, `formatRateLimitMessage` (`src/app/core/utils/http-error.util.ts`), `PagedResponse<T>` | Extend `TransactionService` with broker-import, import-start, held-trades count, and fixed template URL; enhance `interpretUploadResponse` & `classifyUploadError` |
| Notifications | `showToast` input / `NotificationService` | Keep existing notification contract |
| Auth / Guest guard | `AuthService.getUserEmail()` (`demo@wealthlens.com` read-only guard) | Apply consistently to template upload, broker import, and set-import-start |

---

## 2. End-to-End User Journeys

### Journey A — Excel Template Upload (Existing Mode, Hardened)
1. User opens Investments Tracking → Upload Transactions panel (defaults to **Excel Template** tab).
2. User can click **Download Template** (`GET /api/v1/public/templates`), showing a loading indicator and saving `transactions-template.xlsx` (or filename from `Content-Disposition`).
3. User selects or drags a `.xlsx` file (≤ 20 MB).
4. Client parses sheets via SheetJS, maps sheets 1–4 to `Q1`–`Q4`, displays preview table **including `STOCK CODE`**, and runs pre-upload validation aligned to backend `AssetRequestParserImpl` + `PortfolioService.validateAssetRequest`:
   - Required enums: `BROKER NAME` (`ZERODHA`, `UPSTOX`, `FYERS`), `ASSET TYPE` (`EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE` — explicitly flagging `LAND_OR_BUILDING` as refused), `TRANSACTION TYPE` (`BUY`, `SELL`).
   - Optional enums (when non-blank): `SEGMENT` (`DELIVERY`, `INTRADAY`, `FUTURES`, `OPTIONS`, `NA`), `ACCOUNT TYPE` (`SELF`, `OUTSOURCED`).
   - Numeric/date/code checks: `QUANTITY > 0`, `PRICE >= 0`, `TRANSACTION DATE` real Excel date and not in the future, `MATURITY DATE` (when filled) real Excel date, `STOCK CODE` no leading/trailing whitespace, no non-empty cells under headerless columns.
   - Blank rows inside used range are **skipped silently** (removing the outdated `B3` warning).
5. In parallel, component checks **both** pre-upload blockers:
   - `GET /api/v1/me/portfolio/temporary-transactions` → `pendingTempCount`
   - `GET /api/v1/me/portfolio/held-trades?page=0&size=1` → `openHeldTradesCount`
6. If blockers or validation issues exist, **Confirm & Upload** is disabled and warning/danger alerts explain why.
7. On **Confirm & Upload**, sends `POST /api/v1/me/portfolio/transactions/uploads?quarter=<Q>` with progress tracking.
8. Response (`text/plain`) is interpreted into `success`, `warn` (corporate-action holds OR held trades for user answer), or `error`; on `success`/`warn`, emits `uploadComplete` and re-checks blockers.

### Journey B — Broker Tradebook Import (New Complementary Mode)
1. User switches to the **Broker Tradebook** tab inside `UploadTransactionsComponent`.
2. Pre-upload blockers (`pendingTempCount` and `openHeldTradesCount`) are displayed identically at the top of the panel so both modes share the same server-blocker awareness.
3. User selects:
   - **Broker** (`ZERODHA`, `UPSTOX`, `FYERS`) — updates accepted file format hint & file input `accept` attribute:
     - `ZERODHA`: `.xlsx` (equity or mutual fund tradebook)
     - `UPSTOX`: `.xlsx` (equity or mutual fund statement)
     - `FYERS`: `.csv` (UTF-8; note shown that backend currently supports `SELL` rows only)
   - **Account Holder** (required, non-blank text)
   - **Account Type** (`SELF` default, or `OUTSOURCED`)
   - **Exchange** (`NSE` or `BSE`) — **shown and required only when `FYERS` is selected**; omitted from request for `ZERODHA` and `UPSTOX`.
4. **Import Start Date (one-time prerequisite):** Inline collapsible/compact section allowing the user to set `startsOn` (`yyyy-MM-dd`) for the selected `(brokerName, accountHolder)` via `PUT /api/v1/me/portfolio/broker-import-starts`. Shows clear note that backend stores start date once per broker+holder (no GET endpoint exists; setting a different date later is refused by server with `400`).
5. User picks or drags the unmodified broker file (≤ 20 MB; validated strictly against the selected broker's allowed extension — no SheetJS template parsing or forced template conversion).
6. User clicks **Import Tradebook** → sends `POST /api/v1/me/portfolio/transactions/broker-imports` (`multipart/form-data`) with upload progress.
7. Server response (`text/plain`) is interpreted via the shared `interpretUploadResponse()` (handling `recorded`, `repeated`, and `held for your answer at GET /api/v1/me/portfolio/held-trades`), emits `uploadComplete` when non-error, and re-checks blockers.
8. Any `400` error (missing import start date, trade before start date, unregistered instrument alias, performed corporate action, partial-stop V2 refusal, pending holds), `409` collision, `429` rate limit, or `5xx` (preserving `Quote X-Request-Id`) is surfaced via `ui-alert` + toast.

---

## 3. Screen & Component Inventory

| Screen / Component | Route / Host | Purpose | Entry Points | Endpoints |
|---|---|---|---|---|
| `UploadTransactionsComponent` | Embedded in Investments Tracking page (`/investments-tracking`) | Unified transaction import panel with **Excel Template** and **Broker Tradebook** modes | Investments Tracking page | `GET /api/v1/public/templates`, `POST /api/v1/me/portfolio/transactions/uploads`, `POST /api/v1/me/portfolio/transactions/broker-imports`, `PUT /api/v1/me/portfolio/broker-import-starts`, `GET /api/v1/me/portfolio/temporary-transactions`, `GET /api/v1/me/portfolio/held-trades` |

### Component Breakdown (Reuse vs New)
- **Modify (existing):**
  - `src/app/shared/models/asset-request.model.ts` — fix `AssetRequest` (`B2`), add canonical enum types (`BrokerName`, `AssetType`, `TransactionType`, `TradeSegment`, `AccountType`), `BrokerImportRequest`, `BrokerImportStartRequest`, `HeldTradeResponse` (minimal summary type for `PagedResponse`), and `MAX_UPLOAD_FILE_SIZE_BYTES = 20 * 1024 * 1024`.
  - `src/app/core/services/transaction.service.ts` — fix `downloadTemplate()` URL (`B1`) + `HttpResponse<Blob>` filename extraction (`G4`), add `importBrokerTradebook()`, `setBrokerImportStart()`, `getOpenHeldTradesCount()`, update `interpretUploadResponse()` (`B5` + broker-import wording), update `classifyUploadError()` (`409` `G2`, `20 MB` `G1`, `5xx` `ProblemDetail.detail` `G7`), align `addTransaction()` (`G5`).
  - `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.ts` & `.html` (& `.css` only if needed) — add mode switcher (`template` | `broker`), fix `B3`/`B4`/`B5`/`G1`/`G3`/`G4`/`G6`, add Broker Tradebook Import form + Import Start Date setup + open held-trades pre-check.
- **New pure helper (optional, recommended to keep component clean & Sonar-compliant):**
  - `src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.ts` — pure functions for template sheet parsing/validation rules (`B4`, `D4`) and broker file extension/size validation (`D1`, `D3`) so `UploadTransactionsComponent` stays concise, readable, and easy to unit test.

---

## 4. Field → API & Action → API Mapping

### 4.1 Excel Template Upload
| UI Control | API Param / Body | Validation |
|---|---|---|
| Quarter selector (`Q1`–`Q4`) | Query `?quarter=Q1\|Q2\|Q3\|Q4` | Required; disabled if workbook has fewer sheets |
| File picker / dropzone | Multipart `file` | `.xlsx` only, `<= 20 MB`, non-empty sheet, valid enums/numbers/dates/stockCode/headers |
| **Download Template** button | `GET /api/v1/public/templates` (`observe: 'response', responseType: 'blob'`) | Disabled while downloading; uses `Content-Disposition` filename fallback `transactions-template.xlsx` |
| **Confirm & Upload to Qx** button | `POST /api/v1/me/portfolio/transactions/uploads?quarter=Qx` | Disabled if uploading, no rows, `pendingTempCount > 0`, `openHeldTradesCount > 0`, `textDateRows > 0`, or `rowIssues.length > 0` |

### 4.2 Broker Tradebook Import
| UI Control | API Param / Body | Validation |
|---|---|---|
| Broker selector | Multipart `brokerName` (`ZERODHA` \| `UPSTOX` \| `FYERS`) | Required |
| Account Holder input | Multipart `accountHolder` | Required, trimmed non-blank |
| Account Type selector | Multipart `accountType` (`SELF` \| `OUTSOURCED`) | Required (default `SELF`) |
| Exchange selector *(Fyers only)* | Multipart `exchangeName` (`NSE` \| `BSE`) | Required for `FYERS`; **omitted** for `ZERODHA` & `UPSTOX` |
| Broker file picker / dropzone | Multipart `file` | `<= 20 MB`; `.xlsx` for Zerodha/Upstox, `.csv` for Fyers |
| **Import Tradebook** button | `POST /api/v1/me/portfolio/transactions/broker-imports` | Disabled if uploading, missing file/holder/(Fyers exchange), `pendingTempCount > 0`, or `openHeldTradesCount > 0` |

### 4.3 Broker Import Start Date
| UI Control | API Body (`PUT /api/v1/me/portfolio/broker-import-starts`) | Validation |
|---|---|---|
| Selected Broker | `brokerName` | Required (`ZERODHA` \| `UPSTOX` \| `FYERS`) |
| Account Holder | `accountHolder` | Required, trimmed non-blank |
| Start Date input (`type="date"`) | `startsOn` (`yyyy-MM-dd`) | Required valid date |
| **Save Start Date** button | JSON `{ brokerName, accountHolder, startsOn }` | Disabled while saving or incomplete; displays `200` confirmation or RFC 9457 `400` error |

### 4.4 Pre-Upload Blocker Checks (Shared)
| Trigger | API Call | UI Effect |
|---|---|---|
| Component init (`ngOnInit`), file selection, post-upload/import | `GET /api/v1/me/portfolio/temporary-transactions` | Sets `pendingTempCount`; if `> 0`, shows warning alert & disables upload/import |
| Component init (`ngOnInit`), file selection, post-upload/import | `GET /api/v1/me/portfolio/held-trades?page=0&size=1` | Sets `openHeldTradesCount` from `page.totalElements`; if `> 0`, shows warning alert & disables upload/import |

---

## 5. States, Error Handling, Roles & Accessibility

### States Covered
- **Loading:** Template download spinner/disabled state; upload/import progress bar (0–100%); import start date saving spinner.
- **Empty:** No file selected (dropzone), empty search results in preview table (`ui-empty-state`), empty sheet (`0 rows parsed` disables upload).
- **Blocked:** `pendingTempCount > 0` (Temporary tab guidance) and/or `openHeldTradesCount > 0` (Held Trades guidance).
- **Success:** All rows recorded or deduplicated (`tone: 'success'`).
- **Warning / Partial Hold:** Rows held for corporate action (`Temporary tab`) OR rows held for user answer (`Held Trades`, showing held count) → `tone: 'warn'`.
- **Error:** Client validation errors (`fileError`, `rowIssues`, `textDateRows`), RFC 9457 server errors (`400`, `401`, `403`, `404`, `409 Conflict` collision retry message, `413`, `415`, `429` rate limit, `5xx` preserving `Quote X-Request-Id` from `ProblemDetail.detail`), and network errors.
- **Guest / Read-Only:** `demo@wealthlens.com` receives `403` client guard on upload, broker import, and set-import-start; held-trades count returns `0` cleanly in demo mode.

### Subscription & Timer Cleanup (`G3`)
- Track all active RxJS subscriptions in a `Subscription` bag (or `takeUntilDestroyed` / `unsubscribe()` in `ngOnDestroy`) and clear the `1500ms` progress-reset `setTimeout` handle on `ngOnDestroy` and `clearFile()`.

### Accessibility & Responsiveness
- Mode tabs use semantic `role="tablist"` / `role="tab"` / `aria-selected` (via `ui-tabs` or accessible segmented control).
- Dropzone keyboard-accessible (`button`/keyboard activation) with clear `aria-label`s.
- All Broker Import form inputs have associated `<label for="...">` elements and inline validation/helper text.
- Responsive stacking on mobile (`flex-col` → `sm:flex-row`) matching existing layout.

---

## 6. Out of Scope
- Full Held Trades list & answer resolution UI (`POST /api/v1/me/portfolio/held-trades/{id}/answers`) — deferred per **D2**.
- Admin Instrument Alias management UI (`/api/v1/admin/portfolio/instrument-aliases`).
- Dynamic template header fetching (`GET /api/v1/public/templates/fields`) — not required for current upload flow (can be added later if template columns evolve frequently).
- Manual single-transaction form UI (`addTransaction()` model & service contract are aligned, but adding a new manual entry modal/page is out of scope).
- Any backend modifications or frontend workarounds for unsupported backend capabilities (e.g., no CSV conversion for `/transactions/uploads`, no fake `GET /broker-import-starts`).

---

## 7. Open Questions
None — all Phase 1 decisions (`D1`–`D4`) are resolved and confirmed.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 2 Plan covering unified Excel Template Upload + Broker Tradebook Import, Held Trades pre-check/warning, 20 MB cap, `STOCK CODE` preview, and all B1–B5 / G1–G7 fixes. |

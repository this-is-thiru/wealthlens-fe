# Discovery — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

| Field | Value |
|---|---|
| Slug | `upload-progress-and-api-sanitization` |
| Track | Feature (UX Bugfix & Security/Copy Hygiene) |
| Base Commit | `origin/development` (`d97057e`, includes merged PR #59 `admin-portal-separation`) |
| Date | 2026-12-15 |

---

## 1. Bug 1 Audit — Upload Progress Bar & Spinner Misalignment

### Root Cause
Both upload components subscribe to `HttpClient` events with `{ reportProgress: true, observe: 'events' }`:
1. **`BrokerTradebookUploadComponent`** (`broker-tradebook-upload.component.ts:562-591`, `.html:654-678`):
   - Sets `this.brokerProgress = Math.round((100 * event.loaded) / event.total)` on `HttpEventType.UploadProgress`.
   - For typical 1–50 KB CSV/XLSX tradebooks, the browser finishes sending the HTTP request body in `< 100ms`, so `brokerProgress` jumps straight to **`100%`**.
   - Meanwhile, the server takes several seconds to parse, validate, record trades, and rebuild holdings before emitting `HttpEventType.Response`.
   - During that entire server-processing window, the UI displays **`Importing FYERS tradebook… 100%`** with a solid 100% bar AND a spinning loader circle — contradicting itself and appearing hung.
2. **`ExcelTemplateUploadComponent`** (`excel-template-upload.component.ts:214-237`):
   - Exact same pattern (`this.uploadProgress = Math.round((100 * event.loaded) / event.total)` hits `100%` before `HttpEventType.Response`).

### Required Behavior
- **Phase A — Uploading file (`uploadPhase = 'uploading'`):** While `HttpEventType.UploadProgress` has `loaded < total`, cap displayed upload percentage at **`99%`** (`Math.min(99, Math.round((100 * event.loaded) / event.total))`) and display `"Uploading <BROKER> tradebook… <N>%"`.
- **Phase B — Processing on server (`uploadPhase = 'processing'`):** As soon as `HttpEventType.UploadProgress` reaches `loaded >= total` (or `HttpEventType.Sent` fires), transition to `uploadPhase = 'processing'`:
  - Label changes to `"Processing <BROKER> tradebook on server…"` (no misleading `100%` label; shows `"Processing"` badge/label).
  - Progress bar switches to a smooth **indeterminate animated bar** while awaiting `HttpEventType.Response`.
- **Phase C — Complete / Error (`uploadPhase = 'idle'`):** When `HttpEventType.Response` or `error` fires, `isBrokerImporting = false`, `uploadPhase = 'idle'`, spinner stops, and the result alert appears immediately.

---

## 2. Bug 2 Audit — Exposed `/api/v1/...` Paths Across the Application

### 2.1 Hardcoded Visible `/api/v1/...` Strings in Frontend Templates
Full recursive scan of `src/app/**/*.{html,ts}` (excluding `*.spec.ts`, HTTP URL builders, and JSDoc/HTML comments):
1. `src/app/features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.html:1683`:
   - `[subtitle]="'All open holdings (equities, mutual funds, ETFs, bonds, gold) from /api/v1/me/portfolio/stocks'"`
   - **Fix:** Remove `from /api/v1/me/portfolio/stocks` → `'All open holdings (equities, mutual funds, ETFs, bonds, gold)'`.
2. `src/app/features/admin/pages/admin-console/admin-console.component.html:1142`:
   - `(<code>POST /api/v1/admin/portfolio/users/&#123;email&#125;/transactions/&#123;id&#125;/amendments</code>)`
   - **Fix:** Remove raw endpoint path → `'Void or correct a recorded trade on behalf of any user.'`.

### 2.2 Backend-Returned Messages Containing `/api/v1/...` (Read-Only Audit of `wealthlens/backend`)
Verified every backend string literal embedding `/api/v1/...`:
1. `BrokerTradebookImport.java:182` & `PortfolioService.java:271`: `held for your answer at GET /api/v1/me/portfolio/pending-trades`
2. `HeldTradeService.java:158`: `/api/v1/me/portfolio/pending-trades/{id}/resolution`
3. `BrokerTradebookImport.java:68`: `set it at PUT /api/v1/me/portfolio/broker-import-starts first`
4. `BrokerTradebookImport.java:75` & `InstrumentAliasService.java:104,139`: `register it at (POST )?/api/v1/admin/portfolio/instrument-aliases`
5. `InstrumentAliasService.java:46`: `PUT /api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity`
6. `CapitalGainsSummaryService.java:107,121`: `register them at POST /api/v1/admin/portfolio/instrument-fund-shares` / `POST /api/v1/admin/portfolio/instrument-bond-facts`
7. `AccountHolders.java:40,43`, `AssetRequest.java:126`, `HeldAssetsViewService.java:46`, `TaxpayerProfileRequest.java:18,37`: `GET/POST /api/v1/me/portfolio/account-holders`
8. `CorporateActionService.java:703`: `through PUT /api/v1/me/corporate-actions/perform`
9. `AssetType.java:25`: `POST /api/v1/me/portfolio/properties/sales`
10. `ChargeReadinessAuditor.java:38-39`, `ChargeScheduleService.java:72`, `ChargeSeederService.java:182,250,423`: `POST /api/v1/admin/charges/seed`, `GET /api/v1/admin/charges/charge-schedules/drift`, `PUT /api/v1/admin/charges/charge-schedules/{code}/shipped`
11. `GazetteWatch.java:56`: `seed it with PUT /api/v1/admin/tax/gazette-cursor`
12. `PrivacyConsents.java:29`: `(or GET /api/v1/public/privacy/rights)`
13. `FamilyLinks.java:49`: `/api/v1/me/tax/profiles/{id}/family-members`

### 2.3 Single Entry Points for App-Wide Sanitization
1. `src/app/core/utils/http-error.util.ts` — `extractErrorMessage()` is the central error extractor across all services/components. Applying `sanitizeApiEndpoints()` to its return value automatically protects every RFC 9457 / plain-text error banner app-wide.
2. `src/app/core/services/notification.service.ts` — `addNotification()` is the central toast & notification hub. Applying `sanitizeApiEndpoints()` to `title` and `message` guarantees no toast or notification bell entry ever displays a raw API path.
3. `src/app/core/services/transaction.service.ts` — `interpretUploadResponse()` parses raw success/warning response bodies (like Screenshot 2's `37 recorded, ..., 3 held for your answer at GET /api/v1/me/portfolio/pending-trades`). Applying `sanitizeApiEndpoints()` to `message` and `details` cleans all inline upload alerts cleanly.

### 2.4 Critical Regression Guard
- `BrokerTradebookUploadComponent.isMissingImportStartMessage(msg)` detects missing import start errors to auto-open the Set Import Start Date flow. We must verify its regex matches the sanitized text (`"No import start is set for FYERS and this account holder: set it in Import Start Date settings first"`) — keeping `"no import start"` intact ensures zero regression!

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Completed Phase 1 read-only discovery of upload progress handlers and all frontend/backend `/api/v1/...` leaks. |

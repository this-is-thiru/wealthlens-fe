# Implementation Notes — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

| Field | Value |
|---|---|
| Slug | `upload-progress-and-api-sanitization` |
| Branch | `fix/upload-progress-and-api-sanitization` (branched from `origin/development` `d97057e`; uncommitted per stop instructions) |
| Date | 2026-12-15 |

---

## 1. What Was Built

### WI-1 — Central API Endpoint Sanitizer & App-Wide Wiring
- **Created `src/app/core/utils/api-text-sanitizer.util.ts` (+ `.spec.ts`):**
  - Exports `sanitizeApiEndpoints(text: string): string`, which rewrites all known backend `/api/v1/...` route references (pending trades, broker import starts, instrument aliases/validity/bond-facts/fund-shares, account holders, corporate actions perform, property sales, charges admin, gazette cursor, privacy rights, family members) into plain user-friendly UI guidance.
  - Generic fallback strips any remaining `(GET|POST|PUT|PATCH|DELETE)? /api/v\d+/...` paths and normalizes whitespace/punctuation so no raw internal API route can leak into the UI.
- **Wired into the 3 central message choke points (zero duplicated sanitization logic):**
  1. `src/app/core/utils/http-error.util.ts` (`extractErrorMessage()`): sanitizes every RFC 9457 / legacy error message app-wide.
  2. `src/app/core/services/notification.service.ts` (`addNotification()`): sanitizes every toast & notification title/message.
  3. `src/app/core/services/transaction.service.ts` (`interpretUploadResponse()`): sanitizes raw backend upload summary text (e.g., `...3 held for your answer at GET /api/v1/me/portfolio/pending-trades` → `...3 held for your answer in the Pending Trades tab`).

### WI-2 — Remove Hardcoded Visible `/api/v1/...` UI Copy
- `src/app/features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.html`: cleaned `[title]` (`Official Holdings`) and `[subtitle]` (removed `from /api/v1/me/portfolio/stocks`).
- `src/app/features/admin/pages/admin-console/admin-console.component.html`: removed inline `POST /api/v1/admin/portfolio/users/{email}/transactions/{id}/amendments` from the Admin Void / Amend User Trade card subtitle.
- Confirmed via recursive template scan: **0 visible `/api/v` strings** remain in any `.html` file under `src/app/`.

### WI-3 — Two-Phase Upload Progress & Spinner Alignment
- **`BrokerTradebookUploadComponent` (`broker-tradebook-upload.component.{ts,html,spec.ts}`):**
  - Introduced `brokerUploadPhase: 'idle' | 'uploading' | 'processing'`.
  - **Uploading phase:** Caps displayed progress at `99%` while `HttpEventType.UploadProgress` has `loaded < total`, showing `"Uploading <BROKER> tradebook… <N>%"`.
  - **Processing phase:** Once `loaded >= total`, transitions immediately to `brokerUploadPhase = 'processing'` (`brokerProgress = 0`) with label `"Processing <BROKER> tradebook on server…"`, `"Processing"` badge (never `100%`), and an indeterminate animated bar (`animate-pulse`) with `role="status"` + `aria-live="polite"` + `aria-busy="true"`.
  - **Completion / Error:** Strictly aligned with `HttpEventType.Response` / `error` — clears `isBrokerImporting`, `brokerUploadPhase = 'idle'`, and `brokerProgress = 0` immediately with no stale timer.
- **`ExcelTemplateUploadComponent` (`excel-template-upload.component.ts`):**
  - Applied the same cap-at-99% / clear-on-Response alignment so no premature `100%` occurs while awaiting server response.

---

## 2. Files Created & Modified
- **Created (2 files):**
  - `src/app/core/utils/api-text-sanitizer.util.ts`
  - `src/app/core/utils/api-text-sanitizer.util.spec.ts`
- **Modified (9 files):**
  - `src/app/core/utils/http-error.util.ts`
  - `src/app/core/services/notification.service.ts`
  - `src/app/core/services/transaction.service.ts`
  - `src/app/features/admin/pages/admin-console/admin-console.component.html`
  - `src/app/features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.html`
  - `src/app/features/investments-tracking/components/broker-tradebook-upload/broker-tradebook-upload.component.{ts,html,spec.ts}`
  - `src/app/features/investments-tracking/components/excel-template-upload/excel-template-upload.component.ts`

---

## 3. Automated Verification Results (Docker-Free, Rule 11)
Executed after final edit (`task-5675`):
- `npm run format:changed` → **PASS** (17 changed files formatted)
- `npm run verify` (`eslint src`, `check-format.mjs`, `ngc` + `tsc`) → **PASS** (0 errors, 0 warnings)
- `npm run test:ci` → **PASS** (`110 passed (110)` test files, `511 passed (511)` tests; Statements `75.4%`, Branches `65.36%`, Functions `71.58%`, Lines `76.2%`)
- `npm run build` → **PASS**

---

## 4. Known Limitations & Risks
- Backend returns a single synchronous HTTP response after parsing all rows, so server-side processing uses an indeterminate animated bar rather than per-row percentage (accurate to actual network/API telemetry).
- All 12 manual test cases in `05-manual-test-cases.md` remain **Not Run** pending live browser/backend verification.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Documented WI-1..WI-3 implementation, changed files, and final verification results. |

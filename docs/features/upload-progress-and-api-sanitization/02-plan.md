# Plan — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

| Field | Value |
|---|---|
| Slug | `upload-progress-and-api-sanitization` |
| Track | Feature (UX Bugfix & Security/Copy Hygiene) |
| Base Commit | `origin/development` (`d97057e`) |
| Date | 2026-12-15 |

---

## 1. Implementation Strategy

### Part A — Central API Endpoint Sanitization (`WI-1`)
1. Create `src/app/core/utils/api-text-sanitizer.util.ts` exporting `sanitizeApiEndpoints(text: string): string`:
   - Rewrites every known backend `/api/v1/...` route (with optional preceding HTTP method `GET|POST|PUT|PATCH|DELETE` and preposition `at`/`with`/`through`) into clear, human-friendly UI guidance (preserving all actionable context, e.g., `"in the Pending Trades tab"`, `"in Import Start Date settings"`, `"in Admin Portal → Holdings & Instruments"`, `"in Settings → Account Holders"`, `"in the Corporate Actions tab"`, `"in Admin Portal → Charges Admin"`, `"in Admin Portal → Gazette Watch"`, `"on the Privacy Notice page"`, `"in Tax Filing → Family Members"`).
   - Generic fallback regex strips any remaining `(?:(?:GET|POST|PUT|PATCH|DELETE)\s+)?/api/v\d+/[^\s,;.()'"`]+` and collapses stray whitespace/punctuation so no future backend route can ever leak into the UI.
2. Wire `sanitizeApiEndpoints()` at the 3 central choke points (zero duplicated sanitization logic):
   - `extractErrorMessage()` in `src/app/core/utils/http-error.util.ts`
   - `NotificationService.addNotification()` in `src/app/core/services/notification.service.ts`
   - `TransactionService.interpretUploadResponse()` in `src/app/core/services/transaction.service.ts`
3. Add comprehensive unit tests in `api-text-sanitizer.util.spec.ts` + verify `http-error.util.spec.ts`, `notification.service.spec.ts`, and `transaction.service.spec.ts`.

### Part B — Remove Hardcoded Visible `/api/v1/...` UI Copy (`WI-2`)
1. Clean `portfolio-analytics.component.html` (`L1683`): remove `from /api/v1/me/portfolio/stocks`.
2. Clean `admin-console.component.html` (`L1142`): remove `(<code>POST /api/v1/admin/portfolio/users/{email}/transactions/{id}/amendments</code>)`.

### Part C — Two-Phase Upload Progress & Spinner Alignment (`WI-3`)
1. **`BrokerTradebookUploadComponent`** (`broker-tradebook-upload.component.{ts,html,spec.ts}`):
   - Add `brokerUploadPhase: 'idle' | 'uploading' | 'processing' = 'idle'`.
   - On `startBrokerImport()`: `isBrokerImporting = true; brokerUploadPhase = 'uploading'; brokerProgress = 0;`.
   - On `HttpEventType.UploadProgress`:
     - If `event.total && event.loaded < event.total`: `brokerUploadPhase = 'uploading'`, `brokerProgress = Math.min(99, Math.round((100 * event.loaded) / event.total))`.
     - If `event.total && event.loaded >= event.total`: `brokerUploadPhase = 'processing'`, `brokerProgress = 0` (never shows `100%` while server is still working).
   - On `HttpEventType.Sent`: if still in `'uploading'` with small payload, transition smoothly to `'processing'`.
   - On `HttpEventType.Response` or `error`: `isBrokerImporting = false; brokerUploadPhase = 'idle'; brokerProgress = 0;`.
   - Template:
     - When `brokerUploadPhase === 'uploading'`: `"Uploading <BROKER> tradebook…"` + `<N>%` + determinate bar (`[style.width.%]="brokerProgress"`).
     - When `brokerUploadPhase === 'processing'`: `"Processing <BROKER> tradebook on server…"` + `"Processing"` label (no `100%`) + indeterminate animated bar (`animate-pulse` sliding bar with `aria-busy="true"`).
     - Remove the stale 1500ms `progressResetTimer` since the progress panel hides cleanly upon `HttpEventType.Response`.
2. **`ExcelTemplateUploadComponent`** (`excel-template-upload.component.{ts,html}`):
   - Apply the exact same two-phase `uploadPhase: 'idle' | 'uploading' | 'processing'` alignment so archived/secondary upload flows stay consistent.

---

## 2. Out of Scope
- Backend text changes (handled safely on the frontend via `sanitizeApiEndpoints()`).
- Streaming server-side per-row progress (backend returns a single synchronous HTTP response).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Created Phase 2 plan for `upload-progress-and-api-sanitization`. |

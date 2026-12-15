# Design — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

| Field | Value |
|---|---|
| Slug | `upload-progress-and-api-sanitization` |
| Design System | `docs/design-system.md` (existing tokens & shared `<ui-*>` components only) |
| Date | 2026-12-15 |

---

## 1. Upload Progress State Machine

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> uploading: startBrokerImport()
  uploading --> uploading: HttpEventType.UploadProgress (loaded < total)\nwidth = min(99%, pct)
  uploading --> processing: UploadProgress (loaded >= total)\nor HttpEventType.Sent
  processing --> idle: HttpEventType.Response or error\n(spinner stops, result banner shown)
```

### Visual States (`BrokerTradebookUploadComponent` & `ExcelTemplateUploadComponent`)
1. **Phase 1 — `uploading` (network transfer):**
   ```text
   +-----------------------------------------------------------------------+
   | [spinner] Uploading FYERS tradebook…                             64%  |
   | [==============================----------------]                      |
   +-----------------------------------------------------------------------+
   ```
   - Percentage capped at `99%` while bytes are in flight.
2. **Phase 2 — `processing` (server parsing & recording):**
   ```text
   +-----------------------------------------------------------------------+
   | [spinner] Processing FYERS tradebook on server…           Processing  |
   | [          ████████████████████                ] (indeterminate)      |
   +-----------------------------------------------------------------------+
   ```
   - Never displays `100%` while the spinner is active.
   - Uses `role="status"` + `aria-live="polite"` + `aria-busy="true"` for screen readers.
3. **Phase 3 — `idle` (API response received):**
   - Progress card and button spinner disappear immediately on `HttpEventType.Response` (or `error`), and the sanitized `<ui-alert>` result banner renders in its place.

---

## 2. API Path Sanitization Before & After Examples

| Raw Backend String | Sanitized User-Facing String |
|---|---|
| `...3 held for your answer at GET /api/v1/me/portfolio/pending-trades` | `...3 held for your answer in the Pending Trades tab` |
| `No import start is set for FYERS and this account holder: set it at PUT /api/v1/me/portfolio/broker-import-starts first` | `No import start is set for FYERS and this account holder: set it in Import Start Date settings first` |
| `Row 9: BROKER_SYMBOL "BAJAJ AUTO" is not registered; register it at /api/v1/admin/portfolio/instrument-aliases` | `Row 9: BROKER_SYMBOL "BAJAJ AUTO" is not registered; register it in Admin Portal → Holdings & Instruments` |
| `Row 18: BAJAJ-AUTO has no ISIN registered for 2024-02-21; register it at POST /api/v1/admin/portfolio/instrument-aliases.` | `Row 18: BAJAJ-AUTO has no ISIN registered for 2024-02-21; register it in Admin Portal → Holdings & Instruments.` |
| `No account holder of this account has that id; GET /api/v1/me/portfolio/account-holders lists them` | `No account holder of this account has that id; check Settings → Account Holders` |
| `...applies per user and broker, through PUT /api/v1/me/corporate-actions/perform` | `...applies per user and broker, in the Corporate Actions tab` |
| Unknown future route `Check POST /api/v2/some/internal/route for details` | `Check for details` (raw route stripped, whitespace normalized) |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Created Phase 3 design for upload progress states and API endpoint sanitization. |

# Phase 3 — Design: Upload Transactions UI & Backend Alignment

> **Design System Reference:** [docs/design-system.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/design-system.md)  
> **Reference Page:** `src/app/features/investments-tracking/components/upload-transactions` (extending the existing upload panel; zero new colours, fonts, or external UI libraries).

---

## 1. Design-System Token & Primitive Mapping

| UI Element | Primitive / Token | Notes |
|---|---|---|
| Outer container | `app-expansion-panel` | Existing panel header, expand/collapse, icon badge (`from-accent to-accent-hover` or `from-blue-accent to-blue-accent-hover` in preview) |
| Mode switcher | `ui-tabs` (`variant="segmented"`) | Two tabs: `Excel Template` (`icon: 'file-spreadsheet'`) and `Broker Tradebook` (`icon: 'landmark'` or `'briefcase'`), WAI-ARIA `role="tablist"` + arrow-key nav |
| Blocker, validation & result banners | `ui-alert` (`tone="warning" \| "danger" \| "info" \| "success"`) | Used for `pendingTempCount`, `openHeldTradesCount`, validation issues, held-trade/corporate-action warnings, RFC 9457 / `409` / `5xx` errors |
| Primary & secondary actions | `ui-button` (`variant="primary" \| "secondary"`, `[loading]`, `[disabled]`) | Template download, Confirm & Upload, Import Tradebook, Save Start Date, Choose Different / Clear |
| Text & date inputs | `ui-input` (`type="text"`, `type="date"`) | Account Holder (`text`) and Import Start Date (`date`) with `<label for="...">` |
| Segmented selectors (Quarter, Broker, Account Type, Exchange) | Native `<div role="radiogroup">` + `<button role="radio">` styled with `bg-surface-alt`, `border-border`, active `bg-accent text-white` | Matches existing Quarter selector in `upload-transactions.component.html:102-125` |
| Preview table & badges | PrimeNG `p-table` + `ui-badge` + `ui-empty-state` | Existing preview table in Excel Template mode, now displaying `STOCK CODE` |
| Surfaces & typography | `bg-surface`, `bg-surface-alt`, `bg-surface-hover`, `border-border`, `border-divider`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent` | Strictly Tailwind `@theme` tokens from `src/styles.scss` |

---

## 2. Low-Fidelity Wireframes

### 2.1 Unified Shell & Shared Blockers (Always Above Active Tab Content)

```text
+-----------------------------------------------------------------------------+
| [Icon] Upload Transactions                                            [v/^] |
|        Import via WealthLens Excel template or raw broker tradebooks        |
+-----------------------------------------------------------------------------+
|                                                                             |
|  (1) [  Excel Template  |  Broker Tradebook  ]   <-- ui-tabs (segmented)    |
|                                                                             |
|  (2) [!] ui-alert (warning) — Shown if pendingTempCount > 0                 |
|      Redrive pending transactions first                                     |
|      You have N temporary transaction(s). Uploads & imports are blocked     |
|      until they are redriven from the Temporary tab below.                  |
|                                                                             |
|  (3) [!] ui-alert (warning) — Shown if openHeldTradesCount > 0              |
|      Resolve held trades before importing                                   |
|      You have N open held trade(s) waiting for your answer.                 |
|      Uploads & imports are blocked until they are resolved.                 |
|                                                                             |
|  ------------------- Active Mode Panel (2.2 or 2.3) ----------------------  |
+-----------------------------------------------------------------------------+
```

**Callouts:**
1. **Mode Switcher (`ui-tabs`, `variant="segmented"`):** Switches cleanly between `template` (**Excel Template**) and `broker` (**Broker Tradebook**). Switching tabs preserves each mode's independent form state and clears transient `uploadResult` / `fileError` banners only for the newly active view when appropriate (never forces a broker file into template parsing).
2. **Temporary Transactions Blocker (`ui-alert`, `tone="warning"`):** Checked on `ngOnInit`, file selection, and post-upload/import via `GET /api/v1/me/portfolio/temporary-transactions`. Disables both **Confirm & Upload** and **Import Tradebook** when `> 0`.
3. **Open Held Trades Blocker (`ui-alert`, `tone="warning"`):** Checked on `ngOnInit`, file selection, and post-upload/import via `GET /api/v1/me/portfolio/held-trades?page=0&size=1` (`page.totalElements`). Disables both **Confirm & Upload** and **Import Tradebook** when `> 0`. *(No resolution UI here per D2.)*

---

### 2.2 Mode 1 — Excel Template Upload

#### Step 1: File Picker & Template Download (no file selected)
```text
+-----------------------------------------------------------------------------+
|   . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   |
|   .                         [Upload Icon]                               .   |
|   .          Drag and drop your Excel template file here                .   |
|   .                   or click to browse files                          .   |
|   .                      [ Select File ]   (4)                          .   |
|   .            Supported format: XLSX (Max 20 MB)   (5)                 .   |
|   . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   |
|                                                                             |
|   (6) [x] ui-alert (danger, dismissible) — fileError (if invalid ext/size)  |
|                                                                             |
|   (7) [Download Icon / Spinner] Download Template  (GET /public/templates)  |
+-----------------------------------------------------------------------------+
```

#### Step 2: Preview, Validation & Upload (`.xlsx` selected)
```text
+-----------------------------------------------------------------------------+
|  [File Icon] my-trades-fy26.xlsx            [Q1|Q2|Q3|Q4 | Sheet1] (8)      |
|              1.42 MB · 48 rows parsed       [<- Choose Different]           |
+-----------------------------------------------------------------------------+
|  (9) Validation alerts (shown only when triggered):                         |
|      - ui-alert (danger):  Fix these rows before uploading (rowIssues)      |
|        (enum, LAND_OR_BUILDING, qty<=0, price<0, future date,               |
|         STOCK CODE whitespace, headerless column value; first 5 + "...more")|
|      - ui-alert (danger):  Dates must be real Excel dates (textDateRows)    |
|      - ui-alert (warning): Sheet name doesn't match its position            |
|      - ui-alert (info):    Only the first 4 sheets can be uploaded          |
|      (Note: outdated blank-row warning B3 is REMOVED — blank rows skipped)  |
|                                                                             |
|  (10) Result banner (ui-alert, dismissible):                                |
|       - success: "Transactions uploaded" (recorded / repeated summary)      |
|       - warning: "Uploaded with rows on hold" (corporate actions OR         |
|                   N held for your answer at held-trades)                    |
|       - danger:  RFC 9457 / 409 collision / 429 rate-limit / 5xx w/ Req-Id  |
|                                                                             |
|  (11) Upload Progress Bar (shown while isUploading): [=========>   ] 72%    |
|                                                                             |
|  +-----------------------------------------------------------------------+  |
|  | [Table] FILE PREVIEW                           [ Search rows...     ] |  |
|  +-----------------------------------------------------------------------+  |
|  | STOCK CODE (12) | STOCK NAME | BROKER | ASSET TYPE | TYPE | QTY | ... |  |
|  | RELIANCE        | Reliance   | ZERODHA| EQUITY     | BUY  | 10  | ... |  |
|  +-----------------------------------------------------------------------+  |
|                                                                             |
|                                  [ Cancel ]  [ Confirm & Upload to Q1 ] (13)|
+-----------------------------------------------------------------------------+
```

**Callouts (Mode 1):**
4. **Dropzone:** Keyboard-accessible button trigger + drag-and-drop; `accept=".xlsx"`.
5. **20 MB Limit Copy (`D3`):** Explicitly states `Supported format: XLSX (Max 20 MB)`.
6. **File Error Banner (`ui-alert`, `tone="danger"`):** Replaces raw red `div` with shared `ui-alert`.
7. **Download Template (`B1`, `G4`):** Calls `GET /api/v1/public/templates`; shows spinner/disabled state while downloading; saves using `Content-Disposition` filename (fallback `transactions-template.xlsx`).
8. **Quarter + Sheet Control:** Existing `role="radiogroup"` mapping `Q1`–`Q4` to sheets 1–4.
9. **Backend-Aligned Pre-Validation (`B3`, `B4`):** Skips blank rows silently; validates required & optional enums, `LAND_OR_BUILDING`, `quantity > 0`, `price >= 0`, future `transactionDate`, `STOCK CODE` leading/trailing whitespace, and headerless column values.
10. **Result Banner (`B5`, `G2`, `G7`):** Distinct tones for `success`, `warning` (corporate-action holds or held-trades-for-answer), and `danger` (including `409 Conflict` retry guidance and `5xx` `Quote X-Request-Id`).
11. **Progress Bar:** Live upload progress `0–100%`; reset timer cleared safely on `ngOnDestroy` (`G3`).
12. **`STOCK CODE` Column (`D4`):** Visible in the preview table (removed from `excludedColumns`).
13. **Confirm & Upload Button:** Disabled when `isUploading || previewRows.length === 0 || pendingTempCount > 0 || openHeldTradesCount > 0 || textDateRows > 0 || rowIssues.length > 0`.

---

### 2.3 Mode 2 — Broker Tradebook Import (New Complementary Mode)

```text
+-----------------------------------------------------------------------------+
|  (14) Broker & Account Details (responsive 2-col grid on md+, 1-col mobile) |
|                                                                             |
|  Broker *                               Account Type *                      |
|  [ Zerodha | Upstox | Fyers ]           [ Self | Outsourced ]               |
|                                                                             |
|  Account Holder *                       Exchange * (shown ONLY for Fyers)   |
|  [ ui-input: e.g. Thiru              ]  [ NSE | BSE ]  (15)                 |
|                                                                             |
|  (16) Format guidance note (contextual per broker):                         |
|       - ZERODHA: Raw Zerodha equity/MF tradebook (.xlsx, Max 20 MB).        |
|       - UPSTOX:  Raw Upstox equity/MF trade statement (.xlsx, Max 20 MB).   |
|       - FYERS:   Raw Fyers tradebook (.csv, UTF-8, Max 20 MB).              |
|                  Note: backend currently supports SELL rows only for Fyers. |
+-----------------------------------------------------------------------------+
|  (17) Collapsible / Inline Prerequisite Card: Import Start Date             |
|       [Calendar Icon] First time importing for this broker & holder?  [v/^] |
|       Set once per broker + holder (cannot be changed later via UI; trades  |
|       before this date are refused to protect earlier manual entries).      |
|       Start Date (yyyy-MM-dd): [ ui-input type="date" ] [ Save Start Date ] |
|       -> Inline ui-alert (success / danger) for PUT /broker-import-starts   |
+-----------------------------------------------------------------------------+
|  (18) Broker File Dropzone / Selected File Card                             |
|       - Empty state:                                                        |
|         Drag & drop your <Broker> tradebook here  (.xlsx or .csv per broker)|
|         [ Select File ]   Supported: <XLSX|CSV> (Max 20 MB)                 |
|       - File selected:                                                      |
|         [File Icon] tradebook-EQ.xlsx (412 KB)             [ Change File ]  |
|         (No SheetJS template parsing — sent raw to /broker-imports)         |
+-----------------------------------------------------------------------------+
|  (19) Broker File Error / Import Result Banner (ui-alert, dismissible)      |
|       - 200 success: "Transactions imported" (recorded / repeated)          |
|       - 200 held:    "Imported with rows on hold" (N held for your answer)  |
|       - 400:         Missing start date / trade before start / unregistered |
|                      instrument alias / performed CA / partial-stop V2 msg  |
|       - 409 / 429 / 5xx: Same unified RFC 9457 error handling               |
|                                                                             |
|  (20) Upload Progress Bar (shown while isBrokerImporting): [=====>  ] 55%   |
|                                                                             |
|                                    [ Clear ]  [ Import Broker Tradebook ]   |
+-----------------------------------------------------------------------------+
```

**Callouts (Mode 2):**
14. **Broker & Account Form:** All fields labelled with `<label for="...">`. Changing `brokerName` clears any previously picked broker file whose extension no longer matches (e.g. switching `ZERODHA` `.xlsx` → `FYERS` `.csv`) and resets `exchangeName` when switching away from `FYERS`.
15. **Conditional Exchange (`FYERS` only):** Rendered and required only when `brokerName === 'FYERS'`; never sent for `ZERODHA` or `UPSTOX` (backend rejects `exchangeName` for non-Fyers brokers).
16. **Broker Format & Fyers Limitation Note:** Clearly informs users of the exact accepted file type and that Fyers currently supports `SELL` rows only (per backend `FyersTradebook.java`).
17. **Import Start Date Setup (`PUT /api/v1/me/portfolio/broker-import-starts`):** Compact expandable card inside Broker mode. Uses currently entered `brokerName` + `accountHolder` + `startsOn` (`yyyy-MM-dd`). Clearly explains set-once immutability and shows `200` confirmation or `400` already-set message without inventing a `GET` endpoint.
18. **Raw Broker File Picker:** Validates extension strictly per broker (`.xlsx` for Zerodha/Upstox, `.csv` for Fyers) and size `<= 20 MB`. Does **not** parse into WealthLens template preview.
19. **Shared Result & Error Presentation:** Uses `TransactionService.interpretUploadResponse()` and `classifyUploadError()` so `recorded`, `repeated`, `held for your answer`, unregistered alias `400`, missing start date `400`, `409 Conflict`, `429`, and `5xx` (`Quote X-Request-Id`) render consistently.
20. **Import Action & Progress:** Disabled when `isBrokerImporting || !brokerFile || !brokerAccountHolder.trim() || (brokerName === 'FYERS' && !brokerExchangeName) || pendingTempCount > 0 || openHeldTradesCount > 0`.

---

## 3. Screen-Flow Diagram (Mermaid)

```mermaid
flowchart TD
    Start["Open Upload Transactions Panel"] --> Init["ngOnInit: Check temporary-transactions & held-trades (page=0, size=1)"]
    Init --> Mode{"Active Tab (ui-tabs)"}

    Mode -- "Excel Template" --> T1["Pick .xlsx (<= 20 MB) or Download Template (GET /public/templates)"]
    T1 --> T2["SheetJS parse + upload-validation.util.ts (STOCK CODE shown, blank rows skipped)"]
    T2 --> T3{"Blockers or validation issues?"}
    T3 -- "Yes" --> TBlock["Show ui-alert(s); Confirm & Upload disabled"]
    T3 -- "No" --> T4["POST /api/v1/me/portfolio/transactions/uploads?quarter=Q"]

    Mode -- "Broker Tradebook" --> B0["Optional: Expand Import Start Date -> PUT /broker-import-starts"]
    Mode -- "Broker Tradebook" --> B1["Select Broker, Holder, Account Type (+ Exchange if Fyers)"]
    B1 --> B2["Pick raw broker file (Zerodha/Upstox .xlsx, Fyers .csv, <= 20 MB)"]
    B2 --> B3{"Blockers or missing fields?"}
    B3 -- "Yes" --> BBlock["Show ui-alert(s); Import Tradebook disabled"]
    B3 -- "No" --> B4["POST /api/v1/me/portfolio/transactions/broker-imports"]

    T4 --> Resp{"HTTP Response"}
    B4 --> Resp

    Resp -- "200 OK (all recorded/repeated)" --> R1["Success ui-alert + emit uploadComplete + re-check blockers"]
    Resp -- "200 OK (corporate action or held trades)" --> R2["Warning ui-alert (Temporary tab / Held Trades count) + emit uploadComplete + re-check blockers"]
    Resp -- "409 Conflict" --> R3["Danger ui-alert: Concurrent trade collision — retry"]
    Resp -- "400 / 401 / 403 / 404 / 413 / 415 / 429 / 5xx" --> R4["Danger ui-alert: RFC 9457 detail (preserving Quote X-Request-Id on 5xx) + re-check blockers"]
```

---

## 4. Accessibility & Responsive Design Checklist
- **Keyboard navigation:** `ui-tabs` supports Left/Right arrow keys; dropzones include an accessible `<button>` / keyboard trigger (`Enter`/`Space`); all `role="radiogroup"` controls expose `aria-checked` and `aria-disabled`.
- **Labels & feedback:** Every form input (`accountHolder`, `startsOn`, preview search) has an explicit `<label>` or `aria-label`; error/result banners use `ui-alert` semantic contrast tokens.
- **Responsive layout:** Broker metadata grid uses `grid-cols-1 md:grid-cols-2 gap-4`; action footers stack `flex-col-reverse sm:flex-row sm:justify-end`; preview table scrolls horizontally (`overflow-x-auto`).
- **No new styling systems:** 100% Tailwind `@theme` tokens from `src/styles.scss` and existing `ui-*` primitives.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 3 Design with low-fidelity wireframes, numbered callouts (1–20), Mermaid flow diagram, and design-system token mapping for unified Excel Template + Broker Tradebook import. |

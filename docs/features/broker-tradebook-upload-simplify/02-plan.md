# Phase 2 — Planning: Simplify Upload Transactions (`broker-tradebook-upload-simplify`)

- **Feature slug:** `broker-tradebook-upload-simplify` (Row `#25`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`)
- **Frontend baseline:** `origin/development` at `72f5b76` (76.05% line coverage)
- **Rule 7 Waiver (`Q0`):** GRANTED (`*.spec.ts` executed via `npm run test:ci` in Phase 4)

---

## 1. Target Component Architecture

```text
UploadTransactionsComponent (~100-line shell — rendered on /investments-tracking)
  ├── <app-expansion-panel>
  ├── Shared Pre-Upload Blocker Banners (Pending Temp Txns + Open Held Trades)
  └── <app-broker-tradebook-upload>  (Single source of truth — 3-step flow + File Preview)
        ├── Step 1: Broker & Holder (+ Fyers Exchange + collapsible Import Start Date)
        ├── Step 2: Drop File & In-Browser File Preview (broker-tradebook-preview.util.ts)
        └── Step 3: Import Action, Progress Bar & Result Alert

ExcelTemplateUploadComponent (Archived standalone component — compiles cleanly, NOT rendered)
  └── Preserves Excel template upload/preview/download code (with "Official Template Columns" strip removed)
```

*(Duplicate `<app-broker-import-panel>` rendering is removed from `UploadTransactionsComponent`; parent contract `[expanded]`, `[showToast]`, `(uploadComplete)` on `<app-upload-transactions>` is preserved 100%.)*

---

## 2. Work-Item Plan (4 Independently Buildable, Testable & Committable Units)

### 2.1 `WI-1` — Broker Tradebook File Preview Parser (`broker-tradebook-preview.util.{ts,spec.ts}`, Commit 1)
- **Purpose:** Pure TypeScript utility using existing `xlsx` library to parse Zerodha `.xlsx`, Upstox `.xlsx`, and Fyers `.csv` files into `ParsedBrokerTradebookPreview`:
  ```ts
  export interface ParsedBrokerTradebookPreview {
    headers: string[];
    rows: Record<string, string>[];
    totalRows: number;
    sheetName: string | null;
    detectedHeaderMatched: boolean;
    warning: string | null;
  }
  ```
- **Smart Header Matching (from Phase 1 Backend Audit):**
  - `ZERODHA`: locates row containing `Symbol`, `ISIN`, `Trade Date`, `Trade Type`, `Quantity`, `Price` (skips ~14 metadata banner rows).
  - `UPSTOX`: locates row containing `Date`, `Company`, `Scrip Code`, `Side`, `Quantity`, `Price` (supports all 3 layouts; skips trailing `TRANSITION_NOTICE` footer row).
  - `FYERS`: locates row containing `Symbol name`, `Symbol code`, `Date & time`, `Side`, `Qty`, `Traded price` (skips client name/ID/PAN label lines; strips `="..."` Excel formula wrappers from order IDs).
- **Fallback & Validation:**
  - If expected broker header isn't found, sets `detectedHeaderMatched: false` + non-blocking `warning` naming the selected broker, and falls back to the first non-empty row as header.
  - Formats Excel serial dates cleanly via existing `parseDateCell()`.
  - Handles empty/unreadable files gracefully (`rows: []`, `totalRows: 0`).
- **Unit tests (`broker-tradebook-preview.util.spec.ts`):** Zerodha `.xlsx` with metadata rows, Upstox `.xlsx` with transition notice, Fyers `.csv` with PII lines + `="..."` IDs, wrong-broker mismatch warning, and empty workbook.

### 2.2 `WI-2` — Archive Excel Template Upload (`ExcelTemplateUploadComponent`, Commit 2)
- **Files:** `src/app/features/investments-tracking/components/excel-template-upload/excel-template-upload.component.{ts,html,spec.ts}`.
- Moves the Excel template upload, quarter/sheet selector, preview table, client-side validation (`parseTemplateSheet`), and download template logic out of `UploadTransactionsComponent` into this standalone component.
- **Removes** the "Official Template Columns" (`GET /public/templates/fields`) badge strip per Thiru's instruction.
- Not rendered inside `UploadTransactionsComponent`, but kept intact, cleanly formatted, compiling, and unit-tested.

### 2.3 `WI-3` — `BrokerTradebookUploadComponent` (3-Step Flow + File Preview, Commit 3)
- **Files:** `src/app/features/investments-tracking/components/broker-tradebook-upload/broker-tradebook-upload.component.{ts,html,spec.ts}`.
- **Inputs/Outputs:** `@Input() hasUploadBlockers = false`, `@Input() showToast`, `@Output() importComplete`, `@Output() blockersRefreshRequested`, `@Output() fileSelectedChange` (so parent shell updates panel title/expanded state).
- **Step 1 — Broker & Holder:**
  - Broker radio group (`ZERODHA`, `UPSTOX`, `FYERS`), Fyers-only Exchange radio group (`NSE`, `BSE`), optional `accountHolderId` `<select>` populated from `AccountHolderService.getAccountHolders()` (`"My Own Account (Default)"` + non-blocking inline error on API failure), and collapsible one-time **Import Start Date** panel (`PUT /broker-import-starts` sending `accountHolderId: null` when unselected).
- **Step 2 — Drop File & Preview:**
  - Drag/drop zone + browse input restricted to current broker's extension (`.xlsx` or `.csv`, max 20 MB); switching brokers clears mismatched file & preview.
  - Parses file asynchronously via `file.arrayBuffer()` / `file.text()` + `parseBrokerTradebookFile()`.
  - Displays File Details card (`name`, `size`, `totalRows` trades, `brokerName · holderLabel`, **Choose Different** button), optional non-blocking header-mismatch warning `<ui-alert tone="warning">`, preview search input, and scrollable `overflow-x-auto` preview table (capped at 100 rendered rows with `"Showing X of Y rows"` caption).
- **Step 3 — Import:**
  - **Clear** + **Import Broker Tradebook** buttons (`[disabled]="!canSubmitBrokerImport"`), progress bar, `POST /transactions/broker-imports` (omits `accountHolderId` when unselected; never sends `accountType`), result `<ui-alert>`, and emits `importComplete` + `blockersRefreshRequested`.
- **Unit tests (`broker-tradebook-upload.component.spec.ts`):** Broker switch clearing mismatched file & preview, `.xlsx`/`.csv` preview parsing & search filter, selected vs unselected `accountHolderId` (`null`/omitted), holder API failure non-blocking fallback, Import Start Date, blocker lock, and Demo/error handling.

### 2.4 `WI-4` — Slim `UploadTransactionsComponent` Shell (Commit 4)
- **Files:** `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.{ts,html,spec.ts}`.
- Replaces the 940-line template & 843-line TS file with a clean ~100-line shell:
  - `<app-expansion-panel>` (auto-expands when `expanded || hasSelectedFile`)
  - Shared pre-upload blocker alerts (`pendingTempCount`, `openHeldTradesCount`)
  - `<app-broker-tradebook-upload>` (zero mode tabs, zero Excel template UI, zero duplicate `<app-broker-import-panel>`)
- Updates `upload-transactions.component.spec.ts` to verify shell blocker checks (`GET /temporary-transactions`, `GET /held-trades`), forwarding `hasUploadBlockers` to `<app-broker-tradebook-upload>`, and bubbling `uploadComplete`.

---

## 3. States, Accessibility & Security
- **States:** Parsing spinner, empty file warning, header-mismatch warning (non-blocking), parse error alert, blocker warning banners, upload progress %, success/warn/error result alerts.
- **Accessibility:** Paired `<label for>`, `scope="col"` on preview table headers, keyboard-accessible dropzone (`Enter`/`Space`), `role="radiogroup"` / `role="radio"`, `role="status"` / `role="alert"`.
- **Security & Demo Isolation:** No PII label lines leaked into Fyers preview; Demo mutations remain blocked cleanly by `TransactionService` (`403`); zero backend contract changes.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | Initial Phase 2 Plan splitting `broker-tradebook-upload-simplify` into 4 independently buildable & committable work items (`WI-1`–`WI-4`) + `WI-5` verification. |

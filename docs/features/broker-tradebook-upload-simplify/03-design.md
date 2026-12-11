# Phase 3 — Design: Simplify Upload Transactions (`broker-tradebook-upload-simplify`)

- **Feature slug:** `broker-tradebook-upload-simplify` (Row `#25`)
- **Design System Reference:** `docs/design-system.md` (strictly reuse `@theme` tokens, `<app-expansion-panel>`, `ui-button`, `ui-badge`, `ui-alert`, `ui-input`, `ui-empty-state`, `LucideIconsModule`)
- **Modelled On:** Existing `UploadTransactionsComponent` preview table & `Broker Tradebook` controls

---

## 1. Component Split & Flow Diagram

```mermaid
flowchart TD
  Inv["InvestmentsComponent (/investments-tracking)"] --> Shell["UploadTransactionsComponent (~100-line shell)"]
  Shell --> Blockers["Shared Blocker Alerts (Pending Temp Txns & Open Held Trades)"]
  Shell --> Broker["BrokerTradebookUploadComponent (Single Source of Truth)"]
  Broker --> S1["Step 1: Broker & Holder (+ Fyers Exchange + Collapsible Start Date)"]
  Broker --> S2["Step 2: Drop File -> parseBrokerTradebookFile() -> File Preview Table"]
  Broker --> S3["Step 3: Import Tradebook -> Progress -> Result Alert -> uploadComplete"]

  Archive["ExcelTemplateUploadComponent (Archived standalone — compiles, not rendered)"]
```

---

## 2. Low-Fidelity Wireframe — Simplified Upload Transactions Panel

```text
+------------------------------------------------------------------------------+
| [Upload] Import Broker Tradebook                                        [ v ]| (1)
|          Upload raw Zerodha, Upstox, or Fyers tradebooks with live preview   |
|------------------------------------------------------------------------------|
| [!] Pending temp txns / Open held trades warning (shown only when count > 0) | (2)
|------------------------------------------------------------------------------|
| STEP 1 — BROKER & ACCOUNT HOLDER                                             | (3)
|   Broker:   [ ZERODHA | UPSTOX | FYERS ]                                     |
|   Exchange: [ NSE | BSE ]              (shown ONLY when Broker === FYERS)    |
|   Holder:   [ My Own Account (Default) v ]  (non-blocking error if API fails)|
|   > First time importing for ZERODHA? Set Import Start Date   [ v ]          | (4)
|------------------------------------------------------------------------------|
| STEP 2 — DROP FILE & PREVIEW                                                 | (5)
|   (Before file picked):                                                      |
|   +------------------------------------------------------------------------+ |
|   |   [Upload] Drag & drop ZERODHA tradebook (.xlsx, max 20 MB)            | |
|   |            [ Select File ]                                             | |
|   +------------------------------------------------------------------------+ |
|                                                                              |
|   (After file picked — File Preview replaces dropzone):                      | (6)
|   +------------------------------------------------------------------------+ |
|   | [File] zerodha_2025.xlsx · 42.10 KB · 128 trades · ZERODHA · Own       | |
|   |                                                    [ Choose Different ]| |
|   +------------------------------------------------------------------------+ |
|   | [!] Warning: Expected ZERODHA headers not found... (if mismatch only)  | | (7)
|   | [ Search preview rows...                ]  Showing 100 of 128 trades   | | (8)
|   |------------------------------------------------------------------------| |
|   | Symbol | ISIN         | Trade Date | Side | Qty | Price   | Order ID   | |
|   | INFY   | INE009A01021 | 2025-04-12 | buy  | 10  | 1485.00 | 120001234  | |
|   | ... (scrollable overflow-x-auto, max-h-80)                             | |
|   +------------------------------------------------------------------------+ |
|------------------------------------------------------------------------------|
| STEP 3 — IMPORT                                                              | (9)
|   [ Progress bar % while uploading ]  /  [ Result <ui-alert> after upload ]  |
|                                       [ Clear ]  [ Import Broker Tradebook ] |
+------------------------------------------------------------------------------+
```

### Numbered Callouts
- **(1)** `<app-expansion-panel>` switches title/icon to `"Preview & Import Tradebook"` (`Eye`) once a file is selected, and auto-expands cleanly. No Template/Broker mode tabs.
- **(2)** Shared blocker `<ui-alert tone="warning">` banners rendered by `UploadTransactionsComponent` shell when `pendingTempCount > 0` or `openHeldTradesCount > 0`; disables **Import Broker Tradebook**.
- **(3)** Compact numbered Step 1 card (`bg-surface-alt border border-border rounded-xl p-4`): Broker segmented radio group, Fyers-only Exchange radio group, and optional `accountHolderId` `<select>` (`""` = own account).
- **(4)** Collapsible one-time **Import Start Date** disclosure (`PUT /broker-import-starts`, sending `accountHolderId: null` when unselected).
- **(5)** Keyboard-accessible dropzone (`Enter`/`Space` triggers file picker) restricted to current broker's extension (`.xlsx` or `.csv`, max 20 MB). Switching brokers clears any mismatched file + preview.
- **(6)** In-browser **File Preview** card powered by `parseBrokerTradebookFile()`: skips Zerodha metadata banner, Upstox transition notice, and Fyers PII label lines; strips `="..."` formula wrappers from order IDs; formats Excel serial dates.
- **(7)** Non-blocking `<ui-alert tone="warning">` when expected broker headers are missing (still shows fallback preview).
- **(8)** Live preview search filter + `Showing X of Y rows` badge (capped at 100 rendered DOM rows so large files stay fast).
- **(9)** Single unified footer (`Clear` + `Import Broker Tradebook`) — **zero duplicate `<app-broker-import-panel>`**.

---

## 3. Archival Note — `ExcelTemplateUploadComponent`
- Standalone component (`src/app/features/investments-tracking/components/excel-template-upload/`) preserving the Excel template upload, quarter/sheet preview, validation, and download logic.
- **"Official Template Columns" (`GET /public/templates/fields`) badge strip removed** per Thiru's instruction.
- Not rendered inside `UploadTransactionsComponent`; kept intact, compiling, and unit-tested.

---

## 4. States, Responsiveness & Accessibility
- **States:** File parsing spinner, empty tradebook notice (`<ui-empty-state>`), header-mismatch warning (non-blocking), invalid file / parse error (`<ui-alert tone="danger">`), upload progress %, success/warn/error result alerts, Demo `403` guard.
- **Responsiveness:** Step 1 grid stacks cleanly on `375px` mobile (`grid-cols-1 md:grid-cols-2`); preview table scrolls inside `overflow-x-auto max-h-80` with zero horizontal page overflow.
- **Accessibility:** Paired `<label for>` on all inputs/selects (including preview search `sr-only` label), `scope="col"` on preview `<th>`, `role="radiogroup"` / `role="radio"`, keyboard-operable dropzone, `role="status"` / `role="alert"`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | Initial Phase 3 Design (`03-design.md`) for `broker-tradebook-upload-simplify` with component split diagram and 3-step Broker Tradebook + File Preview wireframe. |

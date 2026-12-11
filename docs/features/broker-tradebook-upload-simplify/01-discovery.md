# Phase 1 — Discovery: Simplify Upload Transactions (`broker-tradebook-upload-simplify`)

- **Feature slug:** `broker-tradebook-upload-simplify` (Row `#25`)
- **Track:** Feature / UX Simplification
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`)
- **Frontend baseline:** `origin/development` at `72f5b76`

---

## 1. Plain-Language Summary
`UploadTransactionsComponent` currently spans 940 lines of HTML and 843 lines of TypeScript because it bundles three overlapping things:
1. **Excel Template upload** (no longer needed in the live UI per backend developer instruction, but its code must be **archived into a standalone component, not deleted**, with the bulky "Official Template Columns" badge strip removed).
2. **Inline Broker Tradebook upload** (`TransactionService.importBrokerTradebook` + `setBrokerImportStart`) — which lacks client-side **File Preview**.
3. **A duplicate `<app-broker-import-panel>`** rendered right below the inline Broker Tradebook form (line 936 of `upload-transactions.component.html`), calling a separate `PortfolioWorkflowsService` — creating two stacked broker import forms on the same screen.

---

## 2. Frontend Usages & Public API Contract
- **Parent usage (`src/app/features/investments-tracking/pages/investments/investments.component.html`):**
  ```html
  <app-upload-transactions
    [expanded]="uploadExpanded"
    (uploadComplete)="onUploadComplete()"
  ></app-upload-transactions>
  ```
  *(Also supports optional `@Input() showToast`.)*
- **`BrokerImportPanelComponent` usage:** Referenced **only** inside `UploadTransactionsComponent` (nowhere else in `src/`). Removing `<app-broker-import-panel>` from `UploadTransactionsComponent` has zero impact on other pages.

---

## 3. Backend Broker Tradebook Formats (`master` `e6b33b5`) — For Smart File Preview

All 3 broker formats have metadata/label lines above the actual trade table header. Scanning for the verified backend header signature lets our client-side File Preview skip metadata/PII lines and display the exact trade rows:

| Broker | File Format | Verified Backend Header Signature (`master`) | Special Notes |
|---|---|---|---|
| **ZERODHA** | `.xlsx` (`ZerodhaTradebook.java`) | `Symbol`, `ISIN`, `Trade Date`, `Exchange`, `Segment`, `Series`, `Trade Type`, `Auction`, `Quantity`, `Price`, `Trade ID`, `Order ID`, `Order Execution Time` | Exports include ~14 metadata banner rows above the header; `xlsx` reads the sheet cleanly. |
| **UPSTOX** | `.xlsx` (`UpstoxTradebook.java`) | 3 layouts all starting with `Date`, `Company`, `Amount`, `Exchange`, `Segment`, `Scrip Code`, `Instrument Type`, ..., `Trade Num`, `Trade Time`, `Side`, `Quantity`, `Price` | May include a trailing transition-notice text row below trades (ignore non-trade footer rows in preview). |
| **FYERS** | `.csv` (`FyersTradebook.java`) | `Symbol name`, `Symbol code`, `Date & time`, `Side`, `Product type`, `Qty`, `Traded price`, `Total value`, `Segment`, `Exchange order ID`, `OMS order ID` | UTF-8 CSV with client label lines (name, ID, PAN) above the 11-column header; order IDs use `="..."` formula wrappers (strip for clean preview). Requires `NSE`/`BSE` exchange selection. |

---

## 4. Backend Endpoints (Unchanged — Preserved Verbatim)
- `GET /api/v1/me/portfolio/temporary-transactions` — Blocker #1 check (pending temp txns).
- `GET /api/v1/me/portfolio/held-trades?page=0&size=1` — Blocker #2 check (open held trades).
- `GET /api/v1/me/portfolio/account-holders` — Populates optional `accountHolderId` dropdown (empty `''` = login's own account).
- `PUT /api/v1/me/portfolio/broker-import-starts` — One-time cutoff date per `(brokerName, accountHolderId)` (`accountHolderId: null` when unselected).
- `POST /api/v1/me/portfolio/transactions/broker-imports` — Multipart upload (`file`, `brokerName`, optional `accountHolderId` omitted when unselected, optional `exchangeName` for Fyers only).

---

## 5. Gaps, Risks & Notes
- **Risk #1 (Large tradebooks in preview):** Broker exports can contain hundreds/thousands of rows. Cap the rendered preview table (e.g. first 100 rows with a clear `"Showing 100 of N rows"` notice and search filter) so the DOM stays snappy.
- **Risk #2 (Header mismatch / wrong broker selected):** If the selected broker's expected header row is not found, show a non-blocking warning banner (e.g. *"Expected ZERODHA headers not found — double-check the selected broker"*) while still displaying a raw fallback preview of the first non-empty rows.
- **Risk #3 (Fyers PII label lines):** Skipping lines above the Fyers 11-column header ensures client PAN/ID metadata lines aren't cluttering the trade preview table.
- **Open questions:** None.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | Initial Phase 1 Discovery auditing `UploadTransactionsComponent`, `BrokerImportPanelComponent`, and backend `ZerodhaTradebook` / `UpstoxTradebook` / `FyersTradebook` formats on `master` (`e6b33b5`). |

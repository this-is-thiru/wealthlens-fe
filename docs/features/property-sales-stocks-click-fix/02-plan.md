# Phase 2 — Plan: Property Sales, Portfolio Stocks & `(clicked)` Alignment

- **Feature slug:** `property-sales-stocks-click-fix`
- **Track:** Feature (Backlog #36)
- **Approved scope:** All 4 steps in one cohesive PR against `development` (with feature-scoped Vitest waiver for Rule 7).

---

## 1. Workstreams & File Plan

### Workstream A — Fix Dead `(clicked)` Bindings (72 bindings across 9 files)
- Replace every `(clicked)=` with `(click)=` on `<ui-button>` in:
  1. `property-sales-panel.component.html` (8)
  2. `broker-import-panel.component.html` (2)
  3. `itr-computation-panel.component.html` (9)
  4. `itr-diagnostics-panel.component.html` (13)
  5. `itr-documents-panel.component.html` (5)
  6. `itr-profile-erasure-panel.component.html` (3)
  7. `itr-profile-references-panel.component.html` (10)
  8. `itr-salary-import-panel.component.html` (5)
  9. `itr-workspace-panel.component.html` (17)
- Verify zero `(clicked)` occurrences remain anywhere in `src/`.
- Add real DOM button-click regression test(s) in `property-sales-panel.component.spec.ts` (clicking actual `<ui-button>` inner `<button>` elements for Record Sale, Refresh, Save, Cancel, Delete).

### Workstream B — Property Sales Backend Alignment & UX
- **Models (`portfolio-workflows.model.ts`):**
  - Expand `PropertyAcquisitionMode` to `'PURCHASE' | 'GIFT' | 'WILL' | 'INHERITANCE' | 'PARTITION' | 'LIQUIDATION' | 'DISSOLUTION'`.
  - Update `requiresPreviousOwner(mode)` to return `true` for all 6 non-purchase modes.
  - Add plain-English label helpers (`PROPERTY_ACQUISITION_MODE_LABELS`, `PROPERTY_KIND_LABELS`, `PROPERTY_EXPENSE_LABELS`, `PROPERTY_PAYMENT_MODE_LABELS`).
  - Fix `PropertyImprovement` fields to `{ improvedOn: string; costRupees: number }`.
  - Add `PropertyPaymentMode` (14 backend `PaymentMode` values), `PropertyPayment`, `PropertyAgreement`, `PropertyValuation`.
  - Add optional `agreement?: PropertyAgreement | null` and `valuation?: PropertyValuation | null` to both `PropertySaleRequest` and `PropertySaleResponse`.
- **Service (`portfolio-workflows.service.ts`):**
  - Keep endpoints unchanged; update `DEMO_PROPERTY_SALES` to match updated `PropertySaleResponse` shape (`agreement: null`, `valuation: null`, `improvements: []`).
- **Component (`property-sales-panel.component.ts` & `.html`):**
  - Fix `<ui-empty-state>` attribute `description` → `message`.
  - Group form into 4 clear sections using existing design tokens:
    1. **Property:** Property Name*, Acquisition Mode* (plain-English labels), Property Kind (plain-English labels), Account Holder (Optional).
    2. **Purchase / Acquisition:**
       - Acquired On*
       - When `PURCHASE`: Purchase Cost (₹)* + all 4 Acquisition Expenses (Stamp Duty, Registration, Brokerage, Legal Fee).
       - When received mode (`GIFT`, `WILL`, `INHERITANCE`, `PARTITION`, `LIQUIDATION`, `DISSOLUTION`): own cost & own acquisition expenses hidden and sent as `costRupees: 0`, `acquisitionExpenses: {}`; show **Previous Owner** sub-card: Previous Owner Acquired On*, Cost OR FMV toggle/inputs (mutually exclusive — enforce one, not both), all 4 Previous Owner Acquisition Expenses, and dynamic Previous Owner Improvements list (`improvedOn`, `costRupees`).
    3. **Sale:** Transferred On* (must be strictly after Acquired On), Sale Consideration (₹)*, Stamp Duty Value (₹)*, and all 4 Transfer Expenses (Stamp Duty, Registration, Brokerage, Legal Fee).
    4. **Optional Details (collapsible/toggleable subsections):**
       - Your Improvements list (dynamic add/remove `{ improvedOn, costRupees }`, dated within `[acquiredOn, transferredOn]`).
       - Taxed on Receipt (₹, optional, `> 0` if entered).
       - Pre-2001 Valuation toggle (`valuedOn`, `fairMarketValueRupees`, optional `stampDutyValueRupees`).
       - Prior Sale Agreement toggle (`agreedOn <= transferredOn`, `stampDutyValueRupees > 0`, dynamic `payments` list with `paidOn <= transferredOn`, `rupees > 0`, `mode`, total payments `<= considerationRupees`).
  - **Inline field errors:** Track per-field error map `fieldErrors = signal<Record<string, string>>({})` alongside top-level `formError` (for server errors), showing inline `text-danger` messages next to invalid inputs and `aria-invalid` / `aria-describedby`.
  - **Table & Details view:**
    - Plain-English Mode & Kind badges.
    - Show Holding Period (e.g. `6y 4m` or days from `acquiredOn` to `transferredOn`), Cost / Prev. Owner Cost, Sale / SDV, Total Expenses (acquisition + transfer), and Improvements count/total.
    - Add a **Details** toggle button per row that expands an inline details drawer showing full breakdown: acquisition & transfer expenses, improvements, previous owner (cost/FMV, expenses, improvements), agreement & payments, pre-2001 valuation, and taxed-on-receipt.

### Workstream C — Portfolio Stocks Backend Alignment, Export & UX
- **Model (`asset-request.model.ts`):**
  - Add `accountHolder?: string` and `accountHolderId?: string` to `AssetHoldingResponse`.
- **Service (`transaction.service.ts`):**
  - Add `exportPortfolioStocks(email, queryFilters?)` calling `POST /api/v1/me/portfolio/stocks/download` with `{ entityName: 'assets', selectedColumns: [], queryFilters }` and `observe: 'response', responseType: 'blob'`, returning `{ blob, filename }` (with Demo guard returning a clear error).
  - Update `getTransactionsByStock(email, stockCode, brokerName?)` or filter client-side per row's `brokerName` (and `accountHolder` if available) so expanded rows show only that row's broker transactions.
- **Expansion Panel (`expansion-panel.component.html`):**
  - Replace `[style.maxHeight]="isExpanded ? '3000px' : '0'"` with CSS grid-rows (`grid-template-rows: 1fr / 0fr`) so tall expanded tables/forms are never clipped.
- **Component (`portfolio-stocks.component.ts` & `.html`):**
  - **Composite `rowKey`:** `rowKey = `${stockCode}::${brokerName || ''}::${accountHolderId || accountHolder || ''}`` used for `p-table` `dataKey="rowKey"`, `expandedRows`, `stockTransactions`, and `loadingStockTransactions`.
  - **Zero-quantity filter:** Exclude lots with `quantity <= 0` in `mapHoldingsRows` so `/assets/search` never surfaces fully sold 0-held stocks.
  - **Columns:** Replace Bought / Sold / Net Held / Net ₹ / Txns with: Stock (name + code), Broker, Holder, Asset Type (plain-English badge), Quantity, Invested (₹), Avg ₹, Charges (₹), % Share.
  - **Summary totals bar** above the table: Holdings count, Total Invested (₹), Total Charges (₹), plus **Export (.xlsx)** button wired to `exportPortfolioStocks`.
  - **Search & Filters + Request cancellation:**
    - Use an RxJS `Subject` piped through `debounceTime(250)` + `switchMap` for filter/search execution (with immediate trigger option for button clicks/dropdowns), cancelling stale in-flight requests so older responses never overwrite newer ones.
    - Make search match `stockName`, `stockCode`, `assetType`, `brokerName`, and `accountHolder` accurately (client-side text refinement on top of loaded or server-filtered holdings; update placeholder to `"Search stock, code, broker, holder, asset type..."`).
    - Remove the broken top-level `Type` (`BUY`/`SELL`) filter from holdings toolbar (holdings are active buy lots); keep a BUY/SELL filter control scoped to the expanded transaction history if helpful, or display all transactions for that holding's broker cleanly.
  - **Expanded row:** Scope transactions to the expanded row's `brokerName` (and `stockCode`), update `colspan` to match the new column count (10 columns including expander).

### Workstream D — Automated Verification & Manual Test Checklist
- Update existing specs (`property-sales-panel.component.spec.ts`, `portfolio-stocks.component.spec.ts`) and add focused regression tests (real DOM `<ui-button>` clicks, Property Sales validation & payload alignment, Portfolio Stocks composite key / 0-held filtering / debounce & switchMap / export).
- Run `npm run build`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:ci`.
- Author `05-manual-test-cases.md` with all cases marked `Not Run`.

---

## 2. Out of Scope
- Backend CORS `X-Held-Trades` exposure (backend-only change; documented in `01-discovery.md` §6).
- Any modifications outside `wealthlens-fe`.
- Staging, committing, pushing, or creating PRs (per user instruction).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-17 | Initial implementation plan across all 4 workstreams |

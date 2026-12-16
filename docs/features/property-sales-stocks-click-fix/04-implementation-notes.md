# Phase 4 — Implementation Notes: Property Sales, Portfolio Stocks & `(clicked)` Alignment

- **Feature slug:** `property-sales-stocks-click-fix`
- **Branch:** `feature/property-sales-stocks-click-fix` (branched from `development`; no commits/pushes made per instructions)
- **Backend contract verified:** `this-is-thiru/wealthlens` at commit `04e90c2` (16 Dec 2026)

---

## 1. What Was Built

### 1.1 Dead `<ui-button>` `(clicked)` → `(click)` Fixes (72 bindings across 9 files)
Replaced all 72 `(clicked)=` bindings with `(click)=` across:
- `property-sales-panel.component.html` (8)
- `broker-import-panel.component.html` (2)
- `itr-computation-panel.component.html` (9)
- `itr-diagnostics-panel.component.html` (13)
- `itr-documents-panel.component.html` (5)
- `itr-profile-erasure-panel.component.html` (3)
- `itr-profile-references-panel.component.html` (10)
- `itr-salary-import-panel.component.html` (5)
- `itr-workspace-panel.component.html` (17)

Verified `0` remaining `(clicked)` bindings across `src/`.

### 1.2 Property Sales Backend Alignment & UX
- **Models (`portfolio-workflows.model.ts`):**
  - Added `PARTITION`, `LIQUIDATION`, `DISSOLUTION` to `PropertyAcquisitionMode` and updated `requiresPreviousOwner()` to cover all 6 non-purchase modes.
  - Fixed `PropertyImprovement` field names to `{ improvedOn, costRupees }`.
  - Added `PropertyPaymentMode` (14 backend `PaymentMode` values), `PropertyPayment`, `PropertyAgreement`, and `PropertyValuation` to both `PropertySaleRequest` and `PropertySaleResponse`.
  - Added plain-English formatters (`formatAcquisitionMode`, `formatPropertyKind`, `formatPropertyExpense`, `formatPaymentMode`).
- **Component (`property-sales-panel.component.ts` & `.html`):**
  - Fixed `<ui-empty-state>` `description` → `message`.
  - Grouped form into 4 conditional sections: **1. Property**, **2. Purchase / Receipt & Previous Owner**, **3. Sale**, **4. Optional Details**.
  - Hidden own cost & own acquisition expenses for received modes and enforced `costRupees: 0`, `acquisitionExpenses: {}` on submit so backend no longer rejects gift/will/inheritance/partition/liquidation/dissolution saves.
  - Added all 8 expense inputs (4 acquisition + 4 transfer), previous-owner acquisition expenses (4) & improvements list, own improvements list, pre-2001 `valuation` toggle, and prior sale `agreement` toggle with dynamic `payments` list.
  - Enforced strict `transferredOn > acquiredOn` and all nested backend validation rules with inline per-field error messages (`fieldErrors` + `aria-invalid`).
  - Enhanced table with plain-English mode/kind badges, holding period, effective cost (with previous-owner indicator), total expenses, improvements count/total, and an inline **Details** drawer per row.

### 1.3 Portfolio Stocks Backend Alignment, Export & UX
- **Shared Expansion Panel (`expansion-panel.component.html`):**
  - Replaced `[style.maxHeight]="isExpanded ? '3000px' : '0'"` with CSS Grid `grid-template-rows: 1fr / 0fr` to prevent vertical clipping on tall expanded tables/forms.
- **Model & Service (`asset-request.model.ts`, `transaction.service.ts`):**
  - Added `accountHolder` and `accountHolderId` to `AssetHoldingResponse`.
  - Added `exportPortfolioStocks(email, queryFilters?)` calling `POST /api/v1/me/portfolio/stocks/download` (`entityName: 'assets'`).
- **Component (`portfolio-stocks.component.ts` & `.html`):**
  - Replaced misleading Bought/Sold/Net Held/Net ₹/Txns columns with **Stock** (name + code), **Broker**, **Holder**, **Asset Type** (plain-English badge), **Quantity**, **Invested**, **Avg ₹**, **Charges**, **% Share**.
  - Added summary totals strip above the table (Holdings count, Total Invested, Total Charges) + **Export (.xlsx)** button.
  - Filtered out `quantity <= 0` lots in `mapHoldingsRows` so `/assets/search` never displays fully sold stocks.
  - Keyed rows, expansion state, and cached transactions by composite `rowKey = stockCode::brokerName::accountHolderId` and filtered expanded transactions to that row's broker.
  - Removed the broken top-level `Type` (`BUY`/`SELL`) holdings filter (which always returned empty for `SELL`) and placed an `All / BUY / SELL` filter inside the expanded transaction panel.
  - Added `debounceTime(250)` on search typing and `switchMap` request cancellation so stale responses never overwrite newer ones; search matches stock name, code, broker, holder, and asset type.

---

## 2. Automated Verification Results
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 0 warnings)
- `npm run format:check`: **PASS** (all changed files formatted)
- `npm run test:ci`: **PASS** — **111 / 111 test files, 522 / 522 tests passed** (75.66% statements, 76.45% lines)
- `npm run build`: **PASS** (production Angular build succeeded)

### 1.4 Follow-up UI Fixes & Shared Calendar (`<ui-date-picker>`)
- **PrimeNG DataTable alignment (`src/styles.scss`):** Added `.text-right` and `.text-center` overrides inside `.p-datatable-thead > tr > th` and `.p-datatable-tbody > tr > td` so numeric columns in Portfolio Stocks (`Quantity`, `Invested`, `Avg ₹`, `Charges`) and centered columns in Corporate Actions (`Priority`) align cleanly under their headers.
- **Shared Calendar Component (`src/app/shared/ui/date-picker/`):** Created `<ui-date-picker>` (`ControlValueAccessor` over ISO `yyyy-MM-dd` strings, exported from `src/app/shared/ui/index.ts`), styled with WealthLens dark-theme tokens (`#232323` panel, `#3a3a3a` borders, `#10a37f` accent active day, Today/Clear bar), and wired into Portfolio Stocks (From/To date filters) and Property Sales (all 8 date inputs).
- **Corporate Actions (`corporate-action-effect.ts`, `corporate-action-list.component.{ts,html}`):**
  - Added price-only `BUYBACK` tender-offer effect illustration (no longer shows *"terms aren't complete"* for tender buybacks like Matrimony.com @ ₹1,025).
  - Added missing backend `04e90c2` key dates to the detail modal timeline: `announcementDate`, `windowOpens`, `windowCloses`, `windowSettles`.
  - Formatted `actionPrice` with Indian number grouping (`₹1,025`) and removed stray spacing before punctuation.

---

## 3. Known Limitations & Backend Dependencies
- **`X-Held-Trades` CORS header (Backend gap BG-1):** Backend must expose `X-Held-Trades` in CORS `exposedHeaders` for cross-origin browsers to read it. Frontend already parses the header when present.
- **Per-holder transaction filtering on row expand:** `TransactionsResponse` does not currently include `accountHolderId`; expanded transactions are scoped by `stockCode` + `brokerName`. If the same stock is held under the same broker by two different account holders, transactions for that `(stockCode, brokerName)` will appear in both.

---

## 4. How to Run Locally
```bash
npm start
# Open http://localhost:4200 -> Investments Tracking (Portfolio Stocks & Property Sales) and Tax Filing (ITR panels)
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-17 | Documented completed implementation and verification results |
| 1.1 | 2026-12-17 | Added shared `<ui-date-picker>`, PrimeNG table alignment fix, and Corporate Actions buyback/timeline alignment |

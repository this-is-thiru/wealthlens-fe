# Phase 1 — Discovery: Property Sales, Portfolio Stocks & `(clicked)` Alignment

- **Feature slug:** `property-sales-stocks-click-fix`
- **Track:** Feature (Backlog #36; supersedes #28 `itr-workspace-click-handlers-fix`)
- **Backend source of truth (read-only):** `this-is-thiru/wealthlens` at commit `04e90c2` (16 Dec 2026)
- **Base API zone:** `@MeApi` (`/api/v1/me/portfolio/*`)

---

## 1. Plain-Language Overview

1. **Dead `<ui-button>` handlers across 9 panels (72 bindings):** `ButtonComponent` (`<ui-button>`) exposes no `(clicked)` `@Output()` — native `(click)` events bubble through the host element. Nine templates (Property Sales, Broker Import, and 7 ITR tax-filing panels) bind `(clicked)="..."`, which compiles cleanly in Angular but silently does nothing on click.
2. **Property Sales backend alignment & UX:** Users record land/building sales separately from broker trades so capital gains tax can compute cost, expenses, improvements, pre-2001 FMV valuation, sale agreement stamp duty value, and previous-owner history (for gift, will, inheritance, partition, liquidation, or dissolution). The current UI is missing 3 acquisition modes, 6 of 8 expense inputs, improvements, agreement, valuation, and previous-owner expenses/improvements; it also sends own acquisition expenses on non-purchase modes (causing backend 400 rejection), uses wrong improvement field names (`incurredOn`/`amountRupees`), allows same-day sale dates, and passes `description` instead of `message` to `<ui-empty-state>`.
3. **Portfolio Stocks backend alignment & UX:** Users view currently held positions grouped by `(stockCode, brokerName, accountHolderId)`, filter/search holdings, export to Excel, and expand a row to inspect underlying transactions. Currently, `Sold` is always `0` and `Net ₹` duplicates `Invested`; `Txns` is inaccurate (backend copies `buyTransactionIds` from the first lot only); `Type = SELL` returns nothing against holding lots; `/assets/search` can return 0-quantity lots; search matches `stock_code` only despite its placeholder; typing fires uncancelled per-keystroke requests; row expansion collides when the same stock is held across multiple brokers/holders; and `app-expansion-panel` clips tall content at `max-height: 3000px`.

---

## 2. Audit of `(clicked)` Bindings (72 Total Across 9 Files)

| # | File | `(clicked)` count |
|---|---|---:|
| 1 | `src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.html` | 8 |
| 2 | `src/app/features/investments-tracking/components/broker-import-panel/broker-import-panel.component.html` | 2 |
| 3 | `src/app/features/tax-filing/components/itr-computation-panel/itr-computation-panel.component.html` | 9 |
| 4 | `src/app/features/tax-filing/components/itr-diagnostics-panel/itr-diagnostics-panel.component.html` | 13 |
| 5 | `src/app/features/tax-filing/components/itr-documents-panel/itr-documents-panel.component.html` | 5 |
| 6 | `src/app/features/tax-filing/components/itr-profile-erasure-panel/itr-profile-erasure-panel.component.html` | 3 |
| 7 | `src/app/features/tax-filing/components/itr-profile-references-panel/itr-profile-references-panel.component.html` | 10 |
| 8 | `src/app/features/tax-filing/components/itr-salary-import-panel/itr-salary-import-panel.component.html` | 5 |
| 9 | `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.html` | 17 |
| **Total** | | **72** |

---

## 3. Verified Endpoints (`this-is-thiru/wealthlens@04e90c2`)

All paths relative to `/api/v1/me/portfolio` (`@MeApi`, authenticated JWT + CSRF on mutations).

| Method | Path | Purpose | Notes |
|---|---|---|---|
| `GET` | `/properties/sales` | List recorded property sales (`Pageable`) | Returns `PagedModel<PropertySaleResponse>`, sorted latest `sellDate` desc, `id` asc |
| `POST` | `/properties/sales` | Record a land/building sale | Body: `PropertySaleRequest`; returns `200 text/plain`; `400` on validation or duplicate fingerprint |
| `DELETE` | `/properties/sales/{id}` | Remove a recorded property sale | Returns `200 text/plain`; `400` if not found for caller |
| `GET` | `/stocks` | List grouped active holdings (`quantity > 0`) | Grouped by `(stockCode, brokerName, accountHolderId)`; sets `X-Held-Trades` header |
| `POST` | `/stocks/search` | Date-range grouped active holdings | Body: `{ dateRange: { startDate, endDate } }`; sets `X-Held-Trades` header |
| `POST` | `/assets/search` | Filtered raw holding lots (`AssetEntity`) | Body: `{ queryFilters }`; allowed keys: `stock_code`, `broker_name`, `asset_type`, `transaction_type`, `exchange_name`, `transaction_date`, `account_holder_id`; **may include 0-qty lots** |
| `POST` | `/stocks/download` | Export holdings Excel (`.xlsx`) | Body: `EntityExportRequest { entityName: 'assets', selectedColumns: [], queryFilters: [...] }`; returns `InputStreamResource` attachment |
| `POST` | `/transactions/search` | Paginated transactions (used on row expand) | Supports `queryFilters` including `stock_code` |

---

## 4. Verified Property Sales Contracts & Validation Rules

### 4.1 Enums
- **`AcquisitionMode` (allowed for property sales):** `PURCHASE`, `GIFT`, `WILL`, `INHERITANCE`, `PARTITION`, `LIQUIDATION`, `DISSOLUTION`
  - Received modes (requiring `previousOwner`): `GIFT`, `WILL`, `INHERITANCE`, `PARTITION`, `LIQUIDATION`, `DISSOLUTION`
- **`PropertyKind`:** `RESIDENTIAL_HOUSE`, `OTHER_LAND_OR_BUILDING` (optional)
- **`PropertyExpense`:** `STAMP_DUTY`, `REGISTRATION`, `BROKERAGE`, `LEGAL_FEE`
- **`PaymentMode` (for `agreement.payments`):** `ACCOUNT_PAYEE_CHEQUE`, `ACCOUNT_PAYEE_BANK_DRAFT`, `ELECTRONIC_CLEARING_SYSTEM`, `CREDIT_CARD`, `DEBIT_CARD`, `NET_BANKING`, `IMPS`, `UPI`, `RTGS`, `NEFT`, `BHIM_AADHAAR_PAY`, `CENTRAL_BANK_DIGITAL_CURRENCY`, `CASH`, `OTHER`

### 4.2 `PropertySaleRequest` & Nested DTOs
- `propertyName`: `string` (`@NotBlank`)
- `acquiredOn`: `yyyy-MM-dd` (`@NotNull`)
- `acquisitionMode`: `PropertyAcquisitionMode` (defaults to `PURCHASE` if omitted)
- `costRupees`: `number` (`> 0` for `PURCHASE`; `=== 0` for received modes)
- `acquisitionExpenses`: `Record<PropertyExpense, number>` (each `>= 0`; **MUST be `{}` empty for received modes**)
- `transferredOn`: `yyyy-MM-dd` (`@NotNull`, **strictly after** `acquiredOn`)
- `considerationRupees`: `number` (`> 0`)
- `transferExpenses`: `Record<PropertyExpense, number>` (each `>= 0`)
- `stampDutyValueRupees`: `number` (`> 0`, `@NotNull`)
- `agreement` (optional): `{ agreedOn: string (<= transferredOn), stampDutyValueRupees: number (> 0), payments: Array<{ paidOn: string (<= transferredOn), rupees: number (> 0), mode: PaymentMode }> }` — sum of `payments[].rupees <= considerationRupees`
- `improvements`: `Array<{ improvedOn: string, costRupees: number }>` — each `improvedOn` within `[acquiredOn, transferredOn]` inclusive, `costRupees > 0`
- `valuation` (optional, pre-2001 FMV election): `{ valuedOn: string, fairMarketValueRupees: number (> 0), stampDutyValueRupees?: number | null (> 0 if given) }`
- `previousOwner` (required for received modes, **must be omitted/null** for `PURCHASE`):
  - `acquiredOn`: `yyyy-MM-dd` (`<= request.acquiredOn`)
  - `costRupees` OR `fairMarketValueRupees`: **exactly one** (`> 0`), not both
  - `acquisitionExpenses`: `Record<PropertyExpense, number>` (each `>= 0`)
  - `improvements`: `Array<{ improvedOn: string, costRupees: number }>` — each `improvedOn` within `[previousOwner.acquiredOn, request.acquiredOn]` inclusive, `costRupees > 0`
- `taxedOnReceiptRupees` (optional): `number | null` (`> 0` if given)
- `propertyKind` (optional): `PropertyKind | null`
- `accountHolderId` (optional): `string | null`

### 4.3 `PropertySaleResponse`
Contains all fields above (except `accountHolderId`) plus `id: string`. Nullable fields: `stampDutyValueRupees`, `agreement`, `valuation`, `previousOwner`, `taxedOnReceiptRupees`, `propertyKind`.

---

## 5. Verified Portfolio Stocks Contracts & Gaps

- `AssetResponse` includes `stockCode`, `stockName`, `brokerName`, `accountHolder`, `accountHolderId`, `assetType`, `quantity`, `totalQuantity` (= `quantity`), `totalValue`, `price`, `brokerCharges`, `miscCharges`, `allocatedBuyCharges`, `allocatedBuyMiscCharges`, `transactionQuantities`, `daysHeld`.
- `EntityExportRequest` for `POST /stocks/download`: `{ entityName: 'assets', selectedColumns: [], queryFilters: [...] }` returns `.xlsx` blob with `Content-Disposition` filename.
- `ExpansionPanelComponent` (`src/app/shared/components/expansion-panel/expansion-panel.component.html`): uses `[style.maxHeight]="isExpanded ? '3000px' : '0'"`, which clips tall expanded content.

---

## 6. Backend Dependencies / Gaps (Out of Scope for Frontend Repo)

| # | Area | Backend Gap | Impact / Frontend Handling |
|---|---|---|---|
| BG-1 | CORS `X-Held-Trades` | Backend does not include `X-Held-Trades` in CORS `exposedHeaders` for cross-origin browsers. | Keep reading `X-Held-Trades` in `TransactionService` so it works as soon as backend exposes it; no frontend workaround possible. |
| BG-2 | `AssetResponse` `buyTransactionIds` | `PortfolioQueryService.combineAllDetailsOfEntities` copies `buyTransactionIds` from the first lot only. | Do not display inaccurate `Txns` column in holdings table. |
| BG-3 | `POST /assets/search` | Does not support `stock_name` filter and can return 0-quantity lots. | Filter out `quantity <= 0` client-side and apply client-side text refinement across `stockName`, `stockCode`, `assetType`, `brokerName`, `accountHolder`. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-17 | Initial discovery verified against `this-is-thiru/wealthlens@04e90c2` and frontend source |

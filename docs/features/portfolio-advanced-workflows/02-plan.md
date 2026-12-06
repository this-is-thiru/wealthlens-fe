# Phase 2 — Planning: Portfolio Advanced Workflows (`portfolio-advanced-workflows`)

- **Feature slug:** `portfolio-advanced-workflows`
- **Track:** Feature (approved under `Q0` GRANTED, `Q1` Option A)
- **Verified base:** `origin/development` at `e8c2b88`
- **Scope:** Strictly the **6 user-facing `@MeApi` `/api/v1/me/portfolio/*` endpoints** across `BrokerImportController` (2), `OutsourcedTradeMoveController` (1), and `PropertySaleController` (3). `ProfitAndLossRebuildController` (`@AdminApi` / `SUPER_USER`) is excluded and tracked under Feature #19 (`admin-operations-console`).

---

## 1. Component Architecture & API Data Flow

```mermaid
flowchart TD
    UT["UploadTransactionsComponent (/upload-transactions)"] --> BI["BrokerImportPanelComponent"]
    AH["AccountHoldersPanelComponent (Settings -> Account & Preferences)"] -->|"POST /account-holders/{id}/outsourced-from-own"| AHS["AccountHolderService (extended)"]
    INV["InvestmentsComponent (/investments)"] --> PS["PropertySalesPanelComponent"]

    BI --> PWS["PortfolioWorkflowsService (/api/v1/me/portfolio/*)"]
    PS --> PWS
    BI --> AHS
    PS --> AHS
    AH --> CDS["ConfirmDialogService (Danger)"]
    PS --> CDS
    BI --> NS["NotificationService"]
    PS --> NS
    AH --> NS
```

### Files to Create vs. Modify
| File | Action | Purpose |
|---|---|---|
| `src/app/features/investments-tracking/models/portfolio-workflows.model.ts` | Create | Typed DTOs & enums (`BrokerName`, `BrokerImportStartRequest`, `OutsourcedTradeMoveResponse`, `AcquisitionMode`, `PropertyKind`, `PropertyExpense`, `PropertyPreviousOwner`, `PropertySaleRequest`, `PropertySaleResponse`, `PagedPropertySales`) |
| `src/app/features/investments-tracking/services/portfolio-workflows.service.ts` + `.spec.ts` | Create | 5 endpoints (`POST /transactions/broker-imports`, `PUT /broker-import-starts`, `GET /properties/sales`, `POST /properties/sales`, `DELETE /properties/sales/{id}`), plain-text `responseType: 'text'` handling, Demo `GET` fixture, strict Demo mutation/upload blocking |
| `src/app/core/services/account-holder.service.ts` + `.spec.ts` | Modify | Add `moveOutsourcedFromOwn(targetHolderId: string)` calling `POST /api/v1/me/portfolio/account-holders/{id}/outsourced-from-own` (blocked in Demo mode) |
| `src/app/features/investments-tracking/components/broker-import-panel/broker-import-panel.component.{ts,html,spec.ts}` | Create | Standalone Broker Tradebook Import (file + broker + optional holder + optional Fyers exchange) & Broker Import Start Date (`PUT /broker-import-starts`) |
| `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.{ts,html}` | Modify | Mount `<app-broker-import-panel />` cleanly alongside existing template upload without altering existing upload logic |
| `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.{ts,html,spec.ts}` | Modify | Add **Move Outsourced Trades** action on non-own holders with Danger `ConfirmDialogService` and impact summary (`lots`, `transactions`, `tradeOutcomes`) |
| `src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.{ts,html,spec.ts}` | Create | Standalone Property Sales CRUD panel (paginated list, Create form with conditional `previousOwner` for `GIFT`/`WILL`/`INHERITANCE`, expense map, Danger `ConfirmDialogService` delete) |
| `src/app/features/investments-tracking/pages/investments/investments.component.{ts,html}` | Modify | Mount `<app-property-sales-panel />` cleanly separated from existing holdings/transactions |

---

## 2. Exact API Contracts & Workflows (All 6 Endpoints)

| # | Method & Path | Request / Validation | Response & UI Handling |
|---|---|---|---|
| 1 | `POST /api/v1/me/portfolio/transactions/broker-imports` | `FormData`: `file` (req, `.csv`/`.xlsx`/`.xls`, `<= 15 MB`), `brokerName` (`UPSTOX \| FYERS \| ZERODHA`, req), `accountHolderId?` (optional), `exchangeName?` (optional, shown when `FYERS`) | `responseType: 'text'` (`String`); displays server confirmation message in toast/status banner |
| 2 | `PUT /api/v1/me/portfolio/broker-import-starts` | JSON `{ brokerName, accountHolderId?: string \| null, startsOn: "yyyy-MM-dd" }` | `responseType: 'text'` (`String`); displays confirmation toast |
| 3 | `POST /api/v1/me/portfolio/account-holders/{id}/outsourced-from-own` | Path `id` (non-own holder); Danger `ConfirmDialogService` required before POST | JSON `OutsourcedTradeMoveResponse { lots, transactions, tradeOutcomes }`; displays moved counts banner/toast and refreshes holders |
| 4 | `GET /api/v1/me/portfolio/properties/sales` | Query `page`, `size` | JSON `PagedModel<PropertySaleResponse>`; paginated table with masked/formatted amounts |
| 5 | `POST /api/v1/me/portfolio/properties/sales` | JSON `PropertySaleRequest`: `propertyName` (req), `acquiredOn` (req), `transferredOn >= acquiredOn` (req), `acquisitionMode` (`PURCHASE \| GIFT \| WILL \| INHERITANCE`), `costRupees` (`> 0` for `PURCHASE`, `>= 0` otherwise), `considerationRupees > 0`, `stampDutyValueRupees > 0`, `acquisitionExpenses` & `transferExpenses` (`PropertyExpense` keys), `improvements[]`, conditional `previousOwner` (**required** for `GIFT`/`WILL`/`INHERITANCE`, **omitted** for `PURCHASE`) | `responseType: 'text'` (`String`); closes form, refreshes paginated list, shows success toast |
| 6 | `DELETE /api/v1/me/portfolio/properties/sales/{id}` | Path `id`; Danger `ConfirmDialogService` required | `responseType: 'text'` (`String`); refreshes list, shows success toast |

---

## 3. Validation, Error, Demo & Quality Matrices

- **RFC 9457 Error Handling:** `extractErrorMessage(err, fallback)` handles both JSON and `responseType: 'text'` JSON-stringified `ProblemDetail` payloads inside `role="alert"` banners with Retry on `GET`.
- **Demo Mode (`isDemo() === true`):**
  - `GET /properties/sales` returns static demo fixture with **0 HTTP calls**.
  - All 5 mutations (`broker-imports`, `broker-import-starts`, `outsourced-from-own`, `POST /properties/sales`, `DELETE /properties/sales/{id}`) are **disabled & blocked client-side** with **0 HTTP calls**.
- **Authenticated User Isolation:** Zero silent mock fallback on API errors; ownership enforced by JWT `@CallerEmail`.
- **Accessibility & Design System:** `scope="col"` on all `<th>`, explicit `id` + `<label for>`, `type="button"` on non-submit buttons, `role="alert"` on errors, `@theme` tokens only, registered PascalCase Lucide icons only (`Upload`, `FileSpreadsheet`, `Calendar`, `ArrowRight`, `Home`, `Plus`, `Trash2`, `RotateCw`, `AlertTriangle`, `CheckCircle2`, `Info`), `takeUntilDestroyed`.
- **Verification (Rule 7 Waiver + Rule 11 Docker-Free):** Vitest unit tests (`*.spec.ts`) + `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan for `portfolio-advanced-workflows` (6 `@MeApi` endpoints, Option A placements, validation/Demo/a11y matrices). |

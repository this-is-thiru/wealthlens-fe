# Phase 1 — Discovery: Portfolio Advanced Workflows (`portfolio-advanced-workflows`)

- **Feature slug:** `portfolio-advanced-workflows`
- **Track:** Feature (Feature #17; verified base `origin/development` at `e8c2b88`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch), package `com.thiru.wealthlens.portfolio.*`
- **Base API zone:** `@MeApi` (`/api/v1/me/portfolio/*`, authenticated session via `JwtAuthFilter` + `X-XSRF-TOKEN` on mutations)

---

## 1. Critical Scope Audit Finding (`ProfitAndLossRebuildController`)

- **`ProfitAndLossRebuildController`** (`POST /users/{email}/profit-and-loss/by-holder?dryRun=`) is annotated **`@AdminApi`** and **`@PreAuthorize("hasRole('SUPER_USER')")`** (not `@MeApi`).
- Per approved boundaries (keep `@AdminApi` out of user-facing PRs), `ProfitAndLossRebuildController` is **reassigned to Feature #19 (`admin-operations-console`)**, leaving **6 clean user-facing `@MeApi` endpoints** across 3 controllers in this feature.

---

## 2. Complete Verified Endpoint Inventory (3 Controllers, 6 Endpoints)

All paths below are relative to **`/api/v1/me/portfolio`**. All require `@MeApi` authentication (caller derived from JWT via `@CallerEmail`).

### 2.1 `BrokerImportController` (2 endpoints)
| Method | Path | Request / Parts | Response | Notes |
|---|---|---|---|---|
| `POST` | `/transactions/broker-imports` | `multipart/form-data`: `file` (`MultipartFile`, req), `brokerName` (`UPSTOX \| FYERS \| ZERODHA`, req), `accountHolderId` (optional; omitted = login's own holder), `exchangeName` (optional; used for Fyers files) | `200` `text/plain` (`String`) | Imports a broker's native tradebook as V2 trades alongside `/transactions/uploads` |
| `PUT` | `/broker-import-starts` | JSON `BrokerImportStartRequest { brokerName: BrokerName, accountHolderId?: string \| null, startsOn: "yyyy-MM-dd" }` | `200` `text/plain` (`String`) | Sets the start date from which broker imports for a `(broker, holder)` apply |

### 2.2 `OutsourcedTradeMoveController` (1 endpoint)
| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| `POST` | `/account-holders/{id}/outsourced-from-own` | Path param `id` (target account holder ID) | `200` `OutsourcedTradeMoveResponse { lots: number, transactions: number, tradeOutcomes: number }` | Moves `OUTSOURCED` trades from the login's own holder to the target account holder (irreversible bulk reassignment — requires Danger `ConfirmDialogService`) |

### 2.3 `PropertySaleController` (3 endpoints)
| Method | Path | Request / Query | Response | Notes |
|---|---|---|---|---|
| `GET` | `/properties/sales` | `page`, `size`, `sort` (`Pageable`) | `200` `PagedModel<PropertySaleResponse>` | Lists recorded land/building sales owned by caller |
| `POST` | `/properties/sales` | JSON `PropertySaleRequest` | `200` `text/plain` (`String`) | Records a land or building sale for capital gains |
| `DELETE` | `/properties/sales/{id}` | Path param `id` | `200` `text/plain` (`String`) | Removes a recorded property sale (requires Danger `ConfirmDialogService`) |

---

## 3. Verified DTOs, Enums & Validation Rules

### 3.1 Enums (Verbatim from Backend `master`)
- **`BrokerName`:** `'UPSTOX' | 'FYERS' | 'ZERODHA'`
- **`PropertyKind`:** `'RESIDENTIAL_HOUSE' | 'OTHER_LAND_OR_BUILDING'`
- **`PropertyExpense`:** `'STAMP_DUTY' | 'REGISTRATION' | 'BROKERAGE' | 'LEGAL_FEE'`
- **`AcquisitionMode`:** `'PURCHASE' | 'GIFT' | 'WILL' | 'INHERITANCE'` (full backend enum also includes `CORPORATE_ACTION | PARTITION | LIQUIDATION | DISSOLUTION | UNRECORDED`; `PropertySaleRequest` Javadoc specifies `PURCHASE` default, `GIFT`, `WILL`, or `INHERITANCE`).

### 3.2 `PropertySaleRequest` Fields & Validation
- **Required:**
  - `propertyName` (`@NotBlank string`)
  - `acquiredOn` (`@NotNull`, `"yyyy-MM-dd"`)
  - `costRupees` (`@PositiveOrZero number` — `> 0` for `PURCHASE`, `0` for `GIFT`/`WILL`/`INHERITANCE`)
  - `acquisitionExpenses` (`@NotNull Record<string, number>`, keys from `PropertyExpense`, may be `{}`)
  - `transferredOn` (`@NotNull`, `"yyyy-MM-dd"`, must be `>= acquiredOn`)
  - `considerationRupees` (`@Positive number`)
  - `transferExpenses` (`@NotNull Record<string, number>`, keys from `PropertyExpense`, may be `{}`)
  - `stampDutyValueRupees` (`@NotNull @Positive number`)
  - `improvements` (`@NotNull PropertyImprovement[]`, may be `[]`)
- **Optional / Conditional:**
  - `acquisitionMode?`: `'PURCHASE' | 'GIFT' | 'WILL' | 'INHERITANCE'` (defaults to `PURCHASE`)
  - `propertyKind?`: `'RESIDENTIAL_HOUSE' | 'OTHER_LAND_OR_BUILDING'`
  - `taxedOnReceiptRupees?`: `@Positive number`
  - `accountHolderId?`: `string` (reuses `AccountHolderService.list()` — omitted = login's own holder)
  - `previousOwner?`: **Required** when `acquisitionMode` is `GIFT`, `WILL`, or `INHERITANCE`; **refused** for `PURCHASE` (`{ acquiredOn, costRupees?, fairMarketValueRupees?, acquisitionExpenses, improvements }`)
  - `agreement?`, `valuation?`: optional structured sub-objects (left out when not applicable).

### 3.3 Response Type & Error Contracts
- **Plain-text responses:** `POST /transactions/broker-imports`, `PUT /broker-import-starts`, `POST /properties/sales`, and `DELETE /properties/sales/{id}` return `String` (`responseType: 'text'`). Note: existing `extractErrorMessage(err, fallback)` already handles `responseType: 'text'` JSON-stringified RFC 9457 `ProblemDetail` bodies!
- **Demo mode (`isDemo() === true`):**
  - `GET /properties/sales` returns static demo fixture with 0 HTTP calls.
  - All 5 mutation endpoints (`broker-imports`, `broker-import-starts`, `outsourced-from-own`, `POST /properties/sales`, `DELETE /properties/sales/{id}`) are **blocked client-side** with 0 HTTP calls.

---

## 4. Existing Frontend Assets to Reuse & UI Placement Question

- **Existing services to reuse:**
  - `AccountHolderService` (`@features/broker-charges/services/account-holder.service` or shared holder list) — already provides `list()` for `accountHolderId` dropdowns!
  - `ConfirmDialogService` (Danger confirmation for `DELETE /properties/sales/{id}` and `POST /account-holders/{id}/outsourced-from-own`).
  - `NotificationService` (`addNotification`), `extractErrorMessage`, `ui-*` primitives, and verified Lucide icons.

### Open Question for Thiru
- **`Q1` — UI Placement (Existing Routes vs. Dedicated Section):**
  - **Option A (Recommended — Zero New Top-Level Routes):** Integrate each workflow cleanly where users already perform that task:
    1. **Broker Tradebook Import & Import Start Date** → dedicated **Broker Tradebook Import** card/section inside `/upload-transactions` (alongside existing template upload, matching backend Javadoc `"beside the template upload at /transactions/uploads"`).
    2. **Property Sales (Land & Building CG)** → dedicated **Property Sales** card/panel inside `/tax-filing` Tab 1 or `/investments` (or a clean panel inside `/investments` alongside stocks & corporate actions — let's place it inside `/investments` or `/upload-transactions`? Better yet: **Property Sales** inside `/tax-filing` OR inside `/investments` — we can place **Broker Import** in `/upload-transactions`, **Outsourced Trade Move** in **Settings → Account & Preferences → Account Holders**, and **Property Sales** in `/investments` as a clean tab/panel!).
  - **Option B:** Place all 3 workflows together in a single new lazy route (e.g., `/portfolio-workflows`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery auditing `BrokerImportController` (2), `OutsourcedTradeMoveController` (1), `PropertySaleController` (3), and reassigning `@AdminApi` `ProfitAndLossRebuildController` to Feature #19. |

# Phase 1 — Discovery: Admin Operations Console — Milestone 3: Holdings & Instruments Admin (`admin-instruments-holdings`)

- **Feature slug:** `admin-instruments-holdings` (Milestone 3 of 3 — final `@AdminApi` `SUPER_USER` Console milestone)
- **Backend source audited (read-only):** `this-is-thiru/wealthlens` (`master` branch — `HoldingsAdminController`, `InstrumentAliasAdminController`, `InstrumentBondFactsAdminController`, `InstrumentFundSharesAdminController`, nested DTOs, `InstrumentAliasKind`, and `InstrumentFundSharesService`)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci` in Phase 4)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Plain-Language Overview

This final milestone wires the remaining **4 `@AdminApi` portfolio controllers (8 endpoints)** under `/api/v1/admin/portfolio/*`, enabling a `SUPER_USER` to:
1. **Inspect any user's holdings** (`stocks` and `mutual-funds`) by email.
2. **Manage the Instrument Alias Registry** (`ISIN`, `SCRIP_CODE`, `BROKER_SYMBOL` mappings used by broker tradebook imports).
3. **Manage Bond & Debenture Facts** (`listed`, `marketLinked` flags used by capital-gains classification).
4. **Manage Mutual Fund Holdings Shares per Tax Year** (5 basis-point allocations per `stockCode` + `taxYear` used to classify equity vs. debt mutual fund taxation).

---

## 2. Complete Endpoint & DTO Contracts (All 4 Controllers, 8 Endpoints)

All 8 endpoints are `@AdminApi` under `/api/v1/admin/portfolio`, require `@PreAuthorize("hasRole('SUPER_USER')")`, and return RFC 9457 `ProblemDetail` on `400/401/403/404/409/500`.

### 2.1 `HoldingsAdminController` (`/api/v1/admin/portfolio/users/{email}`)
| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/portfolio/users/{email}/stocks` | Path: `email` | `AdminHoldingAsset[]` (`stockCode`, `stockName`, `exchangeName`, `brokerName`, `assetType`, `quantity`, `price`, `maturityDate`) | Read-only lookup; inline Retry on error |
| `GET` | `/api/v1/admin/portfolio/users/{email}/mutual-funds` | Path: `email` | `AdminHoldingAsset[]` | Read-only lookup; inline Retry on error |

### 2.2 `InstrumentAliasAdminController` (`/api/v1/admin/portfolio/instrument-aliases`)
| Method | Path | Request | Response | Validation Rules |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/portfolio/instrument-aliases` | Query: `page`, `size` | `PagedAdminResponse<InstrumentAliasResponse>` (`kind`, `brokerName`, `value`, `stockCode`) | Paginated registry |
| `POST` | `/api/v1/admin/portfolio/instrument-aliases` | Body: `{ aliases: InstrumentAliasRequest[] }` (`@NotEmpty`) | `InstrumentAliasRegistration` (`created: string[]`, `skipped: string[]`) | **`kind`:** `'ISIN' \| 'SCRIP_CODE' \| 'BROKER_SYMBOL'`. **Strict rule:** `brokerName` MUST be `null`/omitted for `ISIN`, and **required** (`BrokerName`) for `SCRIP_CODE` & `BROKER_SYMBOL`. Atomic & idempotent. |

### 2.3 `InstrumentBondFactsAdminController` (`/api/v1/admin/portfolio/instrument-bond-facts`)
| Method | Path | Request | Response | Validation Rules |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/portfolio/instrument-bond-facts` | Query: `page`, `size` | `PagedAdminResponse<InstrumentBondFactsResponse>` (`stockCode`, `listed`, `marketLinked`) | Paginated registry |
| `POST` | `/api/v1/admin/portfolio/instrument-bond-facts` | Body: `{ bonds: InstrumentBondFactsRequest[] }` (`@NotEmpty`) | `BondFactsRegistration` (`created: string[]`, `skipped: string[]`) | `stockCode` (`@NotBlank`), `listed` (`boolean`), `marketLinked` (`boolean`). Atomic & idempotent. |

### 2.4 `InstrumentFundSharesAdminController` (`/api/v1/admin/portfolio/instrument-fund-shares`)
| Method | Path | Request | Response | Validation Rules |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/portfolio/instrument-fund-shares` | Query: `page`, `size` | `PagedAdminResponse<InstrumentFundSharesResponse>` (`stockCode`, `taxYear`, 5 `*BasisPoints` ints) | Paginated registry |
| `POST` | `/api/v1/admin/portfolio/instrument-fund-shares` | Body: `{ funds: InstrumentFundSharesRequest[] }` (`@NotEmpty`) | `FundSharesRegistration` (`created: string[]`, `skipped: string[]`) | `stockCode` (`@NotBlank`), `taxYear` (`YYYY-YYYY`, consecutive years e.g. `2025-2026`), 5 integer basis-point fields (`0`–`10000`, `6500` = `65%`, `0` when not held — never omitted). Atomic & idempotent. |

---

## 3. Existing Frontend Audit & Placement

- **Already delivered (Milestones 1 & 2, PRs #48 & #49):**
  - `/admin` lazy route with `[authGuard, blockDemoGuard, superUserGuard]`, `HeaderComponent` `SUPER_USER`-only `Admin` link (`isSuperUser() && !isDemo()`), and 5 tabs in `AdminConsoleComponent`.
  - `ALLOWED_BROKERS` (`BrokerName`) already exported from `@models/asset-request.model` — reuse directly for `SCRIP_CODE` / `BROKER_SYMBOL` alias registration!
- **Milestone 3 Placement:**
  - Add 6th tab **`Holdings & Instruments`** (`value: 'holdings-instruments'`, icon `'Layers'`) in `AdminConsoleComponent` hosting `<app-admin-instruments-panel>` with 4 segmented sub-tabs: **User Holdings**, **Aliases**, **Bond Facts**, **Fund Shares**.
  - Zero Demo/mock fallback; zero auto-retry on mutations; inline Retry on read-only queries.

---

## 4. Open Questions & Decisions Needed

- **None.** Scope (all 8 remaining `@AdminApi` endpoints), placement (6th tab inside `/admin`), and `Q0` (Rule 7 Vitest waiver) are already approved.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 1 Discovery for Milestone 3 (`admin-instruments-holdings`): all 4 controllers (8 endpoints), conditional `ISIN` vs broker `brokerName` rule, `YYYY-YYYY` `taxYear` format, and 5 basis-point fields verified verbatim from backend `master`. |

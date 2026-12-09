# Phase 1 — Discovery: Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`admin-isin-alignment`)

- **Feature slug:** `admin-isin-alignment` (Row `#24`)
- **Track:** Feature (Feature B — `W-488`, `W-521`, `W-522`, `W-523`, `W-532`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`)
- **Frontend baseline:** `origin/development` at `e3a21f7`

---

## 1. Plain-Language Summary
Backend `master` (`e6b33b5`) introduced four new `SUPER_USER`-only `@AdminApi` endpoints and full ISIN lifecycle tracking across the instrument registry, corporate actions, trades, and holdings reconciliation:
1. **Tax Job Failures Dead-Letter Queue (`W-488`):** Lets a `SUPER_USER` view open job refusals (newest first, paginated) and dismiss them once resolved.
2. **Dated ISIN Validity (`W-521`):** Lets a `SUPER_USER` record the inclusive `validFrom` / `validTo` dates on an ISIN alias (either end open, or both null to reopen) so a stock code that changed ISIN resolves unambiguously on every historical trade date.
3. **Stock Code Fold (`W-532`):** Lets a `SUPER_USER` fold a duplicate/typo stock code into its canonical code across 11 tables without creating a corporate action, reporting exact moved row counts.
4. **ISINs in Corporate Actions, Trades & Reconciliation (`W-522`, `W-523`):** Adds `CorporateActionType.ISIN_CHANGE`, `toIsin`, `DemergerStockDto.isin`, optional `isin` on `AssetRequest` / `TransactionResponse`, and `isinNotice` warnings on `HoldingsReconciliation.Line`.

---

## 2. Complete Verified Endpoint Inventory (4 New `@AdminApi` Endpoints)

All 4 endpoints require `@AdminApi` authentication + `@PreAuthorize("hasRole('SUPER_USER')")` + non-Demo isolation.

| # | Controller | Method | Full Path | Request | Response | Errors |
|---|---|---|---|---|---|---|
| 1 | `TaxJobController` | `GET` | `/api/v1/admin/tax/jobs/failures` | Query: `page`, `size`, `sort` (`Pageable`) | `200` `PagedModel<JobFailureResponse>` | `401`/`403` |
| 2 | `TaxJobController` | `DELETE` | `/api/v1/admin/tax/jobs/failures/{id}` | Path: `id` (URL-encoded) | `204 No Content` | `401`/`403`/`404` |
| 3 | `InstrumentAliasAdminController` | `PUT` | `/api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity` | Path: `isin`; JSON `IsinValidityRequest` | `200` `InstrumentAliasResponse` | `400` (unregistered ISIN, `validFrom > validTo`, or date overlap with another ISIN of same code) / `401`/`403` |
| 4 | `StockCodeAdminController` *(new)* | `POST` | `/api/v1/admin/portfolio/stock-codes/{stockCode}/fold` | Path: `stockCode`; JSON `StockCodeFoldRequest` | `200` `StockCodeFold` | `400` (`stockCode === toStockCode`, blank fields, or both codes have registered ISINs) / `401`/`403` |

---

## 3. Exact Verified DTOs, Fields & Validation Rules

### 3.1 `JobFailureResponse` (`W-488`)
```ts
export interface JobFailureResponse {
  id: string;
  job: string;
  subject: string;
  reason: string;
  failedAt: string; // ISO LocalDateTime (no @JsonFormat)
}
```

### 3.2 `InstrumentAliasRequest`, `InstrumentAliasResponse`, `IsinValidityRequest` (`W-521`)
- `InstrumentAliasRequest`: adds optional `validFrom?: string | null` and `validTo?: string | null` (`yyyy-MM-dd`, valid for `kind === 'ISIN'` only; non-ISIN kinds must omit/`null` them).
- `InstrumentAliasResponse`: adds `validFrom: string | null` and `validTo: string | null`.
- `IsinValidityRequest`: `{ validFrom: string | null; validTo: string | null }` (inclusive bounds; `null` = open end; both `null` = reopen; client validates `validFrom <= validTo` when both are set).

### 3.3 `StockCodeFoldRequest` & `StockCodeFold` (`W-532`)
- `StockCodeFoldRequest`: `{ toStockCode: string; toStockName: string }` (both `@NotBlank`; client guards `stockCode !== toStockCode`).
- `StockCodeFold`: `{ lots, transactions, heldTrades, saleOutcomes, aliases, fundShares, bondFacts, chargeProfiles, recordedCharges, corporateActions, guards }` (11 integer counts; idempotent second call returns all `0`).

### 3.4 Corporate Actions ISIN (`W-523`)
- `CorporateActionType`: adds `'ISIN_CHANGE'`.
- `CorporateActionDto` & `CorporateActionResponse`: add `toIsin?: string | null`; `DemergerStockDto` adds `isin?: string | null`.
- **Exact backend validation rules (`CorporateActionService.java`):**
  - `ISIN_CHANGE`: `toIsin` is **required** (12-char ISIN shape `^[A-Z]{2}[A-Z0-9]{9}[0-9]$`, no outer whitespace).
  - `STOCK_SPLIT`, `DEMERGER`, `NAME_OR_SYMBOL_CHANGE`: `toIsin` is **optional** — when blank, MUST be omitted / `null` (blank string `""` is refused with `400`).
  - All other types (`BONUS`, `DIVIDEND`, `BUYBACK`, `RIGHTS_ISSUANCE`): `toIsin` MUST be omitted / `null` (backend refuses `toIsin` on them).
  - `DEMERGER` child stock `isin`: optional — when blank, MUST be omitted / `null` (blank `""` is refused with `400`).

### 3.5 Portfolio Trades & Holdings Reconciliation (`W-522`, `W-523`)
- `AssetRequest` & `TransactionsResponse`: add optional `isin?: string | null` (applicable to depository securities: `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`; none for `FD`, `INSURANCE`, `LAND_OR_BUILDING`).
- `HoldingsReconciliation.Line`: add optional `isinNotice?: string | null` (surfaced as a warning badge/note on reconciliation rows when present).

---

## 4. Existing Frontend Alignment Surface
| Area | Existing Frontend Files to Extend |
|---|---|
| **Admin Tax Jobs Failures** | `src/app/features/admin/models/admin-operations.model.ts`, `admin-operations.service.{ts,spec.ts}`, `admin-console.component.{ts,html,spec.ts}` (Tax Jobs tab) |
| **Admin ISIN Validity & Stock Code Fold** | `src/app/features/admin/models/admin-instruments.model.ts`, `admin-instruments.service.{ts,spec.ts}`, `admin-instruments-panel.component.{ts,html,spec.ts}` (Aliases sub-tab + new 5th `Stock Code Fold` sub-tab) |
| **Corporate Actions (`ISIN_CHANGE` & `toIsin`)** | `src/app/shared/models/corporate-action.model.ts`, `src/app/features/investments-tracking/components/add-corporate-action/*`, `corporate-action-list/*` |
| **Trades `isin` & Reconciliation `isinNotice`** | `src/app/shared/models/asset-request.model.ts`, `src/app/shared/models/transactions-response.model.ts`, `src/app/features/portfolio-analytics/models/portfolio-analytics-api.model.ts`, `holdings-reconciliation-panel.component.*` |

---

## 5. Gaps, Risks & Open Questions
- **No backend gaps:** All 4 endpoints, DTOs, and validation rules are completely verified on backend `master` (`e6b33b5`).
- **Risk #1 (Blank `toIsin` / `isin` strings):** Sending `""` instead of `null`/omitted causes `400` in `CorporateActionService.validateToIsin()` and `validateDemergerData()`. Normalize empty strings to `null` / omit before sending.
- **Risk #2 (Irreversible Stock Code Fold):** Folding moves rows across 11 tables; must require a Danger `ConfirmDialogService` modal naming source code → target code + target name before calling `POST /stock-codes/{stockCode}/fold`.
- **Open questions:** None.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 1 Discovery auditing all 4 new `@AdminApi` endpoints and ISIN contracts on backend `master` (`e6b33b5`) vs frontend `origin/development` (`e3a21f7`). |

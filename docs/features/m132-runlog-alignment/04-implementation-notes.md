# Implementation Notes — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

- **Branch:** `feature/m132-runlog-alignment` (branched from `origin/development` at `75f58ee`)
- **Backend contract source (read-only):** `origin/m1.32-runlog` at `ef82ed5e`
- **Git state:** All changes are **uncommitted** (zero staging, commits, pushes, or PRs per Phase 5 stopping-point instructions).

## 1. Summary of Changes by Work Item

### WI-1 — Security Movements Ledger (`W-540h1`, `W-540n1`, `W-526`)
- Added typed models in `src/app/shared/models/security-movement.model.ts` (`MovementDirection`, `MovementReasonCode`, `SecurityMovementRequest`, `SecurityMovementResponse`).
- Added `@MeApi` `SecurityMovementService` (`POST` & `GET /api/v1/me/portfolio/movements`) + unit tests in `src/app/features/investments-tracking/services/security-movement.service{.ts,.spec.ts}`.
- Added `SecurityMovementsPanelComponent` (`.ts`, `.html`, `.spec.ts`) supporting:
  - Recording IPO allotment (`IPO_CREDIT`), ESOP (`ESOP_CREDIT` with `allotmentOrTransferDate`), Gift (`GIFT`), and Family Transfer (`FAMILY_TRANSFER` with `previousOwnerAcquisitionDate` and `counterpartyHolderId`).
  - Demo-mode write guard, inline validation, filterable ledger table, and error sanitization via `extractErrorMessage()`.
- Wired into `TempCorporateTabsComponent` under a new 4th tab **`Movements & Transfers`** (`'movements'`, sub-view `'movements'`) alongside `CustodyTransfersPanelComponent`.
- Confirmed `PropertySaleRequest` diff on `origin/m1.32-runlog` is a Javadoc import cleanup only — zero API contract or UI form changes required.

### WI-2 — Own-Account Custody Transfers (`W-525a`, `W-525b`)
- Added typed models in `src/app/shared/models/custody-transfer.model.ts` (`CustodyTransferRequest`, `CustodyTransferResponse`, `CustodyTransferLotResponse`).
- Added `@MeApi` `CustodyTransferService` (`POST`, `GET`, `DELETE /api/v1/me/portfolio/custody-transfers`) + unit tests in `src/app/features/investments-tracking/services/custody-transfer.service{.ts,.spec.ts}`.
- Added `CustodyTransfersPanelComponent` (`.ts`, `.html`, `.spec.ts`) supporting:
  - Recording broker-to-broker own-account transfers with client-side `fromBroker !== toBroker` validation, optional DP charges, and optional comma/newline-separated `sourceLotIds`.
  - Filterable transfer ledger with `includeVoided` toggle and expandable FIFO/explicit lot-link inspection (`CustodyTransferLotResponse[]`).
  - Danger-confirmed **Undo Transfer** (`ConfirmDialogService`) calling `DELETE /{id}`.
- Wired into `TempCorporateTabsComponent` under **`Movements & Transfers`** (sub-view `'transfers'`).

### WI-3 — Staged Corporate-Action Review Queue & New Action Shapes (`W-540q1`, `W-540q2`, `W-540i1`, `W-540i2`, `W-564`)
- Updated `CorporateActionType` in `src/app/shared/models/corporate-action.model.ts` with the 7 new backend enum values: `CONSOLIDATION_WITH_CASH`, `SCHEME_MERGER`, `SEGREGATED_PORTFOLIO`, `RIGHTS_ENTITLEMENT`, `RIGHTS_ENTITLEMENT_LAPSE`, `PARTLY_PAID_CALL`, and `BOND_FACE_VALUE_REDUCTION`.
- Added `src/app/features/admin/models/staged-corporate-action.model.ts` and `@AdminApi` `StagedCorporateActionService` (+ spec) covering:
  - `POST /api/v1/admin/corporate-actions/staged/import` (multipart `exchange`, `file`, `heldOnly`)
  - `GET /api/v1/admin/corporate-actions/staged` (`status`, `page`, `size`)
  - `POST /api/v1/admin/corporate-actions/staged/{id}/promote` (`CorporateActionDto`)
  - `POST /api/v1/admin/corporate-actions/staged/{id}/reject` (`{ reviewNote }`)
- Added `StagedCorporateActionsPanelComponent` (`.ts`, `.html`, `.spec.ts`) and mounted it as the 3rd tab **`Staged Review Queue`** (`'staged'`) in `AdminCorporateActionsComponent` (`/admin/corporate-actions`).
- Updated `AddCorporateActionComponent` (`.ts`, `.html`, `.spec.ts`) with all 7 new action types, badge tones, and `BUYBACK` tender window inputs (`announcementDate`, `windowOpens`, `windowCloses`, `windowSettles`) plus required `actionPrice`, `windowOpens`, and `windowCloses` validation per `W-564`.

### WI-4 — Charges Instrument Profile Drift (`W-221a`) & Fyers Intraday Hint (`W-570`)
- Added `ChargeInstrumentDrift` to `src/app/features/broker-charges/models/broker-charges.model.ts`.
- Added `getInstrumentProfileDrift()` (`GET /api/v1/admin/charges/instrument-profiles/drift`) and `applyShippedInstrumentProfile(stockCode, startDate)` (`PUT /api/v1/admin/charges/instrument-profiles/{stockCode}/shipped?startDate=...`) to `BrokerChargesService` (+ spec).
- Added **Shipped Instrument Profile Drift** card to `AdminConsoleComponent` (`/admin/charges`) with Refresh, differing-fields badges, and Danger-confirmed **Apply Shipped** action, loaded alongside schedule drift.
- Updated `BROKER_FORMAT_SPECS.FYERS.note` in `src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.ts` to document backend support for `Delivery`, `Intraday`, and `"-"` product types (`W-570`).

### WI-6 — Post-Merge `master` (`eb827aa`) Alignment & Calendar Consistency (18 Dec 2026)
- **Zerodha `ipoCreditDate` (`W-540l2`):** Added `ipoCreditDates?: string[]` to `BrokerImportRequest`, appended repeatable `ipoCreditDate` form parts in `TransactionService.importBrokerTradebook()`, and added optional `(Symbol, Depository Credit Date)` rows to `BrokerTradebookUploadComponent` when `brokerName === 'ZERODHA'`.
- **All 16 `CorporateActionType` values:** Added `'MERGER'` to `CorporateActionType`, added plain-English labels/filters for all 16 types in `CorporateActionListComponent`, and added `Merger` to `StagedCorporateActionsPanelComponent`.
- **Staged Corporate Actions (`W-579` & `PagedModel`):** Fixed `PagedModel` pagination (`res?.page?.totalElements` / `res?.page?.totalPages`) and displayed `skippedNotHeldCodes` after CSV import.
- **Shared `<ui-date-picker>` & Movements filters:** Replaced all 10 remaining native `type="date"` inputs across `StagedCorporateActionsPanel` (6), `CustodyTransfersPanel` (1), and `SecurityMovementsPanel` (3) (`0` remaining in `src/`), and added `brokerName` + `accountHolderId` filters to `SecurityMovementsPanel`.
- **Re-verified (18 Dec 2026):** `typecheck` PASS · `lint` PASS (0 errors/warnings) · `format:check` PASS (13 changed files) · `test:ci` PASS (**541/541 tests**) · `build` PASS (0 warnings).

## 2. Files Created / Modified
**Created:**
- `src/app/shared/models/security-movement.model.ts`
- `src/app/shared/models/custody-transfer.model.ts`
- `src/app/features/investments-tracking/services/security-movement.service.ts` (+ `.spec.ts`)
- `src/app/features/investments-tracking/services/custody-transfer.service.ts` (+ `.spec.ts`)
- `src/app/features/investments-tracking/components/security-movements-panel/security-movements-panel.component.{ts,html,spec.ts}`
- `src/app/features/investments-tracking/components/custody-transfers-panel/custody-transfers-panel.component.{ts,html,spec.ts}`
- `src/app/features/admin/models/staged-corporate-action.model.ts`
- `src/app/features/admin/services/staged-corporate-action.service.ts` (+ `.spec.ts`)
- `src/app/features/admin/components/staged-corporate-actions-panel/staged-corporate-actions-panel.component.{ts,html,spec.ts}`

**Modified:**
- `src/app/shared/models/corporate-action.model.ts`
- `src/app/features/investments-tracking/components/temp-corporate-tabs/temp-corporate-tabs.component.{ts,html,spec.ts}`
- `src/app/features/investments-tracking/components/add-corporate-action/add-corporate-action.component.{ts,html,spec.ts}`
- `src/app/features/investments-tracking/components/upload-transactions/upload-validation.util.ts`
- `src/app/features/admin/pages/admin-corporate-actions/admin-corporate-actions.component.{ts,html,spec.ts}`
- `src/app/features/broker-charges/models/broker-charges.model.ts`
- `src/app/features/broker-charges/services/broker-charges.service.{ts,spec.ts}`
- `src/app/features/admin/pages/admin-console/admin-console.component.{ts,html,spec.ts}`

## 3. Automated Verification Results (Docker-Free, Rule 11)
| Check | Command | Result |
|---|---|---|
| Format check | `npm run format:check` | PASS (41 changed files formatted) |
| Lint | `npm run lint` | PASS (0 errors, 0 warnings) |
| Typecheck | `npm run typecheck` | PASS (`ngc` + `tsc` 0 errors) |
| Unit tests (`test:ci`) | `npm run test:ci` | PASS — **116/116 test files, 530/530 tests** |
| Coverage (All files) | `npm run test:ci` | **75.93%** Stmts · **65.36%** Branch · **71.86%** Funcs · **76.82%** Lines |
| Production build | `npm run build` | PASS (`dist/wealthlens`, 767.35 kB raw / 179.71 kB transfer) |
| Hardcoded `/api/v1` UI check | Template scan across `src/app/**/*.html` | PASS (0 visible `/api/v1/...` strings in rendered UI) |

## 4. Deviations, Limitations & Backend Dependencies
- **Backend branch status:** The backend developer is still finalizing a few unit tests on `m1.32-runlog`. All frontend payloads, query params, enums, and response models were verified directly against `origin/m1.32-runlog` (`ef82ed5e`) Java source and tested with `HttpTestingController`. End-to-end manual execution against a running backend awaits the backend branch passing its test suite.
- **AssetType dropdowns:** `AssetType` in the frontend model supports `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE` (ETFs are represented under `EQUITY` in WealthLens). Used `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND` in movement/transfer/staged forms.
- **Complex multi-leg custom `legs[]` editor:** `StagedCorporateActionsPanelComponent` preserves any backend-proposed `legs` inside `proposedPayloadJson` when promoting, while exposing standard editable fields. A full visual multi-leg builder for rare exotic schemes can be added as a follow-up if needed.

## 5. How to Run Locally
```powershell
npm install
npm start
# Run checks:
npm run verify; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run test:ci; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Documented Phase 4 implementation and automated verification results. |
| 1.1 | 2026-12-18 | Added `WI-6` post-merge `master` (`eb827aa`) alignment changes and re-verification results (541/541 tests pass). |

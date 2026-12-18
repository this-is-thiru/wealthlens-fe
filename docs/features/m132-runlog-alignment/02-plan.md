# Plan — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

| Field | Value |
|---|---|
| Slug | `m132-runlog-alignment` |
| Branch | `feature/m132-runlog-alignment` (from `origin/development` `75f58ee`; uncommitted until Phase 5 review) |
| Date | 2026-12-16 |

---

## 1. Architecture & Integration Plan

### WI-1 — Security Movements Ledger (`@MeApi`, `/investments-tracking`)
1. **Models (`src/app/shared/models/security-movement.model.ts`):** `AcquisitionMode`, `MovementDirection`, `MovementReasonCode`, `SecurityMovementRequest`, `SecurityMovementResponse`.
2. **Service (`src/app/features/investments-tracking/services/security-movement.service.ts` + `.spec.ts`):**
   - `record(req: SecurityMovementRequest): Observable<SecurityMovementResponse>` (`POST /api/v1/me/portfolio/movements`)
   - `list(filters?): Observable<SecurityMovementResponse[]>` (`GET /api/v1/me/portfolio/movements`)
3. **UI (`src/app/features/investments-tracking/components/security-movements-panel/` + `.spec.ts`):**
   - Form to record IPO, ESOP (with `allotmentOrTransferDate`), Gift, and Family Transfer (`previousOwnerAcquisitionDate`, `counterpartyHolderId`) movements, plus filterable history table.
   - Mounted as a clean 4th tab (**Movements & Transfers**) inside `TempCorporateTabsComponent` (with sub-toggle between **Security Movements** and **Custody Transfers** so the top-level tab bar stays tidy at 4 tabs!).
   - *PropertySaleRequest check:* Verified import-only diff in backend — no UI mutation needed.

### WI-2 — Own-Account Custody Transfers (`@MeApi`, `/investments-tracking`)
1. **Models (`src/app/shared/models/custody-transfer.model.ts`):** `CustodyTransferRequest`, `CustodyTransferLotResponse`, `CustodyTransferResponse`.
2. **Service (`src/app/features/investments-tracking/services/custody-transfer.service.ts` + `.spec.ts`):**
   - `record(req)` (`POST /api/v1/me/portfolio/custody-transfers`)
   - `list(filters?)` (`GET /api/v1/me/portfolio/custody-transfers`)
   - `undo(id)` (`DELETE /api/v1/me/portfolio/custody-transfers/{id}`)
3. **UI (`src/app/features/investments-tracking/components/custody-transfers-panel/` + `.spec.ts`):**
   - Form to record own-account broker-to-broker transfers (`fromBroker !== toBroker`, `assetType`, `stockCode`, `quantity`, `transferDate`, optional `dpCharge`, `notes`, `sourceLotIds`), expandable lot-link detail view, and Danger `ConfirmDialogService`-guarded **Undo Transfer** action.
   - Mounted alongside Security Movements under the **Movements & Transfers** tab in `TempCorporateTabsComponent`.

### WI-3 — Staged Corporate-Action Review Queue & New Action Shapes (`@AdminApi`, `/admin/corporate-actions`)
1. **Models (`src/app/shared/models/corporate-action.model.ts` & `src/app/features/admin/models/staged-corporate-action.model.ts`):**
   - Extend `CorporateActionType` with all 7 new backend enum values (`CONSOLIDATION_WITH_CASH`, `SCHEME_MERGER`, `SEGREGATED_PORTFOLIO`, `RIGHTS_ENTITLEMENT`, `RIGHTS_ENTITLEMENT_LAPSE`, `PARTLY_PAID_CALL`, `BOND_FACE_VALUE_REDUCTION`).
   - Add `announcementDate`, `windowOpens`, `windowCloses`, `windowSettles` to `CorporateActionDto`.
   - Create `StagedCorporateActionStatus`, `StagedCorporateActionResponse`, `StagedCorporateActionImportResult`, `StagedCorporateActionRejectRequest`.
2. **Service (`src/app/features/admin/services/staged-corporate-action.service.ts` + `.spec.ts`):**
   - `importCsv(exchange, file, heldOnly)` (`POST /api/v1/admin/corporate-actions/staged/import`)
   - `list(status?, page, size)` (`GET /api/v1/admin/corporate-actions/staged`)
   - `promote(id, reviewedAction)` (`POST /api/v1/admin/corporate-actions/staged/{id}/promote`)
   - `reject(id, reviewNote)` (`POST /api/v1/admin/corporate-actions/staged/{id}/reject`)
3. **UI (`src/app/features/admin/components/staged-corporate-actions-panel/` + `.spec.ts` & updates to `AdminCorporateActionsComponent`, `AddCorporateActionComponent`):**
   - Add **Staged Review Queue** tab in `AdminCorporateActionsComponent` (`/admin/corporate-actions`): NSE/BSE CSV upload (`heldOnly` toggle + 4-count import receipt), status-filtered paginated queue, **Promote** (pre-filled JSON/form modal or inline review) and Danger-confirmed **Reject** with review note.
   - Update `AddCorporateActionComponent` to include all 7 new `CorporateActionType` options and optional/buyback tender window fields (`windowOpens`, `windowCloses`, `windowSettles`, `announcementDate`) + required buyback offer price & window validation (`W-564`).

### WI-4 — Charges Instrument Profile Drift (`W-221a`) & Fyers Intraday Hint (`W-570`)
1. **Model & Service (`broker-charges.model.ts`, `broker-charges.service.ts` + `.spec.ts`):**
   - Add `ChargeInstrumentDrift` (`stockCode`, `startDate`, `fileName`, `differingFields`).
   - Add `getInstrumentProfileDrift()` (`GET /api/v1/admin/charges/instrument-profiles/drift`) and `applyShippedInstrumentProfile(stockCode, startDate)` (`PUT /api/v1/admin/charges/instrument-profiles/{stockCode}/shipped?startDate=...`).
2. **UI (`admin-console.component.{ts,html,spec.ts}`):**
   - Add **Instrument Profile Drift Monitor** card inside `/admin/charges` with Refresh + Danger-confirmed **Apply Shipped Profile** button per drifted row.
3. **Fyers Upload Hint (`upload-validation.util.ts`):**
   - Update FYERS note to reflect backend `W-570` support for `Delivery`, `Intraday`, and `-` product types and trimmed order IDs.

---

## Follow-up Alignment Plan (`WI-6`, 18 Dec 2026)
1. **WI-6.1 (`W-540l2` Zerodha `ipoCreditDate`):** Add `ipoCreditDates?: string[]` to `BrokerImportRequest`, append repeatable `ipoCreditDate` in `TransactionService.importBrokerTradebook()`, and add optional `(Symbol, Depository Credit Date)` rows in `BrokerTradebookUploadComponent` for `ZERODHA`.
2. **WI-6.2 (All 16 `CorporateActionType`s):** Add `'MERGER'` to `CorporateActionType`, add all 16 plain-English filter/label options in `CorporateActionListComponent`, and add `Merger` to `StagedCorporateActionsPanelComponent`.
3. **WI-6.3 (`W-579` Staged Corporate Actions):** Parse `PagedModel` `page.totalElements` / `page.totalPages` (with top-level fallback) and display `skippedNotHeldCodes` after CSV import.
4. **WI-6.4 (`<ui-date-picker>` & Movements Filters):** Migrate all 10 native `type="date"` inputs in `StagedCorporateActionsPanel` (6), `CustodyTransfersPanel` (1), and `SecurityMovementsPanel` (3) to `<ui-date-picker>`, and expose `brokerName` + `accountHolderId` filters in `SecurityMovementsPanel`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 2 plan for all 4 `m1.32-runlog` areas. |
| 1.1 | 2026-12-18 | Added follow-up alignment plan (`WI-6.1`–`WI-6.4`). |

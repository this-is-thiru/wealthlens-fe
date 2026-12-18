# Discovery — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

| Field | Value |
|---|---|
| Slug | `m132-runlog-alignment` |
| Backend Source of Truth | `origin/m1.32-runlog` (`ef82ed5e`) vs prior alignment (`e514944`) |
| Frontend Base | `origin/development` (`75f58ee`) |
| Date | 2026-12-16 |

---

## 1. Authoritative Backend API Contracts Verified from `origin/m1.32-runlog`

### Area 1 — Security Movements Ledger (`W-540h1`, `W-540n1`, `W-526`)
Controller: `SecurityMovementController` (`@MeApi`, `/api/v1/me/portfolio/movements`)
- **`POST /api/v1/me/portfolio/movements`** (`201 Created`)
  - Request (`SecurityMovementRequest`):
    - `accountHolderId?: string | null` (omit/null = own account)
    - `brokerName?: BrokerName | null`
    - `assetType?: AssetType | null`
    - `stockCode: string` (`@NotBlank`)
    - `stockName?: string | null`
    - `isin?: string | null`
    - `direction: MovementDirection` (`'CREDIT' | 'DEBIT'`, `@NotNull`)
    - `reasonCode: MovementReasonCode` (`'IPO_CREDIT' | 'ESOP_CREDIT' | 'GIFT' | 'FAMILY_TRANSFER' | 'OWN_ACCOUNT_TRANSFER'`, `@NotNull`; note: backend `isAccepted()` is `true` for `IPO_CREDIT`, `ESOP_CREDIT`, `GIFT`, `FAMILY_TRANSFER`; `OWN_ACCOUNT_TRANSFER` is refused in favor of Custody Transfers)
    - `quantity: number` (`@NotNull`)
    - `movementDate: string` (`yyyy-MM-dd`, `@NotNull`)
    - `unitCost?: number | null`, `totalCost?: number | null`, `charges?: number | null`, `notes?: string | null`
    - `allotmentOrTransferDate?: string | null` (`yyyy-MM-dd`, ESOP allotment / transfer date, `W-540n1`)
    - `previousOwnerAcquisitionDate?: string | null` (`yyyy-MM-dd`, gift/family transfer prior-owner date, `W-526`)
    - `counterpartyHolderId?: string | null` (family transfer counterparty, `W-526`)
  - Response (`SecurityMovementResponse`): `id`, `accountHolderId`, `brokerName`, `assetType`, `stockCode`, `stockName`, `isin`, `direction`, `reasonCode`, `depositoryCode`, `quantity`, `movementDate`, `unitCost`, `totalCost`, `charges`, `notes`, `voided`, `createdAt`, `allotmentOrTransferDate`, `previousOwnerAcquisitionDate`, `counterpartyHolderId`.
- **`GET /api/v1/me/portfolio/movements`**
  - Optional query params: `accountHolderId`, `brokerName`, `stockCode`, `reasonCode`
  - Response: `SecurityMovementResponse[]`.
- **`PropertySaleRequest` (`W-526` diff verified):** Import/Javadoc cleanup only — zero API field changes required on `PropertySalesPanelComponent`.

### Area 2 — Own-Account Custody Transfers (`W-525a`, `W-525b`)
Controller: `CustodyTransferController` (`@MeApi`, `/api/v1/me/portfolio/custody-transfers`)
- **`POST /api/v1/me/portfolio/custody-transfers`** (`201 Created`)
  - Request (`CustodyTransferRequest`): `accountHolderId?`, `fromBroker` (`@NotNull`), `toBroker` (`@NotNull`), `assetType` (`@NotNull`), `stockCode` (`@NotBlank`), `stockName?`, `isin?`, `quantity` (`@NotNull`), `transferDate` (`yyyy-MM-dd`, `@NotNull`), `dpCharge?`, `notes?`, `sourceLotIds?: string[] | null`.
  - Response (`CustodyTransferResponse`): `id`, `accountHolderId`, `fromBroker`, `toBroker`, `assetType`, `stockCode`, `stockName`, `isin`, `quantity`, `transferDate`, `dpCharge`, `notes`, `voided`, `createdAt`, `lots: CustodyTransferLotResponse[]` (`id`, `sourceLotId`, `destinationLotId`, `movedQuantity`, `originalAcquisitionDate`, `unitCost`, `allocatedBrokerCharges`, `allocatedMiscCharges`, `buyChargeBreakup`, `acquisitionMode`).
- **`GET /api/v1/me/portfolio/custody-transfers`**
  - Optional query params: `accountHolderId`, `stockCode`, `includeVoided` (`boolean`, default `false`).
  - Response: `CustodyTransferResponse[]`.
- **`DELETE /api/v1/me/portfolio/custody-transfers/{id}`**
  - Undoes (voids) a custody transfer and its lot links; returns updated `CustodyTransferResponse`.

### Area 3 — Staged Corporate-Action Review Queue & New Action Shapes (`W-540q1`, `W-540q2`, `W-540i1`, `W-540i2`, `W-564`)
Controller: `StagedCorporateActionController` (`@AdminApi`, `/api/v1/admin/corporate-actions/staged`, `@PreAuthorize("hasRole('SUPER_USER')")`)
- **`POST /api/v1/admin/corporate-actions/staged/import`** (multipart: `exchange` (`NSE` | `BSE`), `file`, `heldOnly` boolean default `true`)
  - Response (`StagedCorporateActionImportResult`): `{ staged, skippedDuplicate, skippedNotHeld, skippedNonStructural }`.
- **`GET /api/v1/admin/corporate-actions/staged`** (params: `status?: StagedCorporateActionStatus`, `page`, `size`)
  - Status enum: `'PENDING_REVIEW' | 'PROMOTED' | 'REJECTED'`.
  - Response: `PagedResponse<StagedCorporateActionResponse>` (`id`, `sourceExchange`, `stockCode`, `isin`, `companyName`, `rawPurpose`, `exDate`, `recordDate`, `proposedType`, `proposedPayloadJson`, `status`, `promotedActionId`, `reviewNote`, `createdAt`).
- **`POST /api/v1/admin/corporate-actions/staged/{id}/promote`** (body: `CorporateActionDto`) → `StagedCorporateActionResponse`.
- **`POST /api/v1/admin/corporate-actions/staged/{id}/reject`** (body: `{ reviewNote: string }`) → `StagedCorporateActionResponse`.
- **`CorporateActionType` additions (`W-540i1`, `W-540i2`):**
  - Added `'CONSOLIDATION_WITH_CASH'`, `'SCHEME_MERGER'`, `'SEGREGATED_PORTFOLIO'`, `'RIGHTS_ENTITLEMENT'`, `'RIGHTS_ENTITLEMENT_LAPSE'`, `'PARTLY_PAID_CALL'`, `'BOND_FACE_VALUE_REDUCTION'`.
- **`CorporateActionDto` additions (`W-564`):**
  - `announcementDate?: string`, `windowOpens?: string`, `windowCloses?: string`, `windowSettles?: string` — buybacks require tender window (`windowOpens`, `windowCloses`) and offer price (`actionPrice`).

### Area 4 — Charges Instrument Profile Drift (`W-221a`) & Fyers Intraday Support (`W-570`)
Controller: `ChargeSchedulePublishingController` (`@AdminApi`, `/api/v1/admin/charges`, `@PreAuthorize("hasRole('SUPER_USER')")`)
- **`GET /api/v1/admin/charges/instrument-profiles/drift`** → `ChargeInstrumentDrift[]` (`stockCode`, `startDate`, `fileName`, `differingFields`).
- **`PUT /api/v1/admin/charges/instrument-profiles/{stockCode}/shipped?startDate=yyyy-MM-dd`** → `ChargeInstrumentDrift`.
- **`W-570` Fyers parser update:** Backend now parses Fyers `Intraday` product type and trims whitespace-padded order IDs (`="202407050004510 "`). Update `upload-validation.util.ts` Fyers format hint accordingly.

---

## 5. Follow-up Alignment Discovery (`master` @ `eb827aa`, 18 Dec 2026)
- **`BrokerImportController` (`W-540l2`):** `POST /api/v1/me/portfolio/transactions/broker-imports` accepts optional repeatable `ipoCreditDate=SYMBOL:yyyy-MM-dd` so Zerodha IPO rows are imported as `IPO` credits on their depository credit date.
- **`StagedCorporateActionController` (`W-579`):** `StagedCorporateActionImportResult` returns `skippedNotHeldCodes: List<String>`; `GET /staged` returns Spring `PagedModel` (`page: { size, number, totalElements, totalPages }`).
- **`CorporateActionType`:** Backend defines 16 values including `MERGER`; `corporate-action.model.ts` omitted `MERGER` and `CorporateActionListComponent.typeOptions` omitted all 8 newer types (`MERGER`, `SCHEME_MERGER`, `CONSOLIDATION_WITH_CASH`, `SEGREGATED_PORTFOLIO`, `RIGHTS_ENTITLEMENT`, `RIGHTS_ENTITLEMENT_LAPSE`, `PARTLY_PAID_CALL`, `BOND_FACE_VALUE_REDUCTION`).
- **`SecurityMovementController`:** `GET /api/v1/me/portfolio/movements` accepts optional `brokerName` and `accountHolderId` query filters in addition to `stockCode` and `reasonCode`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Audited all 4 new backend areas directly against `origin/m1.32-runlog` (`ef82ed5e`). |
| 1.1 | 2026-12-18 | Added follow-up `master` (`eb827aa`) alignment findings (`W-540l2`, `W-579`, `MERGER`, `GET /movements` filters). |

# Manual Test Checklist — Backend `m1.32-runlog` Full Alignment (`m132-runlog-alignment`)

> **Execution policy:** Every test case below is marked **`Not Run`** until genuinely executed against a running backend built from `m1.32-runlog` (`ef82ed5e` or newer).

---

## 1. Security Movements Ledger (`W-540h1`, `W-540n1`, `W-526`)

| ID | Priority | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| TC-M132-01 | P0 | Signed in as `USER` on `/investments-tracking`; backend running `m1.32-runlog`. | 1. Open **Transactions & Corporate Actions** → **Movements & Transfers** → **Security Movements**. 2. Select Reason = `IPO Allotment Credit`, Direction = `CREDIT`, Broker = `ZERODHA`, Stock = `TATATECH`, Qty = `30`, Date = `2024-11-30`, Unit Cost = `500`. 3. Click **Record Movement**. | `POST /api/v1/me/portfolio/movements` returns `201/200`; success alert appears; new `IPO_CREDIT` row displays in the ledger table; portfolio refreshes. | Not Run |
| TC-M132-02 | P0 | Signed in as `USER` on **Security Movements**. | 1. Select Reason = `ESOP Credit (Code 95)`. 2. Observe conditional field `Allotment / Transfer Date`. 3. Fill stock, quantity, movement date, and allotment date, then submit. | `allotmentOrTransferDate` is included in the `POST` body (verified in Network tab) and persisted in the response. | Not Run |
| TC-M132-03 | P0 | Signed in as `USER` with at least 2 account holders configured. | 1. Select Reason = `Gift (Code 92)` or `Family Transfer (Code 89)`. 2. Enter `Previous Owner Acquisition Date` and select `Counterparty Account Holder`. 3. Submit. | `previousOwnerAcquisitionDate` and `counterpartyHolderId` are sent in the `POST` payload; ledger lists the movement cleanly. | Not Run |
| TC-M132-04 | P1 | Existing movements present in ledger. | 1. Filter by Reason = `IPO Allotment Credit` and Stock Code = `TATATECH`. 2. Click **Refresh**. | `GET /api/v1/me/portfolio/movements?stockCode=TATATECH&reasonCode=IPO_CREDIT` fires and displays only matching rows. | Not Run |
| TC-M132-05 | P1 | Signed in as Demo user. | 1. Navigate to **Security Movements**. 2. Attempt to submit a movement. | Submit button is disabled / blocked with a clear Demo-mode notice; no `POST` request is sent. | Not Run |

---

## 2. Own-Account Custody Transfers (`W-525a`, `W-525b`)

| ID | Priority | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| TC-M132-06 | P0 | Signed in as `USER` with an active holding in `ZERODHA`. | 1. Switch to **Movements & Transfers** → **Own-Account Custody Transfers**. 2. Set From Broker = `ZERODHA`, To Broker = `ZERODHA`. 3. Observe button state. 4. Change To Broker = `FYERS`, enter Stock, Qty, Transfer Date, optional DP charge, and click **Record Transfer**. | Same-broker submit is blocked client-side; once `toBroker !== fromBroker`, `POST /api/v1/me/portfolio/custody-transfers` succeeds and shows the transfer in the ledger. | Not Run |
| TC-M132-07 | P0 | At least one recorded custody transfer exists. | 1. Click **Show Lots** on a transfer row. | Expands lot-link detail showing `sourceTransactionId`, `targetTransactionId`, `quantity`, `originalAcquisitionDate`, and `costBasisPerUnit`. | Not Run |
| TC-M132-08 | P0 | Non-voided custody transfer exists. | 1. Click **Undo** on a transfer row. 2. Click **Cancel** in the Danger confirmation dialog. 3. Click **Undo** again and confirm **Undo Transfer**. | Cancel sends no request. Confirm sends `DELETE /api/v1/me/portfolio/custody-transfers/{id}`; transfer is marked voided and disappears from default list; toggling **Show voided** reveals it with a `VOIDED` badge. | Not Run |
| TC-M132-09 | P1 | Signed in as `USER`. | 1. Enter explicit comma-separated `Source Lot IDs` in the transfer form and submit. | `sourceLotIds: ["..."]` is sent in the `POST` body; backend validates or links the specified lots. | Not Run |

---

## 3. Staged Corporate-Action Review Queue & New Action Shapes (`W-540q1`, `W-540q2`, `W-540i1`, `W-540i2`, `W-564`)

| ID | Priority | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| TC-M132-10 | P0 | Signed in as `SUPER_USER` in Admin Portal (`/admin/corporate-actions`). | 1. Open **Staged Review Queue** tab. 2. Select Exchange = `NSE`, keep `Held symbols only` checked, pick a valid NSE CSV, click **Import CSV**. | `POST /api/v1/admin/corporate-actions/staged/import` sends multipart `exchange`, `file`, `heldOnly=true`; 4-metric receipt (`Staged`, `Skipped Duplicate`, `Skipped Not Held`, `Skipped Non-Structural`) renders; queue refreshes. | Not Run |
| TC-M132-11 | P0 | At least one `PENDING_REVIEW` staged action exists. | 1. Click **Review & Promote** on a pending row. 2. Verify fields pre-populate from `proposedPayloadJson`. 3. Adjust any required date/ratio and click **Promote to Registry**. | `POST /api/v1/admin/corporate-actions/staged/{id}/promote` succeeds; row leaves `PENDING_REVIEW`; Admin Portal switches to **Registered Actions** and refreshes the list with the newly promoted action. | Not Run |
| TC-M132-12 | P0 | At least one `PENDING_REVIEW` staged action exists. | 1. Click **Reject** on a pending row. 2. Try submitting with an empty review note. 3. Enter a reason and click **Reject**, then confirm in the Danger dialog. | Empty note is blocked client-side; confirmed reject calls `POST /api/v1/admin/corporate-actions/staged/{id}/reject` with `{ reviewNote }`; switching filter to `Rejected` displays the row with its note. | Not Run |
| TC-M132-13 | P0 | Signed in as `SUPER_USER` on `/admin/corporate-actions` → **Add Corporate Action**. | 1. Select Action Type = `Buyback`. 2. Attempt submit without `Buyback price`, `Tender opens`, or `Tender closes`. 3. Fill `Buyback price`, `Tender opens`, `Tender closes` (and optional `Announcement date` / `Settlement date`), then submit. | Missing price or window dates are blocked with inline validation; valid submit sends `actionPrice`, `windowOpens`, `windowCloses`, `windowSettles`, `announcementDate` (`W-564`). | Not Run |
| TC-M132-14 | P1 | Signed in as `SUPER_USER` on **Add Corporate Action**. | 1. Open Action Type dropdown. | All 7 new `CorporateActionType` values (`Consolidation With Cash`, `Scheme Merger`, `Segregated Portfolio`, `Rights Entitlement`, `Rights Entitlement Lapse`, `Partly Paid Call`, `Bond Face Value Reduction`) are selectable with distinct badges. | Not Run |

---

## 4. Charges Instrument Profile Drift (`W-221a`) & Fyers Intraday Hint (`W-570`)

| ID | Priority | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| TC-M132-15 | P0 | Signed in as `SUPER_USER` on `/admin/charges`. | 1. Open **Broker Charges Admin** (`/admin/charges`). 2. Observe **Shipped Instrument Profile Drift** card. 3. Click **Refresh Instrument Drift**. | `GET /api/v1/admin/charges/instrument-profiles/drift` runs automatically on load and on refresh; shows empty state when clean or lists drifted `(stockCode, startDate, fileName, differingFields[])`. | Not Run |
| TC-M132-16 | P0 | At least one drifted instrument profile exists. | 1. Click **Apply Shipped** on a drifted row. 2. Confirm in Danger dialog. | `PUT /api/v1/admin/charges/instrument-profiles/{stockCode}/shipped?startDate=...` runs; success banner displays cleared field count; drift table refreshes. | Not Run |
| TC-M132-17 | P1 | Signed in as `USER` on `/investments-tracking` → **Import Broker Tradebook**. | 1. Select Broker = `FYERS`. 2. Inspect format hint and upload a Fyers CSV containing `Intraday` rows or whitespace-padded order IDs. | Format hint explicitly states `Delivery`, `Intraday`, and `"-"` product types; backend accepts the upload without rejecting `Intraday`. | Not Run |

---

## 5. Error Handling, Security, Accessibility & Regression

| ID | Priority | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| TC-M132-18 | P0 | Signed in as standard `USER` (non-`SUPER_USER`). | 1. Navigate directly to `/admin/corporate-actions` or `/admin/charges`. | Route guard blocks access (`superUserGuard`); no `@AdminApi` calls fire for staged actions or instrument profile drift. | Not Run |
| TC-M132-19 | P1 | Trigger any `400`, `403`, `409`, or `500` error from movements, custody transfers, staged actions, or instrument drift. | 1. Inspect error alert in UI and console. | Error message is human-readable and **never exposes raw `/api/v1/...` paths**; no stuck spinners. | Not Run |
| TC-M132-20 | P1 | Desktop (`1440px`) and mobile (`375px`) viewports; keyboard-only navigation. | 1. Tab through forms in Movements, Custody Transfers, Staged Review Queue, and Instrument Profile Drift. 2. Verify labels, focus rings, and horizontal scroll on tables. | Every input has a programmatic `<label for>`; tables scroll horizontally without clipping; focus indicators are visible. | Not Run |
| TC-M132-21 | P1 | Existing Pending Trades, Corporate Actions, Trade Fixes, and Shipped Schedule Drift tabs. | 1. Smoke-test switching between all tabs on `/investments-tracking`, `/admin/corporate-actions`, and `/admin/charges`. | Zero regressions in existing tabs, badges, or refresh callbacks. | Not Run |

---

## 6. Post-Merge `master` (`eb827aa`) Alignment (`WI-6`)

| ID | Priority | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| TC-M132-22 | P0 | Signed in as `USER` on **Import Broker Tradebook** with Broker = `ZERODHA` and a tradebook file selected. | 1. Click **Add IPO Credit Date**. 2. Enter Symbol `ORKLAINDIA` and pick Depository Credit Date via `<ui-date-picker>`. 3. Click **Import ZERODHA Tradebook**. | Multipart `POST /api/v1/me/portfolio/transactions/broker-imports` includes `ipoCreditDate=ORKLAINDIA:yyyy-MM-dd` (verified in Network tab); IPO row imports on the stated credit date. | Not Run |
| TC-M132-23 | P0 | Signed in as `SUPER_USER` on `/admin/corporate-actions` → **Staged Review Queue**. | 1. Import an NSE/BSE CSV containing symbols not held by any user (`heldOnly=true`). 2. Navigate across pages when `totalPages > 1`. | Import summary displays `Skipped (not held): <codes>` from `skippedNotHeldCodes`; `PagedModel` `page.totalElements` and `page.totalPages` render accurately and Next/Prev pagination works. | Not Run |
| TC-M132-24 | P1 | Signed in as `USER` on **Transactions & Corporate Actions** → **Registered Actions**. | 1. Open the **Type** filter dropdown. 2. Filter by `Merger`, `Scheme Merger`, `Bond Face Value Reduction`, etc. | All 16 backend `CorporateActionType` values appear with plain-English labels (including `Merger`); filtering returns matching rows. | Not Run |
| TC-M132-25 | P1 | Signed in as `USER` on **Movements & Transfers** → **Security Movements**. | 1. Select a **Broker** and **Account Holder** filter in the Recorded Movements toolbar. 2. Click **Refresh**. | `GET /api/v1/me/portfolio/movements` includes `brokerName` and `accountHolderId` query params and filters rows accordingly. | Not Run |
| TC-M132-26 | P1 | Signed in on **Staged Review Queue**, **Custody Transfers**, and **Security Movements**. | 1. Click every date field across all 3 panels. | Every date input opens the themed WealthLens `<ui-date-picker>` calendar (zero native browser date pickers) and binds `yyyy-MM-dd` strings cleanly. | Not Run |

---

## Case Count Summary
- **P0 (Critical):** 14 cases
- **P1 (High):** 12 cases
- **Total:** **26 cases** — **0 Executed / 26 Not Run**

### Riskiest Areas to Test First
1. **Staged Corporate Action CSV Import & Promote (`TC-M132-10`–`TC-M132-12`)**: multipart upload + JSON payload editing + promotion into the global registry.
2. **Own-Account Custody Transfer + Undo (`TC-M132-06`–`TC-M132-08`)**: lot-link integrity and Danger-confirmed voiding.
3. **Buyback Tender Window Validation (`TC-M132-13`)**: new mandatory `W-564` fields (`actionPrice`, `windowOpens`, `windowCloses`).
4. **Instrument Profile Drift Apply-Shipped (`TC-M132-15`–`TC-M132-16`)**: overwrites stored charge overrides.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 5 manual test checklist (21 cases, all `Not Run`). |
| 1.1 | 2026-12-18 | Added 5 manual test cases (`TC-M132-22`–`TC-M132-26`, all `Not Run`) for `WI-6` (`master` @ `eb827aa` alignment). |

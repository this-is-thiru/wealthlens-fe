# Phase 5 — Manual Test Checklist: Portfolio Advanced Workflows (`portfolio-advanced-workflows`)

- **Feature slug:** `portfolio-advanced-workflows`
- **Branch:** `feature/portfolio-advanced-workflows`
- **Execution Status:** **All 16 test cases (`TC-PW-01`–`TC-PW-16`) are currently `Not Run`.** Automated Vitest results (85/85 files, 380/380 tests) do not substitute for manual execution against a live backend.

---

## Global Prerequisites
1. Frontend running locally (`npm start` at `http://localhost:4200`) pointed at a live WealthLens backend (`master` `/api/v1/me/portfolio/*`).
2. One authenticated user account with at least two Account Holders (Primary + Secondary) and one Demo-mode session.
3. Sample broker tradebook files (`.csv`/`.xlsx` for Zerodha, Upstox, and Fyers).
4. Browser DevTools open to **Network** and **Console** tabs.

---

## 1. Broker Tradebook Import & Start Date (`/upload-transactions` → Broker Tradebook)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-PW-01` | P0 | Save Broker Import Start Date (`PUT /broker-import-starts`) | Authenticated user on `/investments` → **Upload Transactions** → **Broker Tradebook** | 1. Select Broker `ZERODHA`, Holder `Own (Default)` (or Secondary), Starts On `2025-04-01`.<br>2. Click **Save Start Date**. | `PUT /api/v1/me/portfolio/broker-import-starts` sends `{ brokerName: "ZERODHA", accountHolderId, startsOn: "2025-04-01" }`; `200` plain-text response displayed in `role="status"` and success toast. | **Not Run** | — |
| `TC-PW-02` | P0 | Direct Broker Tradebook Import (`ZERODHA` & `UPSTOX`, Optional Holder) | Valid `.csv` / `.xlsx` tradebook | 1. Select `ZERODHA` (and repeat for `UPSTOX`), choose Account Holder, select `.csv`/`.xlsx` file.<br>2. Click **Import Broker Tradebook**. | `POST /api/v1/me/portfolio/transactions/broker-imports` sends multipart `file`, `brokerName`, `accountHolderId` (no `exchangeName`); `200` plain-text summary displayed and parent holdings refresh. | **Not Run** | — |
| `TC-PW-03` | P0 | Fyers Tradebook Import with Exchange Name | Valid Fyers tradebook `.csv` | 1. Select Broker `FYERS`.<br>2. Verify **Exchange Name** input appears; enter `NSE`.<br>3. Upload file and click **Import Broker Tradebook**. | `FormData` includes `brokerName=FYERS` and `exchangeName=NSE`; `200` plain-text response shown. | **Not Run** | — |
| `TC-PW-04` | P1 | Broker Import Client Validation | Authenticated user | 1. Click **Save Start Date** with empty date.<br>2. Select a `.pdf` file in Tradebook File input. | Inline `role="alert"` errors shown; **0 HTTP requests** sent. | **Not Run** | — |

---

## 2. Move Outsourced Trades (Settings → Account & Preferences → Account Holders)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-PW-05` | P0 | Move Outsourced Trades — Button Visibility & Cancel | Authenticated user with Primary + Secondary holder | 1. Open Settings → Account & Preferences → **Account Holders**.<br>2. Verify **Move Outsourced** appears only on non-primary holders.<br>3. Click **Move Outsourced**, then click **Cancel** in Danger dialog. | Primary holder has no **Move Outsourced** button; cancelling Danger `ConfirmDialogService` sends **0 HTTP calls**. | **Not Run** | — |
| `TC-PW-06` | P0 | Move Outsourced Trades — Confirm & Impact Summary | Authenticated user with Secondary holder | 1. Click **Move Outsourced** on Secondary holder and confirm in Danger dialog. | `POST /api/v1/me/portfolio/account-holders/{id}/outsourced-from-own` returns `200` `{ lots, transactions, tradeOutcomes }`; green `role="status"` banner & toast report exact moved counts. | **Not Run** | — |

---

## 3. Property Sales — Land & Building CG (`/investments`)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-PW-07` | P0 | Record `PURCHASE` Property Sale & Paginated List | Authenticated user on `/investments` → **Property Sales** | 1. Click **Record Sale**.<br>2. Fill Property Name, `PURCHASE`, `OTHER_LAND_OR_BUILDING`, Acquired `2019-06-15`, Transferred `2025-11-10`, Cost `2500000`, Consideration `4500000`, SDV `4600000`, Acq. Stamp Duty `125000`, Transfer Brokerage `45000`.<br>3. Verify Previous Owner block is hidden.<br>4. Click **Record Sale**. | `POST /api/v1/me/portfolio/properties/sales` sends `PropertySaleRequest` **without** `previousOwner`, includes `acquisitionExpenses` / `transferExpenses`, returns `200` plain text; `GET /properties/sales?page=0&size=10` refreshes table. | **Not Run** | — |
| `TC-PW-08` | P0 | Conditional `previousOwner` Validation (`GIFT` / `WILL` / `INHERITANCE`) | Authenticated user in **Record Sale** form | 1. Select `INHERITANCE` (and verify `GIFT`, `WILL`).<br>2. Verify Cost field locks to `0` and **Previous Owner Details** block appears.<br>3. Submit without Previous Owner Acquired On or Cost/FMV.<br>4. Fill Previous Owner Acquired On `2005-01-01` and Cost `1200000`, submit. | Step 3 blocked client-side (`role="alert"`, 0 HTTP). Step 4 sends `costRupees: 0` + `previousOwner: { acquiredOn, costRupees, acquisitionExpenses: {}, improvements: [] }` and succeeds (`200`). | **Not Run** | — |
| `TC-PW-09` | P0 | Delete Property Sale (Danger Confirmation) | Recorded property sale in table | 1. Click **Delete**, cancel in Danger dialog.<br>2. Click **Delete**, confirm in Danger dialog. | Cancel sends 0 HTTP calls. Confirm sends `DELETE /api/v1/me/portfolio/properties/sales/{id}` (`200` plain text) and refreshes table. | **Not Run** | — |
| `TC-PW-10` | P1 | Property Sale Validation (Date Order & Positive Amounts) | Authenticated user in **Record Sale** form | 1. Enter `transferredOn < acquiredOn`.<br>2. Enter `considerationRupees <= 0` or `stampDutyValueRupees <= 0`. | Inline `role="alert"` errors block submit with **0 HTTP calls**. | **Not Run** | — |

---

## 4. Demo Isolation, Authenticated Integrity, Errors, A11y & Regression

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-PW-11` | P0 | Demo Mode — `GET` Fixture & Strict Mutation/Upload Blocking | Active Demo session (`isDemo() === true`) | 1. Inspect **Property Sales** table on `/investments`.<br>2. Attempt to record/delete a property sale, import a broker tradebook, save a start date, or move outsourced trades. | Demo fixture row renders on `/investments` with **0 HTTP calls**; all 5 write/upload/delete controls are disabled/blocked client-side with **0 HTTP calls**. | **Not Run** | — |
| `TC-PW-12` | P0 | Authenticated User — Zero Silent Mock Fallback | Authenticated user; simulate `500` on `GET /properties/sales` | 1. Open `/investments` → **Property Sales** while backend returns `500`. | Inline `role="alert"` with **Retry** button shown; never falls back to Demo property sales. | **Not Run** | — |
| `TC-PW-13` | P1 | RFC 9457 Error Handling on Plain-Text & JSON Endpoints | Authenticated user; simulate `400` / `403` / `500` RFC 9457 `ProblemDetail` | 1. Trigger `400` on `POST /broker-imports`, `PUT /broker-import-starts`, `POST /properties/sales`, and `POST /outsourced-from-own`. | `extractErrorMessage()` parses both JSON and `responseType: 'text'` JSON-stringified `ProblemDetail.detail` cleanly inside `role="alert"`. | **Not Run** | — |
| `TC-PW-14` | P1 | Accessibility, Keyboard & Screen-Reader Semantics | Desktop browser | 1. Tab through Broker Import, Account Holders, and Property Sales controls & tables.<br>2. Inspect DOM for `scope="col"`, `<label for>`, `type="button"`, `role="alert"`, `role="status"`. | Full keyboard reachability; Danger dialogs trap focus and close on `Escape`; every form field & table header has proper ARIA/HTML semantics. | **Not Run** | — |
| `TC-PW-15` | P2 | Responsive Layout (`375px` Mobile & `1440px` Desktop) | DevTools device emulation | 1. View all 3 placements at `375px` and `1440px`. | Clean single-column stacking on mobile, `overflow-x-auto` table scroll, zero horizontal page overflow, strictly `@theme` tokens. | **Not Run** | — |
| `TC-PW-16` | P0 | Regression — Existing Upload, Account Holders & Investments | Authenticated & Demo users | 1. Test Excel Template upload in `/upload-transactions`.<br>2. Test Register/Rename/Merge in Account Holders.<br>3. Test Holdings, Temp Transactions, and Corporate Actions in `/investments`. | Zero regressions across all existing workflows. | **Not Run** | — |

---

## Summary & Priority Risk Order

| Priority | Case Count | Status |
|---|---|---|
| **P0 (Critical)** | 11 (`TC-PW-01`–`03`, `05`–`09`, `11`–`12`, `16`) | 11 Not Run |
| **P1 (High)** | 4 (`TC-PW-04`, `10`, `13`–`14`) | 4 Not Run |
| **P2 (Medium)** | 1 (`TC-PW-15`) | 1 Not Run |
| **Total** | **16** | **16 Not Run (0 Pass, 0 Fail)** |

### Riskiest Areas to Test First
1. **Conditional `previousOwner` & Property Sales (`TC-PW-07`, `TC-PW-08`, `TC-PW-09`):** Verifies `GIFT`/`WILL`/`INHERITANCE` vs `PURCHASE` payload rules and Danger delete.
2. **Move Outsourced Trades (`TC-PW-05`, `TC-PW-06`):** Verifies irreversible bulk reassignment is strictly gated behind Danger confirmation and reports exact moved counts.
3. **Plain-Text Responses & Demo Isolation (`TC-PW-01`–`03`, `TC-PW-11`, `TC-PW-13`):** Verifies `responseType: 'text'` success/RFC 9457 error handling and 0 write calls in Demo mode.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 16 manual test cases (`TC-PW-01`–`TC-PW-16`) for `portfolio-advanced-workflows`; all marked `Not Run`. |

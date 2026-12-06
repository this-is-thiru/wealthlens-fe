# Phase 5 — Manual Test Checklist: Admin Operations Console — Milestone 3: Holdings & Instruments Admin (`admin-instruments-holdings`)

- **Feature slug:** `admin-instruments-holdings` (Milestone 3 of 3)
- **Branch:** `feature/admin-instruments-holdings` (base `origin/development` `a6de1f1`)
- **Automated Verification Status (Phase 4, Docker-Free Rule 11):** `npm run verify` ✅ · `npm run test:ci` ✅ (**94/94 files, 426/426 tests, 76.09% line coverage**; `admin-instruments.service.ts`: 100%, `admin-instruments.model.ts`: 100%, `admin-instruments-panel.component.ts`: 85.02%) · `npm run build` ✅ (`admin-console-component` lazy chunk 101.57 kB raw / 17.79 kB transfer).
- **Manual Execution Status:** **0 / 14 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance. Automated Vitest runs do not substitute for manual verification.

---

## 1. Authorization & 6th-Tab Integration

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-HI-01 | P0 | `SUPER_USER` access to 6th **Holdings & Instruments** tab & Milestone 1–2 preservation | Signed in as non-Demo `SUPER_USER` | 1. Navigate to `/admin` and refresh directly.<br>2. Verify all 6 tabs render (`P&L Rebuild`, `Tax Jobs`, `Gazette Watch`, `Charges Admin`, `DPDP Privacy`, `Holdings & Instruments`).<br>3. Click **Holdings & Instruments**. | All 5 Milestone 1–2 tabs remain functional; 6th tab mounts `<app-admin-instruments-panel>` with 4 segmented sub-tabs (`User Holdings`, `Aliases`, `Bond Facts`, `Fund Shares`). | Not Run |
| TC-HI-02 | P0 | Guest, Demo, and ordinary `USER` denied access | Test as Guest, Demo, and `USER` | 1. Inspect header nav.<br>2. Navigate directly to `/admin`.<br>3. Inspect Network tab. | Zero Admin nav markup in DOM; `[authGuard, blockDemoGuard, superUserGuard]` redirects cleanly; zero `/api/v1/admin/portfolio/*` calls fired. | Not Run |

---

## 2. User Holdings (`HoldingsAdminController` — 2 Endpoints)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-HI-03 | P0 | Lookup user stocks & mutual funds by email | On **Holdings & Instruments → User Holdings** | 1. Enter invalid email (`abc`) → click **Load Stocks**.<br>2. Enter valid user email → click **Load Stocks**.<br>3. Click **Load Mutual Funds**. | 1. Invalid email blocked client-side inside `role="alert"`.<br>2. `GET /api/v1/admin/portfolio/users/{email}/stocks` and `/mutual-funds` return `200 OK` and populate holdings table (or clean empty state). | Not Run |
| TC-HI-04 | P1 | Holdings error & read-only Retry | Simulate `500`/`404` on `/users/{email}/stocks` | Trigger lookup, inspect `role="alert"`, unblock endpoint, and click inline **Retry**. | RFC 9457 `detail` renders in `role="alert"`; clicking **Retry** re-fetches cleanly. | Not Run |

---

## 3. Instrument Aliases (`InstrumentAliasAdminController` — 2 Endpoints)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-HI-05 | P0 | Paginated alias registry load, refresh & Retry | On **Holdings & Instruments → Aliases** | 1. Verify `GET /api/v1/admin/portfolio/instrument-aliases?page=0&size=10` fires on first open.<br>2. Test `Next`/`Previous` pagination when `totalPages > 1`.<br>3. Simulate error and click **Retry**. | Table displays `kind`, `brokerName` (or `—`), `value`, `stockCode`; pagination & Retry work cleanly. | Not Run |
| TC-HI-06 | P0 | `ISIN` (`brokerName: null`) vs `SCRIP_CODE`/`BROKER_SYMBOL` validation & confirmation cancel/confirm | On **Aliases** | 1. Select `ISIN`, verify Broker dropdown is hidden, enter value & stockCode → click **Register Alias** → click **Cancel**.<br>2. Click **Register Alias** → confirm.<br>3. Select `SCRIP_CODE`, pick broker (e.g. `UPSTOX`), enter value & stockCode → confirm. | 1. Cancel fires **zero** HTTP requests.<br>2. `ISIN` `POST /api/v1/admin/portfolio/instrument-aliases` sends `"brokerName": null`.<br>3. `SCRIP_CODE` sends `"brokerName": "UPSTOX"`.<br>4. Displays `Created: X · Skipped: Y` inside `role="status"` and refreshes table. | Not Run |

---

## 4. Bond Facts (`InstrumentBondFactsAdminController` — 2 Endpoints)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-HI-07 | P0 | Paginated bond facts registry & registration confirmation | On **Holdings & Instruments → Bond Facts** | 1. Verify `GET /api/v1/admin/portfolio/instrument-bond-facts?page=0&size=10` loads.<br>2. Leave Stock Code blank → click **Register Bond Facts**.<br>3. Enter Stock Code, toggle `Listed` & `Market-Linked` → click **Register Bond Facts** → Cancel → Confirm. | Blank code blocked client-side; Cancel fires 0 requests; Confirm sends `POST /api/v1/admin/portfolio/instrument-bond-facts` `{ bonds: [{ stockCode, listed, marketLinked }] }`, shows `{ created, skipped }` receipt, and refreshes registry. | Not Run |

---

## 5. Fund Shares (`InstrumentFundSharesAdminController` — 2 Endpoints)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-HI-08 | P0 | Consecutive `YYYY-YYYY` `taxYear` & 5 basis-point (`0`–`10000` int) validation | On **Holdings & Instruments → Fund Shares** | 1. Enter non-consecutive `taxYear` (`2025-2027`) or `FY26` → submit.<br>2. Enter `-1`, `10001`, or `65.5` in any basis-point input → submit. | Client validation blocks HTTP request and displays clear error inside `role="alert"`. | Not Run |
| TC-HI-09 | P0 | Valid fund shares registration (`0` & `10000` boundaries), confirmation & `{ created, skipped }` receipt | On **Fund Shares** | 1. Enter `stockCode`, `taxYear: 2025-2026`, `listedEquityBasisPoints: 10000`, remaining 4 fields `0`.<br>2. Click **Register Fund Shares** → Cancel → Confirm.<br>3. Re-submit identical payload to verify idempotent `skipped`. | 1. Cancel fires 0 requests.<br>2. Confirm sends `POST /api/v1/admin/portfolio/instrument-fund-shares` with all 5 integer fields (zeros never omitted).<br>3. First run shows `Created: 1 · Skipped: 0`; identical repeat shows `Created: 0 · Skipped: 1`; registry refreshes. | Not Run |
| TC-HI-10 | P1 | Atomic batch conflict refusal (`400`) & paginated fund shares table | On **Fund Shares** | 1. Submit an existing `stockCode + taxYear` with **different** basis points.<br>2. Test pagination & Retry on `GET /instrument-fund-shares`. | Backend `400` RFC 9457 conflict message renders cleanly inside `role="alert"`; nothing written; pagination & Retry work cleanly. | Not Run |

---

## 6. Safeguards, Accessibility, Responsiveness & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-HI-11 | P1 | In-flight duplicate-submit lock & zero auto-retry on mutations | Throttle network (`Slow 3G`) on any registration form | Confirm registration and click submit repeatedly while in-flight; simulate `500` error. | Button locks (`[loading]` + `[disabled]`) preventing duplicate POSTs; failed mutation never auto-retries and displays RFC 9457 detail. | Not Run |
| TC-HI-12 | P1 | Keyboard navigation, ARIA & ConfirmDialog accessibility | On `/admin` → **Holdings & Instruments** | Tab through segmented sub-tabs, all inputs/selects/checkboxes, buttons, and confirmation dialogs. | Paired `<label for>`, `scope="col"` on all `<th>`, `type="button"` on non-submit buttons, `role="alert"` / `role="status" aria-live="polite"`, focus managed cleanly. | Not Run |
| TC-HI-13 | P1 | Responsive layouts (Desktop, Tablet, Mobile) | Resize viewport across `1440px`, `768px`, `375px` | Inspect all 4 sub-views and tables. | 12-col split stacks cleanly on mobile; all 4 tables scroll horizontally inside `overflow-x-auto` with zero page overflow. | Not Run |
| TC-HI-14 | P1 | Milestone 1 & Milestone 2 regression check | Signed in as `SUPER_USER` on `/admin` | Switch across `P&L Rebuild`, `Tax Jobs`, `Gazette Watch`, `Charges Admin`, and `DPDP Privacy` tabs. | Zero regressions in any Milestone 1 or Milestone 2 tab, UTC datetime previews, or Danger confirmations. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 8 (`TC-HI-01`, `02`, `03`, `05`, `06`, `07`, `08`, `09`) | 0 | 8 |
| **P1 (High)** | 6 (`TC-HI-04`, `10`, `11`, `12`, `13`, `14`) | 0 | 6 |
| **Total** | **14** | **0** | **14** |

**Riskiest areas to test first:**
1. **`TC-HI-06` (`ISIN` vs broker `brokerName`):** Verify `ISIN` sends `brokerName: null` while `SCRIP_CODE`/`BROKER_SYMBOL` send a valid `BrokerName`.
2. **`TC-HI-08` & `TC-HI-09` (`taxYear` & 5 basis-point fields):** Verify consecutive `YYYY-YYYY` validation, `0`/`10000` boundaries, and idempotent `{ created, skipped }` receipts.
3. **`TC-HI-01` & `TC-HI-02` (`SUPER_USER` isolation):** Verify Guest, Demo, and `USER` cannot access `/admin` or trigger any `/api/v1/admin/portfolio/*` calls.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 5 Manual Test Checklist (`TC-HI-01`–`TC-HI-14`, all `Not Run`) for Milestone 3 (`admin-instruments-holdings`). |

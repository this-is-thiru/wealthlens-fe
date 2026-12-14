# Manual Test Checklist — W-540 Master Backend Alignment (`w540-master-alignment`)

| Field | Value |
|---|---|
| Slug | `w540-master-alignment` |
| Branch | `feature/w540-master-alignment` |
| Date | 2026-12-14 |
| Overall Status | **Not Run** (all cases pending live backend/browser execution) |

---

## 1. Retire Removed Legacy Endpoints (`W-540m` / `WI-1`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-W540M-01 | P0 | Tax Filing pending trades summary uses `PendingTradeService` | Signed in with at least 1 pending trade; open DevTools Network tab. | Navigate to `/tax-filing` and load the workspace. | `GET /api/v1/me/portfolio/pending-trades` returns `200 OK`; no requests are sent to `/temporary-transactions` or `/held-trades`. | Not Run |
| TC-W540M-02 | P1 | Tax Filing empty pending trades state | Signed in with 0 pending trades. | Navigate to `/tax-filing`. | Workspace loads cleanly without console errors; pending trades count shows `0` / empty state. | Not Run |

---

## 2. Buyback Tender Window (`W-540f`), Optional Ex-Date (`W-561`) & Fyers Note (`W-540g`) (`WI-2`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-W540M-03 | P0 | Resolve `INSIDE_TENDER_WINDOW` pending trade with `TENDER` | Pending trade exists with `reason = INSIDE_TENDER_WINDOW`. | 1. Open Investments → Pending Trades.<br>2. Select `TENDER` resolution.<br>3. Enter valid `acceptedQuantity` and submit. | `POST /api/v1/me/portfolio/pending-trades/{id}/resolve` sends `{ resolution: "TENDER", acceptedQuantity }`; returns `200 OK`; row updates/removes and portfolio refreshes. | Not Run |
| TC-W540M-04 | P1 | `TENDER` resolution validation for invalid `acceptedQuantity` | Pending trade with `INSIDE_TENDER_WINDOW` and `TENDER` selected. | Leave `acceptedQuantity` empty or enter `0` / negative value and attempt submit. | Submit button is disabled or inline validation prevents request; no API call sent. | Not Run |
| TC-W540M-05 | P1 | `OFFSETTING_PAIR` pending trade options | Pending trade exists with `reason = OFFSETTING_PAIR`. | Inspect resolution options for that row. | Row displays `SKIP` and `CANCEL` choices (not `TENDER`) and resolves cleanly. | Not Run |
| TC-W540M-06 | P0 | Create `BUYBACK` corporate action without `exDate` | Signed in as `SUPER_USER`. | 1. Open Investments → Add Corporate Action.<br>2. Select `BUYBACK`, leave `Ex-date` blank, fill required fields (`stockCode`, `stockName`, `recordDate`, `ratio`), submit. | Form submits without client validation error; `POST /api/v1/admin/portfolio/corporate-actions` succeeds (`201`/`200`) with `exDate` omitted. | Not Run |
| TC-W540M-07 | P2 | Non-`BUYBACK` corporate action still requires `exDate` | Signed in as `SUPER_USER`. | Select `BONUS` or `SPLIT` with blank `Ex-date` and attempt submit. | Client validation blocks submit and highlights `Ex-date` as required. | Not Run |
| TC-W540M-08 | P2 | Fyers upload hint reflects `Delivery` / `-` and alphanumeric IDs | Open Upload Tradebook. | Select `FYERS` broker. | Hint text accurately notes `Delivery` / `-` product types and alphanumeric order IDs without misleading `SELL`-only wording. | Not Run |

---

## 3. Holdings Reconciliation `replayedQuantity`, `likelyCauses` & `<ui-select>` (`W-540o`) (`WI-3`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-W540M-09 | P0 | Reconciliation displays `replayedQuantity` and `likelyCauses` badges | Portfolio has holdings reconciliation discrepancies with `replayedQuantity` and `likelyCauses`. | Open Portfolio Analytics → Holdings Reconciliation. | Each row displays `Replayed: <qty>` and colored/toned badges for each `ReconciliationCause`. | Not Run |
| TC-W540M-10 | P1 | Broker filter uses shared `<ui-select>` with keyboard support | On Holdings Reconciliation panel. | Focus the broker `<ui-select>`, open with `Enter`/`Space`, navigate with `ArrowDown`/`ArrowUp`, select a broker. | Dropdown opens with WealthLens `<ui-select>` styling, filters reconciliation rows by broker, and supports Escape to close. | Not Run |

---

## 4. Trade Amendments (`W-540k`) & `TempCorporateTabsComponent` (`WI-4`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-W540M-11 | P0 | Void trade with Danger confirmation | Signed in with at least 1 recorded transaction ID. | 1. Open Investments → Amendments tab.<br>2. Enter transaction ID, select `VOID`, enter reason, click Submit.<br>3. Confirm in Danger `ConfirmDialogService` modal. | `POST /api/v1/me/portfolio/transactions/{id}/amendments` sends `{ kind: "VOID", reason }`; returns `200`/`201`; Audit History refreshes showing the new `VOID` record. | Not Run |
| TC-W540M-12 | P0 | Cancel Void/Amend confirmation dialog | Fill amendment form and click Submit. | Click Cancel / dismiss on `ConfirmDialogService` modal. | No HTTP request is sent; form state remains intact. | Not Run |
| TC-W540M-13 | P1 | Amend trade (`AMEND`) with price/quantity/tradeTime | Signed in with a valid transaction ID. | Select `AMEND`, fill `reason` and updated `price` / `quantity`, confirm dialog. | `POST /api/v1/me/portfolio/transactions/{id}/amendments` sends `kind: "AMEND"` with updated fields; Audit History shows new entry. | Not Run |
| TC-W540M-14 | P1 | Amendments Audit History loading, empty & error states | Navigate to Amendments tab. | Observe initial load (`GET /api/v1/me/portfolio/transactions/amendments`), empty list (new user), and simulated `500` error. | Loading spinner appears during fetch; empty state shows helpful message; `500` displays inline RFC 9457 error banner with Retry. | Not Run |

---

## 5. Security, Accessibility, Responsiveness & Regression

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-W540M-15 | P1 | Non-`SUPER_USER` cannot access Admin tabs or `amendUserTrade` | Signed in as standard `USER` (non-`SUPER_USER`). | Inspect Investments tabs and attempt `/admin` route. | `Amendments` tab is visible for user's own trades (`@MeApi`); `Add Action` tab and `/admin` route remain hidden/blocked. | Not Run |
| TC-W540M-16 | P2 | Responsive layout (375px mobile & 1440px desktop) + keyboard nav | Open Pending Trades, Reconciliation, and Amendments tabs. | Test at 375px and 1440px viewports; tab through inputs and buttons. | No horizontal page overflow; tables scroll horizontally inside containers; focus rings visible on all controls. | Not Run |

---

## Summary
- **Total Cases:** 16 (`P0`: 5, `P1`: 8, `P2`: 3)
- **Execution Status:** **0 / 16 Run** (`16 Not Run`)
- **Riskiest Areas to Test First:**
  1. `TC-W540M-11` / `TC-W540M-13` (Trade `VOID`/`AMEND` + Audit History + Danger confirmation)
  2. `TC-W540M-03` (Buyback `TENDER` resolution with `acceptedQuantity`)
  3. `TC-W540M-01` (Tax Filing migration off deleted `/temporary-transactions`)

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created Phase 5 manual test checklist (16 cases, all marked `Not Run`). |

# Phase 5 — Manual Test Checklist: Tax Filing Alignment (`tax-filing-alignment`)

- **Feature Slug:** `tax-filing-alignment`
- **Branch:** `feature/tax-filing-alignment`
- **Status:** AWAITING APPROVAL (all 22 cases initially `Not Run`)

---

## Environment Prerequisites & Test-Data Requirements
- **Standalone Browser / Demo:** Local Angular dev server (`npm start`) in Demo mode (no live backend required).
- **Live Backend / API (Standard):** Local frontend connected to `wealthlens` backend (`master`), signed in as a real user with:
  - At least 1 registered Account Holder (`GET /api/v1/me/portfolio/account-holders`).
  - Portfolio BUY/SELL transactions spanning FY `2023-24` and FY `2024-25`/`2025-26` (for rate-schedule comparison and Table F accrual verification).
  - Both unconfigured Google Sheet live-price state (to verify `TC-TF-15`) and configured Google Sheet live-price state (to verify live TLH).
- **Recommended Execution Order:**
  1. Authenticated-user integrity & Demo isolation (`TC-TF-12`–`TC-TF-15`)
  2. Taxpayer Profiles CRUD & `accountHolderId` linking (`TC-TF-05`–`TC-TF-08`)
  3. Server-Computed Capital Gains & Held Assets + `.xlsx` export (`TC-TF-01`, `TC-TF-09`–`TC-TF-11`)
  4. Client FIFO calculations, FY rate consistency & exports (`TC-TF-02`–`TC-TF-04`, `TC-TF-21`)
  5. Error states, accessibility, responsive layout & regression (`TC-TF-16`–`TC-TF-20`, `TC-TF-22`)

---

## 1. Capital Gains & Tax Summary (Tab 1)

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-01 | Server-Computed Capital Gains (`GET /api/v1/me/tax/profiles/{id}/capital-gains/{taxYear}`) | P0 | Live Backend / API | Signed-in user with ≥1 Taxpayer Profile linked to an Account Holder with realized trades | Open `/tax-filing` → Tab 1; select Profile and Tax Year in **Server-Computed Capital Gains**; inspect DevTools Network tab. | Calls `GET /api/v1/me/tax/profiles/{id}/capital-gains/{year}` (`200`); renders realised buckets (`assetKind`, `term`, `acquiredOn → transferredOn`, `gain`, `termRow`/`monthsRead`, `leftOutBy` or `Included`). | | Not Run |
| TC-TF-02 | No Taxpayer Profile CTA in Tab 1 | P1 | Live Backend / API | Signed-in user with 0 Taxpayer Profiles (`[]`) | Open `/tax-filing` → Tab 1; click **Manage Taxpayer Profiles**. | Displays prompt to create a Taxpayer Profile; clicking CTA switches directly to Tab 2 (**Taxpayer Profiles**). | | Not Run |
| TC-TF-03 | FY tax-rate consistency (Post-Budget 2024 vs Pre-Budget 2024) | P0 | Live Backend / API | User with equity STCG/LTCG in both FY `2023-24` and FY `2024-25` | Filter Client FIFO by FY `2024-25`, inspect KPI cards, STCG/LTCG tooltips, Estimated Tax, and FAQ; then switch to FY `2023-24`. | FY `2024-25` applies `20%` STCG and `12.5%` LTCG above `₹1,25,000`; FY `2023-24` applies `15%` STCG and `10%` LTCG above `₹1,00,000`; cards, tooltips, and FAQ copy match with zero contradictions. | | Not Run |
| TC-TF-04 | Client FIFO Per-Stock Report footer alignment & Table F accrual | P1 | Standalone Browser / Demo & Live API | Transactions with realized gains | Inspect **Per-stock Tax Report** footer row and **Accrual/Receipt (Table F)** table. | Per-Stock footer aligns cleanly across all 7 columns (`Total`, `Sell Qty`, `Cost Basis`, `Sell Value`, `Realized P&L`, trailing `colspan="2"`); Table F shows 5 instalment columns + Total. | | Not Run |

---

## 2. Taxpayer Profiles (Tab 2)

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-05 | List profiles with masked PAN & Account Holder name | P0 | Live Backend / API | Signed-in user with ≥1 Taxpayer Profile | Open Tab 2 (**Taxpayer Profiles**). | Calls `GET /api/v1/me/tax/profiles` and `GET /api/v1/me/portfolio/account-holders`; cards show `name`, `maskedPan` (never raw PAN), `kind` badge, `residentialStatus`, `dateOfBirth`, `disability`, and resolved Account Holder name. | | Not Run |
| TC-TF-06 | Create Taxpayer Profile (`POST /api/v1/me/tax/profiles`) with `accountHolderId` | P0 | Live Backend / API | Signed-in user with ≥1 Account Holder | Click **New Profile**; fill `name`, valid 10-char PAN (`ABCDE1234F`), `INDIVIDUAL`, `dateOfBirth`, `RESIDENT`, select an Account Holder; click **Save Profile**. | Calls `POST /api/v1/me/tax/profiles` with uppercase PAN and `accountHolderId` (never `holdsPortfolio`); profile card appears and syncs to Tab 1 and Tab 3 selectors. | | Not Run |
| TC-TF-07 | Edit Taxpayer Profile (`PUT /api/v1/me/tax/profiles/{profileId}`) | P1 | Live Backend / API | Existing Taxpayer Profile | Click **Edit**, update name/residency/holder, re-enter valid PAN, click **Save Profile**. | Calls `PUT /api/v1/me/tax/profiles/{profileId}` (`200`); updated fields reflect immediately across all 3 tabs. | | Not Run |
| TC-TF-08 | Profile form validation (PAN format & conditional `INDIVIDUAL` DOB) | P0 | Live Backend / API | On Create/Edit Profile form | Submit blank name; submit invalid PAN (`12345`); select `INDIVIDUAL` with empty DOB; switch to `HUF` with empty DOB. | Blank name, invalid PAN, and missing DOB for `INDIVIDUAL` show inline `role="alert"` with zero HTTP calls; `HUF` allows optional DOB. | | Not Run |

---

## 3. Held Assets by Term (Tab 3)

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-09 | Load Held Assets by Term (`GET /api/v1/me/tax/profiles/{id}/held-assets`) | P0 | Live Backend / API | Signed-in user with Taxpayer Profile & open holdings | Switch to Tab 3 (**Held Assets by Term**); inspect Network tab and both tables. | Auto-selects first profile, calls `GET .../held-assets` (`200`), renders **Per-Stock Quantity by Term** (`longTermQuantity`, `shortTermQuantity`, `quantityWithoutTerm`) and **Held Lots Detail** (`broker`, `accountHolder`, `quantity`, `acquiredOn`, `term`, `longTermFrom`, `note`). | | Not Run |
| TC-TF-10 | Filter by `asOf` date & `term` (`LONG_TERM` / `SHORT_TERM`) | P1 | Live Backend / API | On Tab 3 with loaded profile | Set **As Of Date** and switch **Holding Term** to `Long Term`, then `Short Term`, then `All Terms`. | Each change queries `GET .../held-assets?asOf=YYYY-MM-DD&term=...` and updates tables accurately. | | Not Run |
| TC-TF-11 | Download official `.xlsx` workbook (`GET .../held-assets/excel`) | P0 | Live Backend / API | Signed-in real user on Tab 3 | Click **Excel (.xlsx)**. | Calls `GET /api/v1/me/tax/profiles/{id}/held-assets/excel` (`responseType: blob`), downloads `held-assets-<asOf>.xlsx`, and shows success toast. | | Not Run |

---

## 4. Demo-Mode & Authenticated-User Isolation

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-12 | Demo mode displays deterministic sample data & blocks all mutations | P0 | Standalone Browser / Demo | Active Demo session on `/tax-filing`; Network tab cleared | Inspect all 3 tabs; verify New Profile / Edit / Excel (.xlsx) buttons and Network tab. | Demo banner (`ui-sample-data-notice` / `role="status"`) displays; zero HTTP calls made to `/api/v1/me/tax/*` or `TransactionService`; Create/Edit Profile and Excel export are disabled/blocked. | | Not Run |
| TC-TF-13 | Authenticated user never receives silent mock transactions on API error | P0 | Live Backend / API | Signed-in real user; intercept `TransactionService` portfolio call to return `500` with RFC 9457 `detail` | Open `/tax-filing` → Tab 1. | Displays `role="alert"` error banner with RFC 9457 `detail` and **Retry** button; zero fake Groww/`test@gmail.com` rows appear. | | Not Run |
| TC-TF-14 | No direct `localStorage.getItem('userEmail')` reliance | P1 | Live Backend / API | Signed-in real user via `AuthService` | Inspect behavior when authenticated and when exporting CSV/Excel filenames. | User identity comes strictly from `AuthService.userEmail()`. | | Not Run |

---

## 5. Live-Price Unavailability & Settings CTA (`Q2`)

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-15 | Real user without live Google Sheets pricing sees honest prompt (0 fake prices) | P0 | Live Backend / API | Signed-in real user with Google Sheet URL unconfigured (or failing) and open holdings | Expand **Tax Loss Harvesting Optimizer** in Tab 1; click **Configure Google Sheet URL**. | Displays **"Live prices required for Tax-Loss Harvesting"** explaining WealthLens never fabricates market prices for real accounts; zero mock losses/savings displayed; clicking CTA navigates to `/settings`. | | Not Run |

---

## 6. Loading, Empty & RFC 9457 Error States

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-16 | RFC 9457 error handling across Server Capital Gains, Profiles & Held Assets | P1 | Live Backend / API | Intercept `/profiles`, `/capital-gains/{year}`, or `/held-assets` to return `400`/`500` with RFC 9457 `detail` | Trigger each tab/action and click **Retry** after restoring network. | Each section surfaces verbatim RFC 9457 `detail` in `role="alert"` with a working **Retry** button and zero silent mock fallback. | | Not Run |
| TC-TF-17 | Empty states (no transactions, no realised gains for year, no matching lots) | P2 | Live Backend / API | Real user with empty transactions or empty tax year | Inspect Tab 1 empty state, Server CG empty row, and Tab 3 empty lot row. | Clean empty-state messages render (using registered `FileSpreadsheet` icon) without console errors. | | Not Run |

---

## 7. Accessibility, Keyboard & Responsive Layout

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-18 | Table semantics (`scope="col"`), form labels & button types | P1 | Standalone Browser / Demo & Live API | Inspect DOM across all 3 tabs | Check all 6 tables, all `<input>`/`<select>` elements, and all non-submit buttons. | Every `<th>` has `scope="col"`; every input/select has a matching `<label for>`; all filter/export/edit/close buttons have `type="button"`. | | Not Run |
| TC-TF-19 | Keyboard navigation across `ui-tabs` and profile/filter forms | P1 | Standalone Browser / Demo | Keyboard-only navigation on `/tax-filing` | Navigate tabs with Tab/Arrow/Enter keys; complete and submit Profile form via keyboard. | All interactive controls are focusable and operable via keyboard with visible focus styles. | | Not Run |
| TC-TF-20 | Responsive layout (375px, 768px, 1440px) & `@theme` tokens | P2 | Standalone Browser / Demo | DevTools responsive viewport | Resize across 375px, 768px, and 1440px on all 3 tabs. | Cards and filter bars stack cleanly; tables scroll horizontally within `.table-scroll-container`; no page-level overflow; consistent dark `@theme` styling. | | Not Run |

---

## 8. Regression Checks

| ID | Scenario & Objective | Priority | Environment | Preconditions / Test Data | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|
| TC-TF-21 | Client CSV & Excel export + filter chips + Reset | P1 | Standalone Browser / Demo & Live API | Tab 1 with transactions | Filter by FY and Asset Type, remove a chip, click **Reset**, then click **Export → Export CSV** and **Export Excel**. | Filters, chips, Reset, and both CSV/Excel client exports work cleanly with success notifications. | | Not Run |
| TC-TF-22 | Navigation away & RxJS cleanup | P2 | Standalone Browser / Demo & Live API | Navigate to `/tax-filing` and immediately switch to `/home` or `/settings` | Inspect browser console for errors or leaked subscription warnings. | Zero console errors or unhandled subscription errors after navigation. | | Not Run |

---

## Manual Testing Summary

| Priority | Count | IDs |
|---|---|---|
| **P0 (Critical)** | 10 | `TC-TF-01`, `TC-TF-03`, `TC-TF-05`, `TC-TF-06`, `TC-TF-08`, `TC-TF-09`, `TC-TF-11`–`TC-TF-13`, `TC-TF-15` |
| **P1 (High)** | 9 | `TC-TF-02`, `TC-TF-04`, `TC-TF-07`, `TC-TF-10`, `TC-TF-14`, `TC-TF-16`, `TC-TF-18`, `TC-TF-19`, `TC-TF-21` |
| **P2 (Medium)** | 3 | `TC-TF-17`, `TC-TF-20`, `TC-TF-22` |
| **Total** | **22** | **0 Passed · 0 Failed · 22 Not Run** |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 22 manual test cases (`TC-TF-01`–`TC-TF-22`) across all 9 required verification areas. |

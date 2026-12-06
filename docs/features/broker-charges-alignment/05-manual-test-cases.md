# Phase 5 — Manual Test Checklist: Broker Charges Alignment (`broker-charges-alignment`)

- **Feature Slug:** `broker-charges-alignment`
- **Branch:** `feature/broker-charges-alignment`
- **Status:** AWAITING APPROVAL (all cases initially `Not Run`)

---

## 1. API Contract & DTO Alignment

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-01 | Pre-Trade Simulator (`POST /api/v1/me/charges/simulate`) with all `TradeSegment` values | P0 | Live Backend / API | Signed-in real user on `/broker-charges` | Open DevTools Network tab; select `DELIVERY`, `INTRADAY`, `FUTURES`, `OPTIONS`, and `NA` sequentially and click **Recalculate Friction**. | Each request hits `POST /api/v1/me/charges/simulate` with valid `TradeSegment` enum (`FUTURES`/`OPTIONS`/`NA`, never `F_AND_O`); itemized lines and totals render without `400` errors. | Not Run |
| TC-BC-02 | Linked Demat Accounts read & create (`/api/v1/me/charges/charge-accounts`) | P0 | Live Backend / API | Signed-in real user with at least 1 Account Holder | Expand **Linked Demat Accounts**; inspect Network tab; open **Link Demat Account**, enter valid BOID, choose Broker/Holder/Date/Frequency, click **Save Demat Account**. | Initial load calls `GET /api/v1/me/charges/charge-accounts` (`200`); submit calls `POST /api/v1/me/charges/charge-accounts` with `{ accountHolderId, brokerName, dematAccountId, openedOn, amcFrequency, planCode }` (no `accountHolder`, `email`, or `billingEvents`); new card appears and billing events track by `userChargeId`. | Not Run |
| TC-BC-03 | Rate cards & unverified schedules read (`/api/v1/me/charges/charge-schedules*`) | P0 | Live Backend / API | Signed-in `SUPER_USER` in Admin mode | Switch to **Admin & Operations Console**; inspect Network tab and **Active Schedules** / **Unverified Rates** tabs. | Calls `GET /api/v1/me/charges/charge-schedules?broker=ZERODHA` and `GET /api/v1/me/charges/charge-schedules/unverified` (`@MeApi`, `200`), never `/api/v1/admin/charges/schedules*`. | Not Run |
| TC-BC-04 | Admin schedule drift, seed, close & AMC due (`/api/v1/admin/charges/*`) | P0 | Live Backend / API | Signed-in `SUPER_USER` in Admin mode | Inspect **Drift Audit** tab; click **Seed Reference Pricing**; click **Preview Due** in AMC panel. | Drift hits `GET /api/v1/admin/charges/charge-schedules/drift` and renders `fileName` + `differingFields` with `Drift Detected` badge (or empty state); Seed hits `POST /api/v1/admin/charges/seed` and toast shows `schedulesCreated.length` / `schedulesSkipped.length` / `catalogueCreated.length`; Preview hits `GET /api/v1/admin/charges/charge-accounts/due`. | Not Run |
| TC-BC-05 | Admin reconciliation for target user (`GET /api/v1/admin/charges/user-charges/{email}/reconciliation`) | P0 | Live Backend / API | Signed-in `SUPER_USER` in Admin mode | Enter a target user email (including `+` or `@`), click **Run Audit**. | Hits `GET /api/v1/admin/charges/user-charges/<encoded-email>/reconciliation` (not `/me/...`); table displays `computed`, `entered` (or `—` when null), `delta`, and `note`. | Not Run |

---

## 2. Account Holder Integration

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-06 | Account Holder dropdown populated (`GET /api/v1/me/portfolio/account-holders`) | P0 | Live Backend / API | Signed-in real user with ≥1 Account Holder | Click **Link Demat Account**. | Modal shows brief loading indicator, calls `GET /api/v1/me/portfolio/account-holders`, populates `<select id="new-demat-holder">` with holder names (marking `(Primary)` when `own: true`), and auto-selects the primary holder. | Not Run |
| TC-BC-07 | Account Holder empty state | P1 | Live Backend / API | Signed-in user with 0 Account Holders (`[]`) | Open **Link Demat Account** modal. | Warning message instructs user to add an account holder in Portfolio first; **Save Demat Account** button is disabled. | Not Run |
| TC-BC-08 | Account Holder error & Retry state | P1 | Live Backend / API | Intercept `GET /api/v1/me/portfolio/account-holders` to return `500` with RFC 9457 `detail` | Open **Link Demat Account** modal; observe error alert; restore network and click **Retry**. | Error alert (`role="alert"`) displays RFC 9457 error detail; clicking **Retry** re-fetches and populates `<select>`. | Not Run |
| TC-BC-09 | Demat validation & duplicate BOID error (`400`/`409`) | P1 | Live Backend / API | Signed-in real user | Attempt save with empty BOID; then attempt save with an already-linked BOID. | Empty BOID shows warning toast without HTTP call; duplicate BOID surfaces backend RFC 9457 error detail in toast without crashing or adding a duplicate card. | Not Run |

---

## 3. Honest Charge Breakdown (`ChargeCategory`)

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-10 | KPI ribbon, simulator & contract note honest category breakdown | P0 | Standalone Browser / Demo & Live API | Charges loaded with `STATUTORY` (STT, Stamp Duty) and non-`STATUTORY` (Brokerage, Exchange, SEBI, GST) lines | Inspect KPI cards, simulator sub-banner, and Contract Note modal. | Labels read **Broker, Exchange & Other Charges** and **Statutory Levies (STT / Stamp)**; totals match `STATUTORY` vs non-`STATUTORY` sums; **no** text claims or implies capital-gains tax deductibility. | Not Run |
| TC-BC-11 | Charge Catalogue table displays verified backend fields | P1 | Standalone Browser / Demo & Live API | `SUPER_USER` viewing **Charge Catalogue** sub-tab | Inspect columns and rows. | Columns are `Code`, `Name`, `Category`, `Description`, `Status`, `Statutory Act`; no fabricated `Capital Gains Deductible` column exists. | Not Run |

---

## 4. Admin & Operations Console Security & Lazy Loading

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-12 | Non-`SUPER_USER` role gating & zero `@AdminApi` init calls | P0 | Live Backend / API | Signed-in regular user (`ROLE_USER`, not `SUPER_USER`) | Clear Network tab; navigate to `/broker-charges`; inspect DOM and Network tab. | **Workspace Mode** switcher and **Admin & Operations Console** are not rendered; **zero** requests are sent to `/api/v1/admin/charges/*`. | Not Run |
| TC-BC-13 | `SUPER_USER` lazy Admin loading | P0 | Live Backend / API | Signed-in `SUPER_USER` | Clear Network tab; navigate to `/broker-charges`; check Network tab before clicking Admin; then click **Admin & Operations Console**. | On initial load (Investor Suite), **zero** `/api/v1/admin/charges/*` calls fire; clicking Admin triggers `charge-schedules`, `unverified`, `drift`, and `reconciliation` exactly once. | Not Run |

---

## 5. Demo-Mode Isolation

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-14 | Demo-mode blocks all four mutations with zero network calls | P0 | Standalone Browser / Demo | Active Demo session on `/broker-charges` | Clear Network tab; open **Link Demat Account** (observe read-only banner and disabled Save button); verify attempting `saveDematAccount`, `triggerSeed`, `retireSchedule`, or `imposeAmcBilling` is blocked. | Zero HTTP requests sent to backend; warning banner/toast explains changes cannot be saved in Demo mode; no persistent server changes occur. | Not Run |

---

## 6. Validation & Error Handling

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-15 | Half-open date range (`from` XOR `to`) blocked before API call | P0 | Standalone Browser / Demo & Live API | On **Charges Ledger** panel | Clear Network tab; set **From date** only (leave **To date** blank); then clear **From** and set **To** only; then set both dates. | Inline `role="alert"` message (`Select both From and To dates, or clear both...`) appears, **Filter** button disables, and zero HTTP calls fire for half-open ranges; setting both dates triggers `GET /api/v1/me/charges/user-charges?from=...&to=...`. | Not Run |
| TC-BC-16 | RFC 9457 error surfacing (no silent mock fallback for real users) | P0 | Live Backend / API | Signed-in real user; simulate `400`/`401`/`403`/`500` on `/simulate` or `/user-charges` | Trigger simulation or ledger refresh. | Toast (`role="status"`) displays backend RFC 9457 `detail` (or clean fallback); no fake demo data is silently substituted. | Not Run |
| TC-BC-17 | Empty ledger & coverage gaps banner | P2 | Live Backend / API | Real user with 0 charges in date range, or ≥1 unresolved charge gap | Filter to a date range with no trades; verify empty row; test account with gaps. | Empty table renders `"No charges recorded for the current filter."`; unresolved gaps display the warning banner with accurate gap count. | Not Run |

---

## 7. Accessibility & Responsive UI

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-18 | Modal accessibility & `Escape` key dismissal | P1 | Standalone Browser / Demo | On `/broker-charges` | Open Contract Note modal, Link Demat modal, and Schedule Rules modal; inspect ARIA attributes; press `Escape`. | Each modal has `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and close button with `type="button"` and `aria-label`; pressing `Escape` closes the open modal cleanly. | Not Run |
| TC-BC-19 | Table semantics, form labels & button types | P1 | Standalone Browser / Demo | Inspect DOM via DevTools | Check all tables, inputs/selects, and non-submit buttons across Investor and Admin views. | Every `<th>` has `scope="col"`; every `<input>`/`<select>` has a matching `<label for="...">`; all filter/tab/close buttons have `type="button"`. | Not Run |
| TC-BC-20 | Responsive layout (mobile 375px, tablet 768px, desktop 1440px) | P2 | Standalone Browser / Demo | Browser DevTools responsive viewport | Resize between 375px, 768px, and 1440px across all panels and modals. | KPI grid collapses cleanly (`1 → 2 → 4` columns); no horizontal page overflow or clipped modal actions. | Not Run |

---

## 8. Regression & Quality

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-BC-21 | Existing Broker Charges flows & toast timer cleanup | P1 | Standalone Browser / Demo | On `/broker-charges` | Switch Buy/Sell, Equity/MF (including MF Sell holding days), open/close panels, trigger toast and navigate away immediately to `/home`. | All existing simulator/ledger/demat interactions work smoothly; no console errors after navigating away while a toast timer was pending. | Not Run |
| TC-BC-22 | Design-system visual consistency | P2 | Standalone Browser / Demo | Dark theme active | Visually inspect header gradient, KPI cards, MF holding-days box, Demat/Admin panel icons, and Workspace Mode bar. | Consistent dark palette matching `docs/design-system.md` tokens (`bg-surface`, `bg-surface-alt`, `bg-accent`, `bg-purple-accent`, `bg-blue-accent`, `bg-warning`); zero unstyled/clashing hard-coded colors. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | IDs |
|---|---|---|
| **P0 (Critical)** | 11 | `TC-BC-01`–`TC-BC-06`, `TC-BC-10`, `TC-BC-12`–`TC-BC-16` |
| **P1 (High)** | 8 | `TC-BC-07`–`TC-BC-09`, `TC-BC-11`, `TC-BC-18`, `TC-BC-19`, `TC-BC-21` |
| **P2 (Medium)** | 3 | `TC-BC-17`, `TC-BC-20`, `TC-BC-22` |
| **Total** | **22** | All initially `Not Run` |

### Riskiest Areas to Test First
1. **Live API endpoint & DTO parity (`TC-BC-01`–`TC-BC-05`):** Confirms zero `404`/`400` responses across all 9 fixed paths, `TradeSegment`, `ChargeAccountRequest.accountHolderId`, `ChargeReconciliationRow.computed`/`entered`, and `ChargeScheduleDrift.differingFields`.
2. **Non-`SUPER_USER` isolation & lazy Admin init (`TC-BC-12`, `TC-BC-13`):** Confirms zero `@AdminApi` leaks on initial page load.
3. **Half-open date-range guard & Demo-mode mutation block (`TC-BC-14`, `TC-BC-15`):** Prevents `400` backend rejections and unintended Demo mutations.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 22 manual test cases (`TC-BC-01`–`TC-BC-22`) across all 8 required verification areas. |

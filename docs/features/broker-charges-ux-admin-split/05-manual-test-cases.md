# Manual Test Cases — Broker Charges User Workflow, Admin Separation & Backend Alignment

**Environment:** local / development · **Build/commit:** `feature/broker-charges-ux-admin-split` (uncommitted) · **Tested by:** Thiru · **Date:** 2026-12-22
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · (Not Run = blank)

## Summary
| Priority | Cases | Pass | Fail |
|---|---|---|---|
| P1 | 18 | 0 | 0 |
| P2 | 12 | 0 | 0 |
| P3 | 4 | 0 | 0 |
| **Total** | **34** | **0** | **0** |

**Test these first (highest risk):**
1. **TC-SEC-01 / TC-FN-01:** Sign in as `SUPER_USER`, open `/broker-charges` — verify zero Admin controls render and Network tab shows zero `/api/v1/admin/charges/*` requests.
2. **TC-FN-02:** Change Broker, Asset Class, Segment, and Exchange dropdowns in Pre-Trade Simulator — verify zero console `TypeError` (signal fix `#27`), auto-sync of Segment to `NA` for Mutual Fund/Bond/SGB, and valid `POST /api/v1/me/charges/simulate` payloads.
3. **TC-FN-10 / TC-FN-11:** In `/admin/charges`, test **Retire Schedule** (date picker + confirm), **Publish Rate Card** (validation + confirm), and **AMC Preview Due → Impose Charges** (danger confirm + billed table).

---

## 1. Security & Role Separation (`SEC`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-SEC-01 | `SUPER_USER` sees strictly user-only `/broker-charges` | Logged in as `SUPER_USER` | 1. Open DevTools Network tab. 2. Navigate to `/broker-charges`. 3. Inspect full page & all 5 panels. | No "Workspace Mode", no "Admin & Operations Console", no Seed/Retire/Impose/Drift buttons. Zero `/api/v1/admin/charges/*` calls in Network tab. | P1 | Not Run | |
| TC-SEC-02 | Standard user blocked from `/admin/charges` | Logged in as standard (non-`SUPER_USER`) user | 1. Navigate directly to `/admin/charges`. | `superUserGuard` blocks access and redirects away; no `/api/v1/admin/charges/*` calls execute. | P1 | Not Run | |
| TC-SEC-03 | Demo mode blocks Demat registration | Signed in as Demo user | 1. Open `/broker-charges` → Linked Demat Accounts → Link Demat Account. 2. Observe banner & button state. | Warning banner "Demo mode is read-only" is shown; Save button is disabled; no `POST /api/v1/me/charges/charge-accounts` call fires. | P1 | Not Run | |
| TC-SEC-04 | No raw `/api/v1/...` paths leaked in UI copy | Any user on `/broker-charges` and `SUPER_USER` on `/admin/charges` | 1. Inspect headings, helper text, error banners, and modals. | No raw `/api/v1/...` endpoint paths appear in visible UI text. | P2 | Not Run | |

---

## 2. Functional — `/broker-charges` User Workflows (`FN`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-01 | Pre-Trade Simulator dropdowns & signal integrity (`#27`) | Authenticated user on `/broker-charges` | 1. Change Broker (`ZERODHA` → `UPSTOX` → `FYERS`). 2. Change Asset Class (`EQUITY` → `MUTUAL_FUND` → `BOND` → `GOLD_BOND` → `EQUITY`). 3. Change Segment & Exchange. | Zero console errors; `POST /api/v1/me/charges/simulate` fires with updated values; Segment auto-switches to `NA` for MF/Bond/SGB and restores `DELIVERY` for Equity. | P1 | Not Run | |
| TC-FN-02 | Simulator input debounce & Advanced options | Authenticated user on `/broker-charges` | 1. Rapidly type `500` in Quantity and `2450` in Price. 2. Expand **Advanced Options**, select an Account Holder, enter optional Plan Code. 3. Switch Segment to `FUTURES` and set Lot Size `50`. | Requests debounce (~300ms) instead of firing per keystroke; `accountHolderId`, `planCode`, and `lotSize` appear in `POST /simulate` payload; Turnover reflects `qty × price × lotSize`. | P1 | Not Run | |
| TC-FN-03 | Simulator non-`RESOLVED` resolution explanation | Simulate a trade with no rate card (e.g. date `2018-01-01`) | 1. Set Transaction Date to `2018-01-01` and recalculate. | Warning banner renders with exact `resolution` code (e.g. `NO_SCHEDULE`) and plain-English explanation; itemized table shows empty state rather than silent ₹0 confusion. | P1 | Not Run | |
| TC-FN-04 | Charges Ledger compact filter bar & unified Clear Filters | User with recorded charges | 1. Select Asset dropdown (`Equity`, `Mutual Funds`, `Bonds`, `Gold Bonds`). 2. Click `This FY` or `90d` preset (or pick From/To dates). 3. Type a symbol in Search. 4. Click **Clear Filters**. | Asset dropdown, Search, Date Range, and presets stay aligned in one clean toolbar; **Clear Filters** resets Asset (`All Assets`), Search, Dates, Preset, and Gaps Only in one click and reloads the full ledger. | P1 | Not Run | |
| TC-FN-05 | Actionable Coverage Gaps inspection | User with ≥1 unresolved charge gap | 1. Click **Inspect N Gap(s)** in the warning banner. 2. Hover resolution badge. 3. Click **View Note** on a gap row. 4. Click **Show Full Ledger**. | Table switches to gap rows from `GET /user-charges/gaps`; tooltip explains resolution; Contract Note modal opens; toggle restores full ledger. | P1 | Not Run | |
| TC-FN-06 | Contract Note modal details | User with recorded charges | 1. Click **View Note** on any ledger row. 2. Inspect header, Statutory vs Total Outlay, and lines. 3. Press `Escape`. | Calls `GET /user-charges/transaction/{txId}`; displays `scheduleCode`, `statutoryScheduleCode` (if present), `rate`/`baseAmount` (if present); `Escape` closes modal. | P1 | Not Run | |
| TC-FN-07 | My Charge Reconciliation (`@MeApi`) | Authenticated user on `/broker-charges` | 1. Expand **My Charge Reconciliation**. 2. Inspect 6 KPI tiles. 3. Toggle `All`, `Discrepancies Only`, `Unresolved Gaps`. 4. Click **View** on a row. | Lazy-loads `GET /api/v1/me/charges/user-charges/reconciliation` on first expand; filters rows accurately; **View** opens Contract Note modal. | P1 | Not Run | |
| TC-FN-08 | Link Demat Account with optional Plan Code | Real authenticated user with ≥1 account holder | 1. Expand **Linked Demat Accounts** → click **Link Demat Account**. 2. Enter 16-digit BOID, Broker, Account Holder, optional Plan Code (`BSDA`), Opening Date, AMC Frequency. 3. Click **Save Demat Account**. | `POST /api/v1/me/charges/charge-accounts` sends strict `ChargeAccountRequest` (`accountHolderId`, `planCode`); new card appears immediately with Plan Code displayed. | P1 | Not Run | |
| TC-FN-09 | Read-Only Broker Rate Cards & Fee Catalogue (`@MeApi`) | Authenticated user on `/broker-charges` | 1. Expand **Broker Rate Cards & Fee Catalogue**. 2. Switch Broker (`ZERODHA` → `UPSTOX` → `FYERS`). 3. Click **View Rules** on a schedule. 4. Switch to **Fee Catalogue** tab and search `STT`. | Calls `GET /charge-schedules?broker=` and `GET /charge-catalogue`; zero mutation buttons (no Seed/Publish/Retire); Rules modal displays schedule rules cleanly. | P1 | Not Run | |

---

## 3. Functional — `/admin/charges` Super-User Console (`FN`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-10 | Admin Reference Pricing Seed & Report | `SUPER_USER` on `/admin/charges` (Tab 1) | 1. Click **Seed Reference Pricing**. 2. Cancel confirm dialog → verify no call. 3. Click again and confirm. | Calls `POST /api/v1/admin/charges/seed`; displays full `ChargeSeedReport` (`seededBy`, catalogue/schedules/instruments created & skipped, schedule & instrument drift counts). | P1 | Not Run | |
| TC-FN-11 | Admin Browse Schedules, Unverified & Catalogue | `SUPER_USER` on `/admin/charges` (Tab 1) | 1. Switch Broker dropdown (`ZERODHA`, `UPSTOX`, `FYERS`). 2. Open **Rules** modal. 3. Switch to **Unverified Schedules** and **Charge Catalogue** sub-views. | Loads broker schedules, unverified schedules (with badge count), and active charge catalogue cleanly. | P1 | Not Run | |
| TC-FN-12 | Admin Retire/Close Schedule with explicit End Date | `SUPER_USER` on `/admin/charges` (Tab 1) with an active schedule | 1. Click **Retire** on an active schedule. 2. Pick a closing `endDate`. 3. Click **Retire Schedule** and confirm danger dialog. | Calls `PATCH /api/v1/admin/charges/charge-schedules/{code}/close?endDate=yyyy-MM-dd`; success banner shown; schedule refreshes as `Retired`. | P1 | Not Run | |
| TC-FN-13 | Admin Publish New Rate Card | `SUPER_USER` on `/admin/charges` (Tab 1) | 1. Click **Publish Rate Card**. 2. Fill `scheduleCode`, Broker, Asset, Segment, Start Date, optional fields, valid Rules JSON. 3. Submit and confirm danger dialog. | Calls `POST /api/v1/admin/charges/charge-schedules` with strict `ChargeScheduleRequest` (including `status`, `requiresInstrumentProfile`); success banner shown; list refreshes. | P1 | Not Run | |
| TC-FN-14 | Admin Drift Governance (Schedule & Instrument Profile) | `SUPER_USER` on `/admin/charges` → Tab 2 (**Drift Governance**) | 1. Verify both drift tables load. 2. If drift exists, click **Apply Shipped** and confirm danger dialog. | Calls `GET .../charge-schedules/drift` & `GET .../instrument-profiles/drift`; `Apply Shipped` calls `PUT .../shipped` and refreshes tables. | P1 | Not Run | |
| TC-FN-15 | Admin AMC Preview Due & Impose Cycle | `SUPER_USER` on `/admin/charges` → Tab 3 (**AMC Billing**) | 1. Select `QUARTERLY` or `ANNUALLY` and `billedThrough` date. 2. Click **Preview Due**. 3. Click **Impose Charges**, cancel once, then confirm danger dialog. | Preview calls `GET /charge-accounts/due` (read-only); Cancel makes zero POST; Confirm calls `POST /amc/impose` and renders the Billed Accounts receipt table. | P1 | Not Run | |
| TC-FN-16 | Admin User Charges Inspector (Reconciliation + Rows + Gaps + Note) | `SUPER_USER` on `/admin/charges` → Tab 4 (**User Inspector**) | 1. Enter target user email, click **Load Reconciliation**. 2. Toggle `All` / `Deltas Only` / `Unresolved Gaps`. 3. Click **Note** on a row. 4. Click **Load Gaps**, then click **Note** on a gap. | Calls `/api/v1/admin/charges/user-charges/users/{email}/reconciliation`, `/gaps`, and `/transaction/{txId}`; displays 6 KPIs, filterable rows table, and contract note drill-down. | P1 | Not Run | |

---

## 4. Validation & Error Handling (`VAL` / `ERR`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-VAL-01 | Half-open date range blocked in Ledger | `/broker-charges` | 1. Set `From date` only (leave `To date` blank). | Inline warning alert shown; `Filter` button disabled; zero `GET /user-charges` request sent. | P1 | Not Run | |
| TC-VAL-02 | Reversed date range (`from > to`) blocked in Ledger | `/broker-charges` | 1. Set `From date` later than `To date`. | Inline danger alert "From date cannot be later than To date"; `Filter` disabled; zero API call. | P2 | Not Run | |
| TC-VAL-03 | Empty symbol blocked for BUY/SELL simulation | `/broker-charges` | 1. Clear Symbol input and click **Recalculate Friction**. | Warning toast shown; zero `POST /simulate` request sent. | P2 | Not Run | |
| TC-VAL-04 | Publish Schedule rejects invalid JSON / missing fields | `/admin/charges` → Publish Rate Card modal | 1. Leave Schedule Code blank → submit. 2. Enter malformed JSON in Rules → submit. | Inline `role="alert"` validation errors shown; zero `POST /charge-schedules` call sent. | P2 | Not Run | |
| TC-VAL-05 | User Inspector rejects invalid email / missing Txn ID | `/admin/charges` → User Inspector | 1. Enter `not-an-email` → click **Load Reconciliation**. 2. Enter valid email, blank Txn ID → click **Lookup Contract Note**. | Inline `role="alert"` errors shown; zero API calls sent. | P2 | Not Run | |
| TC-ERR-01 | Backend 400 / 404 / 500 error surfacing | Simulate API failure via DevTools network block/throttle | 1. Block `GET /user-charges/reconciliation` and expand panel. 2. Click **Retry** after unblocking. | `role="alert"` displays extracted RFC 9457 error detail with working **Retry** button; no unhandled exceptions. | P2 | Not Run | |
| TC-ERR-02 | AccountHolderService failure in Link Demat modal | Simulate 500 on `GET /account-holders` | 1. Open Link Demat modal. 2. Click **Retry** after unblocking. | Inline alert with **Retry** button; Save button remains disabled until holders load. | P2 | Not Run | |

---

## 5. Backend–UI Compatibility, UX, Accessibility & Regression (`CMP` / `UI` / `REG`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-CMP-01 | Strict JSON payloads accepted (`fail-on-unknown-properties`) | Live backend `master` @ `072c1b52` | 1. Inspect Network payloads for `POST /simulate`, `POST /charge-accounts`, `POST /charge-schedules`. | Zero `400 Bad Request` unknown-property errors; all enum values (`BOND`, `GOLD_BOND`, `QUARTERLY`, `ANNUALLY`) match backend records. | P1 | Not Run | |
| TC-UI-01 | Responsive layout on mobile (375px) & desktop (1440px) | `/broker-charges` and `/admin/charges` | 1. Resize viewport to 375px and 1440px. 2. Inspect KPI grids, filter bars, and tables. | No horizontal page overflow; tables scroll inside `overflow-x-auto` containers; modals fit within viewport (`max-h-[90vh]`). | P2 | Not Run | |
| TC-UI-02 | Keyboard navigation & modal Escape handling | `/broker-charges` and `/admin/charges` | 1. Tab through inputs and buttons. 2. Open each modal (Contract Note, Link Demat, View Rules, Retire, Publish) and press `Escape`. | Visible focus states; every modal has `role="dialog"`, `aria-modal="true"`, and closes cleanly on `Escape`. | P2 | Not Run | |
| TC-UI-03 | Visual consistency with WealthLens design system | `/broker-charges` and `/admin/charges` | 1. Compare cards, badges, tabs, buttons, and dark surfaces against `/portfolio-analytics` and `/admin/dpdp-privacy`. | Uses existing `@theme` tokens and `ui-*` primitives only; no hard-coded colors or mismatched typography. | P3 | Not Run | |
| TC-REG-01 | Admin Portal sidebar navigation & other admin sections | `SUPER_USER` on `/admin/tax-jobs` | 1. Click through all 7 Admin sidebar routes (`Tax Jobs`, `Corporate Actions`, `Holdings & Instruments`, `Holding Rebuild`, `Charges Admin`, `Gazette Watch`, `DPDP Privacy`). | `/admin/charges` loads `AdminChargesPanelComponent` directly; no broken link back to `/broker-charges`; all other admin sections work unchanged. | P2 | Not Run | |
| TC-REG-02 | KPI category split (`STATUTORY` vs other) | `/broker-charges` with recorded charges | 1. Verify Total Charges = Broker/Exchange/Other + Statutory Levies in KPI ribbon and Simulator sub-banner. | Totals reconcile accurately using `ChargeCatalogueEntry.category`. | P2 | Not Run | |
| TC-REG-03 | Empty state when user has 0 Demat accounts | New user with 0 linked Demat accounts | 1. Expand **Linked Demat Accounts** on `/broker-charges`. | Clean `<ui-empty-state>` displays with guidance to link a Demat BOID. | P3 | Not Run | |
| TC-REG-04 | Header navigation & Demo mode non-regression | Standard & Demo users | 1. Navigate between `/portfolio-analytics`, `/investments-tracking`, and `/broker-charges`. | Route transitions, footer, and Demo mock responses work cleanly without console errors. | P3 | Not Run | |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created 34 manual test cases (18 P1, 12 P2, 4 P3) for Phase 5 verification; all marked `Not Run`. |

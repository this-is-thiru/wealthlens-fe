# Phase 5 — Manual Test Checklist: Admin Operations Console — Milestone 1 (`admin-operations-console`)

- **Feature slug:** `admin-operations-console` (Milestone 1 of 3; Milestones 2 & 3 out of scope for this checklist)
- **Branch:** `feature/admin-operations-console` (base `origin/development` `3de38a7`)
- **Automated Verification Status (Phase 4, Docker-Free Rule 11):** `npm run verify` ✅ · `npm run test:ci` ✅ (**89/89 files, 404/404 tests, 75.79% line coverage**) · `npm run build` ✅ (`admin-console-component` lazy chunk 33.60 kB raw / 7.68 kB transfer).
- **Manual Execution Status:** **0 / 16 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance.

---

## 1. Authentication & `SUPER_USER` Authorization

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AD-01 | P0 | `SUPER_USER` nav visibility & `/admin` access | Signed in as non-Demo `SUPER_USER` | 1. Inspect desktop & mobile header navigation.<br>2. Click **Admin** (`Shield` icon).<br>3. Reload browser directly on `/admin`. | **Admin** link renders in desktop & mobile nav; `/admin` loads `AdminConsoleComponent` cleanly on navigation and direct refresh with zero errors. | Not Run |
| TC-AD-02 | P0 | `Guest`, `Demo`, and `USER` cannot discover or reach `/admin` | Test sequentially as (a) logged-out Guest, (b) Demo account, (c) standard `USER` | 1. Inspect DOM of desktop & mobile nav.<br>2. Type `/admin` directly in browser address bar.<br>3. Inspect Network tab. | 1. Zero `Admin` nav link/markup exists in DOM.<br>2. Guest redirects to `/home` + Sign-In modal with `returnUrl=/admin`; Demo redirects to `/portfolio-analytics`; `USER` sees `Access Restricted` notification and redirects to `/portfolio-analytics`.<br>3. Zero `/api/v1/admin/*` HTTP calls fired. | Not Run |

---

## 2. P&L Rebuild (`/admin` → P&L Rebuild Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AD-03 | P0 | Dry-run-first P&L rebuild | Signed in as `SUPER_USER` on `/admin` (P&L Rebuild tab active by default) | 1. Enter valid target user email.<br>2. Click **Run Dry Run**. | 1. No Danger modal appears.<br>2. `POST /api/v1/admin/portfolio/users/{email}/profit-and-loss/by-holder?dryRun=true` returns `200 OK`.<br>3. Result card (`role="status"`) shows `DRY RUN / NO WRITE` badge, `legacyRows`, `rebuiltRows`, and exact match or `differences[]` list. | Not Run |
| TC-AD-04 | P0 | Live P&L rebuild Danger confirmation & cancel safety | On P&L Rebuild tab with valid target email | 1. Click **Live Rebuild** → click **Cancel** in Danger confirmation modal.<br>2. Click **Live Rebuild** → click **Run Live Rebuild**. | 1. Cancel fires **zero** HTTP requests.<br>2. Confirm sends `POST ...?dryRun=false`, disables buttons while in-flight, and displays `WRITTEN` (or `DRY RUN / NO WRITE` if backend refused on diffs). | Not Run |
| TC-AD-05 | P1 | P&L rebuild validation & RFC 9457 error handling | On P&L Rebuild tab | 1. Leave email blank or invalid (`abc`) → click **Run Dry Run**.<br>2. Submit non-existent user email or simulate `404`/`500`. | Client validation blocks HTTP request and displays message in `role="alert"`; API errors surface RFC 9457 `detail` in `role="alert"` and reset loading state. | Not Run |

---

## 3. Tax Jobs (`/admin` → Tax Jobs Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AD-06 | P0 | All 7 verified jobs selectable & confirmation required | On `/admin` → **Tax Jobs** tab | 1. Open **Tax Job Name** dropdown and inspect all options.<br>2. Select `staleness-sweep`, click **Run Selected Job** → click **Cancel**.<br>3. Click **Run Selected Job** → click **Run Job**. | 1. Dropdown lists exact 7 backend jobs: `account-erasure`, `auto-archive`, `gazette-watch`, `log-retention`, `parse-documents`, `retention-purge`, `staleness-sweep`.<br>2. Cancel fires zero requests.<br>3. Confirm sends `POST /api/v1/admin/tax/jobs/staleness-sweep/run` and displays `Executed` badge when `ran: true`. | Not Run |
| TC-AD-07 | P1 | Lease-held (`ran: false`) & disabled `gazette-watch` error handling | On **Tax Jobs** tab | 1. Trigger a job while lease is held (or mock `ran: false`).<br>2. Trigger `gazette-watch` when `app.tax.gazette-watch.enabled=false`. | 1. `ran: false` renders warning badge `Skipped (Lease Held)` and explains another run held the lease.<br>2. Disabled flag surfaces backend RFC 9457 `detail` inside `role="alert"`; button remains disabled while in-flight. | Not Run |

---

## 4. Gazette Watch (`/admin` → Gazette Watch Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AD-08 | P0 | Paginated Gazette leads, empty state & safe external PDF links | On `/admin` → **Gazette Watch** tab | 1. Verify `GET /api/v1/admin/tax/gazette-leads?page=0&size=10` fires on first tab open.<br>2. Inspect empty state (if 0 leads) or rows + pagination (`Previous`/`Next`).<br>3. Inspect **Open PDF** link attributes and click. | 1. Table renders year/number, page, `matchedTerms` & `possiblyAffected` badges, and `foundAt`.<br>2. External PDF link has `target="_blank" rel="noopener noreferrer"` and accessible new-tab label. | Not Run |
| TC-AD-09 | P1 | Cursor seeding & read-only Retry on error | On **Gazette Watch** tab | 1. Enter Year `2026`, Last Number `120` → click **Seed Cursor**.<br>2. Enter invalid Year `1999` → click **Seed Cursor**.<br>3. Fail `GET /gazette-leads` and click **Retry**. | 1. `PUT /api/v1/admin/tax/gazette-cursor` sends `{ year: 2026, lastNumber: 120 }` and displays `role="status"` confirmation with `updatedBy`.<br>2. Invalid year blocked client-side.<br>3. Read-only **Retry** re-fetches leads without re-submitting cursor mutation. | Not Run |

---

## 5. Charges Admin (`/admin` → Charges Admin Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AD-10 | P0 | Drift table, Danger `applyShipped` confirmation & `/broker-charges` deep link | On `/admin` → **Charges Admin** tab | 1. Verify `GET /api/v1/admin/charges/charge-schedules/drift` loads on tab activation.<br>2. Click **Apply Shipped** on a drifted row → click **Cancel**.<br>3. Click **Apply Shipped** → confirm.<br>4. Click **Open Full Schedule & AMC Admin**. | 1. Drift rows render scheduleCode, fileName, and `differingFields` badges.<br>2. Cancel fires zero mutations.<br>3. Confirm sends `PUT /api/v1/admin/charges/charge-schedules/{code}/shipped`, shows `role="status"` banner, and refreshes drift.<br>4. Deep link navigates to `/broker-charges`. | Not Run |
| TC-AD-11 | P0 | User Charges Inspector: reconciliation, gaps & contract note | On **Charges Admin** tab | 1. Enter user email → click **Load Reconciliation**.<br>2. Click **Load Gaps**.<br>3. Enter Transaction ID → click **Lookup Contract Note**. | 1. Fires `GET /api/v1/admin/charges/user-charges/users/{email}/reconciliation`, `/gaps`, and `/transaction/{txId}`.<br>2. Displays summary cards, gaps table, and contract-note line breakdown cleanly inside `role="status"`. | Not Run |

---

## 6. URL-Fix Regression (`Q2` YES)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AD-12 | P0 | `BrokerChargesService` reconciliation URL includes `/users/` | Signed in as `SUPER_USER` on `/broker-charges` (Admin mode) and `/admin` (Charges Admin tab) | Trigger user charge reconciliation for an email containing `+` or `@` (e.g., `user+1@test.com`). | Network tab confirms exact URL `GET /api/v1/admin/charges/user-charges/users/user%2B1%40test.com/reconciliation` (including `/users/` segment) and zero mock fallback. | Not Run |
| TC-AD-13 | P0 | `CorporateActionService` single perform uses `PUT /{id}/perform` & preserves `CorporateActionListComponent` | Signed in as `SUPER_USER` on `/investments-tracking` → Corporate Actions | Trigger single corporate action execution from `CorporateActionListComponent`. | Network tab confirms `PUT /api/v1/admin/corporate-actions/{id}/perform` with `null` body and text response; existing list UI updates cleanly without errors. | Not Run |

---

## 7. Accessibility, Responsiveness & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-AD-14 | P1 | Keyboard navigation, ARIA & ConfirmDialog accessibility | Signed in as `SUPER_USER` on `/admin` | Tab through header → `ui-tabs` (Left/Right arrows) → inputs → buttons → open Danger `ConfirmDialog` and dismiss with keyboard. | Paired `<label for>`, `scope="col"` on all `<th>`, `type="button"` on non-submit buttons, `role="alert"` on errors, `role="status" aria-live="polite"` on results, focus trapped/restored cleanly on dialog. | Not Run |
| TC-AD-15 | P1 | Responsive layouts (Desktop, Tablet, Mobile) | On `/admin` across all 4 tabs | Resize viewport across `1440px`, `768px`, and `375px`. | 12-col desktop split stacks cleanly on mobile; Gazette leads, Drift, Gaps, and Contract Note tables scroll horizontally inside `overflow-x-auto` with zero page overflow. | Not Run |
| TC-AD-16 | P1 | General regression: Nav, Broker Charges, Corporate Actions, Auth & Demo | Test across Guest, Demo, `USER`, and `SUPER_USER` | Verify `/calculators`, `/broker-charges`, `/investments-tracking`, `/tax-filing`, and `/settings` still function as before. | Zero regressions in authentication, Demo-mode guards, or existing user-facing pages. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 10 (`TC-AD-01`, `02`, `03`, `04`, `06`, `08`, `10`, `11`, `12`, `13`) | 0 | 10 |
| **P1 (High)** | 6 (`TC-AD-05`, `07`, `09`, `14`, `15`, `16`) | 0 | 6 |
| **Total** | **16** | **0** | **16** |

**Riskiest areas to test first:**
1. **`TC-AD-01` & `TC-AD-02` (Role & route isolation):** Verify `Guest`, `Demo`, and `USER` cannot discover or reach `/admin` and fire zero `/api/v1/admin/*` calls.
2. **`TC-AD-04`, `TC-AD-06`, `TC-AD-10` (Destructive Danger confirmations):** Verify cancelling never mutates state and confirming triggers the exact backend contract.
3. **`TC-AD-12` & `TC-AD-13` (URL-fix regressions):** Verify live backend accepts `/user-charges/users/{email}/reconciliation` and `PUT /api/v1/admin/corporate-actions/{id}/perform`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 5 Manual Test Checklist (`TC-AD-01`–`TC-AD-16`, all `Not Run`) for Milestone 1 (`admin-operations-console`). |

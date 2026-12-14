# Manual Test Checklist — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

| Field | Value |
|---|---|
| Slug | `admin-portal-separation` |
| Branch | `feature/admin-portal-separation` |
| Date | 2026-12-14 |
| Overall Status | **Not Run** (all 16 cases pending live browser/backend execution) |

---

## 1. Standalone Admin Portal Shell & Routing (`/admin/*`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-AP-01 | P0 | Header `Admin` link opens standalone Admin Portal in a new tab | Signed in as `SUPER_USER` (non-demo). | Click **Admin** in desktop header (and test mobile menu `Admin Portal`). | Opens `/admin` → redirects to `/admin/tax-jobs` in a **new browser tab**; renders Admin Portal sidebar + top bar with **no** consumer header/footer; user is immediately authenticated. | Not Run |
| TC-AP-02 | P0 | All 7 Admin Portal sidebar routes load without feature loss | Inside Admin Portal as `SUPER_USER`. | Click each sidebar item: `Tax Jobs`, `Corporate Actions`, `Holdings & Instruments`, `Holding Rebuild`, `Charges Admin`, `Gazette Watch`, `DPDP Privacy`. | Each route renders its full existing functionality under `/admin/<slug>` with active highlight in sidebar and zero console errors. | Not Run |
| TC-AP-03 | P1 | Unknown `/admin/*` URL safely falls back to `/admin/tax-jobs` | Signed in as `SUPER_USER`. | Navigate directly to `/admin/does-not-exist`. | Redirects cleanly to `/admin/tax-jobs` with no broken view. | Not Run |
| TC-AP-04 | P1 | Return links & Sign Out in Admin Portal | Inside Admin Portal as `SUPER_USER` with User tab also open. | 1. Click `WealthLens App` (topbar) and `Back to Investments` (sidebar).<br>2. Click `Sign Out` in Admin Portal. | Return links navigate back to `/portfolio-analytics` / `/investments-tracking`. Clicking `Sign Out` clears session and automatically logs out the User tab too via `storage` event. | Not Run |

---

## 2. Corporate Actions Separation (`/investments-tracking` vs `/admin/corporate-actions`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-AP-05 | P0 | `/investments-tracking` shows 4 user-only tabs and hides all admin controls | Signed in as `SUPER_USER`. | Open `/investments-tracking` → **Transactions & Corporate Actions** → `Corporate Actions` tab. | Only 4 tabs exist (`Pending Trades`, `Corporate Actions`, `Corrections`, `Amendments` — no `Add Action` tab). `CorporateActionListComponent` shows **no** `Add action`, `Edit priority`, `Apply now`, or `Delete` buttons. | Not Run |
| TC-AP-06 | P0 | No admin cross-links inside `/investments-tracking` for `SUPER_USER` | Signed in as `SUPER_USER` on `/investments-tracking` → `Corporate Actions`. | Inspect the entire `Transactions & Corporate Actions` panel. | Zero admin links or banners appear inside `/investments-tracking`; the only Admin Portal entry point in the main app is the Header `Admin` nav link. | Not Run |
| TC-AP-07 | P0 | Create, edit priority, apply, and delete corporate actions in `/admin/corporate-actions` | Inside `/admin/corporate-actions` as `SUPER_USER`. | 1. Switch to `Add Corporate Action`, create a test action.<br>2. Edit its priority inline.<br>3. Open details modal and verify `Delete` (and `Apply now` for `NAME_OR_SYMBOL_CHANGE`).<br>4. Delete the test action. | Creating switches back to `Registered Actions` and refreshes the list; `POST`, `PATCH`, `PUT .../perform`, and `DELETE` calls to `/api/v1/admin/corporate-actions*` succeed with confirmation dialogs and toast feedback. | Not Run |
| TC-AP-08 | P1 | User-level `Apply Corporate Actions` (`@MeApi`) still works on `/investments-tracking` | Signed in as standard `USER` (or `SUPER_USER`). | On `/investments-tracking` → `Corporate Actions`, submit the `CorporateActionPerformForm` for a quarter/broker. | `PUT /api/v1/me/corporate-actions/perform` succeeds and refreshes holdings/pending trades; no cross-link banner shown for non-`SUPER_USER`. | Not Run |

---

## 3. Admin Trade Amendments (`amendUserTrade`) under `/admin/holding-rebuild`

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-AP-09 | P0 | Admin `VOID` user trade with Danger confirmation | Inside `/admin/holding-rebuild` as `SUPER_USER` with a valid user email & transaction ID. | 1. Enter target user email, transaction ID, `VOID`, and reason.<br>2. Click **Void User Trade** → confirm Danger dialog. | `POST /api/v1/admin/portfolio/users/{email}/transactions/{id}/amendments` sends `{ kind: "VOID", reason }`; returns `200`/`201`; green receipt displays Amendment ID, Tx ID, and timestamp. | Not Run |
| TC-AP-10 | P0 | Cancelling Danger confirmation sends no API request | Fill Admin Trade Amendment form. | Click **Void User Trade** → click Cancel in confirmation modal. | Zero network requests fired; form values preserved. | Not Run |
| TC-AP-11 | P1 | Admin `AMEND` validation & submission | Inside `/admin/holding-rebuild` as `SUPER_USER`. | 1. Select `AMEND` with no quantity/price/date and submit.<br>2. Enter updated price (and/or quantity/date), submit & confirm. | Step 1 shows inline validation error without API call. Step 2 sends `{ kind: "AMEND", reason, price, ... }` and renders receipt. | Not Run |
| TC-AP-12 | P1 | Admin `amendUserTrade` RFC 9457 error handling | Enter non-existent transaction ID and confirm. | Observe error response (`404`/`400`/`409`). | Inline red alert displays RFC 9457 `detail` message cleanly; button resets from loading state. | Not Run |

---

## 4. Security, Cross-Tab Auth, Accessibility & Responsiveness

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-AP-13 | P0 | Non-`SUPER_USER` and Demo accounts cannot access `/admin/*` | Signed in as standard `USER`, then as Demo account. | 1. Check Header nav and `/investments-tracking` → `Corporate Actions`.<br>2. Manually navigate to `/admin/corporate-actions` and `/admin/holding-rebuild`. | No `Admin` nav link and no cross-link banner visible; direct URL navigation is blocked by `superUserGuard` / `blockDemoGuard` with redirect to `/portfolio-analytics`. | Not Run |
| TC-AP-14 | P1 | Cold deep-link to `/admin/corporate-actions` while signed out | Signed out (`localStorage` cleared). | Open `/admin/corporate-actions` directly, then sign in as `SUPER_USER`. | `authGuard` opens sign-in modal with `returnUrl=/admin/corporate-actions`; after sign-in, redirects directly to `/admin/corporate-actions`. | Not Run |
| TC-AP-15 | P2 | Responsive layout & mobile drawer (`375px` & `1440px`) | Open Admin Portal at `375px` mobile and `1440px` desktop viewports. | Toggle mobile drawer button, click a route, and click backdrop to close. | Sidebar collapses cleanly on mobile, opens/closes via button or backdrop, closes on route selection, and shows no horizontal overflow. | Not Run |
| TC-AP-16 | P2 | Keyboard navigation & accessibility | Inside Admin Portal (`/admin/holding-rebuild` & `/admin/corporate-actions`). | Tab through sidebar links, form inputs, `<ui-select>`, and buttons. | All inputs have associated labels; focus rings are visible; `Enter`/`Space` activate controls. | Not Run |

---

## Summary
- **Total Cases:** 16 (`P0`: 7, `P1`: 7, `P2`: 2)
- **Execution Status:** **0 / 16 Run** (`16 Not Run`)
- **Riskiest Areas to Test First:**
  1. `TC-AP-01` & `TC-AP-06` (New-tab standalone Admin Portal shell + cross-tab auth)
  2. `TC-AP-05` & `TC-AP-07` (Corporate Actions admin controls fully hidden on `/investments-tracking` and working in `/admin/corporate-actions`)
  3. `TC-AP-09` & `TC-AP-13` (Admin `amendUserTrade` Danger confirmation + `SUPER_USER` route isolation)

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created Phase 5 manual test checklist (16 cases, all marked `Not Run`). |
| 1.1 | 2026-12-14 | Updated `TC-AP-06` to verify no admin cross-links appear inside `/investments-tracking` (Header `Admin` link is the sole main-app entry point). |

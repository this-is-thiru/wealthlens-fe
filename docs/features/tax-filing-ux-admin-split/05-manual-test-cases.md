# Manual Test Cases — Tax Filing UX Modernization, Backend Alignment & Admin/User Separation

**Environment:** local / development · **Build/commit:** `feature/tax-filing-ux-admin-split` (uncommitted) · **Tested by:** Thiru · **Date:** 2026-12-22
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · (Not Run = blank)

## Summary
| Priority | Cases | Pass | Fail |
|---|---|---|---|
| P1 | 8 | 0 | 0 |
| P2 | 6 | 0 | 0 |
| P3 | 2 | 0 | 0 |
| **Total** | **16** | **0** | **0** |

**Test these first (highest risk):**
1. **TC-SEC-01 / TC-SEC-02:** Verify `SUPER_USER` on `/tax-filing` sees strictly user-only views with zero `/api/v1/admin/tax/*` calls, and standard users are blocked from `/admin/tax-jobs` & `/admin/gazette-watch`.
2. **TC-FN-01 / TC-FN-02:** Verify Client FIFO filter bar uses WealthLens `<ui-select>`, supports `BOND`/`GOLD_BOND`, filters by symbol/broker, and resets everything via **Clear Filters**.
3. **TC-FN-04:** Verify **Held Assets by Term** search filters both tables and **Clear Filters** resets `asOfDate`, `term`, and search cleanly without unnecessary server calls when only search was set.

---

## 1. Security & Admin/User Separation (`SEC`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-SEC-01 | `SUPER_USER` sees strictly user-only `/tax-filing` | Logged in as `SUPER_USER` | 1. Open DevTools Network tab. 2. Visit `/tax-filing` and switch across all 4 tabs (`Summary`, `Profiles`, `Held Assets`, `ITR Workspace`). | Zero Admin controls (no Tax Jobs, no Gazette Watch, no Super User toggle); zero `/api/v1/admin/tax/*` requests in Network tab. | P1 | Not Run | |
| TC-SEC-02 | Standard user blocked from `/admin/tax-jobs` & `/admin/gazette-watch` | Logged in as standard user | 1. Navigate directly to `/admin/tax-jobs` and `/admin/gazette-watch`. | `superUserGuard` blocks access and redirects away; zero `@AdminApi` calls fire. | P1 | Not Run | |
| TC-SEC-03 | Admin tax operations work in `/admin/tax-jobs` & `/admin/gazette-watch` | Logged in as `SUPER_USER` | 1. Open `/admin/tax-jobs` and `/admin/gazette-watch`. | All 7 tax jobs, open failures queue, Gazette cursor seed, and flagged leads work cleanly with confirmations. | P1 | Not Run | |

---

## 2. Functional — `/tax-filing` Filter Bars & Labels (`FN`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-01 | Server-Computed Capital Gains `FY YYYY-YY` labels | Authenticated user with ≥1 Taxpayer Profile | 1. Open `/tax-filing` Tab 1. 2. Open the **Financial Year** dropdown in Server-Computed Capital Gains. 3. Select a year and click **Refresh**. | Options display as `FY 2026-27`, `FY 2025-26`, etc. Calls `GET /api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}` cleanly. | P1 | Not Run | |
| TC-FN-02 | Modernized Client FIFO Filter bar (`<ui-select>`, `BOND`/`GOLD_BOND`, Search) | User with recorded transactions | 1. Type a symbol or broker in **Search symbol or broker...**. 2. Select a Financial Year from `<ui-select>`. 3. Select `Bond` or `Gold Bond` from Asset Type `<ui-select>`. | Legacy PrimeNG controls are gone; all filters align in one clean row; KPIs, per-stock table, and accrual summary update immediately; active filter chips appear below. | P1 | Not Run | |
| TC-FN-03 | Unified **Clear Filters** & chip removal in Client FIFO bar | Active FY + Asset + Search filters | 1. Remove one filter chip via its `X` button. 2. Click **Clear Filters**. | Removing a chip clears only that filter; **Clear Filters** resets FY (`All Financial Years`), Asset (`All Assets`), and Search (`''`) in one click and becomes disabled. | P1 | Not Run | |
| TC-FN-04 | Held Assets by Term search & **Clear Filters** | User with ≥1 profile & held lots on Tab 3 | 1. Type a stock symbol or broker in **Search**. 2. Verify both `Per-Stock Quantity by Term` and `Held Lots Detail` filter accurately. 3. Click **Clear Filters** (observe Network tab). 4. Set `As Of Date` + `Long Term`, then click **Clear Filters**. | Search-only **Clear Filters** clears search with zero unnecessary API call; clearing `As Of Date` or `Term` resets all 3 fields and reloads `GET /held-assets` cleanly. | P1 | Not Run | |
| TC-FN-05 | Demo mode isolation on `/tax-filing` & Held Assets | Demo session | 1. Visit `/tax-filing` Tab 1 and Tab 3. 2. Test filters and click **Excel (.xlsx)** in Held Assets. | Deterministic sample data renders; filter/clear works; Excel download is disabled in Demo mode with zero live mutation calls. | P1 | Not Run | |

---

## 3. Compatibility, Responsiveness, Accessibility & Regression (`CMP` / `UI` / `REG`)

| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-CMP-01 | Backend API contract match (`master` @ `072c1b52`) | Live backend | 1. Inspect Network payloads on `/tax-filing` across all 4 tabs. | Zero 400/404 mismatches; `GET /profiles`, `GET /capital-gains/{year}`, `GET /held-assets` match backend signatures. | P2 | Not Run | |
| TC-UI-01 | Responsive filter bars on mobile (375px) & desktop (1440px) | `/tax-filing` Tab 1 & Tab 3 | 1. Resize viewport to 375px and 1440px. | Controls wrap cleanly with no horizontal overflow or clipped dropdowns; **Clear Filters** remains reachable. | P2 | Not Run | |
| TC-UI-02 | Keyboard navigation & accessible labels | `/tax-filing` Tab 1 & Tab 3 | 1. Tab through Search, FY `<ui-select>`, Asset `<ui-select>`, **Clear Filters**, and Held Assets toolbar. | Visible focus rings; every input/select has an associated label or `ariaLabel`. | P2 | Not Run | |
| TC-UI-03 | Visual consistency with WealthLens dark theme | `/tax-filing` vs `/broker-charges` | 1. Compare filter toolbars on `/tax-filing` and `/broker-charges`. | Consistent `bg-surface-alt`, `border-border`, `<ui-select>`, `<ui-button>`, and compact spacing. | P3 | Not Run | |
| TC-REG-01 | Taxpayer Profiles CRUD (Tab 2) | `/tax-filing` Tab 2 | 1. View/create/edit a Taxpayer Profile. | Works unchanged without regressions. | P2 | Not Run | |
| TC-REG-02 | ITR Workspace (Tab 4 — Drafts, Compute, Documents, Diagnostics) | `/tax-filing` Tab 4 | 1. Open ITR Workspace, switch sections, verify `holdingsChanged` banner if present. | All 4 ITR Workspace sub-sections load and function unchanged. | P2 | Not Run | |
| TC-REG-03 | Per-stock table sorting & Export menu (CSV / Excel) | `/tax-filing` Tab 1 | 1. Sort per-stock table columns and export CSV/Excel. | Sorting and export reflect active FY, Asset, and Search filters. | P2 | Not Run | |
| TC-REG-04 | Tax-Loss Harvesting live-price guard | Real user without Google Sheet configured | 1. Inspect Tax-Loss Harvesting section on Tab 1. | Shows clear notice without fabricating prices. | P3 | Not Run | |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created 16 focused manual test cases (8 P1, 6 P2, 2 P3) for Phase 5 verification; all marked `Not Run`. |

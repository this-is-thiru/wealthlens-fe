# Phase 5 — Manual Test Checklist: ITR Workspace Milestone 3 (`itr-workspace-diagnostics`)

- **Feature slug:** `itr-workspace-diagnostics`
- **Branch:** `feature/itr-workspace-diagnostics`
- **Route:** `/tax-filing` → Tab 4 **`ITR Workspace`** → 5th Section Sub-Tab **`Diagnostics & Planning`** → 4 Grouped Tool Tabs
- **Execution Status:** **All 18 test cases (`TC-M3-01`–`TC-M3-18`) are currently `Not Run`.** Do not mark any case `Pass` until manually executed with browser DevTools Network evidence.

---

## Global Prerequisites
1. Frontend running locally (`npm start` at `http://localhost:4200`) pointed at a live WealthLens backend (`master` `/api/v1/me/tax/*`).
2. One authenticated user account with a Taxpayer Profile and an active FY 2025–26 draft containing at least one employment entry (`employment = 0`), plus one Demo-mode session.
3. DevTools open to **Network** and **Console** tabs.

---

## 1. Tool Tab 1 — Planning & Optimiser (`declarations`, `first-figure`, `compare-elections`, `optimise`)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M3-01` | P0 | Tax-Year Declarations Retrieval | Authenticated user on Tab 4 → **Diagnostics & Planning** → **Planning & Optimiser** | 1. Inspect **Tax-Year Declarations** table.<br>2. Switch FY (`2025` → `2024`) in Context Bar and click **Refresh**. | `GET /api/v1/me/tax/declarations/{taxYear}` returns `200`; declaration codes and questions render cleanly for the selected FY. | **Not Run** | — |
| `TC-M3-02` | P0 | Quick First Figure Creation & Draft List Sync | Authenticated user with Taxpayer Profile | 1. Enter Label `"Quick FY25"`, Gross Pay `1500000`, optional Due Date `2026-07-31`.<br>2. Click **Run First Figure**.<br>3. Switch to **Drafts & Compute** sub-tab. | `POST /profiles/{id}/workspaces/2025/first-figure` returns `200` `DraftFirstFigure`; displays `draftId`, `revision`, and figure count; parent drafts list refreshes to include the new draft. | **Not Run** | — |
| `TC-M3-03` | P1 | Compare Elections | Active draft selected | 1. Click **Compare Elections**. | `POST /drafts/{id}/compare-elections` returns `200` `DraftElectionComparison`; displays `coarse` badge / `says` note (when present) and resolved `elections[]`. | **Not Run** | — |
| `TC-M3-04` | P0 | Salary Structure Optimiser & HR Support | Active draft selected | 1. Enter Movable Codes `HRA, LTA`, Residual `SPECIAL_ALLOWANCE`, Cash Floor `0`, optional Movable Funds `EPF`.<br>2. Click **Run Optimiser**. | `POST /drafts/{id}/optimise` sends `{ movable: ["HRA","LTA"], residual: "SPECIAL_ALLOWANCE", cashFloor: "0", movableFunds: ["EPF"] }`; returns `200` `DraftOptimisation`; renders HR Support likelihood table and optimisation details. | **Not Run** | — |

---

## 2. Tool Tab 2 — Forecast & TDS (`forecast`, `employer-estimate`, `tds-projection`)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M3-05` | P0 | Full-Year Tax Forecast | Active draft selected; switch to **Forecast & TDS** | 1. Inspect auto-loaded Forecast card.<br>2. Click **Refresh**. | `GET /drafts/{id}/forecast` returns `200`; displays Projected Liability, Tax by Employer, and Basis. | **Not Run** | — |
| `TC-M3-06` | P0 | Employer Estimate (0-based `employment` & optional `asOf`) | Active draft with employment `0` | 1. Set Employment Index `0`, leave `As-Of Date` blank, click **Load Employer Estimate**.<br>2. Enter `As-Of Date` `2026-03-31`, click **Load Employer Estimate**. | Step 1 calls `GET /drafts/{id}/employer-estimate?employment=0`; Step 2 calls `GET ...?employment=0&asOf=2026-03-31`; displays Regime, As Of, Salary As Known, and Tax For Year. | **Not Run** | — |
| `TC-M3-07` | P0 | Monthly TDS Projection (0-based `employment`) | Active draft with employment `0` | 1. Set Employment Index `0` and click **Load TDS Projection**. | `GET /drafts/{id}/tds-projection?employment=0` returns `200`; displays Regime, Deducted, Projected badges, and monthly `runs[]` table. | **Not Run** | — |

---

## 3. Tool Tab 3 — Reconciliation & Department Figures (`reconciliation`, `department-figures`)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M3-08` | P1 | Draft Reconciliation | Active draft; switch to **Reconciliation & Dept Figures** | 1. Inspect auto-loaded **Draft Reconciliation** card.<br>2. Click **Refresh**. | `GET /drafts/{id}/reconciliation` returns `200`; displays Regime, `rev-N` badge, and reconciliation report. | **Not Run** | — |
| `TC-M3-09` | P1 | Department Figures (AIS / TRACES) | Active draft | 1. Inspect **Department Figures** card.<br>2. Click **Refresh**. | `GET /drafts/{id}/department-figures` returns `200`; displays statement metadata (or honest empty notice if none uploaded) and `items[]` table. | **Not Run** | — |

---

## 4. Tool Tab 4 — Calendar, Onboarding, Claims & Claim Integrity

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M3-10` | P1 | Compliance Calendar & Onboarding Progress | Active draft; switch to **Calendar, Onboarding & Claims** | 1. Inspect **Compliance Calendar** and **Onboarding Progress**.<br>2. Click **Refresh** on each. | `GET /drafts/{id}/calendar` lists compliance dates/kinds/rules/amounts; `GET /drafts/{id}/onboarding` displays `next` step badge and answered/pending step badges. | **Not Run** | — |
| `TC-M3-11` | P1 | Claims & Claim Integrity Gap Table | Active draft | 1. Inspect **Claims & Claim Integrity**.<br>2. Click **Refresh Claims** and **Refresh Integrity**. | `GET /drafts/{id}/claims` lists `claimed[]` vs `notClaimed[]`; `GET /drafts/{id}/claim-integrity` lists `rows[]` (`rule`, `allowed`, `evidenced`, `gap`, `limitedBy`). | **Not Run** | — |

---

## 5. Validation, Demo Isolation, Authenticated Integrity, Errors, A11y & Regression

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M3-12` | P0 | Client Validation (First Figure, Optimise `cashFloor`, Negative `employment`) | Authenticated user | 1. Submit First Figure with blank label or `grossPay <= 0`.<br>2. Submit Optimise with blank `movable`, blank `residual`, or `cashFloor = "abc"` / `"-50"`.<br>3. Set Employment Index `-1` and click **Load Employer Estimate** and **Load TDS Projection**. | Every invalid submission shows inline `role="alert"` and sends **0 HTTP requests**. | **Not Run** | — |
| `TC-M3-13` | P0 | Demo Mode — `GET` Fixtures & Strict `POST` Blocking | Active Demo session (`isDemo() === true`) | 1. Visit all 4 diagnostic tool tabs.<br>2. Attempt **Run First Figure**, **Compare Elections**, and **Run Optimiser**. | All 10 `GET` endpoints render clean static demo fixtures with **0 HTTP calls**; all 3 `POST` buttons are disabled/blocked client-side with **0 HTTP calls**. | **Not Run** | — |
| `TC-M3-14` | P0 | Authenticated Mode — Zero Silent Mock Fallback & RFC 9457 Errors | Authenticated user; simulate `500` / `400` / `404` on `GET /forecast` and `POST /optimise` | 1. Trigger `500` on `GET /forecast` and `400` on `POST /optimise`.<br>2. Click **Refresh** after backend recovers. | Displays RFC 9457 `ProblemDetail.detail` inside `role="alert"`; **never** falls back to Demo forecast/fixtures; manual Refresh recovers cleanly. | **Not Run** | — |
| `TC-M3-15` | P1 | Empty Draft State Across Draft-Scoped Tool Tabs | Workspace with 0 drafts | 1. Switch to **Forecast & TDS**, **Reconciliation & Dept Figures**, and **Calendar, Onboarding & Claims**. | Each tab shows `ui-empty-state` instructing user to select/create a draft in **Drafts & Compute** (0 broken HTTP calls). | **Not Run** | — |
| `TC-M3-16` | P1 | Accessibility & Keyboard Navigation | Desktop browser | 1. Tab through the 5 section sub-tabs, 4 tool tabs, form inputs, buttons, and tables. | Full keyboard reachability, `role="tablist"`/`role="tab"` + `aria-selected`, `scope="col"` on all `<th>`, paired `<label for>` + `id`, `type="button"` on all buttons. | **Not Run** | — |
| `TC-M3-17` | P2 | Responsive Layout (`375px` Mobile & `1440px` Desktop) | DevTools device emulation | 1. Inspect all 4 diagnostic tool tabs at `375px` and `1440px`. | Single-column stack on mobile, `overflow-x-auto` tables without page overflow, strictly `@theme` tokens. | **Not Run** | — |
| `TC-M3-18` | P0 | Regression — Milestones 1 & 2 and `/tax-filing` Tabs 1–3 | Authenticated & Demo users | 1. Verify `/tax-filing` still has 4 top-level tabs.<br>2. Spot-check **Drafts & Compute**, **Profile References**, **Salary Import**, **Documents**, and Tabs 1–3. | Zero regressions across Milestones 1–2 and existing `/tax-filing` tabs. | **Not Run** | — |

---

## Summary & Priority Risk Order

| Priority | Case Count | Status |
|---|---|---|
| **P0 (Critical)** | 10 (`TC-M3-01`, `02`, `04`–`07`, `12`–`14`, `18`) | 10 Not Run |
| **P1 (High)** | 7 (`TC-M3-03`, `08`–`11`, `15`–`16`) | 7 Not Run |
| **P2 (Medium)** | 1 (`TC-M3-17`) | 1 Not Run |
| **Total** | **18** | **18 Not Run (0 Pass, 0 Fail)** |

### Riskiest Areas to Test First
1. **Optimise & First Figure (`TC-M3-02`, `TC-M3-04`, `TC-M3-12`):** Verifies `cashFloor` rupee-string validation, `movableFunds`, and parent draft-list sync.
2. **0-Based Employment Query Params (`TC-M3-06`, `TC-M3-07`):** Verifies `employment=0` & optional `asOf` query serialization and negative-index rejection.
3. **Demo vs. Authenticated Isolation (`TC-M3-13`, `TC-M3-14`):** Verifies 0 HTTP calls in Demo mode and zero silent mock fallback for real users.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 18 manual test cases (`TC-M3-01`–`TC-M3-18`) for `itr-workspace-diagnostics` Milestone 3; all marked `Not Run`. |

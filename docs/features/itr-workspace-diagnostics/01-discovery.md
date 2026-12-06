# Phase 1 — Discovery: ITR Workspace Milestone 3 (`itr-workspace-diagnostics`)

- **Feature slug:** `itr-workspace-diagnostics`
- **Track:** Feature (Milestone 3 — final 13 user-facing `@MeApi` ITR Workspace endpoints)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch), package `com.thiru.wealthlens.taxplanning.*`
- **Base API zone:** `@MeApi` (`/api/v1/me/tax/*`, authenticated session via `JwtAuthFilter` + `X-XSRF-TOKEN` on `POST`)
- **Verified base branch:** `origin/development` at `ac2aa9d` (includes PR #43 Milestone 1 and PR #44 Milestone 2)
- **Out of scope:** `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`), backend modifications, and already-delivered Milestone 1 & 2 endpoints.

---

## 1. Plain-Language Feature Overview

Milestone 3 adds the final **13 planning, declaration, reconciliation, and diagnostic tools** inside Tab 4 (`ITR Workspace`) so authenticated taxpayers can:
1. **Review Tax-Year Declarations (`GET /declarations/{taxYear}`):** View the statutory declaration questions required to settle ITR form eligibility for the selected financial year.
2. **Estimate a Quick First Figure (`POST /profiles/{profileId}/workspaces/{taxYear}/first-figure`):** Generate a rapid coarse tax estimate from just a draft label, gross pay, and optional due date before filling out full details.
3. **Compare Elections & Optimise Pay Structure (`POST /compare-elections`, `POST /optimise`):** Compare statutory regime/election combinations and run the salary-structure optimiser with explicit `movable` components, `residual` funding component, and post-tax `cashFloor` (in rupees string, e.g. `"0"`).
4. **Forecast, Employer Estimate & TDS Projection (`GET /forecast`, `GET /employer-estimate`, `GET /tds-projection`):** View full-year tax liability vs. employer TDS, per-employment (`employment` 0-based index, optional `asOf` date) employer estimates, and monthly TDS run projections.
5. **Reconciliation & Department Figures (`GET /reconciliation`, `GET /department-figures`):** Cross-check draft figures against AIS/TRACES/department-reported figures.
6. **Compliance Calendar, Onboarding, Claims & Claim Integrity (`GET /calendar`, `GET /onboarding`, `GET /claims`, `GET /claim-integrity`):** Inspect upcoming advance-tax/filing dates, remaining onboarding steps, claimed vs. unclaimed deductions, and evidence gaps (`allowed` vs. `evidenced` vs. `gap`).

---

## 2. Complete Verified Endpoint Inventory (13 Endpoints)

All paths below are relative to **`/api/v1/me/tax`**. All require `@MeApi` authentication.

| # | Method | Path | Query / Request Body | Response DTO (Verified) |
|---|---|---|---|---|
| 1 | `GET` | `/declarations/{taxYear}` | — | `DeclarationQuestion[]` |
| 2 | `POST` | `/profiles/{profileId}/workspaces/{taxYear}/first-figure` | `DraftFirstFigureRequest { label: string, grossPay: Money, dueDate?: string }` | `DraftFirstFigure { draftId, revision, figures: DraftComputationView[] }` |
| 3 | `POST` | `/drafts/{draftId}/compare-elections` | `{}` | `DraftElectionComparison { elections[], coarse, says? }` |
| 4 | `POST` | `/drafts/{draftId}/optimise` | `DraftOptimisationRequest { movable: string[], movableFunds?: string[], contributions?: string[], residual: string, cashFloor: string, verificationBreadth?: number, providentFund?: object }` | `DraftOptimisation { optimisation, hrSupport: { name, likelihood }[] }` |
| 5 | `GET` | `/drafts/{draftId}/forecast` | — | `DraftForecast { liability, byEmployer?, byEmployerBasis?, ... }` |
| 6 | `GET` | `/drafts/{draftId}/employer-estimate` | **Required:** `employment` (`int`, 0-based); Optional: `asOf` (`YYYY-MM-DD`) | `EmployerEstimate { employment, asOf, regime, salaryAsKnown, taxForYear, ... }` |
| 7 | `GET` | `/drafts/{draftId}/tds-projection` | **Required:** `employment` (`int`, 0-based) | `TdsProjection { employment, regime, runs[], deducted, projected, ... }` |
| 8 | `GET` | `/drafts/{draftId}/reconciliation` | — | `DraftReconciliation { draftId, revision, regime, assembly, report, ... }` |
| 9 | `GET` | `/drafts/{draftId}/department-figures` | — | `DepartmentFigures { draftId, revision, taxYear, statement?, items[], ... }` |
| 10 | `GET` | `/drafts/{draftId}/calendar` | — | `DraftCalendar { asOf, measuredAsOf, regime, revision, entries[], ... }` |
| 11 | `GET` | `/drafts/{draftId}/onboarding` | — | `DraftOnboarding { asOf, regime, revision, steps[], next? }` |
| 12 | `GET` | `/drafts/{draftId}/claims` | — | `DraftClaims { asOf, regime, revision, claimed[], notClaimed[] }` |
| 13 | `GET` | `/drafts/{draftId}/claim-integrity` | — | `DraftClaimIntegrity { asOf, regime, revision, rows[], notIncluded[] }` |

---

## 3. Verified Validation Rules & Error Contracts

- **`DraftOptimisationRequest`:**
  - `movable` (`@NotNull List<String>`), `residual` (`@NotNull String`), and `cashFloor` (`@NotNull String` — parsed via `Money.of(cashFloor)`, must be a valid rupee amount string such as `"0"` or `"900000"`; invalid numeric strings return `400 Bad Request`).
  - `movableFunds` (optional): each value must be a valid `EmployerFund` enum name (otherwise `400 Bad Request` listing allowed names).
- **`employer-estimate` & `tds-projection`:**
  - `employment` is a required non-negative integer (`0`, `1`, ...) identifying the employment index on the draft; missing or out-of-range returns `400`/`404` RFC 9457 `ProblemDetail`.
- **`first-figure`:**
  - `label` (trimmed non-empty), `grossPay` (`{ amountInRupees: number }`), optional `dueDate` (`YYYY-MM-DD`). Note: creates/computes a first-figure draft on the workspace — must be **blocked in Demo mode**!
- **Error shapes:** Standard RFC 9457 `ProblemDetail` handled via `extractErrorMessage(err, fallback)`.

---

## 4. Demo-Mode & Authenticated-User Isolation

- **Demo mode (`isDemo() === true`):**
  - Read-only `GET` diagnostic endpoints (`declarations`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`) return clean static in-memory demo fixtures with **0 HTTP calls**.
  - All 3 `POST` endpoints (`first-figure`, `compare-elections`, `optimise`) are **blocked client-side** with `ITR_DEMO_MUTATION_ERROR` and **0 HTTP calls**.
- **Authenticated users:** Hit live `/api/v1/me/tax/*` endpoints exclusively with **0 silent fallback** to demo fixtures.

---

## 5. Gaps, Risks & UI Placement Recommendation

### Backend Gaps
- **None.** All 13 endpoints and DTOs are complete and verified on backend `master`.

### Open Question for Thiru
- **`Q1` — UI Placement inside Tab 4 (`ITR Workspace`):**
  - **Option A (Recommended):** Add a 5th section sub-tab **`Diagnostics & Planning`** inside `ItrWorkspacePanelComponent` (`Drafts & Compute` | `Profile References` | `Salary Import` | `Documents` | `Diagnostics & Planning`), organized cleanly into 4 grouped tool tabs inside a dedicated `ItrDiagnosticsPanelComponent`:
    1. **Planning & Optimiser** (`First Figure`, `Compare Elections`, `Optimise`, `Declarations`)
    2. **Forecast & TDS** (`Forecast`, `Employer Estimate`, `TDS Projection`)
    3. **Reconciliation & Dept Figures** (`Reconciliation`, `Department Figures`)
    4. **Calendar, Onboarding & Claims** (`Calendar`, `Onboarding`, `Claims`, `Claim Integrity`)
  - **Option B:** Add separate section sub-tabs for each diagnostic category directly in `ItrWorkspacePanelComponent`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery auditing all 13 Milestone 3 `@MeApi` endpoints, request/response DTOs, query params, validation rules, and UI placement option (`Q1`). |

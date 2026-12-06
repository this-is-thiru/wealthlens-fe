# Phase 3 — Design: ITR Workspace Milestone 3 (`itr-workspace-diagnostics`)

- **Feature slug:** `itr-workspace-diagnostics`
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts` — zero new colors, fonts, or UI libraries)
- **Modelled on existing pages:** `/tax-filing` Tab 4 (`ItrWorkspacePanelComponent`, `ItrComputationPanelComponent`, `ItrProfileReferencesPanelComponent`)

---

## 1. Tab 4 Fifth Section Sub-Tab Shell (`ItrWorkspacePanelComponent`)

```text
+----------------------------------------------------------------------------------+
| [1] CONTEXT BAR (shared: Taxpayer Profile + FY + Active Draft + Refresh)         |
+----------------------------------------------------------------------------------+
| [2] 5 SECTION SUB-TABS (role="tablist", aria-label="ITR workspace sections")     |
|   [ Drafts & Compute ] [ Profile References ] [ Salary Import ] [ Documents ]    |
|   [ *Diagnostics & Planning* ]                                                   |
+----------------------------------------------------------------------------------+
| [3] <app-itr-diagnostics-panel [profileId] [taxYear] [draft]                     |
|       (firstFigureCreated)="loadWorkspaceAndDrafts()" />                         |
+----------------------------------------------------------------------------------+
```

---

## 2. Low-Fidelity Wireframes for the Four Grouped Tool Tabs (`ItrDiagnosticsPanelComponent`)

```text
+----------------------------------------------------------------------------------+
| DIAGNOSTICS & PLANNING                                                           |
| Tool Tabs (role="tablist", aria-label="Diagnostic tools"):                       |
| [ *Planning & Optimiser* ] [ Forecast & TDS ] [ Reconciliation & Dept Figures ]  |
| [ Calendar, Onboarding & Claims ]                                                |
+----------------------------------------------------------------------------------+
```

### 2.1 Tool Tab 1 — Planning & Optimiser (4 Endpoints)

```text
+----------------------------------------------------------------------------------+
| [A] QUICK FIRST FIGURE (POST /profiles/{id}/workspaces/{fy}/first-figure)        |
|   Label*: [ Quick FY25 Estimate ]  Gross Pay (Rs)*: [ 1800000 ]  Due: [ yyyy-mm ]|
|   [ Run First Figure ] (disabled in Demo mode, 0 HTTP calls)                     |
|   Result: Draft ID + rev + Figures summary cards (triggers draft list refresh)   |
+----------------------------------------------------------------------------------+
| [B] COMPARE ELECTIONS (POST /drafts/{id}/compare-elections)                      |
|   [ Compare Elections ] (disabled in Demo / when no draft)                       |
|   Coarse warning banner (if coarse) + Elections table (regime/election, tax)     |
+----------------------------------------------------------------------------------+
| [C] SALARY STRUCTURE OPTIMISER (POST /drafts/{id}/optimise)                      |
|   Movable Codes* (comma-sep): [ HRA, LTA ]  Residual Code*: [ SPECIAL_ALLOWANCE ]|
|   Cash Floor (Rs string)*: [ 0 ]            Movable Funds (opt): [ EPF ]         |
|   [ Run Optimiser ] (validates movable/residual/cashFloor; disabled in Demo)     |
|   Result: Optimisation summary + HR Support likelihood table (name, likelihood)  |
+----------------------------------------------------------------------------------+
| [D] TAX-YEAR DECLARATIONS (GET /declarations/{taxYear})          [ Refresh ]     |
|   Table: Code | Question / Description                                           |
+----------------------------------------------------------------------------------+
```

### 2.2 Tool Tab 2 — Forecast & TDS (3 Endpoints)

```text
+----------------------------------------------------------------------------------+
| [A] FULL-YEAR FORECAST (GET /drafts/{id}/forecast)               [ Refresh ]     |
|   Summary Cards: Liability | Tax by Employer | Employer Basis                    |
+----------------------------------------------------------------------------------+
| [B] EMPLOYMENT SELECTOR (0-based index, >= 0) & OPTIONAL AS-OF DATE              |
|   Employment Index*: [ 0 ]   As-Of Date (optional): [ YYYY-MM-DD ]               |
|   [ Load Employer Estimate ]   [ Load TDS Projection ]                           |
+----------------------------------------------------------------------------------+
| [C] EMPLOYER ESTIMATE (GET /drafts/{id}/employer-estimate?employment=&asOf=)     |
|   Regime | As Of | Salary As Known | Tax For Year                                |
+----------------------------------------------------------------------------------+
| [D] TDS PROJECTION (GET /drafts/{id}/tds-projection?employment=)                 |
|   Badges: Regime | Deducted | Projected                                          |
|   Monthly Runs Table: Month | Date | Source | Deductible | Deducted Before       |
+----------------------------------------------------------------------------------+
```

### 2.3 Tool Tab 3 — Reconciliation & Dept Figures (2 Endpoints)

```text
+----------------------------------------------------------------------------------+
| [A] DRAFT RECONCILIATION (GET /drafts/{id}/reconciliation)       [ Refresh ]     |
|   Badges: Regime | rev-N  +  Assembly & Reconciliation Report JSON/Summary view  |
+----------------------------------------------------------------------------------+
| [B] DEPARTMENT FIGURES (GET /drafts/{id}/department-figures)     [ Refresh ]     |
|   Statement Card: Document ID | Uploaded On | Before Year Ended | Note           |
|   Items Table (overflow-x-auto): Part | Category | Info Code | Details           |
+----------------------------------------------------------------------------------+
```

### 2.4 Tool Tab 4 — Calendar, Onboarding & Claims (4 Endpoints)

```text
+----------------------------------------------------------------------------------+
| [A] COMPLIANCE CALENDAR (GET /drafts/{id}/calendar)              [ Refresh ]     |
|   Table: Date | Kind | Rule | Amount To Pay | Paid By Then                       |
+----------------------------------------------------------------------------------+
| [B] ONBOARDING PROGRESS (GET /drafts/{id}/onboarding)            [ Refresh ]     |
|   Next Step Badge + Steps list (Step name, Answered / Pending badge)             |
+----------------------------------------------------------------------------------+
| [C] CLAIMS (GET /drafts/{id}/claims)                             [ Refresh ]     |
|   Claimed (N) vs Not Claimed (M) lists with allowed amounts                      |
+----------------------------------------------------------------------------------+
| [D] CLAIM INTEGRITY (GET /drafts/{id}/claim-integrity)           [ Refresh ]     |
|   Table: Rule | Allowed | Evidenced | Gap | Limited By  +  Not Included list     |
+----------------------------------------------------------------------------------+
```

---

## 3. Visual Consistency: `@theme` Token & Verified Lucide Icon Audit

- **Allowed `@theme` Tokens (zero hard-coded colors):** `bg-background`, `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent`, `bg-accent/10`, `border-accent`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `border-warning/40`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`src/app/core/icons/lucide-icons.ts`):** `Sliders`, `TrendingUp`, `Calendar`, `CheckCircle2`, `AlertTriangle`, `RotateCw`, `Sparkles`, `Table`, `Info`, `FileText`, `Shield`, `Clock`, `BarChart3`, `Target`. (All 14 verified present in `LUCIDE_ICONS`.)

---

## 4. States, Accessibility, Responsiveness & Demo Isolation

- **Loading / Empty / Validation / Error / Retry:** `aria-busy="true"` while loading; `ui-empty-state` when no draft is selected for draft-scoped diagnostics; inline `role="alert"` for client validation (`employment >= 0`, `grossPay > 0`, `movable`/`residual`/`cashFloor`) and RFC 9457 errors with **Retry** buttons on `GET` calls.
- **Demo vs. Authenticated Isolation:** In Demo mode, all 10 `GET` diagnostic endpoints return clean static fixtures with 0 HTTP calls; all 3 `POST` endpoints (`first-figure`, `compare-elections`, `optimise`) are disabled & blocked client-side with 0 HTTP calls. Authenticated users hit live `/api/v1/me/tax/*` exclusively with zero silent fallback.
- **Accessibility & Responsiveness:** `scope="col"` on every `<th>`, paired `id` + `<label for>` on every input/select, `type="button"` on all non-submit buttons, `role="tablist"`/`role="tab"` + `aria-selected`, mobile-first stacked grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`) and `overflow-x-auto` tables.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design for `itr-workspace-diagnostics` (5th section sub-tab shell, wireframes for all 4 grouped tool tabs covering 13 endpoints, verified tokens/icons, a11y & responsive specs). |

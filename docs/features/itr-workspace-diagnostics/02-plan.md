# Phase 2 — Planning: ITR Workspace Milestone 3 (`itr-workspace-diagnostics`)

- **Feature slug:** `itr-workspace-diagnostics`
- **Track:** Feature (Milestone 3 — approved under `Q0` GRANTED, `Q1` Option A)
- **Route & Placement:** `/tax-filing` retains its **4 top-level tabs**. Inside Tab 4 (`ItrWorkspacePanelComponent`), add a **5th section sub-tab**:
  1. `Drafts & Compute` (Milestone 1)
  2. `Profile References` (Milestone 2)
  3. `Salary Import` (Milestone 2)
  4. `Documents` (Milestone 2)
  5. **`Diagnostics & Planning`** (Milestone 3 — hosted by standalone `ItrDiagnosticsPanelComponent` with 4 grouped tool tabs)
- **Backend contract:** Strictly read-only against `this-is-thiru/wealthlens` (`master`), `@MeApi` `/api/v1/me/tax/*` (**13 approved Milestone 3 endpoints**).

---

## 1. Component Architecture & API Data Flow

```mermaid
flowchart TD
    IWP["ItrWorkspacePanelComponent (Tab 4 — 5 Section Sub-Tabs)"]
    IWP -->|"Sub-tab 5: Diagnostics & Planning (profileId, taxYear, draft)"| IDP["ItrDiagnosticsPanelComponent"]

    IDP -->|"Tool 1: Planning & Optimiser"| T1["Declarations · First Figure · Compare Elections · Optimise"]
    IDP -->|"Tool 2: Forecast & TDS"| T2["Forecast · Employer Estimate (employment, asOf?) · TDS Projection (employment)"]
    IDP -->|"Tool 3: Reconciliation & Dept Figures"| T3["Reconciliation · Department Figures"]
    IDP -->|"Tool 4: Calendar, Onboarding & Claims"| T4["Calendar · Onboarding · Claims · Claim Integrity"]

    IDP --> IDS["ItrDiagnosticsService (/api/v1/me/tax/* — 13 endpoints)"]
    IDS --> AS["AuthService (isDemo)"]
    IDP --> NS["NotificationService"]
```

### Files to Create vs. Modify
| File | Action | Purpose |
|---|---|---|
| `src/app/features/tax-filing/models/itr-workspace-m3.model.ts` | Create | Typed Milestone 3 DTOs, request/query interfaces, `isValidRupeeAmountString(raw)` validator |
| `src/app/features/tax-filing/services/itr-diagnostics.service.ts` | Create | All 13 Milestone 3 endpoints, query-param encoding (`employment`, optional `asOf`), Demo read fixtures for all 10 `GET` endpoints, strict Demo blocking (0 HTTP calls) on all 3 `POST` endpoints |
| `src/app/features/tax-filing/services/itr-diagnostics.service.spec.ts` | Create | Unit tests verifying all 13 endpoints, query params, Demo GET fixtures vs POST blocks |
| `src/app/features/tax-filing/components/itr-diagnostics-panel/itr-diagnostics-panel.component.{ts,html,spec.ts}` | Create | Standalone diagnostics panel with 4 grouped tool tabs, 0-based `employment` & optional `asOf` inputs, `DraftOptimisationRequest` & `DraftFirstFigureRequest` validation, RFC 9457 error handling & retry |
| `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}` | Modify | Add 5th section sub-tab `'diagnostics'` (`Diagnostics & Planning`) and wire `(firstFigureCreated)` to refresh workspace drafts |

---

## 2. Exact Endpoint-to-UI Mapping (All 13 Endpoints)

| Tool Tab | Endpoint | UI Controls & Validation | Rendered Output |
|---|---|---|---|
| **1. Planning & Optimiser** | `GET /declarations/{taxYear}` | Auto-load / Refresh on FY | Statutory declaration questions list (`code`, `question`, `answerType` / details) |
| **1. Planning & Optimiser** | `POST /profiles/{profileId}/workspaces/{taxYear}/first-figure` | `label` (required, trimmed), `grossPay` (positive rupee number), optional `dueDate` (`YYYY-MM-DD`); blocked in Demo | `draftId`, `revision`, and `figures[]` summary cards; emits `(firstFigureCreated)` to refresh drafts |
| **1. Planning & Optimiser** | `POST /drafts/{draftId}/compare-elections` | Requires active draft; blocked in Demo | `elections[]` comparison table + `coarse`/`says` banner |
| **1. Planning & Optimiser** | `POST /drafts/{draftId}/optimise` | Comma-separated `movable` codes (required ≥ 1), `residual` code (required), `cashFloor` (required valid rupee string e.g. `"0"`), optional `movableFunds` / `contributions`; blocked in Demo | `optimisation` summary + `hrSupport[]` (`name`, `likelihood`) table |
| **2. Forecast & TDS** | `GET /drafts/{draftId}/forecast` | Requires active draft; Refresh | `liability`, `byEmployer`, `byEmployerBasis`, settlement/driver details |
| **2. Forecast & TDS** | `GET /drafts/{draftId}/employer-estimate?employment=&asOf=` | 0-based `employment` integer (`>= 0`, required) + optional `asOf` (`YYYY-MM-DD`) | `regime`, `asOf`, `salaryAsKnown`, `taxForYear` |
| **2. Forecast & TDS** | `GET /drafts/{draftId}/tds-projection?employment=` | 0-based `employment` integer (`>= 0`, required) | `regime`, `deducted`, `projected`, and `runs[]` monthly table |
| **3. Reconciliation & Dept Figures** | `GET /drafts/{draftId}/reconciliation` | Requires active draft; Refresh | `regime`, `revision`, `assembly` & `report` summary |
| **3. Reconciliation & Dept Figures** | `GET /drafts/{draftId}/department-figures` | Requires active draft; Refresh | `statement` metadata (`documentId`, `uploadedOn`, `uploadedBeforeYearEnded`) + `items[]` table |
| **4. Calendar, Onboarding & Claims** | `GET /drafts/{draftId}/calendar` | Requires active draft; Refresh | `entries[]` table (`on`, `kind`, `rule`, `amountToPay`, `paidByThen`) |
| **4. Calendar, Onboarding & Claims** | `GET /drafts/{draftId}/onboarding` | Requires active draft; Refresh | `next` step highlight + `steps[]` checklist (`step`, `answered`) |
| **4. Calendar, Onboarding & Claims** | `GET /drafts/{draftId}/claims` | Requires active draft; Refresh | `claimed[]` vs `notClaimed[]` lists with allowed amounts |
| **4. Calendar, Onboarding & Claims** | `GET /drafts/{draftId}/claim-integrity` | Requires active draft; Refresh | `rows[]` table (`rule`, `allowed`, `evidenced`, `gap`, `limitedBy`) + `notIncluded[]` |

---

## 3. Validation, Error & Demo-Mode Matrices

- **Client Validation:**
  - `employment`: integer `>= 0` (rejects negative or NaN before HTTP).
  - `first-figure`: non-empty `label`, finite `grossPay > 0`.
  - `optimise`: at least one non-empty `movable` code, non-empty `residual`, and `cashFloor` matching `/^\d+(\.\d{1,2})?$/` (`Money.of(cashFloor)`).
- **Error & Retry:** Every card surfaces RFC 9457 `extractErrorMessage(err, fallback)` inside `role="alert"` with a manual **Retry** button on `GET` calls; zero silent fallback for authenticated users.
- **Demo Mode (`isDemo() === true`):**
  - All 10 `GET` diagnostic endpoints return clean static demo fixtures with **0 HTTP calls**.
  - All 3 `POST` endpoints (`first-figure`, `compare-elections`, `optimise`) are **disabled and blocked client-side** with `ITR_DEMO_MUTATION_ERROR` and **0 HTTP calls**.

---

## 4. Accessibility, Responsiveness & Verification Strategy

- **Accessibility & SonarCloud:** `scope="col"` on all `<th>`, explicit `id` + `<label for>` on all inputs/selects, `type="button"` on non-submit buttons, `role="tablist"`/`role="tab"` + `aria-selected`, `role="alert"` on errors, `takeUntilDestroyed` on all subscriptions, `@theme` tokens only, registered PascalCase Lucide icons only (`Sliders`, `TrendingUp`, `Calendar`, `CheckCircle2`, `AlertTriangle`, `RotateCw`, `Sparkles`, `Table`, `Info`, `FileText`, `Shield`, `Clock`).
- **Verification (Rule 11 — Docker-free):** Vitest unit tests (`*.spec.ts`, `Q0` waiver) + `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan for `itr-workspace-diagnostics` (13 endpoints, 5th section sub-tab in Tab 4, `ItrDiagnosticsService` + `ItrDiagnosticsPanelComponent`). |

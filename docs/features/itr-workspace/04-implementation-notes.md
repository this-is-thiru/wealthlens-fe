# Phase 4 — Implementation Notes: ITR Filing Workspace (`itr-workspace`, Milestone 1)

- **Branch:** `feature/itr-workspace` (branched from verified `origin/development` at `9864ecf`)
- **Scope delivered:** Milestone 1 (`Q1` Option A, `Q2` Option A, `Q3` all 4 safeguards) — all 18 approved `@MeApi` `/api/v1/me/tax/*` endpoints across `DraftController`, `DraftComputationController`, and `ErasureController`.

---

## 1. What Was Built

1. **Models & Optimistic Concurrency Utilities (`WI-1.1`):**
   - Created `src/app/features/tax-filing/models/itr-workspace.model.ts` with typed Milestone 1 DTOs, enums, `DraftStatus` state-machine helpers (`isDraftEditable`, `getAllowedStatusTransitions`), strict quoted ETag validator/formatter (`^"rev-(\d{1,9})"$`), `resolveDraftEtag` (prefers exposed `ETag` response header, falls back deterministically to `DraftView.revision`), and `parseDraftConflict` for HTTP `409 Conflict`.
2. **Service Layer (`WI-1.2`):**
   - Created `src/app/features/tax-filing/services/itr-workspace.service.ts` + `itr-workspace.service.spec.ts` covering all 18 Milestone 1 endpoints:
     - `DraftController` (9): `getWorkspace`, `listDrafts`, `createDraft`, `getDraft`, `patchDraft` (strict `If-Match: "rev-N"`), `updateDraftStatus`, `setPrimaryDraft`, `listRevisions`, `getRevisionSnapshot`.
     - `DraftComputationController` (8): `computeDraft`, `compareRegimes`, `determineItrForm`, `getCompleteness`, `getDocumentChecklist`, `listComputations`, `getComputationByReceipt`, `downloadComputationReportPdf`.
     - `ErasureController` (1): `requestProfileErasure` (`202 Accepted` → `ErasureReceipt`, single-shot, zero automatic retries).
   - Enforced strict Demo-mode isolation: serves read fixtures in Demo mode with 0 HTTP calls and blocks all mutations client-side before `HttpClient`.
3. **Workspace & Drafts Panel (`WI-2.1`):**
   - Created `src/app/features/tax-filing/components/itr-workspace-panel/` (`.ts`, `.html`, `.spec.ts`): Profile & FY selector (reusing `TaxFilingComponent` profiles), drafts list, inline Create Draft, Set Primary, valid `DraftStatus` transitions (`ACTED_ON` / `ARCHIVED` read-only lock), JSON draft inputs editor with `If-Match: "rev-N"` save, non-destructive `409 Conflict` banner (**Reload Latest** / **Dismiss & Keep My Text**), and paginated Revision History + snapshot viewer.
4. **Computation, Regimes, ITR Form, Readiness & PDF Reports Panel (`WI-3.1`):**
   - Created `src/app/features/tax-filing/components/itr-computation-panel/` (`.ts`, `.html`, `.spec.ts`): 6 sub-views (`Compute Tax`, `Compare Regimes`, `ITR Form`, `Completeness`, `Document Checklist`, `Computation History & PDF`) with blob PDF download (`<receipt>.pdf`).
5. **Profile Erasure Safeguard Panel (`WI-4.1`):**
   - Created `src/app/features/tax-filing/components/itr-profile-erasure-panel/` (`.ts`, `.html`, `.spec.ts`): Pre-erasure PDF download reminder + **Go to Computation History & PDFs** jump CTA, exact case-sensitive typed profile-name confirmation, Danger `ConfirmDialogService`, duplicate-submit lock, zero auto-retry, persistent `202 Accepted` `ErasureReceipt` display (UTC `requestedAt` / `eraseOn`, scope list, DPDP Rules 2025 r.8(3) 1-year retention notice, grievance contact), and **Copy Receipt** button.
6. **4th Tab Integration (`WI-5.1`):**
   - Updated `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.{ts,html,spec.ts}` to add Tab 4 **`ITR Workspace`** (`value: 'workspace'`, `icon: 'Calculator'`) inside `ui-tabs`, sharing `profiles()` and wiring `(navigateToProfiles)` and `(profileErased)` to `loadProfiles()`.

---

## 2. Files Created / Modified

### Created (12 source & test files)
- `src/app/features/tax-filing/models/itr-workspace.model.ts`
- `src/app/features/tax-filing/services/itr-workspace.service.ts`
- `src/app/features/tax-filing/services/itr-workspace.service.spec.ts`
- `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.ts`
- `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.html`
- `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.spec.ts`
- `src/app/features/tax-filing/components/itr-computation-panel/itr-computation-panel.component.ts`
- `src/app/features/tax-filing/components/itr-computation-panel/itr-computation-panel.component.html`
- `src/app/features/tax-filing/components/itr-computation-panel/itr-computation-panel.component.spec.ts`
- `src/app/features/tax-filing/components/itr-profile-erasure-panel/itr-profile-erasure-panel.component.ts`
- `src/app/features/tax-filing/components/itr-profile-erasure-panel/itr-profile-erasure-panel.component.html`
- `src/app/features/tax-filing/components/itr-profile-erasure-panel/itr-profile-erasure-panel.component.spec.ts`

### Modified (3 application files)
- `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.ts`
- `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.html`
- `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.spec.ts`

---

## 3. Deviations, Mismatches & Limitations

- **Deviations from Plan:** None. All 6 work items, 18 endpoints, and 4 erasure safeguards match `02-plan.md` and `03-design.md`.
- **Backend–UI Mismatches:** None.
- **Limitations / Follow-ups:**
  - Milestone 2 (`itr-workspace-imports-refs`) remains deferred as approved: `TaxProfileReferenceController` (5 CRUD entities), `SalaryImportController`, `DocumentController`, and extra diagnostic endpoints.
  - Draft inputs editing currently uses a validated JSON object editor so any backend schema field can be patched without inventing undocumented fields; structured guided forms can layer on top in Milestone 2.

---

## 4. Verification Results (Docker-Free Local Gates)

| Check | Command | Result |
|---|---|---|
| Format | `npm run format:changed` | **PASS** (21 changed files formatted) |
| Lint & Suppressions | `npx eslint src --prune-suppressions` | **PASS** (0 errors, 0 warnings) |
| Full Verify | `npm run verify` (`lint` + `format:check` + `typecheck`) | **PASS** |
| Unit Tests (Vitest) | `npm run test:ci` | **PASS** — **76/76 test files, 351/351 tests** (+4 new test files, +18 new tests), 76.77% overall line coverage |
| Production Build | `npm run build` | **PASS** (0 warnings; `tax-filing-routes` lazy chunk 152.51 kB raw / 30.58 kB transfer) |

---

## 5. How to Run Locally

```bash
npm start
# Open http://localhost:4200/tax-filing -> click the 4th tab "ITR Workspace"
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed Phase 4 Development (`WI-1.1`–`WI-5.1`) and recorded all local verification results. |

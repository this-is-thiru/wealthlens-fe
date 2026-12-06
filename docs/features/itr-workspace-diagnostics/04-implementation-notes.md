# Phase 4 — Implementation Notes: ITR Workspace Milestone 3 (`itr-workspace-diagnostics`)

- **Branch:** `feature/itr-workspace-diagnostics` (branched from verified `origin/development` at `ac2aa9d`, post-PR #44 merge)
- **Scope delivered:** Milestone 3 (`Q0` GRANTED, `Q1` Option A) — all **13 final user-facing `@MeApi` `/api/v1/me/tax/*` endpoints** completing 100% of the user-facing `taxplanning` ITR Filing Workspace surface.

---

## 1. What Was Built

1. **Models & `ItrDiagnosticsService` (`WI-1.1`, `WI-1.2`):**
   - Created `src/app/features/tax-filing/models/itr-workspace-m3.model.ts` with typed DTOs for all 13 Milestone 3 endpoints and `isValidRupeeAmountString()` (`^\d+(\.\d{1,2})?$`) matching backend `Money.of(cashFloor)`.
   - Created `src/app/features/tax-filing/services/itr-diagnostics.service.ts` + `itr-diagnostics.service.spec.ts` covering all 13 endpoints:
     - `GET /declarations/{taxYear}`
     - `POST /profiles/{profileId}/workspaces/{taxYear}/first-figure`
     - `POST /drafts/{draftId}/compare-elections`
     - `POST /drafts/{draftId}/optimise`
     - `GET /drafts/{draftId}/forecast`
     - `GET /drafts/{draftId}/employer-estimate?employment=&asOf=`
     - `GET /drafts/{draftId}/tds-projection?employment=`
     - `GET /drafts/{draftId}/reconciliation`
     - `GET /drafts/{draftId}/department-figures`
     - `GET /drafts/{draftId}/calendar`
     - `GET /drafts/{draftId}/onboarding`
     - `GET /drafts/{draftId}/claims`
     - `GET /drafts/{draftId}/claim-integrity`
   - Enforced strict Demo-mode behavior: all 10 `GET` diagnostic endpoints return clean static demo fixtures with 0 HTTP calls; all 3 `POST` endpoints (`first-figure`, `compare-elections`, `optimise`) are blocked client-side with 0 HTTP calls.
2. **Standalone `ItrDiagnosticsPanelComponent` (`WI-2.1`):**
   - Created `src/app/features/tax-filing/components/itr-diagnostics-panel/` (`.ts`, `.html`, `.spec.ts`) with 4 grouped tool tabs:
     1. **Planning & Optimiser** (`First Figure`, `Compare Elections`, `Optimise`, `Declarations`)
     2. **Forecast & TDS** (`Forecast`, 0-based `employment` & optional `asOf` `Employer Estimate`, `TDS Projection`)
     3. **Reconciliation & Dept Figures** (`Reconciliation`, `Department Figures`)
     4. **Calendar, Onboarding & Claims** (`Calendar`, `Onboarding`, `Claims`, `Claim Integrity`)
   - Enforced client validation (`employment >= 0`, `grossPay > 0`, `movable`/`residual`/`cashFloor`), RFC 9457 error handling & manual retry, zero silent mock fallback for authenticated users, and full accessibility.
3. **Tab 4 Fifth Section Sub-Tab Integration (`WI-3.1`):**
   - Updated `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}` to add the 5th section sub-tab **`Diagnostics & Planning`** (`id: 'diagnostics'`, `icon: 'Sliders'`) and wire `(firstFigureCreated)` to `loadWorkspaceAndDrafts()`.

---

## 2. Files Created / Modified

### Created (6 source & test files)
- `src/app/features/tax-filing/models/itr-workspace-m3.model.ts`
- `src/app/features/tax-filing/services/itr-diagnostics.service.ts`
- `src/app/features/tax-filing/services/itr-diagnostics.service.spec.ts`
- `src/app/features/tax-filing/components/itr-diagnostics-panel/itr-diagnostics-panel.component.{ts,html,spec.ts}`

### Modified (3 application files)
- `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}`

---

## 3. Verification Results (Docker-Free Local Gates)

| Check | Command | Result |
|---|---|---|
| Format | `npm run format:changed` | **PASS** (15 changed files formatted) |
| Lint & Suppressions | `npx eslint src --prune-suppressions` | **PASS** (0 errors, 0 warnings) |
| Full Verify | `npm run verify` (`lint` + `format:check` + `typecheck`) | **PASS** |
| Unit Tests (Vitest) | `npm run test:ci` | **PASS** — **82/82 test files, 370/370 tests** (+2 new test files, +6 new tests), 75.39% overall line coverage |
| Production Build | `npm run build` | **PASS** (0 warnings; `tax-filing-routes` lazy chunk 255.16 kB raw / 45.92 kB transfer) |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed Phase 4 Development (`WI-1.1`–`WI-3.1`) and recorded all local verification results. |

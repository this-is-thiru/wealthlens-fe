# Phase 4 — Implementation Notes: Admin Operations Console — Milestone 1 (`admin-operations-console`)

- **Feature slug:** `admin-operations-console` (Milestone 1 of 3)
- **Branch:** `feature/admin-operations-console` (branched from verified `origin/development` at `3de38a7`)
- **Rule 7 Waiver (`Q0`):** GRANTED (feature-scoped Vitest `*.spec.ts` executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification (Node.js, npm, Angular CLI, Git only)

---

## 1. Summary of What Was Built (Milestone 1)

1. **Admin Models & `AdminOperationsService` (`WI-1.1`):**
   - Created `src/app/features/admin/models/admin-operations.model.ts` (`ProfitAndLossRebuildResponse`, `KNOWN_TAX_JOBS` [7 verified backend jobs], `JobRunReceipt`, `GazetteLeadResponse`, `GazetteCursorRequest`, `GazetteCursorResponse`, `PagedAdminResponse`).
   - Created `src/app/features/admin/services/admin-operations.service.ts` + `.spec.ts` (100% coverage, zero Demo/mock fallback).
2. **Existing Admin URL Bug Fixes & Charges Admin Methods (`WI-1.2`, `Q2` YES):**
   - **Bug Fix #1 (`BrokerChargesService`):** Fixed `getAdminUserChargeReconciliation(email)` URL to `/api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/reconciliation` (added missing `/users/` segment and removed Demo mock fallback). Added `applyShippedSchedule(scheduleCode)` (`PUT .../shipped`), `getAdminUserChargeGaps(email)`, and `getAdminUserChargeContractNote(email, transactionId)` with regression tests in `broker-charges.service.spec.ts`.
   - **Bug Fix #2 (`CorporateActionService`):** Fixed `performSingleCorporateAction(idOrAction)` URL to `PUT /api/v1/admin/corporate-actions/${encodeURIComponent(id)}/perform` (`null` body, `responseType: 'text'`), preserving backwards compatibility with `CorporateActionListComponent` (`CorporateActionDto` or `string` ID) + regression tests in `corporate-action.service.spec.ts`.
3. **Strict `SUPER_USER` Routing & Navigation (`WI-2.1`):**
   - Created `src/app/features/admin/admin.routes.ts` and registered lazy `/admin` in `src/app/app.routes.ts` with `canActivate: [authGuard, blockDemoGuard, superUserGuard]`.
   - Updated `HeaderComponent.visibleNavItems` to append `{ id: 'admin', label: 'Admin', route: 'admin' }` (`Shield` icon) strictly when `isSuperUser() && !isDemo()`, emitting zero admin DOM elements for Guest, Demo, and `USER` sessions (+ unit test in `header.component.spec.ts`).
4. **`AdminConsoleComponent` — 4 Milestone 1 Tabs (`WI-3.1`):**
   - **P&L Rebuild:** Dry-run-first (`dryRun=true`) + Danger `ConfirmDialogService` modal required for live write (`dryRun=false`); renders `written` badge, `legacyRows`, `rebuiltRows`, and `differences[]`.
   - **Tax Jobs:** Curated selector of all 7 verified backend jobs + Danger confirmation modal + `JobRunReceipt` (`Executed` vs `Skipped (Lease Held)`).
   - **Gazette Watch:** Cursor seeding form (`PUT /gazette-cursor`) + paginated leads table (`GET /gazette-leads`) with safe external PDF links (`target="_blank" rel="noopener noreferrer"`) and Retry on error.
   - **Charges Admin:** Shipped rate-card drift table + Danger-confirmed `applyShipped`, user charges inspector (reconciliation, gaps, contract note), and `/broker-charges` deep link for schedule publishing & AMC cycles.

---

## 2. Files Created & Modified

### Created
- `src/app/features/admin/models/admin-operations.model.ts`
- `src/app/features/admin/services/admin-operations.service.ts`
- `src/app/features/admin/services/admin-operations.service.spec.ts`
- `src/app/features/admin/admin.routes.ts`
- `src/app/features/admin/pages/admin-console/admin-console.component.ts`
- `src/app/features/admin/pages/admin-console/admin-console.component.html`
- `src/app/features/admin/pages/admin-console/admin-console.component.spec.ts`

### Modified
- `src/app/app.routes.ts`
- `src/app/shared/components/header/header.component.ts`
- `src/app/shared/components/header/header.component.spec.ts`
- `src/app/features/broker-charges/services/broker-charges.service.ts`
- `src/app/features/broker-charges/services/broker-charges.service.spec.ts`
- `src/app/features/investments-tracking/services/corporate-action.service.ts`
- `src/app/features/investments-tracking/services/corporate-action.service.spec.ts`

---

## 3. Deviations, Limitations & Roadmap Handoff
- **Deviations from Plan:** None.
- **Milestones 2 & 3 (Queued):** `admin-dpdp-privacy` (`#20`, 10 endpoints) and `admin-instruments-holdings` (`#21`, 8 endpoints) remain strictly out of scope for Milestone 1 and will plug into `AdminConsoleComponent`'s `ui-tabs` sequentially.
- **Manual Testing:** Not yet executed (Phase 5 checklist next).

---

## 4. Local Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` (×2) | ✅ PASS (20 changed files formatted) |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; `eslint-suppressions.json` unchanged) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **89/89 test files, 404/404 tests (+10 new), 75.79% line coverage** (`admin-operations.service.ts`: 100%, `admin-console.component.ts`: 69.49%) |
| Production build | `npm run build` | ✅ PASS (`admin-console-component` lazy chunk: 33.60 kB raw / 7.68 kB transfer) |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 4 Implementation Notes for Milestone 1 (`admin-operations-console`) with full Docker-free verification results. |

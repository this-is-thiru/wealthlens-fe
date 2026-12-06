# Phase 4 — Implementation Notes: Admin Operations Console — Milestone 2: DPDP Privacy Admin (`admin-dpdp-privacy`)

- **Feature slug:** `admin-dpdp-privacy` (Milestone 2 of 3)
- **Branch:** `feature/admin-dpdp-privacy` (branched from verified `origin/development` at `a072c90`)
- **Rule 7 Waiver (`Q0`):** GRANTED (feature-scoped Vitest `*.spec.ts` executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification (Node.js, npm, Angular CLI, Git only)

---

## 1. Summary of What Was Built (Milestone 2)

1. **Shared Local-to-UTC Datetime Utility (`WI-1.1`):**
   - Created `src/app/features/admin/utils/admin-datetime.util.ts` + `.spec.ts` (**96.66% line coverage**, 7 tests).
   - Converts `<input type="datetime-local" step="1">` browser-local wall-clock strings to exact UTC `yyyy-MM-dd'T'HH:mm:ss` (no trailing `Z`), detects and rejects non-existent DST spring-forward local times via `matchesLocalWallClock`, and formats backend UTC responses with an explicit `UTC` label (`formatUtcDisplay`).
   - Verified positive (`+05:30`) and negative (`-05:00`) timezone offsets, backward/forward date-boundary crossings, month/year rollover, explicit vs omitted seconds, and DST spring-forward rejection.
2. **DPDP Privacy Models & `AdminPrivacyService` (`WI-1.2`):**
   - Created `src/app/features/admin/models/admin-privacy.model.ts` (`BreachScope`, `AdminGrievanceReceipt`, `GrievanceStatement`, `AccountErasureReceipt`, `ErasureReapplication`, `ReappliedErasures`, `BreachText`, `BreachNoticeRequest`, `BoardSteps`, `BreachCase`, `BoardExtension`, `BreachEmails`, `BreachIntimationLine`, `BreachReport`).
   - Created `src/app/features/admin/services/admin-privacy.service.ts` + `.spec.ts` (**100% coverage**) covering all **10 `/api/v1/admin/privacy/*` endpoints** with zero Demo/mock fallback.
3. **`AdminPrivacyPanelComponent` & 5th `/admin` Tab Integration (`WI-2.1`, `WI-3.1`):**
   - Created `src/app/features/admin/components/admin-privacy-panel/admin-privacy-panel.component.{ts,html,spec.ts}` with 3 segmented sub-tabs:
     - **Grievance Queue:** Loads unanswered queue (`GET /grievances`) with inline Retry, answers grievances (`POST /grievances/{id}/answer`), removes answered rows on success.
     - **Account Erasure:** Looks up held-user receipt (`GET /erasure/users/{email}`), converts local `snapshotTakenAt` to UTC with live preview, and gates `POST /erasure/reapply` behind a Danger `ConfirmDialogService` modal showing the exact UTC timestamp.
     - **Breach Notices:** Posts breach notices (`POST /breach-notices`) with `BreachScope` (`LISTED` conditional emails vs `EVERY_REGISTERED_USER`) and Danger confirmation showing scope + UTC `becameAwareAt`; auto-captures `BreachCase.id` and loads full `BreachReport` (`GET /{noticeId}/report`); supports `board-intimated`, `board-report-sent`, `board-extension` (UTC `reportDueAt` + reference), and `emailed` milestones with confirmation dialogs.
   - Integrated `{ label: 'DPDP Privacy', value: 'dpdp-privacy', icon: 'Lock' }` as the 5th tab in `AdminConsoleComponent` while preserving all 4 Milestone 1 tabs and `[authGuard, blockDemoGuard, superUserGuard]`.

---

## 2. Files Created & Modified

### Created
- `src/app/features/admin/utils/admin-datetime.util.ts`
- `src/app/features/admin/utils/admin-datetime.util.spec.ts`
- `src/app/features/admin/models/admin-privacy.model.ts`
- `src/app/features/admin/services/admin-privacy.service.ts`
- `src/app/features/admin/services/admin-privacy.service.spec.ts`
- `src/app/features/admin/components/admin-privacy-panel/admin-privacy-panel.component.ts`
- `src/app/features/admin/components/admin-privacy-panel/admin-privacy-panel.component.html`
- `src/app/features/admin/components/admin-privacy-panel/admin-privacy-panel.component.spec.ts`

### Modified
- `src/app/features/admin/pages/admin-console/admin-console.component.ts`
- `src/app/features/admin/pages/admin-console/admin-console.component.html`
- `src/app/features/admin/pages/admin-console/admin-console.component.spec.ts`

---

## 3. Local Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` (×2) | ✅ PASS (17 changed files formatted) |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; `eslint-suppressions.json` unchanged) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **92/92 test files, 418/418 tests (+14 new), 75.85% line coverage** (`admin-privacy.service.ts`: 100%, `admin-datetime.util.ts`: 96.66%, `admin-privacy-panel.component.ts`: 73.42%) |
| Production build | `npm run build` | ✅ PASS (`admin-console-component` lazy chunk: 68.44 kB raw / 13.37 kB transfer) |

- **Manual Testing:** Not yet executed (Phase 5 checklist next).
- **Milestone 3 (`#21 admin-instruments-holdings`):** Remains queued and untouched.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 4 Implementation Notes for Milestone 2 (`admin-dpdp-privacy`) with full Docker-free local verification results. |

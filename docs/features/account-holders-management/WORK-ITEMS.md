# Work Items — Account Holders Management UI (`account-holders-management`)

Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`
Build order is strictly sequential by dependency. Only one sub-item `IN_PROGRESS` at a time.

---

## WI-1 — Service Layer Extensions (`AccountHolderService`)
- **Status:** `DONE`
- **Dependencies:** None
- **Verification:** `npm run test:ci` (`account-holder.service.spec.ts`) & `npm run verify`

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-1.1 | Extend `AccountHolderService` with `registerAccountHolder`, `renameAccountHolder`, and `mergeAccountHolder` | `DONE` | Types `AccountHolderRequest` (`{ name }`) and `AccountHolderMergeRequest` (`{ intoId }`) match backend `master` verbatim; URLs use `encodeURIComponent(id)`; trims `name`; blocks all three mutations in Demo mode (`throwError` with zero HTTP calls); propagates HTTP errors for real users; no `DELETE` method. |
| WI-1.2 | Expand `account-holder.service.spec.ts` to cover register, rename, merge, Demo guards & error propagation | `DONE` | Verifies exact HTTP methods, URLs (including encoded IDs), request payloads, real-user RFC 9457 error propagation, and zero HTTP calls for all mutations in Demo mode. |

---

## WI-2 — Account Holders Panel Component (`AccountHoldersPanelComponent`)
- **Status:** `DONE`
- **Dependencies:** `WI-1`
- **Verification:** `npm run test:ci` (`account-holders-panel.component.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-2.1 | Implement `AccountHoldersPanelComponent` logic (list, register, inline rename, safe Danger-confirmed merge, validation, Demo guards & `takeUntilDestroyed`) | `DONE` | Loads holders on init with loading/error/retry states; sorts `own` first then `localeCompare`; validates non-blank and folded case-/whitespace-insensitive duplicate names; allows renaming `own: true`; hides Merge on `own: true` and excludes source from target list; opens `ConfirmDialogService` (`tone: 'danger'`) naming source, target, irreversibility, and cross-module impact before calling `mergeAccountHolder`; cancels cleanly with 0 API calls; surfaces RFC 9457 errors without mutating list on failure; blocks all mutations in Demo mode; uses `takeUntilDestroyed`. |
| WI-2.2 | Implement `AccountHoldersPanelComponent` template with design-system tokens, responsive layout & accessibility | `DONE` | Uses `app-expansion-panel`, `ui-button`, `ui-badge`, registered Lucide icons, and `docs/design-system.md` tokens only; explicit `<label for>` on all inputs/selects, `type="button"` on non-submit buttons, `role="alert"` on error banners, Demo read-only banner, and responsive mobile/desktop row layout. |

---

## WI-3 — Settings Integration
- **Status:** `DONE`
- **Dependencies:** `WI-2`
- **Verification:** `npm run test:ci` (`settings.component.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-3.1 | Mount `<app-account-holders-panel>` in `SettingsComponent` under **Account & Preferences** (below Account panel) | `DONE` | Preserves the exact 3-tab structure (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`); renders Account Holders panel immediately below the Account panel; existing `settings.component.spec.ts` continues to pass. |

---

## WI-4 — Comprehensive Unit Tests & Full Local Verification
- **Status:** `DONE`
- **Dependencies:** `WI-2`, `WI-3`
- **Verification:** `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-4.1 | Write `account-holders-panel.component.spec.ts` covering all workflows, constraints, Demo isolation & errors, and run full verification pipeline | `DONE` | Tests verify: list load/error/retry, register + folded duplicate rejection, rename (including `own: true`), Merge hidden on `own: true`, self-merge excluded from targets, Danger `ConfirmDialogService` cancel (0 API calls) vs confirm (calls merge & removes source), RFC 9457 conflict rollback preserving list, and Demo mode blocking all mutations; `verify`, `test:ci`, and `build` all pass cleanly. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Populated Phase 2 work items (`WI-1.1` through `WI-4.1`) in strict dependency order. |

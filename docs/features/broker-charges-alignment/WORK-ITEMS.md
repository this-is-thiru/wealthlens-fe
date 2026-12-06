# Work Items — Broker Charges Alignment (`broker-charges-alignment`)

Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`
Build order is strictly sequential by dependency. Only one sub-item `IN_PROGRESS` at a time.

---

## WI-1 — Models, Enums & Account Holder Service
- **Status:** `DONE`
- **Dependencies:** None
- **Verification:** `npm run test:ci` (model/service specs) & `npm run verify`

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-1.1 | Align `broker-charges.model.ts` DTOs & enums to backend `master` | `DONE` | `TradeSegment` (`FUTURES`/`OPTIONS`/`NA`), `ChargeEvent` (`AMC_CYCLE` + full enum), `ChargeResolution` (all 7 values), `ChargeCategory` (+`SUBSCRIPTION`, `FUND`), `ChargeAccountRequest` (`accountHolderId`), `BillingEvent` (`userChargeId`), `ChargeCatalogueEntry` (no `deductibleForCapitalGains`), `ChargeReconciliationRow` (`computed`/`entered`), `ChargeScheduleDrift` (`fileName`/`differingFields`), `ChargeSeedReport` (`*Created`/`*Skipped` arrays). |
| WI-1.2 | Create `AccountHolderService` (`src/app/core/services/account-holder.service.ts`) + spec | `DONE` | Calls `GET /api/v1/me/portfolio/account-holders`, returns `AccountHolderResponse[]` (`{ id, name, own }`), returns deterministic Demo holders when `authService.isDemo()` is `true`, propagates HTTP errors for real users; unit tests pass. |

---

## WI-2 — Service Endpoint Corrections & Demo-Mode Hardening
- **Status:** `DONE`
- **Dependencies:** `WI-1`
- **Verification:** `npm run test:ci` (`broker-charges.service.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-2.1 | Fix all 9 broken endpoint paths + Admin reconciliation path in `broker-charges.service.ts` | `DONE` | All `/charge-accounts`, `/me/charges/charge-schedules*`, `/admin/charges/charge-schedules*`, `/admin/charges/charge-accounts/due`, and `/admin/charges/user-charges/{email}/reconciliation` URLs match backend `master` verbatim; `ChargeAccountRequest` sanitizer sends `accountHolderId` (no `accountHolder` free-text); removes `Math.random()` (`S2245`); updates demo fixtures to match aligned DTOs. |
| WI-2.2 | Update `broker-charges.service.spec.ts` for all aligned paths, DTOs & Demo isolation | `DONE` | Verifies every corrected URL, `ChargeAccountRequest` sanitization (`accountHolderId` kept, read-only fields stripped), Admin reconciliation URL with encoded email, real-user HTTP error propagation, and zero network calls in Demo mode. |

---

## WI-3 — Honest Charge Category Breakdown Utility
- **Status:** `DONE`
- **Dependencies:** `WI-1`
- **Verification:** `npm run test:ci` (`charge-deductibility.util.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-3.1 | Refactor `charge-deductibility.util.ts` + spec to honest `ChargeCategory`-based breakdown (`STATUTORY` vs other charges) | `DONE` | Removes all `deductibleForCapitalGains` assumptions; computes `statutoryCharges` (`category === 'STATUTORY'`) and `otherCharges` (all non-`STATUTORY` categories) from line categories or catalogue lookup; returns `classified: false` when unmapped; unit tests cover empty, full, partial, and unmapped cases. |

---

## WI-4 — Component Logic, Role Gating, Demo Guards & Validation
- **Status:** `DONE`
- **Dependencies:** `WI-1`, `WI-2`, `WI-3`
- **Verification:** `npm run test:ci` (`broker-charges.component.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-4.1 | Enforce `SUPER_USER` role gating, lazy Admin init, Demo mutation guards, date-range validation, `AccountHolderService` integration & RxJS cleanup in `broker-charges.component.ts` | `DONE` | Non-super-users never trigger `@AdminApi` calls on init and cannot enter `'admin'` mode; Demo mode blocks `saveDematAccount`, `triggerSeed`, `retireSchedule`, `imposeAmcBilling`; half-open date ranges (`from` XOR `to`) show inline validation error without calling API; Link Demat modal loads `AccountHolderService` with loading/empty/error/retry states and submits `accountHolderId`; all subscriptions use `takeUntilDestroyed`; toast timer cleared on destroy. |
| WI-4.2 | Align `broker-charges.component.html` to DTO fields, honest labels, design tokens & accessibility | `DONE` | Renders `computed`/`entered` (reconciliation), `fileName`/`differingFields` (drift), `catalogueCreated`/`schedulesCreated` (seed), `description`/`status`/`statutoryReference` (catalogue), `userChargeId` track key (`BillingEvent`), honest `Statutory Levies (STT / Stamp)` vs `Broker, Exchange & Other Charges` labels, `<select>` for Account Holder in Link Demat modal, `scope="col"` on all `<th>`, `type="button"` on buttons, dialog semantics + `Escape` on modals, `role="status"` on toast, and `docs/design-system.md` tokens only. |

---

## WI-5 — Comprehensive Unit Tests & Verification
- **Status:** `DONE`
- **Dependencies:** `WI-4`
- **Verification:** `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-5.1 | Expand `broker-charges.component.spec.ts` to cover role gating, lazy Admin load, Demo guards, date validation, Account Holder modal states & honest category breakdown | `DONE` | Tests verify: non-super-user init makes zero `@AdminApi` calls and hides Admin toggle; `SUPER_USER` sees toggle and loads drift on switch; Demo mode blocks mutations; half-open date filter blocked with message; Account Holder loading/empty/error/select flow submits `accountHolderId`; `npm run verify`, `npm run test:ci`, and `npm run build` all pass cleanly. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Populated Phase 2 work items (`WI-1.1` through `WI-5.1`) in strict dependency order. |

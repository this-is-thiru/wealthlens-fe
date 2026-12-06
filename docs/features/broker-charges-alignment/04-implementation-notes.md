# Phase 4 — Implementation Notes: Broker Charges Alignment (`broker-charges-alignment`)

- **Feature Slug:** `broker-charges-alignment`
- **Branch:** `feature/broker-charges-alignment` (branched from `origin/development` at `f909525`)
- **Status:** AWAITING APPROVAL

---

## 1. What Was Built

1. **Models & Enums (`WI-1.1`):**
   - Aligned `src/app/features/broker-charges/models/broker-charges.model.ts` to backend `master` (`TradeSegment`, `ChargeEvent`, `ChargeResolution`, `ChargeCategory`, `ChargeAccountRequest` with `accountHolderId`, `BillingEvent` with `userChargeId`/`chargedOn`, `ChargeCatalogueEntry` without fabricated `deductibleForCapitalGains`, `ChargeReconciliationRow` with `computed`/`entered`, `ChargeReconciliationResponse` with `totalDelta`, `ChargeScheduleDrift` with `fileName`/`differingFields`, and `ChargeSeedReport` with `*Created`/`*Skipped` arrays).
2. **Reusable `AccountHolderService` (`WI-1.2`):**
   - Created `src/app/core/services/account-holder.service.ts` + `account-holder.service.spec.ts` calling `GET /api/v1/me/portfolio/account-holders`, returning deterministic demo holders in Demo mode and propagating HTTP errors for authenticated users.
3. **Service Endpoint Alignment & Demo Hardening (`WI-2.1`, `WI-2.2`):**
   - Fixed all 9 broken endpoint paths in `broker-charges.service.ts` (`/charge-accounts`, `/me/charges/charge-schedules*`, `/admin/charges/charge-schedules*`, `/admin/charges/charge-accounts/due`) and added `getAdminUserChargeReconciliation(email)` (`GET /api/v1/admin/charges/user-charges/{email}/reconciliation`).
   - Updated `registerDematAccount()` payload sanitizer to send `accountHolderId` (never free-text `accountHolder` or read-only fields) and replaced `Math.random()` (`S2245`) with a deterministic counter.
   - Updated `broker-charges.service.spec.ts` to verify all corrected URLs, payload sanitization, URL encoding, Demo isolation, and real-user HTTP error propagation.
4. **Honest `ChargeCategory` Breakdown (`WI-3.1`):**
   - Refactored `charge-deductibility.util.ts` + `charge-deductibility.util.spec.ts` to classify charges strictly by verified backend `ChargeCategory` (`STATUTORY` vs Broker, Exchange & Other Charges) without implying capital-gains tax deductibility.
5. **Component Logic, Role Gating, Validation, Accessibility & Tokens (`WI-4.1`, `WI-4.2`, `WI-5.1`):**
   - Strictly gated Workspace Mode switcher, Admin panels, and all `@AdminApi` calls behind `authService.isSuperUser()`. Non-super-users trigger **zero** `@AdminApi` calls on init; `SUPER_USER` lazily loads Admin data only upon entering Admin mode.
   - Added Demo-mode mutation guards blocking `saveDematAccount()`, `triggerSeed()`, `retireSchedule()`, and `imposeAmcBilling()`.
   - Added half-open date-range guard (`hasHalfOpenDateRange`, `from` XOR `to`) with inline `role="alert"` message to prevent `400 Bad Request`.
   - Wired the Link Demat Account modal to `AccountHolderService` with `<select>`, loading, error + Retry, and empty states, submitting `accountHolderId`.
   - Applied `takeUntilDestroyed(this.destroyRef)` to all subscriptions, cleared toast `setTimeout` on destroy, added `scope="col"` on all `<th>`, `type="button"` on non-submit buttons, `role="dialog"` / `aria-modal="true"` / `aria-labelledby` / `Escape` close on all 3 modals, `role="status"` / `aria-live="polite"` on toast, and replaced hard-coded colors with `docs/design-system.md` tokens.
   - Expanded `broker-charges.component.spec.ts` to 8 comprehensive tests covering every safeguard.

---

## 2. Files Created & Modified
- **Created:**
  - `src/app/core/services/account-holder.service.ts`
  - `src/app/core/services/account-holder.service.spec.ts`
- **Modified:**
  - `src/app/features/broker-charges/models/broker-charges.model.ts`
  - `src/app/features/broker-charges/services/broker-charges.service.ts`
  - `src/app/features/broker-charges/services/broker-charges.service.spec.ts`
  - `src/app/features/broker-charges/utils/charge-deductibility.util.ts`
  - `src/app/features/broker-charges/utils/charge-deductibility.util.spec.ts`
  - `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.ts`
  - `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.html`
  - `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.spec.ts`

---

## 3. Verification Results (Local, Docker-Free per Rule 11)
| Check | Command | Result |
|---|---|---|
| Formatting | `npm run format:changed` | ✅ PASS (17 changed files formatted) |
| ESLint + Suppressions | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors, 0 warnings) |
| Lint + Format + Typecheck | `npm run verify` | ✅ PASS (`ngc` + `tsc` 0 errors) |
| Unit Tests (CI mode) | `npm run test:ci` | ✅ PASS (**68/68** files, **302/302** tests, **74.63%** line coverage) |
| Production Build | `npm run build` | ✅ PASS (initial transfer 175.55 kB, 0 warnings) |

---

## 4. Deviations, Limitations & Follow-Ups
- **Deviations from plan:** None.
- **Optional backend follow-up:** `BE-BC-01` (optional `deductibleForCapitalGains` flag on `ChargeCatalogueResponse`) remains documented separately in `backend-requests.md`; frontend is unblocked.
- **How to run locally:** `npm start` → sign in (or enter Demo mode) → navigate to `/broker-charges`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed all Phase 4 work items (`WI-1.1`–`WI-5.1`) and verified with `verify`, `test:ci`, and `build`. |

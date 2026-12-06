# Phase 4 — Implementation Notes: Finances & Helper Alignment (`finances-helper-alignment`)

- **Feature slug:** `finances-helper-alignment`
- **Branch:** `feature/finances-helper-alignment` (branched from verified `origin/development` at `ee05899`)
- **Rule 7 Waiver (`Q0`):** GRANTED (feature-scoped Vitest `*.spec.ts` tests executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification (Node.js, npm, Angular CLI, Git only)

---

## 1. Summary of What Was Built

1. **Finances Models & `FinancesService` (`WI-1.1`, `WI-1.2`):**
   - Created `src/app/features/finances/models/finances.model.ts` with exact backend-aligned types: `CalculationType`, `StepUpFrequency`, `FinanceRequest`, `FinanceResponse`, `StepUpSIPRequest`, `InterestRateResponse`, and `percentToFraction(percent)` (converts user-facing percentage e.g. `10` to backend decimal fraction `0.1`).
   - Created `src/app/features/finances/services/finances.service.ts` + `finances.service.spec.ts` targeting stateless `@PublicApi` endpoints `POST /api/v1/public/finances/calculate` and `POST /api/v1/public/finances/interest-rate` (permitted in Demo, Guest, and Authenticated sessions per `Q2` Option A; zero DB writes, zero PII).
2. **Lazy `/calculators` Page & Header Navigation (`WI-2.1`):**
   - Created `src/app/features/finances/pages/calculators/calculators.component.{ts,html,spec.ts}` and `src/app/features/finances/finances.routes.ts`.
   - Two `ui-tabs` (`variant="underline"`):
     - **Loan / EMI Calculator:** `Solve For` dropdown (`EMI`, `TOTAL_AMOUNT`, `PRINCIPAL_AMOUNT`, `RATE_OF_INTEREST`, `TIME_PERIOD`) automatically disables and zeroes the target field in `FinanceRequest`, validates inputs, renders server-computed `FinanceResponse` with INR formatting inside `role="status" aria-live="polite"`, and surfaces RFC 9457 `ProblemDetail` errors via `extractErrorMessage` inside `role="alert"`.
     - **Step-Up SIP Rate Calculator:** Converts `stepUpPercent` (`0`–`100%`) to decimal fraction via `percentToFraction()` with a live fraction preview helper, sends `StepUpSIPRequest`, and renders backend `InterestRateResponse.annualRate` and `monthlyRate` directly at `1.2-2` precision without multiplying by 100 (matching `StepUpSIPCalculator.java`).
   - Registered lazy `/calculators` route in `src/app/app.routes.ts` (public — no `authGuard` or `blockDemoGuard`).
   - Added `{ id: 'calculators', label: 'Calculators', route: 'calculators' }` with `'Calculator'` icon to `HeaderComponent` and allowed unauthenticated/demo direct navigation in `onNavigate()`.
3. **Official Template Columns (`HelperController`) Integration (`WI-3.1`):**
   - Added `getTemplateFields(): Observable<string[]>` (`GET /api/v1/public/templates/fields`) to `TransactionService` + unit test in `transaction.service.spec.ts` (reusing existing `downloadTemplate()` for `GET /api/v1/public/templates`).
   - Rendered the compact **Official Template Columns** reference strip (`ui-badge` chips + loading, empty, and non-blocking error/retry states) inside the Excel Template tab of `UploadTransactionsComponent` + unit test in `upload-transactions.component.spec.ts`.
4. **Printable Privacy Notice Link (`PrivacyPageController`) (`WI-4.1`):**
   - Enhanced the existing `/privacy` external link in `PrivacyRightsPanelComponent` with verified `Globe` + `ArrowRight` Lucide icons, clear **Open Printable Privacy Notice** wording, `target="_blank" rel="noopener noreferrer"`, and `aria-label="Open printable Privacy Notice (opens in a new tab)"`.
   - Added unit test assertion in `privacy-rights-panel.component.spec.ts`.

---

## 2. Files Created & Modified

### Created
- `src/app/features/finances/models/finances.model.ts`
- `src/app/features/finances/services/finances.service.ts`
- `src/app/features/finances/services/finances.service.spec.ts`
- `src/app/features/finances/finances.routes.ts`
- `src/app/features/finances/pages/calculators/calculators.component.ts`
- `src/app/features/finances/pages/calculators/calculators.component.html`
- `src/app/features/finances/pages/calculators/calculators.component.spec.ts`

### Modified
- `src/app/app.routes.ts`
- `src/app/shared/components/header/header.component.ts`
- `src/app/shared/components/header/header.component.spec.ts`
- `src/app/core/services/transaction.service.ts`
- `src/app/core/services/transaction.service.spec.ts`
- `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.ts`
- `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.html`
- `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.spec.ts`
- `src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.ts`
- `src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.spec.ts`

---

## 3. Deviations, Mismatches & Limitations

- **Deviations from Plan:** None. All 4 work items (`WI-1.1`–`WI-4.1`), `@PublicApi` contracts, `Q1` Option A, and `Q2` Option A were implemented as approved.
- **Backend–UI Mismatches:** None. Verified `StepUpSIPCalculator.java` rate units (input `stepUpRate` is decimal fraction; output `monthlyRate`/`annualRate` are already percentages) and `FinanceRequest` / `FinanceResponse` / `HelperController` / `PrivacyPageController` contracts directly against backend `master`.
- **Limitations / Out of Scope:** All `@AdminApi` (`SUPER_USER`) controllers remain strictly out of scope and queued in Feature #19 (`admin-operations-console`).

---

## 4. Local Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` (×2) | ✅ PASS (23 changed files formatted) |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; `eslint-suppressions.json` unchanged) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **87/87 test files, 394/394 tests (+14 new), 75.83% line coverage** (`finances.service.ts`: 100%, `calculators.component.ts`: 83%) |
| Production build | `npm run build` | ✅ PASS (`calculators-component` lazy chunk: 21.46 kB raw / 4.74 kB transfer) |

---

## 5. How to Run Locally

```powershell
npm start
# Open http://localhost:4200/calculators (works as Guest, Demo, or Authenticated user)
# Open http://localhost:4200/investments-tracking → Upload Transactions → Excel Template tab
# Open http://localhost:4200/settings → Privacy & Rights → Open Printable Privacy Notice
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 4 Implementation Notes for `finances-helper-alignment` with full Docker-free local verification results. |

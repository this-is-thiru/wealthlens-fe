# Phase 2 — Planning: Finances & Helper Alignment (`finances-helper-alignment`)

- **Feature slug:** `finances-helper-alignment`
- **Track:** Feature (Feature #18 — approved under `Q0` GRANTED, `Q1` Option A, `Q2` Option A)
- **Verified base:** `origin/development` at `ee05899`
- **Scope:**
  1. `FinancesController` (`@PublicApi` `/api/v1/public/finances/calculate` & `/interest-rate`) → lazy-loaded `/calculators` route with 2 tabs (`Loan / EMI Calculator`, `Step-Up SIP Rate Calculator`).
  2. `HelperController` (`GET /api/v1/public/templates/fields`) → `TransactionService.getTemplateFields()` + official column-header reference strip in `UploadTransactionsComponent`.
  3. `PrivacyPageController` (`GET /privacy`) → safe external printable-notice link (`target="_blank" rel="noopener noreferrer"`) in `PrivacyRightsPanelComponent`.

---

## 1. Component Architecture & API Data Flow

```mermaid
flowchart TD
    HDR["HeaderComponent (Navigation -> /calculators)"] --> CALC["CalculatorsComponent (/calculators, ui-tabs)"]
    CALC -->|"Tab 1: Loan / EMI (POST /api/v1/public/finances/calculate)"| FS["FinancesService"]
    CALC -->|"Tab 2: Step-Up SIP Rate (POST /api/v1/public/finances/interest-rate)"| FS
    UT["UploadTransactionsComponent (Excel Template tab)"] -->|"GET /api/v1/public/templates/fields"| TS["TransactionService (extended)"]
    PRP["PrivacyRightsPanelComponent"] -->|"External link: ${baseUrl}/privacy"| SSR["PrivacyPageController (SSR HTML)"]
```

### Files to Create vs. Modify
| File | Action | Purpose |
|---|---|---|
| `src/app/features/finances/models/finances.model.ts` | Create | Exact DTOs & enums (`CalculationType`, `StepUpFrequency`, `FinanceRequest`, `FinanceResponse`, `StepUpSIPRequest`, `InterestRateResponse`, `percentToFraction()`) |
| `src/app/features/finances/services/finances.service.ts` + `.spec.ts` | Create | Stateless `@PublicApi` HTTP calls (`calculate()`, `calculateInterestRate()`) |
| `src/app/features/finances/pages/calculators/calculators.component.{ts,html,spec.ts}` | Create | Standalone `/calculators` page with `ui-tabs` (**Loan / EMI Calculator** \| **Step-Up SIP Rate Calculator**), client validation, precision formatting, RFC 9457 error handling |
| `src/app/features/finances/finances.routes.ts` | Create | Lazy route definition exporting `FINANCES_ROUTES` |
| `src/app/app.routes.ts` + `src/app/shared/components/header/header.component.{ts,html}` | Modify | Register lazy `/calculators` route and add navigation link |
| `src/app/core/services/transaction.service.ts` + `.spec.ts` | Modify | Add `getTemplateFields(): Observable<string[]>` calling `GET /api/v1/public/templates/fields` |
| `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.{ts,html}` | Modify | Display official required column headers fetched from `getTemplateFields()` on the Excel Template tab |
| `src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.{ts,html,spec.ts}` | Modify | Add safe external link (`target="_blank" rel="noopener noreferrer"`) to `${baseUrl}/privacy` |

---

## 2. Exact API Contracts, Precision & Validation Rules

### 2.1 `POST /api/v1/public/finances/calculate`
- **`CalculationType`:** `'EMI' | 'TOTAL_AMOUNT' | 'PRINCIPAL_AMOUNT' | 'RATE_OF_INTEREST' | 'TIME_PERIOD' | 'NONE'` (UI exposes the 5 solvable modes: `EMI`, `TOTAL_AMOUNT`, `PRINCIPAL_AMOUNT`, `RATE_OF_INTEREST`, `TIME_PERIOD`).
- **Validation:** Depending on selected `calculationType`, the target output field is set to `0` (disabled in UI) and the remaining required inputs must be strictly positive (`> 0`).
- **Response (`FinanceResponse`):** `{ principalAmount, rateOfInterest, timePeriod, finalAmount, emiAmount }` — currency displayed with `₹` (`1.0-2`), interest rate displayed as `%` (`1.2-2`), `timePeriod` as integer months/years matching input.

### 2.2 `POST /api/v1/public/finances/interest-rate`
- **`StepUpSIPRequest`:**
  - `initialAmount`: `@Positive` (`> 0`)
  - `stepUpRate`: `@PositiveOrZero` **decimal fraction** (`0.1` = `10%`). UI accepts **Annual/Step-Up % (`>= 0`)** and converts `Number((stepUpPercent / 100).toFixed(6))` before sending, displaying both `%` and exact decimal fraction helper text.
  - `stepUpFrequency`: `'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY'`
  - `months`: `@Positive` integer (`>= 1`)
  - `targetAmount`: `@Positive` (`> 0`)
- **Response (`InterestRateResponse`):** `{ monthlyRate, annualRate }` — displayed cleanly as percentage (`(rate * 100) | number: '1.2-2'` if fractional or raw `%` with exact value clearly labeled — note: backend `StepUpSIPCalculator` returns rates as percentages or decimals; we display the exact numeric values with clear formatting and verify `StepUpSIPCalculator.java` in Phase 4 before formatting `%`).

### 2.3 `GET /api/v1/public/templates/fields` & `GET /privacy`
- `getTemplateFields()` fetches `string[]` once on Excel Template tab initialization (graceful error handling — never blocks template upload if unavailable).
- Printable privacy notice link uses `baseurl.getBaseUrl() + '/privacy'` with `target="_blank" rel="noopener noreferrer"`.

---

## 3. Demo vs. Authenticated Matrix (`Q2` Option A)

| Endpoint | Demo Mode | Authenticated / Guest |
|---|---|---|
| `POST /api/v1/public/finances/calculate` | **Allowed** (stateless `@PublicApi`, 0 DB writes, 0 PII) | **Allowed** |
| `POST /api/v1/public/finances/interest-rate` | **Allowed** (stateless `@PublicApi`, 0 DB writes, 0 PII) | **Allowed** |
| `GET /api/v1/public/templates/fields` | **Allowed** (read-only `@PublicApi`) | **Allowed** |
| `GET /privacy` | External link opens public SSR HTML | External link opens public SSR HTML |

- All existing authenticated/user-specific Demo mutation guards across the app remain 100% untouched.

---

## 4. Accessibility, Responsiveness & Verification Strategy

- **Accessibility & SonarCloud:** Paired `id` + `<label for>`, `type="button"` on non-submit buttons, `role="alert"` on errors, `role="status"` on results, `@theme` tokens only, verified PascalCase Lucide icons (`Calculator`, `TrendingUp`, `FileSpreadsheet`, `Globe`, `Info`, `RotateCw`, `AlertTriangle`), `takeUntilDestroyed`.
- **Verification (Rule 7 Waiver `Q0` + Rule 11 Docker-Free):** Vitest unit tests (`*.spec.ts`) + `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan for `finances-helper-alignment` (lazy `/calculators`, `getTemplateFields`, printable `/privacy` link). |

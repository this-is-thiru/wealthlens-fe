# Phase 1 — Discovery: Finances & Helper Alignment (`finances-helper-alignment`)

- **Feature slug:** `finances-helper-alignment`
- **Track:** Feature (Feature #18; verified base `origin/development` at `ee05899`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)
- **API zone (`ApiZones.java`):** `@PublicApi` (`/api/v1/public/finances/*`, `/api/v1/public/templates/*`) and public SSR HTML (`GET /privacy`)

---

## 1. Audit Summary Across All Three Controllers

| Controller | Prefix / Route | Auth | Current Frontend Status | Action Needed |
|---|---|---|---|---|
| **`FinancesController`** | `/api/v1/public/finances` | `@PublicApi` (stateless compute) | **Not implemented** (0 references in `src/app`) | Implement `FinancesService` + Financial Calculators UI (2 endpoints) |
| **`HelperController`** | `/api/v1/public/templates` | `@PublicApi` (read-only) | `GET /api/v1/public/templates` **already implemented** in `TransactionService:665`; `GET /fields` **not implemented** | Add `getTemplateFields()` to `TransactionService` & display official columns in `UploadTransactionsComponent` |
| **`PrivacyPageController`** | `GET /privacy` (`@Controller` Thymeleaf SSR HTML) | Public HTML | `GET /api/v1/public/privacy/rights` already drives `PrivacyRightsPanelComponent` & `PrivacyNoticeModalComponent` | No JSON API gap — optional external link to printable `/privacy` page in `PrivacyRightsPanelComponent` |

---

## 2. Exact Verified Endpoints & DTOs

### 2.1 `FinancesController` (`/api/v1/public/finances` — 2 endpoints)
| Method | Path | Request DTO & Validation | Response DTO |
|---|---|---|---|
| `POST` | `/api/v1/public/finances/calculate` | `FinanceRequest`: `calculationType` (`@NotNull`: `'EMI' \| 'TOTAL_AMOUNT' \| 'PRINCIPAL_AMOUNT' \| 'RATE_OF_INTEREST' \| 'TIME_PERIOD' \| 'NONE'`), `principalAmount` (`number`), `rateOfInterest` (`number`), `timePeriod` (`int`), `finalAmount` (`number`), `emiAmount` (`number`) | `FinanceResponse`: `{ principalAmount, rateOfInterest, timePeriod, finalAmount, emiAmount }` |
| `POST` | `/api/v1/public/finances/interest-rate` | `StepUpSIPRequest`: `initialAmount` (`@Positive number`), `stepUpRate` (`@PositiveOrZero number` — **fraction per step**, e.g. `0.1` = 10%), `stepUpFrequency` (`@NotNull`: `'MONTHLY' \| 'QUARTERLY' \| 'HALF_YEARLY' \| 'YEARLY'`), `months` (`@Positive int`), `targetAmount` (`@Positive number`) | `InterestRateResponse`: `{ monthlyRate: number, annualRate: number }` |

- **Important unit detail:** `StepUpSIPRequest.stepUpRate` is a **decimal fraction** (`0.1` means `10%`). The UI can accept a percentage (e.g. `10%`) with clear label and convert `stepUpPercent / 100` before sending (or display both `%` and fraction clearly).

### 2.2 `HelperController` (`/api/v1/public/templates` — 2 endpoints)
| Method | Path | Response | Status |
|---|---|---|---|
| `GET` | `/api/v1/public/templates` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (`blob`) | **Already wired** in `TransactionService` |
| `GET` | `/api/v1/public/templates/fields` | `string[]` (`AssetRequestParser.columns()`) | **Gap** — add `TransactionService.getTemplateFields()` |

### 2.3 `PrivacyPageController` (`GET /privacy`)
- Server-rendered Thymeleaf HTML (`privacy/notice.html`) mirroring `GET /api/v1/public/privacy/rights` (DPDP Rules r.14(1) & r.9). No missing JSON API; adding a safe `target="_blank" rel="noopener noreferrer"` link to `${baseUrl}/privacy` in `PrivacyRightsPanelComponent` surfaces it cleanly.

---

## 3. Demo Mode & Authenticated Behavior

- All in-scope endpoints are **stateless `@PublicApi` read/compute routes** (zero database writes, zero user-data mutations).
- For **Demo mode**: `POST /api/v1/public/finances/*` and `GET /api/v1/public/templates/fields` do not mutate any user state; however, to stay consistent with our strict Demo zero-HTTP-write guarantee if desired, we can either keep Demo mode strictly offline for `/finances/*` (showing a clear notice or deterministic local calculation) OR allow stateless `@PublicApi` calculations — let's confirm cleanly in `Q2` (Option A: allow stateless `@PublicApi` read/compute in both Demo & Authenticated since zero user data is written; Option B: block HTTP in Demo mode).

---

## 4. Gaps, Risks & Open Questions

### Backend Gaps
- **None.** All endpoints, enums, and validation annotations are complete on backend `master`.

### Open Questions for Thiru
- **`Q1` — Financial Calculators UI Placement:**
  - **Option A (Recommended):** Add a clean lazy-loaded route `/calculators` (accessible from the app navigation) with two tabs: **Loan / EMI Calculator** (`POST /api/v1/public/finances/calculate`) and **Step-Up SIP Rate Calculator** (`POST /api/v1/public/finances/interest-rate`), plus wire `GET /api/v1/public/templates/fields` into `UploadTransactionsComponent` and add a printable `/privacy` notice link in `PrivacyRightsPanelComponent`.
  - **Option B:** Embed the calculators inside `/portfolio-analytics` instead of a dedicated `/calculators` route.
- **`Q2` — Demo Mode on Stateless `@PublicApi` Calculators:**
  - **Option A (Recommended):** Allow calling stateless `@PublicApi` calculator endpoints (`POST /api/v1/public/finances/*`) and `GET /api/v1/public/templates/fields` in both Demo and Authenticated modes (zero DB writes, zero PII).
  - **Option B:** Block `POST /api/v1/public/finances/*` in Demo mode with 0 HTTP calls.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery auditing `FinancesController` (2), `HelperController` (2 — 1 already wired, 1 gap), and `PrivacyPageController` (SSR HTML) against backend `master` and existing frontend code. |

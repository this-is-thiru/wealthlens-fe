# Phase 1 — Discovery: Tax Filing Alignment (`tax-filing-alignment`)

- **Feature Slug:** `tax-filing-alignment`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Backend Source (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master`)
- **Frontend Audit Scope:** `src/app/features/tax-filing/**`

---

## 1. Plain-Language Overview

The **Tax Filing** page (`/tax-filing`) helps investors review realized capital gains (STCG / LTCG), financial-year accrual schedules (Table F), per-stock tax reports (CSV/Excel export), tax-loss harvesting opportunities, and server-computed Indian tax capital gains & held-assets term classification.

Currently, `TaxFilingComponent` (`src/app/features/tax-filing/pages/tax-filing/tax-filing.component.ts`) is **100% client-side** (deriving FIFO numbers from `TransactionService` + `PortfolioAnalyticsService`), has **zero** integration with the backend `taxplanning` engine (`/api/v1/me/tax/*`), silently injects hardcoded mock Groww transactions and fabricated mock prices on API failures for real users, and contains inconsistent pre-Budget vs post-Budget Indian tax rates.

---

## 2. Verified Backend API Inventory (`com.thiru.wealthlens.taxplanning`)

Per `ApiZones.java`, package `com.thiru.wealthlens.taxplanning` maps to module `/tax`:
- `@MeApi` → `/api/v1/me/tax` (authenticated caller via JWT `@CallerEmail`)
- `@AdminApi` → `/api/v1/admin/tax` (`@PreAuthorize("hasRole('SUPER_USER')")`)

### 2.1 Core User-Facing Tax Profile, Capital Gains & Held Assets Endpoints (`@MeApi`)

| Method | Exact Backend Path | Purpose | Request / Query | Response |
|---|---|---|---|---|
| `GET` | `/api/v1/me/tax/profiles` | List caller's taxpayer profiles | — | `TaxpayerProfileResponse[]` |
| `GET` | `/api/v1/me/tax/profiles/{profileId}` | Read one taxpayer profile (PAN masked) | — | `TaxpayerProfileResponse` |
| `POST` | `/api/v1/me/tax/profiles` | Create a taxpayer profile linked via `accountHolderId` | `TaxpayerProfileRequest` | `TaxpayerProfileResponse` |
| `PUT` | `/api/v1/me/tax/profiles/{profileId}` | Replace/update a taxpayer profile | `TaxpayerProfileRequest` | `TaxpayerProfileResponse` |
| `GET` | `/api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}` | Server-computed realised capital gains + optional what-if held lots by term | `?asOf=YYYY-MM-DD` (optional) | `CapitalGainsView` |
| `GET` | `/api/v1/me/tax/profiles/{profileId}/held-assets` | Server-computed held lots by term (ST/LT/unclassified) & per-stock totals | `?asOf=YYYY-MM-DD`, `?term=SHORT_TERM\|LONG_TERM` (optional) | `HeldAssetsView` |
| `GET` | `/api/v1/me/tax/profiles/{profileId}/held-assets/excel` | Download server-generated `.xlsx` held-assets workbook | `?asOf=YYYY-MM-DD`, `?term=` (optional) | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |

### 2.2 Additional Backend Tax Planning Suite (Full ITR Workspace — 30+ Endpoints)
Verified on `master`, clearly separable as a dedicated follow-up feature (`itr-workspace`):
- `TaxProfileReferenceController`: `/profiles/{profileId}/{family-members,employers,bank-accounts,landlords,lenders}`
- `DraftController`: multi-revision ITR drafts with `If-Match: "rev-N"` ETag concurrency, status transitions, primary selection, revision history
- `SalaryImportController`: `/drafts/{draftId}/salary-import` (multipart preview + `If-Match` apply)
- `DraftComputationController`: `/drafts/{draftId}/{compute,compare-regimes,compare-elections,forecast,employer-estimate,tds-projection,reconciliation,department-figures,calendar,completeness,onboarding,claims,claim-integrity,document-checklist,itr-form,optimise}`, `/profiles/{profileId}/computations`, `/computations/{receipt}/report` (PDF)
- `DocumentController`: `/documents` (multipart Form-16/AIS upload, parse, confirm)
- `ErasureController`: `POST /profiles/{profileId}/erasure` (`202 Accepted`)

### 2.3 Admin Endpoints (`@AdminApi`, `SUPER_USER` Only — Out of Scope)
- `TaxJobController`: `POST /api/v1/admin/tax/jobs/{name}/run`
- `GazetteWatchController`: `GET /api/v1/admin/tax/gazette-leads`, `PUT /api/v1/admin/tax/gazette-cursor`

---

## 3. Verified Core DTOs & Enums

### 3.1 Enums
- `AssesseeKind`: `'INDIVIDUAL' | 'HUF'`
- `ResidentialStatus`: `'RESIDENT' | 'RNOR' | 'NON_RESIDENT'`
- `DisabilitySeverity`: `'DISABILITY' | 'SEVERE_DISABILITY'` (optional/nullable)

### 3.2 DTOs
- **`TaxpayerProfileResponse`:**
  `{ id: string; name: string; maskedPan: string | null; kind: AssesseeKind; dateOfBirth: string | null; residentialStatus: ResidentialStatus; disability: DisabilitySeverity | null; dateOfDeath: string | null; accountHolderId: string | null }`
- **`TaxpayerProfileRequest`:**
  `{ name: string; pan: string; kind: AssesseeKind; dateOfBirth?: string | null; residentialStatus: ResidentialStatus; disability?: DisabilitySeverity | null; dateOfDeath?: string | null; accountHolderId?: string | null }`
  - **Validation:** `name`, valid `pan`, `kind`, `residentialStatus` required; `dateOfBirth` required when `kind === 'INDIVIDUAL'`; sending legacy `holdsPortfolio` is explicitly rejected (`400`); `accountHolderId` (when provided) must be a valid ID from `GET /api/v1/me/portfolio/account-holders`.
- **`CapitalGainsView`:**
  `{ realised: ComputedTaxBucket[]; heldAsOf: string | null; held: { stockCode: string; quantity: number; acquiredOn: string; term: string | null; termRow: string | null; monthsRead: number | null; refusal: string | null }[] }`
- **`HeldAssetsView`:**
  `{ asOf: string; lots: { stockCode: string; broker: string | null; accountHolder: string | null; quantity: number; acquiredOn: string; term: string | null; termRow: string | null; monthsRead: number | null; longTermFrom: string | null; note: string | null }[]; totals: { stockCode: string; longTermQuantity: number; shortTermQuantity: number; quantityWithoutTerm: number }[] }`

---

## 4. Frontend Audit Findings (`src/app/features/tax-filing/**`)

| # | Area | Finding | Severity |
|---|---|---|---|
| `TF-1` | **Silent Mock Fallback** | `loadPortfolio()` catches ANY HTTP error for real users and silently injects 250+ lines of hardcoded `test@gmail.com` Groww transactions (`usingMockPort = true`). | 🔴 High |
| `TF-2` | **Fabricated Mock Prices** | `computeTaxLossHarvesting()` calls `getMockCurrentPrice()` (hash-based `-18%`/`-25%`/`+15%` fake prices) for **real users** whenever Google Sheets live pricing is unconfigured or fails — fabricating fake unrealized losses and "Potential Tax Savings". | 🔴 High |
| `TF-3` | **Auth / Identity Leak** | Line 179 reads `localStorage.getItem('userEmail')` directly instead of `AuthService` (`userEmail` / `isDemo`). | 🔴 High |
| `TF-4` | **Contradictory Tax Rates** | `TAX_RATES` (L63–69) uses pre-July-2024 rates (`15%` STCG, `10%` LTCG, `₹1,00,000` exemption) and FAQ says `₹1,00,000`, while tooltips (L130, L149) and Tax-Loss Harvesting (L881–889) use post-July-2024 rates (`20%` STCG, `12.5%` LTCG, `₹1.25L` exemption). | 🟠 Medium |
| `TF-5` | **Zero Backend `/api/v1/me/tax/*` Integration** | Neither Taxpayer Profiles (`accountHolderId`-linked), Server-Computed Capital Gains, nor Server-Computed Held Assets + `.xlsx` export are wired. | 🟠 Medium |
| `TF-6` | **RxJS Lifecycle** | `loadLivePrices`, `loadTemporary`, and `loadPortfolio` lack `takeUntilDestroyed`. | 🟠 Medium |
| `TF-7` | **Accessibility & Sonar** | All 3 tables lack `scope="col"` on `<th>`; filter chip remove & export menu buttons lack `type="button"`; Per-Stock table footer `colspan="2"` mismatches 7 columns (`2+1+1+1+1+2 = 8` vs `7` headers!); `<ui-empty-state icon="file-spreadsheet">` uses unregistered lowercase icon name; commented-out dead HTML (L95–101). | 🟠 Medium |
| `TF-8` | **Design Tokens** | Hard-coded hex colors (`from-[#0F0F0F] via-[#121212]`, `to-[#D8B4FE]`) violate `docs/design-system.md`. | 🟡 Low |

---

## 5. Backend Gaps
- **None** for core Tax Filing alignment (`TaxProfileController`, `DraftComputationController.capitalGains`, `HeldAssetsController` are complete on `master`; no `backend-requests.md` required).

---

## 6. Open Questions & Decisions Needed (`Q1`–`Q3`)

1. **`Q1` — Scope of `/api/v1/me/tax/*` integration in this PR:**
   - **Option A (Recommended):**
     1. Harden `TaxFilingComponent` (eliminate silent mock transactions & fake prices for real users, use `AuthService`, unify client FIFO disclaimers/rates, fix `takeUntilDestroyed`, a11y, `colspan` bug, and `@theme` tokens).
     2. Add `TaxFilingService` integrating the core verified `/api/v1/me/tax/*` endpoints:
        - **Taxpayer Profiles** (`GET/POST/PUT /api/v1/me/tax/profiles`, linked via `AccountHolderService` `accountHolderId`),
        - **Server-Computed Capital Gains** (`GET /api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}`),
        - **Server-Computed Held Assets by Term + Excel Export** (`GET /api/v1/me/tax/profiles/{profileId}/held-assets` & `/excel`).
     3. Defer the 30+ endpoint ITR Filing Workspace (`DraftController`, `SalaryImportController`, `DocumentController`, regime comparison, PDF reports, profile erasure) to a dedicated follow-up feature (`itr-workspace`), and keep `@AdminApi` (`TaxJobController`, `GazetteWatchController`) out of scope.
   - **Option B:** Only harden the existing client-side `TaxFilingComponent` (no `/api/v1/me/tax/*` integration in this PR).
2. **`Q2` — Tax-Loss Harvesting when live prices are unavailable for real users:**
   - Disable fabricated `getMockCurrentPrice()` for real users (only allow demo mock prices in Demo mode), and when live Google Sheets prices are unconfigured/failed for a real user, display an honest **"Live prices required for Tax-Loss Harvesting"** empty/prompt state with the **Configure Google Sheet URL** button (**Recommended**)?
3. **`Q3` — Page organization (if Option A is chosen):**
   - Organize `/tax-filing` with `ui-tabs` (**Capital Gains & Tax Summary**, **Taxpayer Profiles**, **Held Assets by Term**), matching `SettingsComponent` and `PortfolioAnalyticsComponent` (**Recommended**)?

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery audit across all 10 backend `taxplanning` controllers, core DTOs/enums, `ApiZones.java`, and frontend `src/app/features/tax-filing/**`. |

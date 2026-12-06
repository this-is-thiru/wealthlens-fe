# Phase 2 — Plan: Tax Filing Alignment (`tax-filing-alignment`)

- **Feature Slug:** `tax-filing-alignment`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Approved Decisions:**
  - `Q0` (Rule 7 waiver): Feature-scoped unit-test waiver granted (`*.spec.ts` executed via `npm run test:ci`).
  - `Q1` (Scope — Option A): Harden `TaxFilingComponent`, introduce `TaxFilingService`, integrate Taxpayer Profiles (`GET/POST/PUT /api/v1/me/tax/profiles` with `AccountHolderService` `accountHolderId`), Server-Computed Capital Gains (`GET /api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}`), and Held Assets by Term + `.xlsx` export (`GET /api/v1/me/tax/profiles/{profileId}/held-assets` & `/excel`). Defer the 30+ endpoint ITR Workspace to a separate `itr-workspace` feature; keep `@AdminApi` out of scope.
  - `Q2` (Tax-Loss Harvesting): Never fabricate prices for real users; restrict `getMockCurrentPrice()` strictly to Demo mode; show an honest **"Live prices required"** empty/prompt state with Settings CTA when Google Sheets live pricing is unavailable for real users; zero silent mock fallbacks.
  - `Q3` (Page Organization): Organize `/tax-filing` with `ui-tabs` using 3 tabs:
    1. **Capital Gains & Tax Summary** (`summary`)
    2. **Taxpayer Profiles** (`profiles`)
    3. **Held Assets by Term** (`held-assets`)

---

## 1. Existing App Scan & Reuse Strategy
- **Existing page:** `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.{ts,html,css,spec.ts}` (route `/tax-filing`).
- **Existing reusable services:**
  - `AuthService` (`isDemo`, `userEmail`) — replaces direct `localStorage.getItem('userEmail')`.
  - `AccountHolderService` (`getAccountHolders()`) — populates `accountHolderId` `<select>` in Taxpayer Profile form.
  - `TransactionService`, `LivePriceService`, `PortfolioAnalyticsService`, `NotificationService`, `BaseurlService`, `extractErrorMessage`.
- **New feature files:**
  - `src/app/features/tax-filing/models/tax-filing.model.ts` — exact TypeScript contracts for `TaxpayerProfileResponse`, `TaxpayerProfileRequest`, `AssesseeKind`, `ResidentialStatus`, `DisabilitySeverity`, `CapitalGainsView`, `HeldAssetsView`, `TaxMoney` (`{ amountInRupees: number }`), `HeldAssetTerm`.
  - `src/app/features/tax-filing/services/tax-filing.service.ts` (+ `.spec.ts`) — wraps all 7 verified `/api/v1/me/tax/*` endpoints with Demo-mode isolation (deterministic Demo fixtures for reads; mutation guards blocking `createProfile`/`replaceProfile` in Demo mode with 0 HTTP calls) and real-user HTTP error propagation.
  - `src/app/features/tax-filing/components/tax-profiles-panel/tax-profiles-panel.component.{ts,html,spec.ts}` — Tab 2 (**Taxpayer Profiles**): list, create, and edit profiles linked via `AccountHolderService` (`accountHolderId`), with masked PAN display, PAN validation, conditional `dateOfBirth` requirement for `INDIVIDUAL`, Demo-mode mutation guard, and RFC 9457 error handling.
  - `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.{ts,html,spec.ts}` — Tab 3 (**Held Assets by Term**): profile selector, `asOf` date picker, `term` filter (`ALL` / `SHORT_TERM` / `LONG_TERM`), per-stock term totals table, lot-by-lot table with `longTermFrom` & `note`, and server `.xlsx` download (`GET .../held-assets/excel`).
- **Shared primitives reused:** `ui-tabs`, `ui-button`, `ui-badge`, `ui-card`, `ui-empty-state`, `ui-sample-data-notice`, `app-expansion-panel`, `app-footer`, `lucide-icon` (registered icons only).

---

## 2. User Journeys (End to End)

### Tab 1 — Capital Gains & Tax Summary (`summary`)
1. **Server-Computed Capital Gains Panel (when a Taxpayer Profile exists):**
   - Allows selecting a Taxpayer Profile + Tax Year (e.g., `2025`, `2026`, `2027`) + optional `asOf` date, calling `GET /api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}` (`CapitalGainsView`).
   - Renders authoritative server-computed realized buckets (`assetKind`, `term`, `gain`, `charges`, `termRow`, `monthsRead`, `leftOutBy`) and optional what-if held lots (`held`).
   - If the user has no Taxpayer Profile yet, displays a clear prompt with a one-click CTA switching to Tab 2 (**Taxpayer Profiles**).
2. **Client-Side FIFO Summary, Table F, Per-Stock Report & CSV/Excel Export (Hardened):**
   - Loads real user transactions via `TransactionService` using `AuthService.userEmail()` (zero `localStorage.getItem('userEmail')` and **zero** silent mock transaction fallback on API error — surfaces RFC 9457 error + **Retry** button).
   - In Demo mode (`AuthService.isDemo()`), cleanly renders sample data with `ui-sample-data-notice`.
   - **Consistent Indian Tax Rates & Disclaimers:** Unifies the client-side FIFO estimate table, tooltips, Tax-Loss Harvesting rates, and FAQ to clearly distinguish post-July-23-2024 Indian rules (`20%` STCG, `12.5%` LTCG above `₹1,25,000` exemption for equity/equity MF) vs pre-Budget FY 2023-24/prior (`15%` STCG, `10%` LTCG above `₹1,00,000`), and clearly labels the client-side card **"Estimated (client FIFO)"**.
   - **Tax-Loss Harvesting (`Q2`):**
     - Real users: uses **only** live Google Sheet prices; if unconfigured or failed, displays an honest **"Live prices required for Tax-Loss Harvesting"** prompt with a **Configure Google Sheet URL** CTA — never calls `getMockCurrentPrice()`.
     - Demo mode: uses deterministic demo prices with clear sample-data indicator.

### Tab 2 — Taxpayer Profiles (`profiles`)
- Loads `GET /api/v1/me/tax/profiles` + `AccountHolderService.getAccountHolders()`.
- Displays profile cards showing `name`, `maskedPan`, `kind` (`INDIVIDUAL`/`HUF`), `residentialStatus` (`RESIDENT`/`RNOR`/`NON_RESIDENT`), `dateOfBirth`, `disability`, and linked Account Holder name.
- Create / Edit profile form:
  - Fields: `name` (required), `pan` (required, 10-char PAN format `[A-Z]{5}[0-9]{4}[A-Z]`), `kind` (`INDIVIDUAL` | `HUF`), `dateOfBirth` (required when `kind === 'INDIVIDUAL'`), `residentialStatus` (`RESIDENT` | `RNOR` | `NON_RESIDENT`), `disability` (optional: none / `DISABILITY` / `SEVERE_DISABILITY`), `dateOfDeath` (optional), and `accountHolderId` (`<select>` from `AccountHolderService`, optional).
  - Never sends legacy `holdsPortfolio` field (explicitly rejected by backend `TaxpayerProfileRequest`).
  - Demo mode displays demo profile(s) with read-only banner and disables Create/Edit mutations (0 HTTP calls).

### Tab 3 — Held Assets by Term (`held-assets`)
- Profile selector (defaults to first profile), `asOf` date (`YYYY-MM-DD`, optional), and `term` filter (`ALL` | `SHORT_TERM` | `LONG_TERM`).
- Calls `GET /api/v1/me/tax/profiles/{profileId}/held-assets` and renders:
  - **Per-Stock Totals Table:** Stock Code, Long-Term Qty, Short-Term Qty, Unclassified Qty (`scope="col"` on all `<th>`).
  - **Held Lots Detail Table:** Stock, Broker, Account Holder, Qty, Acquired On, Term, Holding Period (`monthsRead`), Long-Term From (`longTermFrom`), Notes (`scope="col"` on all `<th>`).
- **Download Excel (`.xlsx`) button:** Calls `GET /api/v1/me/tax/profiles/{profileId}/held-assets/excel` (`responseType: 'blob'`) and triggers browser file download (`held-assets-<asOf>.xlsx`). In Demo mode, displays an informative read-only notice without hitting the network.

---

## 3. Quality, Security, Accessibility & SonarQube Checklist
- **No silent mock fallbacks for real users:** Remove the 250+ lines of hardcoded `test@gmail.com` Groww mock transactions from `TaxFilingComponent.loadPortfolio()` error handler (keep minimal deterministic demo helper strictly gated by `authService.isDemo()`).
- **RxJS lifecycle:** Inject `DestroyRef` and apply `takeUntilDestroyed(this.destroyRef)` to all subscriptions across `TaxFilingComponent`, `TaxProfilesPanelComponent`, and `HeldAssetsPanelComponent`.
- **Accessibility & HTML bug fixes:**
  - Fix Per-Stock table footer `colspan` mismatch (`colspan="1"` on Total label + `colspan="2"` trailing = 7 columns matching the 7 headers).
  - Fix `<ui-empty-state icon="FileSpreadsheet">` (registered PascalCase icon instead of `"file-spreadsheet"`).
  - Add `scope="col"` on every `<th>` across all tables (Per-Stock, Table F, Tax-Loss Harvesting, Server Capital Gains, Held Assets Totals, Held Assets Lots).
  - Add `type="button"` on all non-submit buttons; `<label for>` on all inputs/selects; `role="alert"` on errors; `role="status"` on Demo banners.
  - Remove commented-out dead HTML and hard-coded hex colors (`from-[#0F0F0F] via-[#121212]`, `to-[#D8B4FE]`), replacing with `docs/design-system.md` `@theme` tokens.

---

## 4. Out of Scope
- Full 30+ endpoint ITR Filing Workspace (`DraftController`, `SalaryImportController`, `DocumentController`, `TaxProfileReferenceController`, regime/election comparison, forecasts, PDF computation reports, profile erasure) — deferred to dedicated `itr-workspace` feature.
- `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`).
- Any backend code or API contract modifications.

---

## 5. Verification Commands (Phase 4)
```powershell
npm run format:changed
npx eslint src --prune-suppressions
npm run verify
npm run test:ci
npm run build
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan incorporating approved `Q0`–`Q3` decisions (3-tab `/tax-filing`, `TaxFilingService`, `TaxProfilesPanelComponent`, `HeldAssetsPanelComponent`, real-user mock removal, consistent tax rates, and a11y/Sonar fixes). |

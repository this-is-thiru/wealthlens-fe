# Phase 4 — Implementation Notes: Tax Filing Alignment (`tax-filing-alignment`)

- **Feature Slug:** `tax-filing-alignment`
- **Branch:** `feature/tax-filing-alignment` (branched from verified `origin/development` at `9deda76`)
- **Status:** AWAITING APPROVAL

---

## 1. What Was Built

1. **Models & `TaxFilingService` (`WI-1.1`, `WI-1.2`):**
   - Created `src/app/features/tax-filing/models/tax-filing.model.ts` aligned verbatim to `this-is-thiru/wealthlens` (`master`): `AssesseeKind`, `ResidentialStatus`, `DisabilitySeverity`, `HeldAssetTerm`, `TaxMoney` (`{ amountInRupees }` + `moneyToNumber()`), `TaxpayerProfileRequest`, `TaxpayerProfileResponse`, `CapitalGainsView`, `CapitalGainsBucket`, `HeldAssetsView`, `HeldAssetLot`, `HeldAssetStockTotal`.
   - Created `src/app/features/tax-filing/services/tax-filing.service.ts` + `.spec.ts` wrapping all 7 core `@MeApi` endpoints (`GET/POST/PUT /api/v1/me/tax/profiles`, `GET /profiles/{id}/capital-gains/{taxYear}`, `GET /profiles/{id}/held-assets`, and `GET /profiles/{id}/held-assets/excel`) with strict Demo-mode read fixtures and mutation guards (`throwError`, 0 HTTP calls) and real-user HTTP error propagation.
2. **Taxpayer Profiles Panel (`WI-2.1`):**
   - Built standalone `TaxProfilesPanelComponent` (`tax-profiles-panel.component.{ts,html,spec.ts}`) for Tab 2 (**Taxpayer Profiles**): lists profiles with masked PAN (`maskedPan`), kind badge, residency, DOB, disability, and linked Account Holder name; Create & Edit form integrates `AccountHolderService` (`accountHolderId` `<select>`), validates PAN format (`[A-Z]{5}\d{4}[A-Z]`) and conditional `INDIVIDUAL` `dateOfBirth`, never sends `holdsPortfolio`, blocks mutations in Demo mode, and surfaces RFC 9457 errors.
3. **Held Assets by Term Panel (`WI-3.1`):**
   - Built standalone `HeldAssetsPanelComponent` (`held-assets-panel.component.{ts,html,spec.ts}`) for Tab 3 (**Held Assets by Term**): profile selector, optional `asOf` date, `term` filter (`ALL`/`LONG_TERM`/`SHORT_TERM`), Per-Stock Quantity by Term & Held Lots Detail tables (`scope="col"` on all `<th>`), and server `.xlsx` download (`held-assets/excel`) with Demo guard.
4. **Hardened `TaxFilingComponent` & 3-Tab Shell (`WI-4.1`, `WI-4.2`, `WI-5.1`):**
   - Organized `/tax-filing` with `ui-tabs` (**Capital Gains & Tax Summary**, **Taxpayer Profiles**, **Held Assets by Term**).
   - Integrated **Server-Computed Capital Gains** (`CapitalGainsView`) in Tab 1 with profile + tax year selectors and a direct CTA to Tab 2 when no profiles exist.
   - Eliminated 250+ lines of silent mock fallback transactions for real users (`loadError` RFC 9457 banner + Retry), replaced `localStorage.getItem('userEmail')` with `AuthService`, and restricted `getDemoCurrentPrice()` strictly to Demo mode — showing an honest **"Live prices required for Tax-Loss Harvesting"** prompt with Settings CTA for real users without live pricing (`Q2`).
   - Unified Indian equity/equity-MF tax rates across cards, tooltips, TLH, and FAQ (`20%` STCG / `12.5%` LTCG above `₹1,25,000` for FY 2024-25 onwards; `15%` / `10%` above `₹1,00,000` for pre-FY 2024-25).
   - Fixed `takeUntilDestroyed` on all subscriptions, fixed Per-Stock footer `colspan`, fixed unregistered lowercase icons (`file-spreadsheet` → `FileSpreadsheet`, `info` → `Info`), added `scope="col"` on all `<th>` and `type="button"` on non-submit buttons, removed dead commented HTML, and replaced hard-coded hex colors with `docs/design-system.md` `@theme` tokens.

---

## 2. Files Created & Modified
- **Created:**
  - `src/app/features/tax-filing/models/tax-filing.model.ts`
  - `src/app/features/tax-filing/services/tax-filing.service.ts`
  - `src/app/features/tax-filing/services/tax-filing.service.spec.ts`
  - `src/app/features/tax-filing/components/tax-profiles-panel/tax-profiles-panel.component.ts`
  - `src/app/features/tax-filing/components/tax-profiles-panel/tax-profiles-panel.component.html`
  - `src/app/features/tax-filing/components/tax-profiles-panel/tax-profiles-panel.component.spec.ts`
  - `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.ts`
  - `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.html`
  - `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.spec.ts`
- **Modified:**
  - `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.ts`
  - `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.html`
  - `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.spec.ts`

---

## 3. Verification Results (Local, Docker-Free per Rule 11)
| Check | Command | Result |
|---|---|---|
| Formatting | `npm run format:changed` | ✅ PASS (19 changed files formatted) |
| ESLint + Suppressions | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors, 0 warnings) |
| Lint + Format + Typecheck | `npm run verify` | ✅ PASS (`ngc` + `tsc` 0 errors) |
| Unit Tests (CI mode) | `npm run test:ci` | ✅ PASS (**72/72** files, **333/333** tests, **77.83%** overall line coverage; `tax-filing.service.ts` **97.95%**, `tax-profiles-panel` **81.13%**, `tax-filing.component.ts` **76.94%**, `held-assets-panel` **72.72%**) |
| Production Build | `npm run build` | ✅ PASS (initial transfer `175.17 kB`, 0 warnings) |

---

## 4. Deviations, Limitations & Follow-Ups
- **Deviations from plan:** None.
- **Deferred follow-up:** Full 30+ endpoint ITR Filing Workspace (`DraftController`, `SalaryImportController`, `DocumentController`, regime comparison, PDF computation reports, profile erasure) remains deferred to a dedicated `itr-workspace` feature.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed all 7 work items (`WI-1.1`–`WI-5.1`) and verified with `verify`, `test:ci`, and `build`. |

# Work Items — Tax Filing Alignment (`tax-filing-alignment`)

Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`
Build order is strictly sequential by dependency. Only one sub-item `IN_PROGRESS` at a time.

---

## WI-1 — Tax Filing Models & Backend Service
- **Status:** `DONE`
- **Dependencies:** None
- **Verification:** `npm run test:ci` (`tax-filing.service.spec.ts`) & `npm run verify`

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-1.1 | Create `src/app/features/tax-filing/models/tax-filing.model.ts` aligned verbatim to backend `master` | `DONE` | Defines `AssesseeKind`, `ResidentialStatus`, `DisabilitySeverity`, `HeldAssetTerm`, `TaxMoney`, `moneyToNumber()`, `TaxpayerProfileRequest`, `TaxpayerProfileResponse`, `CapitalGainsView`, `CapitalGainsBucket`, `HeldAssetsView`, `HeldAssetLot`, `HeldAssetStockTotal`. |
| WI-1.2 | Create `src/app/features/tax-filing/services/tax-filing.service.ts` + `.spec.ts` | `DONE` | Wraps `GET/POST/PUT /api/v1/me/tax/profiles`, `GET /profiles/{id}/capital-gains/{taxYear}`, `GET /profiles/{id}/held-assets`, and `GET /profiles/{id}/held-assets/excel` (`blob`); enforces Demo-mode read fixtures & mutation guards (0 HTTP calls in Demo); propagates real-user HTTP errors; unit tests pass. |

---

## WI-2 — Taxpayer Profiles Panel (`TaxProfilesPanelComponent`)
- **Status:** `DONE`
- **Dependencies:** `WI-1`
- **Verification:** `npm run test:ci` (`tax-profiles-panel.component.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-2.1 | Implement `TaxProfilesPanelComponent` (`ts`, `html`, `spec.ts`) for Tab 2 (**Taxpayer Profiles**) | `DONE` | Lists profiles (masked PAN, kind, residential status, linked Account Holder name); Create & Edit form integrates `AccountHolderService` (`accountHolderId` `<select>`), validates required fields (`name`, PAN format, `dateOfBirth` when `INDIVIDUAL`), never sends `holdsPortfolio`, blocks mutations in Demo mode, surfaces RFC 9457 errors, uses `takeUntilDestroyed` & `@theme` tokens; unit tests pass. |

---

## WI-3 — Held Assets by Term Panel (`HeldAssetsPanelComponent`)
- **Status:** `DONE`
- **Dependencies:** `WI-1`
- **Verification:** `npm run test:ci` (`held-assets-panel.component.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-3.1 | Implement `HeldAssetsPanelComponent` (`ts`, `html`, `spec.ts`) for Tab 3 (**Held Assets by Term**) | `DONE` | Supports profile selection, optional `asOf` date, and `term` filter (`ALL`/`SHORT_TERM`/`LONG_TERM`); renders Per-Stock Totals & Lot-by-Lot tables (`scope="col"` on all `<th>`); wires server `.xlsx` download (`held-assets/excel`) with Demo guard; handles loading, empty, no-profile CTA, and RFC 9457 error+retry states; unit tests pass. |

---

## WI-4 — Harden `TaxFilingComponent` & Integrate 3-Tab Layout + Server Capital Gains
- **Status:** `DONE`
- **Dependencies:** `WI-1`, `WI-2`, `WI-3`
- **Verification:** `npm run test:ci` (`tax-filing.component.spec.ts`)

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-4.1 | Refactor `tax-filing.component.ts` — eliminate real-user mock fallbacks & fake prices, use `AuthService`, integrate `ui-tabs`, server Capital Gains view, consistent FY tax rates & `takeUntilDestroyed` | `DONE` | Removes `localStorage.getItem('userEmail')`, removes silent `usingMockPort` fallback for real users (shows RFC 9457 error+retry), restricts `getMockCurrentPrice()` strictly to Demo mode (`Q2`), aligns post-July-2024 vs pre-Budget FY tax rates consistently across cards/tooltips/FAQ, integrates server `CapitalGainsView` in Tab 1, manages 3 `ui-tabs` (`summary`, `profiles`, `held-assets`), and uses `takeUntilDestroyed` on all subscriptions. |
| WI-4.2 | Update `tax-filing.component.html` — 3-tab shell, Server Capital Gains panel, honest Live-Price-Required state for TLH, `colspan`/icon/a11y/token fixes | `DONE` | Uses `ui-tabs` for the 3 tabs; renders Server Capital Gains section + client FIFO disclaimer; displays honest "Live prices required" state with Settings CTA for real users without live prices; fixes Per-Stock footer `colspan`, `FileSpreadsheet` icon, `scope="col"` on all `<th>`, `type="button"`, removes commented dead HTML and hard-coded hex colors. |

---

## WI-5 — Comprehensive Unit Tests & Full Local Verification
- **Status:** `DONE`
- **Dependencies:** `WI-4`
- **Verification:** `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`

| ID | Sub-Item | Status | Acceptance Criteria |
|---|---|---|---|
| WI-5.1 | Expand `tax-filing.component.spec.ts` and run full local verification pipeline | `DONE` | Verifies 3-tab navigation, zero silent mock fallback for real users on API error, zero fake prices in Tax-Loss Harvesting for real users without live pricing, Demo-mode isolation, consistent FY tax rate calculations, and server Capital Gains loading; `npm run verify`, `npm run test:ci`, and `npm run build` all pass cleanly. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Populated Phase 2 work items (`WI-1.1` through `WI-5.1`) in strict dependency order. |

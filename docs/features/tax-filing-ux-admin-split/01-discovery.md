# Phase 1 — Discovery: Tax Filing & ITR Workspace UX, Admin Separation & Backend Alignment

- **Feature slug:** `tax-filing-ux-admin-split`
- **Track:** Feature (Backlog `#39`)
- **Backend source of truth (read-only):** `this-is-thiru/wealthlens` `master` @ **`072c1b52`** (2026-12-22, PR `#137` / `m1.41`)
- **Frontend audit scope:** `src/app/features/tax-filing/**`, `src/app/features/admin/**` (tax-jobs & gazette-watch)

---

## 1. Plain-Language Overview & Admin Separation Audit

1. **Admin Separation Status (Verified Clean ✅):**
   - Unlike Broker Charges prior to `#38`, **`/tax-filing` has ZERO admin leakage**: zero `isSuperUser()` checks, zero `viewMode` toggles, and zero `@AdminApi` calls anywhere under `src/app/features/tax-filing/`.
   - All **5 `@AdminApi` tax endpoints** (`TaxJobController`: 3 endpoints; `GazetteWatchController`: 2 endpoints) are already isolated in the standalone Admin Portal (`/admin/tax-jobs` and `/admin/gazette-watch`) protected by `superUserGuard`.
   - All **7 backend `TaxJob` implementations** (`account-erasure`, `auto-archive`, `gazette-watch`, `log-retention`, `parse-documents`, `retention-purge`, `staleness-sweep`) match `KNOWN_TAX_JOBS` in `admin-operations.model.ts` 1:1.
2. **Binding & Click Audit (Verified Clean ✅):**
   - Zero broken split `[ngModel]="signal"` bindings across all 9 `tax-filing` components.
   - Zero dead `(clicked)` bindings across all `tax-filing` templates.
   - `DraftView.holdingsChanged` (`W-540d4` / `13cfd20`) is already modeled and surfaced as a dismissible banner in `ItrWorkspacePanelComponent`.

---

## 2. Complete Backend Tax API Inventory (`master` @ `072c1b52`)

Total: **53 endpoints** across **10 controllers** (`48 @MeApi` + `5 @AdminApi`).

| Controller | Zone | Endpoints | Frontend Coverage |
|---|---|---|---|
| `TaxProfileController` | `@MeApi` | `POST /profiles`, `GET /profiles`, `GET /profiles/{id}`, `PUT /profiles/{id}` | ✅ `TaxFilingService` + `TaxProfilesPanelComponent` |
| `TaxProfileReferenceController` | `@MeApi` | 15 CRUD endpoints (`family-members`, `employers`, `landlords`, `lenders`, `bank-accounts`: GET/POST/PUT) | ✅ `ItrWorkspaceM2Service` + `ItrProfileReferencesPanelComponent` |
| `DraftController` | `@MeApi` | `GET workspace`, `GET/POST drafts`, `GET declarations/{taxYear}`, `GET/PATCH draft` (`If-Match`), `POST status`, `POST primary`, `GET revisions`, `GET revision/{n}` | ✅ `ItrWorkspaceService` + `ItrWorkspacePanelComponent` |
| `SalaryImportController` | `@MeApi` | `POST /drafts/{id}/salary-import`, `POST /drafts/{id}/salary-import/apply` | ✅ `ItrWorkspaceM2Service` + `ItrSalaryImportPanelComponent` |
| `DocumentController` | `@MeApi` | `POST /documents`, `GET /documents/{id}/parse`, `POST /documents/{id}/confirm` | ✅ `ItrWorkspaceM2Service` + `ItrDocumentsPanelComponent` |
| `DraftComputationController` | `@MeApi` | 21 endpoints: `compute`, `first-figure`, `compare-regimes`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `completeness`, `onboarding`, `claims`, `claim-integrity`, `document-checklist`, `itr-form`, `optimise`, `capital-gains/{taxYear}?asOf=`, `computations/{receipt}`, `profiles/{id}/computations`, `computations/{receipt}/report` | ⚠️ **20/21 fully surfaced in UI.** `capital-gains/{taxYear}` ignores optional `asOf` param and does not render `held` (what-if held lots) or KPI totals in `/tax-filing`! |
| `HeldAssetsController` | `@MeApi` | `GET /profiles/{id}/held-assets?asOf=&term=`, `GET .../excel` | ✅ `TaxFilingService` + `HeldAssetsPanelComponent` |
| `ErasureController` | `@MeApi` | `POST /profiles/{id}/erasure` | ✅ `ItrWorkspaceService` + `ItrProfileErasurePanelComponent` |
| `TaxJobController` | `@AdminApi` | `POST /jobs/{name}/run`, `GET /jobs/failures`, `DELETE /jobs/failures/{id}` | ✅ `/admin/tax-jobs` (`AdminOperationsService` + `AdminConsoleComponent`) |
| `GazetteWatchController` | `@AdminApi` | `GET /gazette-leads`, `PUT /gazette-cursor` | ✅ `/admin/gazette-watch` (`AdminOperationsService` + `AdminConsoleComponent`) |

---

## 3. Workflow, Contract & UI/UX Gaps Found

1. **Server-Computed Capital Gains panel (`/tax-filing` Tab 1) under-utilizes backend response & params:**
   - `GET /api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}?asOf=yyyy-MM-dd` supports an optional `asOf` date and returns `heldAsOf` + `held: CapitalGainsHeldLot[]`, plus itemized `charges` per bucket — none of which are exposed in the UI.
   - No summary KPI strip (Total Realised Gain, Short-Term, Long-Term, Excluded/Left-Out count) above the server-computed table.
   - No Term filter (`All` / `Long-Term` / `Short-Term`) or search/Clear Filters button on the server-computed table.
   - Tax Year dropdown shows bare year numbers (`2026`) instead of clear `FY 2026-27` labels (unlike `ItrWorkspacePanelComponent`).
2. **Client FIFO Filter Bar mixes legacy PrimeNG controls & lacks unified Clear Filters / backend AssetTypes:**
   - `tax-filing.component.html` lines 320–340 still use legacy PrimeNG `<p-select>` and `<p-selectButton>` right below WealthLens `<ui-select>`, creating visual inconsistency.
   - `assetTypeOptions` uses stale `'DEBT'` / `'OTHER'` instead of backend-aligned `BOND` / `GOLD_BOND` (while keeping `EQUITY`, `MUTUAL_FUND`, `ETF` compatibility).
   - No unified, consistently aligned single-row toolbar with **Clear Filters** button + symbol search.
3. **Held Assets by Term filter bar (`HeldAssetsPanelComponent`):**
   - Lacks a stock symbol search input and a unified **Clear Filters** button to reset `asOfDate`, `selectedTerm`, and search in one click.
4. **No new backend admin tax endpoints missing:**
   - `/admin/tax-jobs` and `/admin/gazette-watch` already cover 100% of backend `@AdminApi` tax endpoints (all 5 endpoints + all 7 tax jobs).

---

## 4. Recommended Improvements for Phase 2

1. **Upgrade Server-Computed Capital Gains panel (`/tax-filing` Tab 1):**
   - Format tax year options as `FY 2026-27` (matching ITR Workspace).
   - Add optional `As Of Date` picker (`asOf` query param), Term filter (`All` / `Long-Term` / `Short-Term`), and unified **Clear Filters** button.
   - Add 4-card Server Capital Gains KPI strip (Total Realised, Short-Term, Long-Term, Buckets / Excluded).
   - Render the `held` ("What-If Held Lots as of `heldAsOf`") table whenever `asOf` is set and backend returns `held` rows, plus show per-bucket charge totals/limbs when present.
2. **Modernize & Simplify Client FIFO Filter Bar (`/tax-filing` Tab 1):**
   - Replace legacy PrimeNG `<p-select>` and `<p-selectButton>` with WealthLens `<ui-select>` in a single compact toolbar: **Search symbol** + **Financial Year** + **Asset Type** (`All Assets`, `Equity`, `Mutual Fund`, `Bond`, `Gold Bond`, `ETF`, `Other`) + unified **Clear Filters** button (disabled when no filters are active).
3. **Upgrade Held Assets Filter Bar (`HeldAssetsPanelComponent`):**
   - Add **Search symbol / broker** input and unified **Clear Filters** button (resets `asOfDate`, `selectedTerm`, and search in one click).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Complete read-only audit of all 10 backend tax controllers (53 endpoints) on `master` @ `072c1b52` vs. `src/app/features/tax-filing/**` and `src/app/features/admin/**`. |

# Phase 4 — Implementation Notes: Tax Filing Server-Side Alignment & Simplified Tab Workflows

- **Feature slug:** `tax-filing-ux-admin-split`
- **Branch:** `feature/tax-filing-ux-admin-split` (branched from `development`)
- **Backend contract baseline:** `this-is-thiru/wealthlens` `master` @ `072c1b52` (2026-12-22)

---

## 1. What Was Built

1. **Preserved Sticky Top Tab Bar & Strict Admin/User Separation:**
   - Kept the sticky top `<ui-tabs>` navigation (`Capital Gains` | `Taxpayer Profiles` | `Held Assets` | `ITR Workspace`) with each tab hosting its own clean expandable/workflow.
   - Verified `/tax-filing` uses `@MeApi` exclusively (zero `isSuperUser`, zero `@AdminApi` calls) and `/admin/tax-jobs` + `/admin/gazette-watch` retain all 5 `@AdminApi` endpoints and 7 tax jobs.
2. **Removed All Client-Side FIFO / Tax-Loss Harvesting Rendering (100% Server-Side):**
   - Removed legacy client-side FIFO calculations, client KPI cards, PrimeNG `<p-table>` Per-Stock / Table F reports, client XLSX/CSV exports, Tax-Loss Harvesting, and unused `TransactionService` / `PendingTradeService` / `LivePriceService` / `PortfolioAnalyticsService` / `XLSX` / `PrimeNgModule` dependencies from `TaxFilingComponent` (`~1,060` → `~200` lines TS; `~1,330` → `~340` lines HTML; `-38.4 kB` bundle reduction).
   - Pruned obsolete ESLint suppressions in `eslint-suppressions.json` that no longer occur.
3. **Aligned Naming & Simplified Workflows Inside Each Tab:**
   - **Tab 1 (`Capital Gains`):** Backend-aligned naming (`Tax Year`, `TY YYYY-YY`, `Asset Kind`, `Acquired → Transferred`, `Realised Gain`, `Rule / Months`, `Status`) with a single compact filter toolbar (`Taxpayer Profile`, `Tax Year`, `Term`, `Search`, `Clear Filters`, `Refresh`).
   - **Tab 2 (`Taxpayer Profiles`):** `TaxProfilesPanelComponent` (server-backed CRUD).
   - **Tab 3 (`Held Assets`):** `HeldAssetsPanelComponent` enhanced with compact `Search` (symbol/broker/holder) and `Clear Filters` (skips unnecessary API calls on search-only reset).
   - **Tab 4 (`ITR Workspace`):** `ItrWorkspacePanelComponent` simplified from 5 cramped sub-tab pills into 4 guided `<ui-radio-card>` workflow steps (**1. Drafts & Compute**, **2. Profile References**, **3. Salary & Documents**, **4. Diagnostics & Planning**).

---

## 2. Files Modified
- `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.{ts,html,spec.ts}`
- `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.{ts,html,spec.ts}`
- `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html}`
- `eslint-suppressions.json`
- `docs/BACKLOG.md` & `docs/features/tax-filing-ux-admin-split/*`

---

## 3. Verification Results
- `npm run typecheck` — ✅ PASS
- `npm run lint` — ✅ PASS (0 errors, 0 warnings)
- `npm run format:check` — ✅ PASS
- `npm run test:ci` — ✅ PASS (`117/117` files)
- `npm run build` — ✅ PASS (`dist/wealthlens`, `tax-filing-routes` reduced to `225.46 kB`)

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Initial implementation notes. |
| 2.0 | 2026-12-22 | Updated to reflect sticky top tabs, full removal of client-side FIFO/TLH, backend-aligned naming, and guided ITR Workspace cards. |

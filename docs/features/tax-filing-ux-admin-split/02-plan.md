# Phase 2 — Planning: Tax Filing UX Modernization, Backend Alignment & Admin/User Separation

- **Feature slug:** `tax-filing-ux-admin-split`
- **Track:** Feature (Backlog `#39`)
- **Backend contract baseline:** `this-is-thiru/wealthlens` `master` @ `072c1b52`

---

## 1. Revised Scope (Strict & Focused)

- **Preserve clean Admin/User separation:**
  - `/tax-filing` remains strictly user-only (`@MeApi` only; zero `isSuperUser` / `@AdminApi` leakage).
  - `/admin/tax-jobs` and `/admin/gazette-watch` remain the sole home for all 5 `@AdminApi` tax endpoints and 7 tax jobs under `superUserGuard`.
- **Keep Server-Computed Capital Gains focused (no extra features):**
  - Keep existing `GET /api/v1/me/tax/profiles/{profileId}/capital-gains/{taxYear}` table as-is; **do not** add What-If Held Lots UI, `As Of Date`, or extra KPI strips.
  - Format Tax Year labels clearly as `FY 2026-27` (matching ITR Workspace).
- **Modernize Client FIFO Filter Bar (`/tax-filing` Tab 1):**
  - Replace legacy PrimeNG `<p-select>` and `<p-selectButton>` with WealthLens `<ui-select>` in a single compact, responsive toolbar.
  - Add backend-supported `BOND` and `GOLD_BOND` asset types (`All Assets`, `Equity`, `Mutual Fund`, `Bond`, `Gold Bond`, `ETF`, `Other`).
  - Add **Search symbol / broker** input and a consistent **Clear Filters** button (`resetFilters()`, disabled when no filters are active).
- **Improve Held Assets Filter Bar (`HeldAssetsPanelComponent`):**
  - Add **Search symbol / broker** input (filters both `Per-Stock Quantity by Term` and `Held Lots Detail` tables cleanly).
  - Add a consistent **Clear Filters** button (`resetFilters()`, resets `asOfDate`, `selectedTerm`, and `searchQuery` in one click, disabled when no filters are active).

---

## 2. Screen & Component Changes

| File | Change |
|---|---|
| `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.{ts,html}` | Format `taxYearSelectOptions` as `FY YYYY-YY`; modernize Client FIFO filter bar (`<ui-select>` replacing `<p-select>` / `<p-selectButton>`, add `BOND`/`GOLD_BOND`, add symbol/broker search, unified `Clear Filters` button); fix stale `3-TAB` comment. |
| `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.{ts,html}` | Add compact search input (symbol/broker/holder), computed `filteredTotals` & `filteredLots`, `hasActiveFilters`, and unified `Clear Filters` button. |
| `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.spec.ts` | Add tests for `FY YYYY-YY` labels, symbol/broker search, `BOND`/`GOLD_BOND` filtering, `Clear Filters`, and zero `@AdminApi` / admin UI leakage. |
| `src/app/features/tax-filing/components/held-assets-panel/held-assets-panel.component.spec.ts` | Add tests for search filtering (`filteredTotals` & `filteredLots`) and `resetFilters()`. |

---

## 3. Out of Scope (Explicitly Excluded)

- No What-If Held Lots UI or `asOf` date picker on Server-Computed Capital Gains.
- No additional KPI strips or extra workflows.
- No changes to `/admin/tax-jobs` or `/admin/gazette-watch` (already 100% aligned & isolated).
- No backend changes.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created focused Phase 2 plan matching Thiru's revised scope. |

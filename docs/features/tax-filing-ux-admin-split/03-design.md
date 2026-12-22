# Phase 3 — Design: Tax Filing Filter Bar Modernization & Held Assets UX

- **Feature slug:** `tax-filing-ux-admin-split`
- **Design System:** `docs/design-system.md` (reuse existing `@theme` tokens & `ui-*` primitives; remove legacy PrimeNG filter controls)

---

## 1. Wireframe 1 — Client FIFO Filter Toolbar (`/tax-filing` Tab 1)

```text
+------------------------------------------------------------------------------+
| [Search symbol or broker...]  [All Financial Years v]  [All Assets v]        |
|                                              [x Clear Filters] (right-aligned)|
| (Optional active filter chips if any filter is active)                       |
+------------------------------------------------------------------------------+
```
- Uses `<ui-select>` for both **Financial Year** (`All Financial Years`, `FY 2025-26`, ...) and **Asset Type** (`All Assets`, `Equity`, `Mutual Fund`, `Bond`, `Gold Bond`, `ETF`, `Other`).
- **Clear Filters** (`<ui-button variant="ghost" size="sm">`) resets Search, FY, and Asset Type in one click; disabled when no filters are active.

---

## 2. Wireframe 2 — Server-Computed Capital Gains Bar (`/tax-filing` Tab 1)

```text
+------------------------------------------------------------------------------+
| Taxpayer Profile [Thiru (INDIVIDUAL) v]  |  Financial Year [FY 2026-27 v]    |
|                                                            [Refresh]         |
+------------------------------------------------------------------------------+
```
- Keeps existing clean structure with human-readable `FY 2026-27` labels (no extra `asOf` / What-If Held Lots / KPI strips).

---

## 3. Wireframe 3 — Held Assets by Term Filter Bar (`/tax-filing` Tab 3)

```text
+------------------------------------------------------------------------------+
| [Taxpayer Profile v] [Search symbol, broker...] [As Of Date] [All Terms v]   |
|                              [x Clear Filters]  [Refresh]  [Excel (.xlsx)]   |
+------------------------------------------------------------------------------+
```
- Search filters both `Per-Stock Quantity by Term` and `Held Lots Detail` client-side.
- **Clear Filters** resets `asOfDate`, `selectedTerm` (`ALL`), and `searchQuery` (`''`) in one click and reloads held assets if server params changed.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created focused Phase 3 filter-bar wireframes. |

# Phase 3 — Design: Portfolio Server-Side Search & Property Sales Expansion Panel Fix (`portfolio-search-property-panel-fix`)

- **Feature slug:** `portfolio-search-property-panel-fix` (Row `#22`)
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `<app-expansion-panel>`, `ui-*` primitives, and verified PascalCase Lucide icons)

---

## 1. Low-Fidelity Wireframes

### 1.1 Portfolio Stocks Server-Side Filter Bar (`PortfolioStocksComponent`)
```text
+----------------------------------------------------------------------------------+
| <app-expansion-panel title="Portfolio Stocks" ...>                               |
|   FILTER BAR (flex-wrap gap-3)                                                   |
|     [ Search stock code... ] [ Asset Type v ] [ Broker v ] [ Txn Type v ]        |
|     From: [ yyyy-mm-dd ]   To: [ yyyy-mm-dd ]   [ Search ]   [ Reset ]           |
|   (Active filter pill / loading indicator / ui-alert on RFC 9457 error)          |
|   Holdings Table (existing rows + drill-down transactions unchanged)             |
+----------------------------------------------------------------------------------+
```

### 1.2 Property Sales Expand/Collapse Panel (`PropertySalesPanelComponent`)
```text
+----------------------------------------------------------------------------------+
| <app-expansion-panel                                                             |
|   title="Property Sales (Land & Building Capital Gains)"                         |
|   subtitle="Record land or building sales separately from broker trades..."      |
|   titleIcon="Home"                                                               |
|   iconBgClass="bg-gradient-to-br from-accent to-accent-hover p-2 rounded-lg ..." |
|   [isExpanded]="expanded">                                                       |
|   +----------------------------------------------------------------------------+ |
|   | TOOLBAR (flex justify-end gap-2):  [ Refresh ]   [ + Record Sale ]         | |
|   | (Existing Record Sale form, error banner, table, empty state & pagination) | |
|   +----------------------------------------------------------------------------+ |
| </app-expansion-panel>                                                           |
+----------------------------------------------------------------------------------+
```

---

## 2. Server-Side Search Dispatch Flow

```mermaid
flowchart LR
  Apply["User clicks Search / changes filter"] --> CheckDate{"Both startDate &\nendDate set?"}
  CheckDate -- Yes --> ValDate{"startDate <= endDate?"}
  ValDate -- No --> Err["Inline role='alert' error"]
  ValDate -- Yes --> StocksSearch["POST /api/v1/me/portfolio/stocks/search\n{ dateRange: { startDate, endDate } }"]
  CheckDate -- No --> CheckFilters{"Any filter active?\n(assetType/broker/type/search)"}
  CheckFilters -- Yes --> AssetsSearch["POST /api/v1/me/portfolio/assets/search\n{ queryFilters: [{ filterKey, operation, value, isDateField: false }] }"]
  CheckFilters -- No --> DefaultGet["GET /api/v1/me/portfolio/stocks"]
  StocksSearch --> Render["Map/aggregate -> PortfolioStockRow[]\n+ X-Held-Trades header"]
  AssetsSearch --> Render
  DefaultGet --> Render
```

---

## 3. Design-System, Accessibility & Responsiveness

- **Tokens & Icons:** Strictly existing `@theme` tokens (`bg-surface`, `bg-surface-alt`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-accent`) and verified Lucide icons (`Home`, `Search`, `RotateCw`, `Plus`, `Calendar`). Zero new dependencies.
- **Accessibility:** Explicit `id` + paired `<label for>` on `filterStartDate` and `filterEndDate`, `type="button"` on all non-submit buttons, `role="alert"` on date/API errors, keyboard-accessible `<app-expansion-panel>` header toggle.
- **Responsiveness:** Filter controls wrap cleanly (`flex-wrap`) on tablet/mobile; `<app-expansion-panel>` collapses smoothly on all viewports.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 3 Design for `portfolio-search-property-panel-fix` (filter bar wireframe, `<app-expansion-panel>` wrapper, Mermaid dispatch flow, a11y/token audit). |

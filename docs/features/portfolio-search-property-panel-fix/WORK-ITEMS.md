# Work Items — Portfolio Server-Side Search & Property Sales Expansion Panel Fix (`portfolio-search-property-panel-fix`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Server-Side Portfolio Search Methods (`TransactionService`)** | — | DONE |
| WI-1.1 | Add `PortfolioQueryFilter`, `searchStocksByDateRangeWithMeta()` (`POST /api/v1/me/portfolio/stocks/search`), and `searchAssetsWithMeta()` (`POST /api/v1/me/portfolio/assets/search`) with `X-Held-Trades` header parsing to `TransactionService` + `.spec.ts` | — | DONE |
| **WI-2** | **Wire Server-Side Filtering into `PortfolioStocksComponent`** | WI-1 | DONE |
| WI-2.1 | Update `PortfolioStocksComponent` (`.ts`, `.html`, `.spec.ts`) to dispatch server-side `searchAssetsWithMeta()` (snake_case `ALLOWED_FIELDS` + `isDateField: false`) and `searchStocksByDateRangeWithMeta()` (with From/To date inputs & lot aggregation) | WI-1.1 | DONE |
| **WI-3** | **Wrap `PropertySalesPanelComponent` in `<app-expansion-panel>`** | — | DONE |
| WI-3.1 | Replace outer `<ui-card>` in `PropertySalesPanelComponent` with `<app-expansion-panel>` (matching sibling panels on `/investments-tracking`) and update `property-sales-panel.component.spec.ts` to verify expand/collapse behavior | — | DONE |
| **WI-4** | **Full Verification & Implementation Notes** | WI-2, WI-3 | DONE |
| WI-4.1 | Run `npm run format:changed` (×2), `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` (Rule 11 Docker-free), and write `04-implementation-notes.md` | WI-2.1, WI-3.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake. |
| 1.1 | 2026-12-07 | Populated 4 granular work items (`WI-1.1`–`WI-4.1`) for Phase 2 Planning. |
| 1.2 | 2026-12-07 | Phase 2 approved; Phase 3 Design (`03-design.md`) completed (`WI-1.1`–`WI-4.1` remain `TODO` until Phase 4 approval). |
| 1.3 | 2026-12-07 | Phase 6 approved; marked `WI-1.1`–`WI-4.1` and parent items `DONE` for commit & push. |

# Work Items — Property Sales, Portfolio Stocks & `(clicked)` Alignment

**Progress:** 13 / 13 done
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| WI-1 | Fix all `(clicked)` → `(click)` bindings across 9 panels | DONE | — | 2026-12-17 | 72/72 bindings fixed; 0 remaining in `src/` |
| WI-1.1 | Fix `(clicked)` in `broker-import-panel` and 7 ITR tax-filing panels (64 bindings) | DONE | — | 2026-12-17 | 8 HTML files updated |
| WI-1.2 | Fix `(clicked)` in `property-sales-panel` (8 bindings) & `<ui-empty-state>` `message` attr | DONE | — | 2026-12-17 | Verified via real DOM button click test |
| WI-2 | Property Sales backend alignment & UX improvements | DONE | WI-1 | 2026-12-17 | Aligned to `04e90c2` |
| WI-2.1 | Update `portfolio-workflows.model.ts` & `portfolio-workflows.service.ts` to `04e90c2` DTOs/enums | DONE | — | 2026-12-17 | 7 modes, `improvedOn`/`costRupees`, `agreement`, `valuation`, 14 `PaymentMode`s |
| WI-2.2 | Implement grouped Property Sales form, all 8 expenses, improvements, previous owner, agreement, valuation & inline validation | DONE | WI-2.1 | 2026-12-17 | 4 grouped sections + inline field errors |
| WI-2.3 | Enhance Property Sales table (holding period, expenses, improvements, plain-English labels, row details view) | DONE | WI-2.2 | 2026-12-17 | Expandable row details drawer added |
| WI-3 | Portfolio Stocks backend alignment, export, row keys & expansion fix | DONE | — | 2026-12-17 | |
| WI-3.1 | Fix `app-expansion-panel` 3000px max-height cutoff via CSS grid-rows | DONE | — | 2026-12-17 | `grid-template-rows: 1fr / 0fr` |
| WI-3.2 | Add `accountHolder`/`accountHolderId` to `AssetHoldingResponse` & `exportPortfolioStocks` to `TransactionService` | DONE | — | 2026-12-17 | `POST /api/v1/me/portfolio/stocks/download` |
| WI-3.3 | Refactor `PortfolioStocksComponent`: composite `rowKey`, 0-held filter, debounce + `switchMap`, accurate search, columns, totals bar & export | DONE | WI-3.1, WI-3.2 | 2026-12-17 | |
| WI-4 | Automated tests & quality gates | DONE | WI-1, WI-2, WI-3 | 2026-12-17 | Feature-scoped Rule 7 waiver |
| WI-4.1 | Update & add Vitest tests (real `<ui-button>` click test, Property Sales alignment, Portfolio Stocks alignment) | DONE | WI-1, WI-2, WI-3 | 2026-12-17 | 110/110 files, 519/519 tests pass |
| WI-4.2 | Run `build`, `lint`, `format:check`, `typecheck`, `test:ci` and write `04-implementation-notes.md` | DONE | WI-4.1 | 2026-12-17 | All 5 checks pass cleanly |
| WI-5 | Author Phase 5 Manual Test Cases (`05-manual-test-cases.md`, all `Not Run`) | DONE | WI-4 | 2026-12-17 | 27 cases written, all `Not Run` |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-17 | Initialized from template in Phase 0 |
| 1.1 | 2026-12-17 | Populated work items WI-1 through WI-5 in Phase 2 |
| 1.2 | 2026-12-17 | Marked WI-1 through WI-5 DONE after implementation, verification, and manual test checklist |

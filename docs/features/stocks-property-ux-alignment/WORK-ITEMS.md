# Work Items — Portfolio Stocks, Property Sales & Investments Tracking Alignment

**Progress:** 16 / 16 sub-items done (awaiting manual testing & commit approval)
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| WI-1 | Align Models & Services to Backend `master` (`4f3cbee`) | DONE | — | 2026-12-20 | |
| WI-1.1 | Add Opening Holdings & Coverage Timeline DTO types | DONE | — | 2026-12-20 | `CostEvidence`, `AcquisitionDateBound`, `HoldingsOpeningResponse`, `CoverageTimeline` |
| WI-1.2 | Add 4 new `PendingReasonCode` & `KEEP_RESIDUAL_OPENING` | DONE | WI-1.1 | 2026-12-20 | `W-586b`, `W-596`, `W-586e`, `W-602` |
| WI-1.3 | Add `daysHeld`, `exchangeName`, `segment` on `AssetHoldingResponse` | DONE | WI-1.2 | 2026-12-20 | Already in model; mapped in `PortfolioStockRow` |
| WI-1.4 | Add `openHoldingsFromStatement` & `getCoveredPeriods` in service | DONE | WI-1.1 | 2026-12-20 | `POST /holdings/openings`, `GET /covered-periods` |
| WI-2 | Simplify & Enhance Portfolio Stocks Tab | DONE | WI-1 | 2026-12-20 | |
| WI-2.1 | Separate inline `filterError` from server `loadError` | DONE | WI-1.3 | 2026-12-20 | |
| WI-2.2 | Clean 2-row filter bar + Account Holder dropdown | DONE | WI-2.1 | 2026-12-20 | |
| WI-2.3 | Distinct empty-portfolio vs no-filter-match state | DONE | WI-2.2 | 2026-12-20 | |
| WI-2.4 | Expanded row holding age (`daysHeld`), exchange & segment pills | DONE | WI-2.3 | 2026-12-20 | |
| WI-3 | Simplify & Enhance Property Sales Tab | DONE | WI-1 | 2026-12-20 | |
| WI-3.1 | Progressive disclosure for Section 4 Optional Details | DONE | — | 2026-12-20 | Collapsed by default with filled-count badge |
| WI-3.2 | Live indicative estimate & holding period summary strip | DONE | WI-3.1 | 2026-12-20 | |
| WI-3.3 | Search + Acquisition Mode filter bar above table | DONE | WI-3.2 | 2026-12-20 | |
| WI-3.4 | Duplicate row action to prefill form | DONE | WI-3.3 | 2026-12-20 | |
| WI-4 | New Investments Tracking Features (`master` @ `4f3cbee`) | DONE | WI-1 | 2026-12-20 | |
| WI-4.1 | Create `HoldingsOpeningPanelComponent` (Opening Import + Coverage Timeline) | DONE | WI-1.4 | 2026-12-20 | |
| WI-4.2 | Wire panel into `investments.component.html` + refresh hook | DONE | WI-4.1 | 2026-12-20 | |
| WI-4.3 | Add new Pending Trade reason badges & `KEEP_RESIDUAL_OPENING` option | DONE | WI-1.2 | 2026-12-20 | |
| WI-5 | Verification & Docs | DONE | WI-2, WI-3, WI-4 | 2026-12-20 | |
| WI-5.1 | Add/update focused Vitest unit tests | DONE | WI-4 | 2026-12-20 | Updated `portfolio-stocks.component.spec.ts` |
| WI-5.2 | Run `typecheck`, `lint`, `format:check`, `test:ci`, `build` | DONE | WI-5.1 | 2026-12-20 | All passed (541/541 tests) |
| WI-5.3 | Write `04-implementation-notes.md` & `05-manual-test-cases.md` | DONE | WI-5.2 | 2026-12-20 | |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-20 | Created from verified backend `master` @ `4f3cbee` discovery |

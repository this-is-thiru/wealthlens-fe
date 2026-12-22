# Work Items — Tax Filing UX Modernization, Backend Alignment & Admin/User Separation

**Progress:** 5 / 5 done
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| WI-1 | Modernize `/tax-filing` filter bar, asset types & FY labels | DONE | — | 2026-12-22 | Complete |
| WI-1.1 | Format `FY YYYY-YY` tax year labels, replace `<p-select>`/`<p-selectButton>` with `<ui-select>`, add `BOND`/`GOLD_BOND`, search & `Clear Filters` in `TaxFilingComponent` | DONE | — | 2026-12-22 | Single compact toolbar, zero legacy PrimeNG filter controls |
| WI-2 | Improve `HeldAssetsPanelComponent` filtering & Clear Filters | DONE | — | 2026-12-22 | Complete |
| WI-2.1 | Add symbol/broker search, `filteredTotals`/`filteredLots`, and unified `Clear Filters` button in `HeldAssetsPanelComponent` | DONE | — | 2026-12-22 | Skips redundant API call when only search changed |
| WI-3 | Automated tests & quality gate verification | DONE | WI-1, WI-2 | 2026-12-22 | Complete |
| WI-3.1 | Update `tax-filing.component.spec.ts` & `held-assets-panel.component.spec.ts` (including admin-isolation check) | DONE | WI-1.1, WI-2.1 | 2026-12-22 | 117/117 files, 544/544 tests passing |
| WI-3.2 | Run `typecheck`, `lint`, `format:check`, `test:ci`, and `build` | DONE | WI-3.1 | 2026-12-22 | All 5 local checks passed |
| WI-4 | Phase 4 Implementation Notes & Phase 5 Manual Test Checklist | DONE | WI-3 | 2026-12-22 | Complete |
| WI-4.1 | Write `04-implementation-notes.md`, `05-manual-test-cases.md` (`Not Run`), update `STATUS.md` & `BACKLOG.md` | DONE | WI-3.2 | 2026-12-22 | 16 manual test cases documented (`Not Run`) |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-22 | Initialized template in Phase 0 — Intake |
| 1.0 | 2026-12-22 | Populated focused WI-1 through WI-4 in Phase 2 — Planning |
| 2.0 | 2026-12-22 | Completed WI-1 through WI-4 (5/5 done) across Phases 4 & 5 |

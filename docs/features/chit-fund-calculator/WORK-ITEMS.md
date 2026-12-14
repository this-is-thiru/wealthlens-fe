# Work Items — Chit Fund Calculator

**Progress:** 5 / 5 done (12 / 12 sub-items)
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| WI-1 | Data layer | DONE | — | 2026-12-14 | |
| WI-1.1 | Add chit request/response types and XIRR/XNPV status types to `finances.model.ts` | DONE | — | 2026-12-14 | Match Phase 1 exactly |
| WI-1.2 | Add `FinancesService.calculateMonthlyChit()` | DONE | WI-1.1 | 2026-12-14 | `POST …/finances/chits/monthly` |
| WI-2 | Chit form | DONE | WI-1 | 2026-12-14 | |
| WI-2.1 | Create `ChitFundCalculatorComponent` shell: state signals, core fields (gross, length mode, first date, monthly amount, payout amount + timing) | DONE | WI-1.2 | 2026-12-14 | |
| WI-2.2 | Optional sections: overrides, difference (discount, deferred, offsets, credit), benchmark + valuation date | DONE | WI-2.1 | 2026-12-14 | Collapsible, omitted when empty |
| WI-2.3 | Client validation + payload builder (single length mode, single payout timing, 2-decimal check, sum check) | DONE | WI-2.2 | 2026-12-14 | |
| WI-3 | Result view | DONE | WI-2 | 2026-12-14 | |
| WI-3.1 | Summary cards, prize gap, warnings/conditional banner, receipts | DONE | WI-2.3 | 2026-12-14 | |
| WI-3.2 | XNPV and XIRR status blocks | DONE | WI-3.1 | 2026-12-14 | Status label map; unknown fallback |
| WI-3.3 | Schedule table (scroll, sticky header, payout highlight) | DONE | WI-3.1 | 2026-12-14 | |
| WI-3.4 | Loading, empty, error, double-submit states + reset | DONE | WI-3.3 | 2026-12-14 | |
| WI-4 | Integration | DONE | WI-3 | 2026-12-14 | |
| WI-4.1 | Add the "Chit Fund" tab to `CalculatorsComponent` (tab entry, type, `@if` branch, header copy) | DONE | WI-3.4 | 2026-12-14 | Touches shared host component; per plan |
| WI-5 | Verification and docs | DONE | WI-4 | 2026-12-14 | |
| WI-5.1 | Run build, lint, format, typecheck and `test:ci`; fix issues in changed files | DONE | WI-4.1 | 2026-12-14 | No local Docker |
| WI-5.2 | Write `04-implementation-notes.md` | DONE | WI-5.1 | 2026-12-14 | |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created in Phase 2 |
| 1.1 | 2026-12-14 | All sub-items done in Phase 4; WI-5 IN_REVIEW |
| 1.2 | 2026-12-14 | Extended WI-1.1, WI-2.2, WI-2.3, WI-3.2, WI-5.1–5.2 for `W-563` MIRR & XIRR interpretation |
| 1.3 | 2026-12-14 | Phase 5 approved; WI-5 marked DONE for Phase 6 commit, push, and PR |

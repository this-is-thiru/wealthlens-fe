# Work Items — Zoneless Change Detection — Signals Migration

**Progress:** 7 / 8 done (WI-8 waits for Phase 6 approval)
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| WI-1 | Platform: explicit zoneless + dev guard | DONE | — | 2026-12-22 | |
| WI-1.1 | `provideAppChangeDetection()` in `core/config`, used by `main.ts` | DONE | — | 2026-12-22 | Guard is dev-only |
| WI-1.2 | Guard spec (NG0100 for plain field, quiet for signal, absent in prod) | DONE | WI-1.1 | 2026-12-22 | 5 tests |
| WI-2 | Settings area | DONE | WI-1 | 2026-12-22 | |
| WI-2.1 | settings, privacy-rights-panel, account-erasure-panel → signals | DONE | — | 2026-12-22 | incl. `activeTab` |
| WI-2.2 | Regression spec: grievances render without interaction | DONE | WI-2.1 | 2026-12-22 | |
| WI-3 | Investments area | DONE | WI-1 | 2026-12-22 | |
| WI-3.1 | 15 investments components → signals; cdr workarounds removed | DONE | — | 2026-12-22 | incl. temp-corporate-tabs |
| WI-3.2 | Auth: sign-in, sign-up, change-password, `RateLimitCountdown` → signals | DONE | — | 2026-12-22 | |
| WI-3.3 | Regression specs: custody transfers render; countdown ticks | DONE | WI-3.1, WI-3.2 | 2026-12-22 | |
| WI-4 | Admin area | DONE | WI-1 | 2026-12-22 | |
| WI-4.1 | staged-corporate-actions, instruments, privacy, charges, admin-console → signals | DONE | — | 2026-12-22 | Form-object signals use `.update()` |
| WI-4.2 | Regression spec: staged queue renders without interaction | DONE | WI-4.1 | 2026-12-22 | |
| WI-5 | Portfolio Analytics area | DONE | WI-1 | 2026-12-22 | |
| WI-5.1 | page, holdings-reconciliation, xirr-calculator → signals | DONE | — | 2026-12-22 | `enrichApiHoldings` now immutable |
| WI-5.2 | Regression spec: XIRR result renders without interaction | DONE | WI-5.1 | 2026-12-22 | |
| WI-6 | Shared patterns + zone.js removal | DONE | WI-2…WI-5 | 2026-12-22 | |
| WI-6.1 | style-guide; notification-toast & modal specs (`setInput` / signals) | DONE | — | 2026-12-22 | |
| WI-6.2 | zone.js audit → removed from `angular.json`, `package.json`, `test-setup.ts` | DONE | WI-6.1 | 2026-12-22 | Evidence in 04 |
| WI-7 | Verification + docs | DONE | WI-6 | 2026-12-22 | |
| WI-7.1 | verify, test:ci, prod build, prod-bundle guard check, dev-server smoke | DONE | — | 2026-12-22 | All pass |
| WI-7.2 | 04 implementation notes, 05 manual test cases (all Not Run) | DONE | WI-7.1 | 2026-12-22 | 32 cases |
| WI-8 | Phase 6: commit, push, PR | TODO | WI-7 + manual tests | 2026-12-22 | Needs explicit approval |
| WI-6.3 | Follow-up F1: migrate `tax-filing.component.ts` after PR #70 merged | DONE | WI-6.2 | 2026-12-22 | 4 fields + 2 regression specs |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created in Phase 2 |
| 1.1 | 2026-12-22 | Phases 3–5 executed under autonomous authorization; statuses updated |
| 1.2 | 2026-12-22 | WI-6.3 (tax-filing) done |

# Phase 4 — Implementation Notes: Chit Fund Calculator

## What was built
A third tab, **Chit Fund Calculator**, on `/calculators`. It calls `POST /api/v1/public/finances/chits/monthly` and shows the totals, prize gap, XNPV, XIRR status + interpretation (`INVESTMENT_RETURN` / `FINANCING_COST`), optional dated MIRR (`W-563`), receipts and instalment schedule.

## Files
| File | Change |
|---|---|
| `src/app/features/finances/models/finances.model.ts` | Added chit request/response types (match Phase 1) |
| `src/app/features/finances/services/finances.service.ts` | Added `calculateMonthlyChit()` |
| `src/app/features/finances/components/chit-fund-calculator/chit-fund-calculator.component.{ts,html}` | **New** form, validation, payload builder and result view |
| `src/app/features/finances/pages/calculators/calculators.component.{ts,html}` | New tab entry (`Landmark` icon), `CalculatorTab` widened, header copy, `app-chit-fund-calculator` mounted and hidden when another tab is active |
| `docs/BACKLOG.md`, `docs/features/chit-fund-calculator/*` | Docs |

No backend, workflow, Docker or Sonar files were touched. No spec files were added (rule 7).

## Deviations from the plan
| Item | Detail |
|---|---|
| Backlog number | Row is **#30**, not #26, because #26–#29 were added upstream after Phase 0 |
| Base | Branched from `origin/development` at `7ff891a` (it had moved on since Phase 0) |
| Upstream tracking | Removed from the new branch so a bare `git push` can't target `development` |
| Benchmark | `percent / 100` rounded to 8 decimals, as planned (A4). `percentToFraction` is not used |
| Money display | `₹ + number` pipe with `1.2-2`, as the sibling tabs do. Grouping is the app locale's, not forced Indian lakh grouping |
| Date shown | `date` pipe `dd MMM yyyy` on the ISO strings |

## Behaviour notes
- Only one length mode and one payout timing are ever sent, so the backend's "must agree" and "exactly one of" errors can't be triggered from the UI.
- The client checks: amounts ≥ 0.01 with ≤ 2 decimals, instalments `1..1200`, payout month `1..count`, unique override and offset numbers, deferred date after the payout date, and payout plus components ≤ gross. The backend still decides everything else, and its `detail` message is shown as-is.
- Empty optional sections are omitted from the payload (including `mirrAssumptions` when both MIRR rates are blank; if only one MIRR rate is entered, client validation blocks submit).
- XIRR `UNIQUE_RATE` renders `xirr.interpretation` as a badge + sub-caption (`Investment return` or `Financing cost`), falling back to "Effective annual rate, not a loan APR" if absent on an older backend.
- Dated MIRR row renders only when `res.mirr` is returned, displaying `annualRate`, funding/reinvestment assumptions, and `startDate`–`endDate` span (or a status hint for `INSUFFICIENT_DATA`, `INCOMPLETE_SETTLEMENT`, `OUTSIDE_NUMERICAL_RANGE`).
- Not checked on the client (left to the server): offset not before payout, offset or credit exceeding what is due.
- XIRR labels are mapped from the six documented statuses; an unknown status shows "Rate not available" plus `reason`.
- `xnpv`, `annualRate` and `reason` are treated as absent when `null` or missing.

## Backend–UI mismatches / limitations
- The `xirr.status` is a free string on the backend, so the UI can't be exhaustive at compile time.
- The three backend questions from Phase 1 remain **open**: 400 mapping for calculator errors, omitted vs `null` empties, and `xirr.status` stability.
- The backend MVP is "CI tiers pending". Contract changes are possible.
- The schedule table is not virtualised. It scrolls (max height 28rem). With up to 1,200 rows this should be acceptable, but is worth checking in Phase 5.
- Calling the endpoint from the browser needs the backend (with the chit PR #125 deployed) reachable at the configured base URL.

## Pipeline results (local, no Docker)
| Check | Result |
|---|---|
| `npm run lint` | pass |
| `npm run format:check` | pass (12 changed files) |
| `npm run typecheck` | pass |
| `npm run build` | pass |
| `npm run test:ci` | pass: 106 files, 493 tests |
| Sonar | Not run locally. The new code has no `any`, no unused imports, and uses `takeUntilDestroyed`. |

`node_modules` was out of date (ESLint missing), so I ran `npm ci`. `package.json` and the lockfile were not changed.

## Run locally
`npm ci && npm start`, open `/calculators`, choose the **Chit Fund Calculator** tab. Suggested sample: gross 1000000, 20 instalments, first date 2026-01-01, monthly 50000, payout 900000 in month 10, auction discount 100000, benchmark 8%.
Expected from the backend test: paid 1,000,000.00, received 900,000.00, net −100,000.00, still payable 500,000.00, XNPV −92,047.99, XIRR status `MIXED_SIGN_CHANGES`.

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initial implementation notes |
| 1.1 | 2026-12-14 | Added `W-563` dated MIRR (`mirrAssumptions`/`mirr`) and `xirr.interpretation` (`INVESTMENT_RETURN` / `FINANCING_COST`) |

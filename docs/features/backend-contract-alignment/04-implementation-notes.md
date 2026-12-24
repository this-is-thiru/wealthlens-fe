# 04 — Implementation Notes — Backend Contract Alignment

Backend: `b7f7f2de` (read-only). Frontend: `feature/backend-contract-alignment`, from `development` @ `3e11318`. Nothing is committed yet.

## What was built

| Area                     | Result                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1, S2 — ITR computation | Regime and return-kind codes come from one list per tax year. The headline is `finalAmount` ("Tax payable" or "Refund due"), beside total tax, credits and total income. A missing amount shows `—` |
| S3 — Charge simulator    | A mutual fund sale sends `lots[].acquisitionDate`, counted back from the trade date. Quantity and holding days are checked first                                                                    |
| S4 — Upstox upload       | IPO rows are found in the file. Each scrip code needs a credit date before import. An optional covered period can be sent                                                                           |
| S5 — Analytics           | New Realised Profit tab, from `GET /me/portfolio/profit-and-loss`, by account holder and financial year. The browser's gains and tax estimate is gone                                               |
| S6 — Openings and gifts  | Suggested openings fill the movement form. "Opening position" is a new reason. Gifts ask how the previous owner got the shares. Server warnings are shown after saving                              |
| S7, S10 — Diagnostics    | Regime standings, readable elections, calendar notes, and "Not included" lists                                                                                                                      |
| S8 — Holding history     | New read-only, server-paged view under Trade Fixes & History                                                                                                                                        |
| S9 — Holdings            | Lots with cost evidence, an unknown-cost warning, missing periods that hold back sales, and broker reset with the holder's name typed                                                               |
| S11 — Admin              | New Registers tab: bond maturities, REIT / InvIT units, valuations                                                                                                                                  |
| S12 — Clean-up           | Types corrected, three more fold counts, unused methods deleted, admin calls moved to `features/admin/services`                                                                                     |

## New files

- `features/tax-filing`: `models/tax-year-codes.model.ts`, `models/regime-standing.model.ts`, `components/not-included-list/`
- `features/portfolio-analytics`: `models/profit-and-loss.model.ts`, `components/profit-and-loss-panel/`
- `features/investments-tracking`: `models/holding-entry.model.ts`, `components/holding-entries-panel/`
- `features/admin`: `components/admin-registers-panel/`, `services/admin-charges.service.ts`, `services/admin-corporate-action.service.ts`
- Specs beside most of these

About 70 existing files changed; `git diff --stat` lists them. `eslint-suppressions.json` changed only because removed code no longer needs its suppressions.

## Deviations from the plan

| Deviation                                                                                    | Why                                                                                             |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Work items were built in groups, with one checkpoint for Phase 4 instead of one per sub-item | Thiru asked for everything at once without stopping                                             |
| The analytics tab is named "Realised Profit", not "Tax & Capital Gains"                      | It no longer shows any tax                                                                      |
| Top movers still use the browser's buy/sell matching, labelled "Estimated"                   | The server sends only one best and one worst stock. Sales with no matching buy are now left out |
| Moved admin calls no longer have demo answers                                                | The `/admin` route blocks the demo account, so that code could not run                          |
| Resetting a broker does not refresh the analytics page                                       | Analytics is a separate page and loads fresh when opened                                        |

`BrokerImportPanelComponent` and `ExcelTemplateUploadComponent` were kept.

## Backend–UI mismatches and open questions

- **Q6:** no endpoint lists a year's regimes and return kinds. The list in `tax-year-codes.model.ts` must be updated each year; a year not in it shows a message and no choices.
- **Q7:** CORS does not expose `X-Held-Trades`, so the held-trades count reads 0 when the two apps run on different origins.
- **Q8:** for 2026-27, no ITR form accepts late (`S263_4`) or revised (`S263_5`) returns, so only the original return is offered.

## Known limitations

- The Period filter on the analytics page does not affect the Realised Profit tab, which works by financial year.
- The server cannot list valuations, so the screen shows only the result of the last save.
- Bond maturities and valuations cannot be removed from the app. A warning appears before saving.
- The PrimeNG `DatePicker` still logs `NG0100` in development builds. This was already recorded in the zoneless migration.

## Checks

| Check                                        | Result                                                                                                         |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `test:ci`                                    | 566 tests in 127 files pass                                                                                    |
| `build`, `lint`, `typecheck`, `format:check` | Pass                                                                                                           |
| Backend compared again                       | Still at `b7f7f2de`                                                                                            |
| Seen in a browser, demo mode                 | Analytics overview, Realised Profit, ITR workspace, forecast, calendar                                         |
| **Not seen in a browser**                    | Investments, broker charges and admin screens; ITR results after Compute, Compare Regimes and ITR Form         |
| **Not run against a live backend**           | Everything. Requests were checked against backend source and with mocked specs. Phase 5 covers the live checks |

## Running it locally

1. Start the backend on `http://localhost:8080`.
2. Run `npm start` and open `http://localhost:4200`.
3. Use a test account for resets and for anything that saves data.

## Follow-ups

- Add the 2027-28 codes when the backend supports that year.
- Show the held-trades count properly once Q7 is answered.

## Changelog

| Version | Date       | Change             |
| ------- | ---------- | ------------------ |
| 1.0     | 2026-12-24 | Created in Phase 4 |

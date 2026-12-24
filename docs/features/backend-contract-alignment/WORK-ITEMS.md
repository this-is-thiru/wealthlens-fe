# Work Items — Backend Contract Alignment

**Progress:** 39 / 39 sub-items done (12 work items)
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE

Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID      | Work item                                                                 | Status | Depends on    | Updated    | Notes |
| ------- | ------------------------------------------------------------------------- | ------ | ------------- | ---------- | ----- |
| WI-1    | **P0: ITR codes and tax figures (S1, S2)**                                | DONE   | —             | 2026-12-24 |       |
| WI-1.1  | Per-year regime and return-kind constants, with labels                    | DONE   | —             | 2026-12-24 |       |
| WI-1.2  | Computation panel sends correct codes; unknown-year message               | DONE   | WI-1.1        | 2026-12-24 |       |
| WI-1.3  | Workspace panel "acted on" regime, with "not stated"                      | DONE   | WI-1.2        | 2026-12-24 |       |
| WI-1.4  | Real tax response models; missing amounts show —                          | DONE   | WI-1.3        | 2026-12-24 |       |
| WI-1.5  | Tax summary and regime comparison show real fields                        | DONE   | WI-1.4        | 2026-12-24 |       |
| WI-1.6  | Demo data and the ITR specs use the real contract                         | DONE   | WI-1.5        | 2026-12-24 |       |
| WI-2    | **P0: Mutual fund charge simulation (S3)**                                | DONE   | —             | 2026-12-24 |       |
| WI-2.1  | `LotSlice` model; date counted back from the trade date                   | DONE   | —             | 2026-12-24 |       |
| WI-2.2  | Form checks and request spec                                              | DONE   | WI-2.1        | 2026-12-24 |       |
| WI-3    | **P1: Upstox IPO dates and covered period (S4, part of S9)**              | DONE   | —             | 2026-12-24 |       |
| WI-3.1  | Find Upstox IPO rows by scrip code                                        | DONE   | —             | 2026-12-24 |       |
| WI-3.2  | Date per code, and server messages                                        | DONE   | WI-3.1        | 2026-12-24 |       |
| WI-3.3  | Optional covered period on import                                         | DONE   | WI-3.2        | 2026-12-24 |       |
| WI-4    | **P1: Server profit and loss in analytics (S5)**                          | DONE   | —             | 2026-12-24 |       |
| WI-4.1  | Profit-and-loss model and service method                                  | DONE   | —             | 2026-12-24 |       |
| WI-4.2  | Tax tab: holder, year, server figures, unknown-cost sales                 | DONE   | WI-4.1        | 2026-12-24 |       |
| WI-4.3  | Overview: "Not available for a date range"                                | DONE   | WI-4.2        | 2026-12-24 |       |
| WI-4.4  | Remove the browser gains and tax estimate                                 | DONE   | WI-4.3        | 2026-12-24 |       |
| WI-5    | **P1: Openings and gifts (S6)**                                           | DONE   | —             | 2026-12-24 |       |
| WI-5.1  | Models, service method and message wording                                | DONE   | —             | 2026-12-24 |       |
| WI-5.2  | Opening position in the movement form                                     | DONE   | WI-5.1        | 2026-12-24 |       |
| WI-5.3  | Previous owner's route on gifts; show warnings                            | DONE   | WI-5.2        | 2026-12-24 |       |
| WI-5.4  | Suggestions list that fills the form                                      | DONE   | WI-5.3        | 2026-12-24 |       |
| WI-6    | **P1: Regime standings, elections and calendar notes (S7)**               | DONE   | WI-1          | 2026-12-24 |       |
| WI-6.1  | Models for standings, elections and notes                                 | DONE   | —             | 2026-12-24 |       |
| WI-6.2  | Standings on regime comparison; barred cannot be picked                   | DONE   | WI-6.1        | 2026-12-24 |       |
| WI-6.3  | Readable elections and calendar notes                                     | DONE   | WI-6.2        | 2026-12-24 |       |
| WI-7    | **P1: Holding history (S8)**                                              | DONE   | —             | 2026-12-24 |       |
| WI-7.1  | Model and paged service method                                            | DONE   | —             | 2026-12-24 |       |
| WI-7.2  | History panel under Trade Fixes & History                                 | DONE   | WI-7.1        | 2026-12-24 |       |
| WI-8    | **P2: Cost evidence, blocking gaps and broker reset (S9)**                | DONE   | WI-4          | 2026-12-24 |       |
| WI-8.1  | Lot evidence in the expanded holding row                                  | DONE   | —             | 2026-12-24 |       |
| WI-8.2  | Unknown-cost warning and movement count on the overview                   | DONE   | WI-8.1        | 2026-12-24 |       |
| WI-8.3  | Blocking gaps in coverage                                                 | DONE   | WI-8.2        | 2026-12-24 |       |
| WI-8.4  | Broker reset with typed holder name                                       | DONE   | WI-8.3        | 2026-12-24 |       |
| WI-9    | **P2: "Not included" lists (S10)**                                        | DONE   | WI-6          | 2026-12-24 |       |
| WI-9.1  | Models and shared tax block                                               | DONE   | —             | 2026-12-24 |       |
| WI-9.2  | Forecast, calendar and claims use it                                      | DONE   | WI-9.1        | 2026-12-24 |       |
| WI-10   | **P2: Admin registers (S11)**                                             | DONE   | —             | 2026-12-24 |       |
| WI-10.1 | Models and service methods                                                | DONE   | —             | 2026-12-24 |       |
| WI-10.2 | Bond maturities                                                           | DONE   | WI-10.1       | 2026-12-24 |       |
| WI-10.3 | REIT / InvIT units                                                        | DONE   | WI-10.2       | 2026-12-24 |       |
| WI-10.4 | Valuations and seed                                                       | DONE   | WI-10.3       | 2026-12-24 |       |
| WI-11   | **P3: Clean-up (S12)**                                                    | DONE   | WI-1 to WI-10 | 2026-12-24 |       |
| WI-11.1 | Correct enums and types; fold receipt counts                              | DONE   | —             | 2026-12-24 |       |
| WI-11.2 | Delete unused methods; keep `BrokerImportPanelComponent`                  | DONE   | WI-11.1       | 2026-12-24 |       |
| WI-11.3 | Move admin calls out of shared services                                   | DONE   | WI-11.2       | 2026-12-24 |       |
| WI-12   | **Final checks**                                                          | DONE   | WI-11         | 2026-12-24 |       |
| WI-12.1 | Compare with the backend again; build, lint, format, typecheck, `test:ci` | DONE   | —             | 2026-12-24 |       |
| WI-12.2 | `04-implementation-notes.md`                                              | DONE   | WI-12.1       | 2026-12-24 |       |

## Blocked items

| ID  | Reason | Needed from |
| --- | ------ | ----------- |

## Changelog

| Version | Date       | Change                         |
| ------- | ---------- | ------------------------------ |
| 1.0     | 2026-12-24 | Created in Phase 2             |
| 1.1     | 2026-12-24 | All work items done in Phase 4 |

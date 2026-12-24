# Phase 2 — Plan: Backend Contract Alignment

Contracts: [01-discovery.md](01-discovery.md), backend `b7f7f2de`.

## 1. Approach

- Extend the pages people already use. No new routes, menus, colours or libraries.
- Fix the broken screens first (P0), then add missing features (P1, P2), then clean up (P3).
- Each work item leaves the app working and is checked before the next one starts.

## 2. User journeys

| #   | Person    | Journey                                                                                                                   |
| --- | --------- | ------------------------------------------------------------------------------------------------------------------------- |
| J1  | Tax filer | Tax Filing → open a draft → pick regime and return kind for that year → compute → see tax after credits → compare regimes |
| J2  | Investor  | Broker Charges → simulate a mutual fund sale → enter holding days → see charges                                           |
| J3  | Investor  | Investments → upload an Upstox tradebook → enter the IPO credit date for each scrip code → import                         |
| J4  | Investor  | A sale is waiting → Movements → see the suggested opening → check it, add cost and date → confirm → holdings refresh      |
| J5  | Investor  | Analytics → Tax tab → pick account holder and financial year → see realised profit → go to Tax Filing for the tax         |
| J6  | Investor  | Investments → Trade Fixes & History → Holding History → page through every change                                         |
| J7  | Investor  | Investments → coverage → Reset broker data → type the holder's name → confirm → see what was deleted                      |
| J8  | Admin     | Admin → Holdings & Instruments → Registers → add maturities, REIT/InvIT units or valuations                               |

## 3. Screens

| Screen                             | Route                                          | Change                                                  | Endpoints                                             |
| ---------------------------------- | ---------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| ITR computation panel              | `/tax-filing`                                  | Correct codes, real tax figures, standings              | `compute`, `itr-form`, `compare-regimes`              |
| ITR workspace panel                | `/tax-filing`                                  | Correct "acted on" regime, with a "not stated" choice   | `status`                                              |
| ITR diagnostics panel              | `/tax-filing`                                  | Readable elections, notes, "not included" lists         | `compare-elections`, `calendar`, `forecast`, `claims` |
| Charge simulator                   | `/broker-charges`                              | Correct lot field and date                              | `simulate`                                            |
| Tradebook upload                   | `/investments-tracking`                        | Upstox IPO dates, optional covered period               | `broker-imports`                                      |
| Security movements                 | `/investments-tracking`, Movements tab         | Suggestions, openings, previous owner's route, warnings | `opening-suggestions`, `movements`                    |
| Coverage                           | `/investments-tracking`, coverage              | Blocking gaps, broker reset                             | `covered-periods`, `reset`                            |
| Holdings table                     | `/investments-tracking`                        | Cost evidence for each lot                              | holdings                                              |
| Holding history (**new panel**)    | `/investments-tracking`, Trade Fixes & History | Paged list                                              | `holding-entries`                                     |
| Analytics overview and Tax tab     | `/portfolio-analytics`                         | Server profit, unknown-cost warning                     | `profit-and-loss`, overview                           |
| Instrument registers (**new tab**) | `/admin/holdings-instruments`                  | Three registers                                         | maturities, business trusts, valuations               |

## 4. Plan per area

### S1, S2, S7, S10 — Tax

| Topic          | Plan                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Codes          | One shared constant per tax year: regimes, return kinds and labels. The panels read it; none keeps its own list             |
| Return kinds   | 2025-26: original, late, revised. 2026-27: original only, with a line saying the others are not available yet for that year |
| Unknown year   | No guessing: show the message "Return kinds for this year are not set up yet" and disable the form call                     |
| Labels         | "New tax regime" and "Old regime rates (First Schedule)", never the raw code                                                |
| Headline       | `finalAmount` as "Tax after credits", with `bill` as "Total tax" and `credits` beside it                                    |
| Also shown     | `totalIncome`, deductions, advance-tax instalments, interest and fees, notices                                              |
| Missing amount | Show `—`. `moneyToNumber()` no longer turns a missing amount into 0                                                         |
| Standings      | A badge on each regime. `BARRED` cannot be picked; `says` is shown in full                                                  |
| "Not included" | One small shared block in the tax feature, used on computation, forecast, calendar and claims; hidden when empty            |
| Demo data      | Rewritten to the real field names, so demo mode cannot hide this kind of fault again                                        |

### S3 — Charge simulator

- Send `acquisitionDate` = trade date minus holding days.
- Validate before sending: quantity above 0, holding days a whole number of 0 or more.

### S4 — Tradebook upload

- Find Upstox IPO rows (a Buy with no trade number and no trade time) and ask for one date per scrip code. Keep the code's case.
- Add an optional "Period this file covers" pair. Both dates or neither; from on or before to.
- Name the missing code when the server refuses the import.

### S5 — Analytics

| Topic       | Plan                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- |
| New         | `getProfitAndLoss(financialYear, accountHolderId?)` and its model in the existing analytics API service                          |
| Tax tab     | Holder and financial-year pickers; net profit by asset type and segment; by month; charges; unknown-cost sales listed separately |
| Removed     | The browser's own gains, short/long-term split and flat 20% / 12.5% tax estimate, with their code and specs                      |
| Tax link    | "See your tax in Tax Filing"                                                                                                     |
| Overview    | "All time" keeps the server's realised profit. With any date filter, it shows "Not available for a date range"                   |
| Year format | `2025-2026`                                                                                                                      |

### S6 — Openings and gifts

- **Suggestions list** at the top of the Movements view, hidden when empty. "Use this" fills the form; nothing is saved until the person submits.
- When `atLeast` is empty, show the reason and leave the quantity blank.
- **Opening position** becomes a reason in the existing form. Its fields appear only for that reason:

| Field on screen        | API field               | Check                                                     |
| ---------------------- | ----------------------- | --------------------------------------------------------- |
| Opening date           | `movementDate`          | Required                                                  |
| Acquired on            | `acquisitionDate`       | Required; on or before the opening date                   |
| Exact, or on or before | `acquisitionDateBound`  | Required                                                  |
| How it was acquired    | `acquisitionMode`       | Required                                                  |
| I don't know the cost  | `costUnknown`           | Clears and disables the cost fields                       |
| Unit or total cost     | `unitCost`, `totalCost` | One is required unless the cost is unknown                |
| —                      | `openingSource`         | Always `HAND` here; statement uploads have their own flow |

- Gift, family and gifted-opening credits add "How the previous owner got it" (`previousOwnerAcquisition`).
- Show the response's `warnings[]` after saving.
- Fields for another reason are never sent, because the server refuses them.
- Clean up the wording for the suggestions endpoint's messages in the shared text sanitizer.

### S8 — Holding history

- New read-only panel with server paging and columns: date, stock, what happened, broker (or from → to), quantity, price, charges, cash.
- Cash shows the amount, "No cash" or "Not recorded".
- Row key is `kind` + `id`.

### S9 — Holdings, coverage and reset

- Expanded holding row: lots grouped by buy date, with a cost badge and "on or before" where the date is not exact.
- Overview: a warning that names the stocks with unknown cost, and the count of shares that came from movements.
- Coverage: blocking gaps first, each with the sales it holds back and "Import this period".
- Reset: danger dialog that names the broker and holder. The button stays disabled until the typed name matches exactly. It then shows what was deleted and refreshes holdings, coverage and analytics.

### S11 — Admin registers

- One new "Registers" tab, with three sections: Bond Maturities, REIT / InvIT Units, Valuations.
- Several rows can be added before one save, because a save is all or nothing. A stock code listed twice is caught first.
- Maturities and valuations warn before saving that they cannot be removed from the app.
- Valuations have no list to read back, so the screen shows only the result of the last save.

### S12 — Clean-up

| Item                                                                 | Action                                               |
| -------------------------------------------------------------------- | ---------------------------------------------------- |
| Types listed in discovery S12                                        | Correct them; keep one `HoldingRebuildStatus`        |
| Stock-code fold receipt                                              | Show the 3 missing counts                            |
| Unused service methods (the import methods the kept panel uses stay) | Delete, with their specs                             |
| `BrokerImportPanelComponent` (not used on any page)                  | **Keep** (decision D3)                               |
| `ExcelTemplateUploadComponent`                                       | **Keep**: archived on purpose in backlog #25         |
| Admin calls in `CorporateActionService` and `BrokerChargesService`   | Move to services in `features/admin`; same behaviour |
| Erasure status screen                                                | **Dropped**, see section 8                           |

## 5. Shared behaviour

| State         | Behaviour                                                                                |
| ------------- | ---------------------------------------------------------------------------------------- |
| Loading       | Existing spinner or skeleton; buttons disabled, so a double click cannot send twice      |
| Empty         | Existing empty state, saying what to do next                                             |
| Error         | Server message through `extractErrorMessage`, with Retry on lists; form entries are kept |
| Success       | Existing notification, then refresh what changed                                         |
| No permission | Existing `authGuard` and admin guard                                                     |
| Demo mode     | Sample data for reading; saving is blocked, as today                                     |

- **State:** signals for anything loaded, following the zoneless signal rules from PR #71. No new cache.
- **Stale answers:** changing holder or year cancels the earlier request.
- **Small screens:** tables scroll sideways; forms become one column.
- **Accessibility:** every field has a label, badges have words as well as colour, dialogs hold focus, and errors are announced.

## 6. Shared code this plan changes

| File                                                                        | Why                                              |
| --------------------------------------------------------------------------- | ------------------------------------------------ |
| `shared/models/security-movement.model.ts`                                  | Opening fields and warnings                      |
| `shared/models/asset-request.model.ts`                                      | Lot evidence and acquisitions                    |
| `shared/models/corporate-action.model.ts`, `transactions-response.model.ts` | Missing enum values                              |
| `core/services/transaction.service.ts`                                      | Covered period on import; unused methods removed |
| `core/utils/api-text-sanitizer.util.ts`                                     | Wording for new endpoints                        |

## 7. Checks

- After each work item: specs for the files it touched, plus typecheck.
- Before the Phase 4 gate: build, lint, format check, typecheck and the full `test:ci`.
- New specs check the exact request sent, since wrong field names caused every P0 fault.
- If you can run the backend locally, J1 to J4 are also tried against it. Otherwise that stays a manual test in Phase 5, and I will say so.

## 8. Out of scope

- Any backend change, including exposing `X-Held-Trades` and endpoints for return kinds.
- Return kinds used to answer tax notices (decision D2).
- **Erasure status for users.** Once a person asks for erasure, the backend refuses their sign-in, so they could never open it. They get the receipt when they ask, and admins can already look it up.
- The production API address (`localhost:8080`) and sign-in tokens kept in `localStorage`. Both were found in the audit and need their own work.

## 9. Risks and decisions

| #   | Item                                                                                                                     | Plan or recommendation                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| D3  | Delete `BrokerImportPanelComponent`?                                                                                     | **Answered: no, keep it**                                 |
| D4  | One pull request, or two?                                                                                                | **Answered: one**                                         |
| R1  | Removing the gains estimate also removes the short/long-term split. The server's profit-and-loss answer does not have it | Link to Tax Filing, which works it out properly           |
| R2  | Moving admin calls touches working screens                                                                               | Done last, on its own, with no change in behaviour        |
| R3  | Codes per tax year need an update each year                                                                              | One constant, and a clear message for a year not set up   |
| R4  | The backend may move on during the work                                                                                  | Stay on `b7f7f2de`; compare again before the pull request |

## Changelog

| Version | Date       | Change                                     |
| ------- | ---------- | ------------------------------------------ |
| 1.0     | 2026-12-24 | First version                              |
| 1.1     | 2026-12-24 | D3 and D4 answered; the unused panel stays |

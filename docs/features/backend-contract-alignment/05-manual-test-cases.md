# Manual Test Cases — Backend Contract Alignment

**Environment:** local (frontend :4200, backend :8080 at `b7f7f2de`) · **Build/commit:** uncommitted, `feature/backend-contract-alignment` · **Tested by:** Thiru · **Date:** —
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · (blank = not run)

**Before you start:** use a test account and a test database. Broker reset, bond maturities and valuations cannot be undone. Keep the Network tab open.

## Summary

| Priority  | Cases  | Pass | Fail |
| --------- | ------ | ---- | ---- |
| P1        | 32     |      |      |
| P2        | 26     |      |      |
| P3        | 5      |      |      |
| **Total** | **63** |      |      |

**Test these first (highest risk):**

1. TC-FN-20, TC-VAL-05, TC-ERR-03: broker reset permanently deletes data.
2. TC-FN-01 to TC-FN-05: the ITR workspace was broken, and its result screens have not been run live.
3. TC-FN-10, TC-API-02: Upstox IPO rows are recognised from blank columns, which needs a real file.
4. TC-FN-14 to TC-FN-16: openings and gifts have the most server rules.
5. TC-FN-08: this failed every time before.
6. TC-REG-02, TC-REG-03: admin calls moved to new services.

## ITR workspace

| ID       | Scenario                              | Preconditions / test data | Steps                                                                          | Expected result                                                                                                  | Priority | Status | Notes |
| -------- | ------------------------------------- | ------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-FN-01 | Compute tax, 2025-26                  | Draft with salary         | 1. ITR Workspace → Compute Tax 2. Leave the regime on Draft Default 3. Compute | Headline says "Tax payable" or "Refund due". Total tax, credits and total income match the response. No false ₹0 | P1       |        |       |
| TC-FN-02 | Compute with a regime override        | Same draft                | 1. Pick each regime 2. Compute                                                 | Request sends `NEW_TAX_REGIME` or `FIRST_SCHEDULE_RATES`; no 400                                                 | P1       |        |       |
| TC-FN-03 | Compare regimes                       | Same draft                | 1. Compare Regimes                                                             | Both regimes show a label, a tax amount and a standing. The reason shows in full where a regime is barred        | P1       |        |       |
| TC-FN-04 | ITR form for each 2025-26 return kind | Same draft                | 1. ITR Form 2. Try original, late and revised                                  | Sends `S139_1`, `S139_4`, `S139_5`; a verdict shows for each                                                     | P1       |        |       |
| TC-FN-05 | ITR form, 2026-27                     | 2026-27 draft             | 1. Open the return list                                                        | Only the original return is offered, with a note saying why                                                      | P1       |        |       |
| TC-FN-06 | Regime not stated on a draft          | Any draft                 | 1. Leave the acted-on regime as "Regime not stated" 2. Save                    | Saves without a regime code                                                                                      | P2       |        |       |
| TC-FN-07 | Diagnostics lists                     | Same draft                | 1. Open Forecast, Calendar and Claims                                          | Notes and "Not included" lists show when the server sends them, and are hidden when empty                        | P2       |        |       |

## Broker charges

| ID       | Scenario                    | Preconditions / test data | Steps                                                                    | Expected result                                                    | Priority | Status | Notes |
| -------- | --------------------------- | ------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------ | -------- | ------ | ----- |
| TC-FN-08 | Simulate a mutual fund sale | —                         | 1. Mutual Fund, Sell, trade date 2026-03-31, 30 holding days 2. Simulate | Charges show. Request has `lots[0].acquisitionDate` = `2026-03-01` | P1       |        |       |
| TC-FN-09 | Simulate an equity buy      | —                         | 1. Simulate a normal buy                                                 | Charges show as before; no `lots` in the request                   | P2       |        |       |

## Tradebook upload and coverage

| ID       | Scenario                        | Preconditions / test data              | Steps                                                             | Expected result                                                        | Priority | Status | Notes |
| -------- | ------------------------------- | -------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-FN-10 | Upstox file with IPO rows       | Upstox tradebook with an IPO allotment | 1. Choose Upstox and the file 2. Enter the credit date 3. Import  | One row per scrip code is ready to fill. Import succeeds with the date | P1       |        |       |
| TC-FN-11 | Upstox file with fund rows only | Upstox fund tradebook                  | 1. Choose the file                                                | No IPO rows are added                                                  | P2       |        |       |
| TC-FN-12 | State the covered period        | Any tradebook                          | 1. Enter both dates 2. Import 3. Check Upload Coverage            | The whole stated period shows as covered                               | P2       |        |       |
| TC-FN-13 | Import a missing period         | Account with a sale held back by a gap | 1. Check Upload Coverage 2. Import this period 3. Choose the file | Broker, holder and both dates are already filled in                    | P1       |        |       |

## Movements and history

| ID       | Scenario                   | Preconditions / test data             | Steps                                                                          | Expected result                                                               | Priority | Status | Notes |
| -------- | -------------------------- | ------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-FN-14 | Use a suggested opening    | A sale waiting for shares             | 1. Movements → Use this 2. Fill in the rest 3. Record                          | Form is filled in but not saved until Record. Suggestion goes away afterwards | P1       |        |       |
| TC-FN-15 | Opening with unknown cost  | —                                     | 1. Opening position 2. Tick "I don't know the cost" 3. Record                  | Cost fields clear and lock. Saves; server warnings show                       | P1       |        |       |
| TC-FN-16 | Gift received from outside | —                                     | 1. Gift, Credit 2. Enter ISIN, cost, previous owner's date and route 3. Record | Saves with `previousOwnerAcquisition`                                         | P1       |        |       |
| TC-FN-17 | Gift between two holders   | Two account holders                   | 1. Gift, Debit 2. Pick broker and receiving holder 3. Record                   | Saves with no cost asked for                                                  | P2       |        |       |
| TC-FN-18 | Holding history            | Trades, movements and transfers exist | 1. Trade Fixes & History → Holding History 2. Next page                        | Newest first. Transfers show both brokers. Unknown cash says "Not recorded"   | P1       |        |       |
| TC-FN-19 | Lots in a holding          | Holding with an opening               | 1. Expand the holding                                                          | Each lot shows quantity, date and a cost badge                                | P2       |        |       |

## Broker reset

| ID       | Scenario                   | Preconditions / test data                  | Steps                                                                               | Expected result                                                            | Priority | Status | Notes |
| -------- | -------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-FN-20 | Reset one broker           | **Test account only.** Data at two brokers | 1. Check Upload Coverage → Reset broker data 2. Type the holder name 3. Delete data | Only that broker and holder are deleted. The counts show. Holdings refresh | P1       |        |       |
| TC-FN-21 | Import again after a reset | After the case above                       | 1. Upload a tradebook for that broker                                               | The import start date is asked for again                                   | P2       |        |       |
| TC-FN-22 | Cancel a reset             | Test account                               | 1. Open the dialog 2. Cancel                                                        | No request is sent                                                         | P1       |        |       |

## Analytics

| ID       | Scenario                    | Preconditions / test data   | Steps                                     | Expected result                                                     | Priority | Status | Notes |
| -------- | --------------------------- | --------------------------- | ----------------------------------------- | ------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-FN-23 | Realised profit by year     | Sales in two years          | 1. Realised Profit tab 2. Change the year | Totals, asset rows and month rows match the response                | P1       |        |       |
| TC-FN-24 | Realised profit by holder   | Two account holders         | 1. Change the holder                      | Figures change to that holder's                                     | P1       |        |       |
| TC-FN-25 | Date filter on the overview | —                           | 1. Period → Last 30 days                  | Realized P&L says "Not available for a date range"                  | P1       |        |       |
| TC-FN-26 | Unknown cost                | A holding with unknown cost | 1. Open Analytics                         | Warning names the stock. Its sales are listed apart from the totals | P2       |        |       |

## Admin

| ID       | Scenario                 | Preconditions / test data    | Steps                                              | Expected result                                                        | Priority | Status | Notes |
| -------- | ------------------------ | ---------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-FN-27 | Bond maturities          | Admin account, test data     | 1. Instruments → Registers 2. Add two rows 3. Save | Warning that it cannot be undone, then the result and the updated list | P2       |        |       |
| TC-FN-28 | REIT / InvIT units       | Admin account                | 1. Add and save one 2. Remove it                   | Shows in the list, then goes after confirming                          | P2       |        |       |
| TC-FN-29 | Valuations               | Admin account, test data     | 1. Add one "Not listed" and one NAV value 2. Save  | "Not listed" sends no value. The result shows created and skipped      | P2       |        |       |
| TC-FN-30 | Load shipped 2018 values | Admin account, test database | 1. Load Shipped 2018 Values 2. Confirm             | Counts show; hand-entered values are kept                              | P3       |        |       |
| TC-FN-31 | Fold a stock code        | Admin account, test data     | 1. Fold a code                                     | Receipt includes maturities, security movements and custody transfers  | P3       |        |       |

## API integration and data

| ID        | Scenario                | Preconditions / test data | Steps                                   | Expected result                                                                           | Priority | Status | Notes |
| --------- | ----------------------- | ------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-API-01 | Profit and loss request | —                         | 1. Realised Profit tab 2. Check Network | `financialYear=2025-2026` format. `accountHolderId` is absent for your own account        | P1       |        |       |
| TC-API-02 | Upload request          | Upstox IPO file           | 1. Import 2. Check the form data        | `ipoCreditDate=<scrip code>:yyyy-MM-dd`, with `coversFrom` and `coversTo` only if entered | P1       |        |       |
| TC-API-03 | Changing year quickly   | Slow 3G                   | 1. Change the year three times fast     | Only the last year's figures show; earlier requests are cancelled                         | P2       |        |       |
| TC-API-04 | Holding history paging  | Over 25 entries           | 1. Next, then Previous                  | `page` and `size=25` are sent; no repeated or missing rows                                | P2       |        |       |

## Backend–UI compatibility

| ID        | Scenario                              | Preconditions / test data | Steps                                                    | Expected result                                                                    | Priority | Status | Notes |
| --------- | ------------------------------------- | ------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-CMP-01 | Opening fields sent only for openings | —                         | 1. Record an IPO credit 2. Check the request             | No `acquisitionDate`, `openingSource` or `costUnknown`; no 400                     | P1       |        |       |
| TC-CMP-02 | Held-trades count (Q7)                | Account with held trades  | 1. Open Analytics on a different origin from the backend | ⚠️ Count may read 0 until the backend exposes `X-Held-Trades`. Record what you see | P3       |        |       |

## Validation

| ID        | Scenario                      | Preconditions / test data | Steps                                                                                | Expected result                             | Priority | Status | Notes |
| --------- | ----------------------------- | ------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------- | -------- | ------ | ----- |
| TC-VAL-01 | Simulator checks              | —                         | 1. Quantity 0 2. Holding days 1.5 3. Holding days -1                                 | A message for each; no request              | P2       |        |       |
| TC-VAL-02 | IPO date missing              | Upstox IPO file           | 1. Leave one date blank                                                              | Import is disabled and names the scrip code | P1       |        |       |
| TC-VAL-03 | Covered period                | Any file                  | 1. Enter one date only 2. Enter the dates in reverse                                 | Import is disabled with a message           | P2       |        |       |
| TC-VAL-04 | Opening checks                | —                         | 1. No acquired date 2. Acquired after the opening date 3. No cost and box not ticked | A message for each; no request              | P1       |        |       |
| TC-VAL-05 | Reset name must match exactly | Test account              | 1. Type the name in a different case, then with a trailing space                     | Delete data stays disabled                  | P1       |        |       |
| TC-VAL-06 | Repeated code in a register   | Admin account             | 1. Add the same code twice                                                           | Second one is refused before saving         | P2       |        |       |

## Error handling

| ID        | Scenario                               | Preconditions / test data                               | Steps                                                     | Expected result                                               | Priority | Status | Notes |
| --------- | -------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- | -------- | ------ | ----- |
| TC-ERR-01 | Backend refuses a movement (400)       | Wrong ISIN                                              | 1. Record                                                 | Server message shows; the form keeps what was typed           | P1       |        |       |
| TC-ERR-02 | Profit and loss fails (500 or offline) | Block the request in DevTools                           | 1. Open Realised Profit 2. Unblock 3. Retry               | Error with Retry, no zeros; loads after Retry                 | P1       |        |       |
| TC-ERR-03 | Reset fails                            | Test account; block the request                         | 1. Confirm a reset                                        | Dialog stays open with the error; nothing is shown as deleted | P1       |        |       |
| TC-ERR-04 | Double click on save                   | Slow 3G                                                 | 1. Double-click Record, Delete data and Save in Registers | One request each                                              | P2       |        |       |
| TC-ERR-05 | Register refused (409 or 400)          | Admin account; maturity already saved with another date | 1. Save it with a new date                                | Server message shows; the rows stay in the list               | P2       |        |       |

## Security

| ID        | Scenario                                 | Preconditions / test data | Steps                                                        | Expected result                                                      | Priority | Status | Notes |
| --------- | ---------------------------------------- | ------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------- | -------- | ------ | ----- |
| TC-SEC-01 | Admin tab is closed to normal users      | Normal account            | 1. Open the admin address directly                           | Redirected with "Access Restricted"; no admin data requests          | P1       |        |       |
| TC-SEC-02 | Demo cannot change data                  | Demo mode                 | 1. Open `/investments-tracking` and `/admin`                 | Both send you to Analytics                                           | P1       |        |       |
| TC-SEC-03 | Another user's holder id                 | Two accounts              | 1. Resend profit-and-loss with the other account's holder id | Backend refuses it or returns nothing of theirs                      | P1       |        |       |
| TC-SEC-04 | Sign-in expires while a form is open     | Expired token             | 1. Record a movement                                         | Token refreshes or you are asked to sign in; no duplicate is saved   | P2       |        |       |
| TC-SEC-05 | No personal data in console or addresses | —                         | 1. Use each new screen with the console open                 | No names, PAN or tokens in the console; no holder names in addresses | P2       |        |       |

## UI consistency, small screens, accessibility

| ID       | Scenario                 | Preconditions / test data | Steps                                                            | Expected result                                               | Priority | Status | Notes |
| -------- | ------------------------ | ------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------- | -------- | ------ | ----- |
| TC-UI-01 | Phone width (375 px)     | —                         | 1. Open each new screen                                          | Forms are one column; tables scroll sideways inside their box | P2       |        |       |
| TC-UI-02 | Keyboard only            | —                         | 1. Use the reset dialog and opening form with Tab, Enter and Esc | Focus stays in the dialog and is visible; Esc closes it       | P2       |        |       |
| TC-UI-03 | Labels and announcements | Screen reader             | 1. Go through the new fields and trigger an error                | Each field is named; errors are read out                      | P3       |        |       |
| TC-UI-04 | Look and feel            | —                         | 1. Compare new panels with their neighbours                      | Same colours, spacing, buttons and badges                     | P3       |        |       |

## Regression

| ID        | Scenario                        | Preconditions / test data | Steps                                                      | Expected result                                      | Priority | Status | Notes |
| --------- | ------------------------------- | ------------------------- | ---------------------------------------------------------- | ---------------------------------------------------- | -------- | ------ | ----- |
| TC-REG-01 | Zerodha and Fyers imports       | One file each             | 1. Import both                                             | Work as before, including Zerodha IPO dates          | P1       |        |       |
| TC-REG-02 | Admin charges                   | Admin account             | 1. Drift, publish, retire, AMC, user reconciliation        | Same behaviour as before the move                    | P1       |        |       |
| TC-REG-03 | Corporate actions               | Admin and normal accounts | 1. List 2. As admin: add, change priority, perform, delete | Same behaviour; admin buttons only for admins        | P1       |        |       |
| TC-REG-04 | Starting holdings upload        | Holdings statement        | 1. Set Starting Holdings 2. Upload                         | Works as before                                      | P2       |        |       |
| TC-REG-05 | Rest of Analytics               | —                         | 1. Charts, XIRR, holdings, reconcile, exports              | Work as before. Top movers are labelled as estimated | P2       |        |       |
| TC-REG-06 | Transactions and holdings lists | —                         | 1. Open both and filter                                    | Load as before                                       | P2       |        |       |

## Changelog

| Version | Date       | Change             |
| ------- | ---------- | ------------------ |
| 1.0     | 2026-12-24 | Created in Phase 5 |

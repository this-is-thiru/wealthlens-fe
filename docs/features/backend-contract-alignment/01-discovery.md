# Phase 1 — Discovery: Backend Contract Alignment

Source: backend `master` @ `b7f7f2de`, read only. Neither app was run; every contract below comes from reading source code.

## 1. The feature in plain language

WealthLens shows a person's trades, holdings, charges and income tax. The backend has changed, and some screens still use old names or miss new information. This feature brings them back in step.

| Who               | What changes for them                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| Person filing tax | The ITR screens accept their choices and show the real tax instead of ₹0                                    |
| Investor          | Mutual fund charge simulation works; Upstox IPO shares import; missing opening holdings can be filled in    |
| Investor          | Realised profit comes from the server; a full holding history is available; unknown costs are clearly shown |
| Administrator     | Can register bond maturity dates, REIT/InvIT units and 31 Jan 2018 values                                   |

**Rules that matter most**

- An amount the backend did not send must never be shown as ₹0.
- A cost or cash amount marked unknown or not recorded must say so.
- A broker reset permanently deletes data, so the holder's name must be typed first.

## 2. Endpoints

`me` needs a signed-in user. `admin` needs `SUPER_USER`. All paths start with `/api/v1`.

| #       | Method | Path                                                              | Purpose                            | Auth  | Frontend today                               |
| ------- | ------ | ----------------------------------------------------------------- | ---------------------------------- | ----- | -------------------------------------------- |
| S1, S2  | POST   | `/me/tax/drafts/{draftId}/compute`                                | Compute tax                        | me    | Sends refused codes, reads missing fields    |
| S1      | POST   | `/me/tax/drafts/{draftId}/itr-form`                               | Pick the ITR form                  | me    | Sends refused codes                          |
| S1      | POST   | `/me/tax/drafts/{draftId}/status`                                 | Mark a draft acted on              | me    | Sends refused codes                          |
| S2, S7  | POST   | `/me/tax/drafts/{draftId}/compare-regimes`                        | Compare regimes                    | me    | Reads missing fields; standings not modelled |
| S7      | POST   | `/me/tax/drafts/{draftId}/compare-elections`                      | Compare other choices              | me    | Shown as raw JSON                            |
| S3      | POST   | `/me/charges/simulate`                                            | Simulate charges                   | me    | Sends `date`; refused                        |
| S4      | POST   | `/me/portfolio/transactions/broker-imports`                       | Tradebook import                   | me    | IPO dates for Zerodha only                   |
| S5      | GET    | `/me/portfolio/profit-and-loss`                                   | Realised profit for a year         | me    | **No service or model**                      |
| S6      | GET    | `/me/portfolio/opening-suggestions`                               | Suggested opening holdings         | me    | Not used                                     |
| S6      | POST   | `/me/portfolio/movements`                                         | Record a movement or an opening    | me    | Opening fields missing                       |
| S7, S10 | GET    | `/me/tax/drafts/{draftId}/calendar`                               | Tax calendar                       | me    | `note` and `notIncluded` not modelled        |
| S10     | GET    | `/me/tax/drafts/{draftId}/forecast`, `/claims`                    | Forecast and claims                | me    | `notIncluded` not modelled                   |
| S8      | GET    | `/me/portfolio/holding-entries`, `/holding-entries/{id}`          | Holding history                    | me    | Not used                                     |
| S9      | GET    | `/me/portfolio/covered-periods`                                   | Covered periods and gaps           | me    | `blockingGaps` not modelled                  |
| S9      | POST   | `/me/portfolio/account-holders/{holderId}/brokers/{broker}/reset` | Delete one broker's data           | me    | Not used                                     |
| S11     | POST   | `/admin/portfolio/instrument-maturities`                          | Register bond maturities           | admin | Not used                                     |
| S11     | GET    | `/admin/portfolio/instrument-maturities`                          | List them (paged)                  | admin | Not used                                     |
| S11     | POST   | `/admin/portfolio/instrument-business-trusts`                     | Register REIT/InvIT units          | admin | Not used                                     |
| S11     | GET    | `/admin/portfolio/instrument-business-trusts`                     | List them (paged)                  | admin | Not used                                     |
| S11     | DELETE | `/admin/portfolio/instrument-business-trusts/{stockCode}`         | Remove one                         | admin | Not used                                     |
| S11     | POST   | `/admin/portfolio/instrument-valuations`                          | Register dated values              | admin | Not used                                     |
| S11     | POST   | `/admin/portfolio/instrument-valuations/seed`                     | Load the shipped 31 Jan 2018 table | admin | Not used                                     |
| S12     | GET    | `/me/privacy/erasure`                                             | Account erasure status             | me    | Not used                                     |

**Shared behaviour**

- **Errors:** RFC 9457 `ProblemDetail`. `400` for a broken rule, `401` signed out, `403` wrong role, `404` where noted.
- **Unknown request fields are refused:** `400 "Field 'x' is not one this request accepts"`.
- **Paging:** `page`, `size` (default 50, max 200) → `{ content[], page { size, number, totalElements, totalPages } }`.
- **Tax money:** `{ "amountInRupees": 12500 }`. Portfolio money is a plain number.

## 3. Contracts

### S1 — Regime and return-kind codes

| Regime code            | Meaning                              | Default |
| ---------------------- | ------------------------------------ | ------- |
| `NEW_TAX_REGIME`       | New tax regime, s.202(1)             | Yes     |
| `FIRST_SCHEDULE_RATES` | First Schedule rates, under s.202(4) | No      |

| Tax year | Codes every ITR form accepts                     | Due-date rule knows          |
| -------- | ------------------------------------------------ | ---------------------------- |
| 2025-26  | `S139_1`, `S139_4`, `S139_5`, `S142_1_I`, `S148` | `S139_1`, `S139_4`, `S139_5` |
| 2026-27  | `S263_1`, `S268_1_A`, `S280`                     | `S263_1`, `S263_4`, `S263_5` |

⚠️ **Late (`S263_4`) and revised (`S263_5`) returns for 2026-27 have a due-date rule, but no ITR form accepts them.** The form call refuses them, so the screen must not offer them for that year.

| Code               | Meaning         | When                                                       |
| ------------------ | --------------- | ---------------------------------------------------------- |
| `S139_1`, `S263_1` | Original return | By the due date                                            |
| `S139_4`           | Late return     | After the due date, up to 31 December                      |
| `S139_5`           | Revised return  | Up to 31 March; needs `/filing/revisedReturn` in the draft |

Due date: 31 July; 31 August with business income; 31 October with business income and `ACCOUNTS_AUDIT_REQUIRED`.

| Request              | Field        | Type   | Required | Rule                                  | Example          |
| -------------------- | ------------ | ------ | -------- | ------------------------------------- | ---------------- |
| `ItrFormRequest`     | `regime`     | string | Yes      | A code for that year                  | `NEW_TAX_REGIME` |
| `ItrFormRequest`     | `returnKind` | string | Yes      | A code the year's forms accept        | `S139_1`         |
| `DraftStatusRequest` | `status`     | enum   | Yes      | —                                     | `ACTED_ON`       |
| `DraftStatusRequest` | `regimeCode` | string | No       | Only with `ACTED_ON`; may be left out | `NEW_TAX_REGIME` |

| `400` message                                     | Cause                          |
| ------------------------------------------------- | ------------------------------ |
| `The tax year has no regime X`                    | Wrong code when computing      |
| `TY … offers no regime X; it offers …`            | Wrong code when acting         |
| `No form for {year} serves the return kind X; …`  | Kind not accepted for the year |
| `A regime is elected only when acting on a draft` | `regimeCode` on another status |

### S2 — Tax figures

| Field                              | Type   | Nullable | Meaning                                              |
| ---------------------------------- | ------ | -------- | ---------------------------------------------------- |
| `totalIncome`                      | Money  | No       | Total income                                         |
| `bill`                             | Money  | No       | Total tax                                            |
| `credits`                          | Money  | No       | Tax already paid or deducted                         |
| `finalAmount`                      | Money  | No       | After credits — **the headline** (Q1)                |
| `chapterEight`, `otherHeads`       | Money  | No       | Deductions and other heads                           |
| `advanceTax`                       | object | No       | `liable`, `amount`, `instalments[]`, `reliefPaidBy?` |
| `interestAndFees[]`                | list   | No       | `rule`, `kind`, `amount`                             |
| `interestOnRefund[]`               | list   | No       | Interest owed to the person                          |
| `notices[]`                        | list   | No       | `sequence`, `severity`, `message`, `relatedRules[]`  |
| `capitalGainsBuckets[]`, `trace[]` | list   | No       | Working                                              |

- `DraftComputationView` wraps this as `tax`, with `draftId`, `revision`, `capitalGainsIncluded`, `coarse?`, `band?`, `notIncluded[]`.
- Regime comparison rows are `{ regime, bill }`.
- **Not sent:** `grossTotalIncome`, `taxableIncome`, `totalTax`, `taxPayable`, `netTaxPayable`, and `note` on a regime row.

### S3 — Mutual fund lots in charge simulation

| `lots[]` field    | Type   | Required | Rule                                            | Example      |
| ----------------- | ------ | -------- | ----------------------------------------------- | ------------ |
| `quantity`        | number | Yes      | Above 0; lots must add up to the trade quantity | `100`        |
| `acquisitionDate` | date   | Yes      | Not after `transactionDate`                     | `2025-04-10` |
| `price`           | number | Yes      | 0 or more                                       | `52.4`       |
| `unitsAllotted`   | number | No       | —                                               | `100`        |
| `unitsSoldBefore` | number | No       | —                                               | `0`          |

The screen sends `date`, which is refused, and counts back from today instead of the trade date.

### S4 — Broker import

| Part                     | Required | Rule                                                                              |
| ------------------------ | -------- | --------------------------------------------------------------------------------- |
| `file`, `brokerName`     | Yes      | —                                                                                 |
| `accountHolderId`        | No       | Own holder when absent                                                            |
| `exchangeName`           | No       | Fyers only                                                                        |
| `ipoCreditDate`          | No       | Repeat as `CODE:yyyy-MM-dd`; case must match the file. Upstox uses the scrip code |
| `coversFrom`, `coversTo` | No       | Both or neither; from ≤ to; no row outside. With both, an empty file is allowed   |

- An Upstox IPO row is a Buy with an empty trade number and trade time.
- Missing date: `Row N, "X": no IPO credit date for the file's date D; send ipoCreditDate=X:yyyy-MM-dd`.
- Also `400` for a code with no IPO row, or two different dates for one code.

### S5 — Profit and loss

| Query             | Required | Rule                                                 |
| ----------------- | -------- | ---------------------------------------------------- |
| `financialYear`   | Yes      | Exactly `2025-2026`; `2025-26` is refused with `400` |
| `accountHolderId` | No       | Own holder when absent; there is no "all holders"    |

| Response field                           | Type       | Nullable | Notes                                                  |
| ---------------------------------------- | ---------- | -------- | ------------------------------------------------------ |
| `accountHolder`, `financialYear`         | string     | —        | —                                                      |
| `realisedProfits.gainsByAssetAndSegment` | nested map | No       | Asset type → segment → report                          |
| `realisedProfits.yearlyChargeSummary`    | object     | **Yes**  | Null means "not priced", which is different from zero  |
| `unrealisedProfit`                       | number     | No       | —                                                      |
| `heldTrades`                             | number     | No       | Trades waiting, so not counted                         |
| `costEvidence[]`                         | enum list  | No       | `COMPLETE`, `STATED_OPENING`, `UNKNOWN_COST`           |
| `unknownCostSales[]`                     | list       | No       | `id`, `stockCode`, `sellDate`, `quantity`, `saleValue` |

- Each report has `purchaseAmount`, `sellAmount`, `profit`, `brokerage`, `miscCharges`, `monthlyReport`, `costEvidence[]`, `unknownCostSales[]`.
- `profit` is **net profit, after charges**. Do not subtract the charges again.
- It answers for whole financial years only. A custom date range has no server figure (see decision D1).

### S6 — Openings and gifts

**Suggestion:** `{ stockCode, brokerName, accountHolderId, openOn, atLeast?, reason?, pendingTradeIds[] }`

- `openOn` is the day before the first known record. `atLeast` is the smallest quantity that lets the waiting sales through.
- `atLeast` is empty when a corporate action falls between. `reason` then says to enter the opening yourself.
- Nothing is saved until the person confirms through `POST /movements`.

| New movement field         | Type | Needed when                                        | Values                                                                                                                                |
| -------------------------- | ---- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `acquisitionDate`          | date | Opening                                            | On or before `movementDate`                                                                                                           |
| `acquisitionDateBound`     | enum | Opening                                            | `EXACT`, `ON_OR_BEFORE`                                                                                                               |
| `acquisitionMode`          | enum | Opening                                            | `PURCHASE`, `CORPORATE_ACTION`, `GIFT`, `WILL`, `INHERITANCE`, `PARTITION`, `LIQUIDATION`, `DISSOLUTION`, `IPO`, `ESOP`, `UNRECORDED` |
| `openingSource`            | enum | Optional, opening only                             | `HAND`, `HOLDINGS_STATEMENT`                                                                                                          |
| `costUnknown`              | bool | Opening without a cost                             | Not together with a cost                                                                                                              |
| `previousOwnerAcquisition` | enum | Optional; gift or family credit, or gifted opening | `ON_EXCHANGE`, `ALLOTMENT`, `PREFERENTIAL_ISSUE`, `OFF_MARKET`, `WHILE_DELISTED`, `UNSTATED`                                          |

Rules, all `400` when broken:

| Case                                 | Rule                                                           |
| ------------------------------------ | -------------------------------------------------------------- |
| Opening                              | A cost, or `costUnknown`; no `counterpartyHolderId`            |
| Other reasons                        | None of the opening fields (`Only OPENING_POSITION accepts …`) |
| Equity, mutual fund, bond, gold bond | ISIN needed                                                    |
| Gift credit                          | Previous owner's date and cost                                 |
| Gift debit                           | `counterpartyHolderId`, a broker, and enough delivery holdings |
| ESOP                                 | Unit cost, and an allotment date on or before the credit date  |
| IPO                                  | A cost                                                         |

The response repeats these fields, except `costUnknown`, and adds `warnings[]`. The screen ignores the warnings today.

### S7 — Standings and calendar notes

| `standings[]` value | Meaning                                   | `says`   |
| ------------------- | ----------------------------------------- | -------- |
| `OPEN`              | Can be chosen                             | Optional |
| `CONTINUING`        | An earlier choice still applies           | Yes      |
| `BY_WITHDRAWAL`     | Choosing it withdraws an earlier choice   | Yes      |
| `BARRED`            | Cannot be chosen; `says` gives the reason | Yes      |

- Both the regime and election comparisons send `standings[]`, `coarse` and `says?`.
- Election rows are `{ election: REGIME | HOUSES | SET_OFF_ORDER, chosen, mode, priced[{ choice, bill }] }`. They are shown as raw JSON today.
- Calendar entries add `note?`, `furnishedOn?` and `costOfMissing`.

### S8 — Holding history

Paged, newest first. `GET /{id}` answers `404` when absent.

| Field                                                                                                       | `TRADE` | `MOVEMENT` | `TRANSFER` |
| ----------------------------------------------------------------------------------------------------------- | ------- | ---------- | ---------- |
| `id`, `date`, `stockCode`, `stockName`, `assetType`, `accountHolderId`, `quantity`, `charges`, `cashRecord` | Yes     | Yes        | Yes        |
| `brokerName`, `direction`                                                                                   | Yes     | Yes        | Null       |
| `fromBroker`, `toBroker`                                                                                    | Null    | Null       | Yes        |
| `price`                                                                                                     | Yes     | If stated  | Null       |
| `reasonCode`                                                                                                | Null    | Yes        | Null       |
| `tradeNature`, `corporateActionType`                                                                        | If any  | Null       | Null       |

- `cashRecord`: `RECORDED` (use `cashFlowRupees`), `NONE` (no cash moved), `NOT_RECORDED` (**never show as ₹0**).
- `id` is unique only within a `kind`, so use both as the row key.

### S9 — Holdings, coverage and reset

| Where            | New field             | Shape                                                                                    |
| ---------------- | --------------------- | ---------------------------------------------------------------------------------------- |
| Holding          | `lotEvidence[]`       | `buyDate`, `costEvidence`, `acquisitionDateBound`, `quantity`                            |
| Holding          | `acquisitions[]`      | `kind`, `id`; links to holding history                                                   |
| Overview summary | `movementCredits`     | number                                                                                   |
| Overview summary | `unknownCostStocks[]` | Stocks whose cost is unknown                                                             |
| Covered periods  | `blockingGaps[]`      | `coversFrom`, `coversTo`, `heldSales[{ pendingTradeId, stockCode, saleDate, quantity }]` |

**Reset** — body `{ confirmHolderName }`, which must match exactly, including case.

- Answers with the count of each kind of record removed, and `recomputedFinancialYears[]`.
- `400` when the name does not match, or when a custody transfer refers to that broker.

### S10 — What was left out

`notIncluded[]` is sent on the forecast, calendar, claims, claim check and computation. The forecast also adds `net`, `settlement` (`PAYABLE_NOW`, `REFUND_AFTER_FILING`, `NIL`), `payableBy?`, `drivers[]`, `byEmployment`, `otherCredits`, `rounding` and `interestOnRefund`.

### S11 — Admin registers

| Register   | Request item                                                                                                                    | Answer                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Maturities | `{ stockCode, maturesOn }` in `maturities[]`                                                                                    | `{ created[], skipped[] }`                          |
| Trusts     | `{ stockCode, kind: REIT \| INVIT }` in `trusts[]`                                                                              | `{ created[], skipped[] }`                          |
| Valuations | `{ stockCode, valuedOn, basis: QUOTED_HIGH \| NAV \| NOT_LISTED, valuePerUnitRupees?, exchange?, quotedOn? }` in `valuations[]` | `{ created[], skipped[] }`                          |
| Seed       | No body                                                                                                                         | `{ created, skipped, handEntered[], unregistered }` |

- Each list is all or nothing. A code listed twice, or one that disagrees with what is on file, refuses the whole list with `400`.
- `valuePerUnitRupees` is needed for `QUOTED_HIGH` and `NAV`, and must be left out for `NOT_LISTED`. `quotedOn` cannot be after `valuedOn`.
- Trusts can be removed. Maturities and valuations cannot, so a mistake cannot be undone from the screen.
- Valuations have no list endpoint.

### S12 — Type drift

| Type                   | Correction                                                |
| ---------------------- | --------------------------------------------------------- |
| `EntityStatus`         | `ACTIVE`, `INACTIVE`, `SUPERSEDED` (not `ARCHIVED`)       |
| `HoldingRebuildStatus` | Add `REFUSED_MOVED_LOTS`, in both copies                  |
| `TransactionStatus`    | Add `FAILED`                                              |
| `ChargeSlab`           | `fromValue`, `toValue`, `rate`, `flatAmount`              |
| `ChargeRule`           | Add `freeUnitsPercent`                                    |
| `StockCodeFold`        | Add `maturities`, `securityMovements`, `custodyTransfers` |
| Erasure status         | `{ email, requestedAt, erasedFrom, erasedAt?, contact }`  |

## 4. How the data connects

```mermaid
flowchart LR
  Import[Broker import] --> Trades
  Import -->|sale exceeds holding| Pending[Waiting sales]
  Pending --> Suggestion[Opening suggestion]
  Suggestion -->|person confirms| Opening[OPENING_POSITION movement]
  Opening --> Lots[Held lots]
  Trades --> Lots
  Lots --> PnL[Profit and loss]
  Trades --> History[Holding history]
  Opening --> History
```

A gap in the imported periods can block a sale. Those sales appear in `blockingGaps`, not as suggestions: the fix is to import the missing period.

## 5. What the UI can use

| Area     | Ready to use                                            | Not available                                            |
| -------- | ------------------------------------------------------- | -------------------------------------------------------- |
| ITR      | Full tax figures, instalments, notices, standings       | A list of regimes and return kinds for a year            |
| P&L      | Realised profit per year, asset type, segment and month | Custom date ranges, "all holders", short/long-term split |
| Openings | Date and smallest quantity to prefill                   | A quantity when a corporate action falls between         |
| Admin    | Lists for maturities and trusts                         | A list of valuations; removing maturities or valuations  |

## 6. Gaps, risks and questions

| #   | Question or risk                                                                                                                                                         | For         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| Q6  | ❓ No endpoint lists a year's regimes and return kinds. Until one exists, they are fixed per tax year in the frontend                                                    | Backend dev |
| Q7  | ❓ Can CORS expose `X-Held-Trades`? Until then the holdings held count reads 0 across origins                                                                            | Backend dev |
| Q8  | ❓ 2026-27: is it intended that no form accepts `S263_4` or `S263_5`, although the due-date rule has both?                                                               | Backend dev |
| D1  | Custom date ranges in analytics have no server profit figure. Recommended: show realised profit for all time or a financial year, and "not available" for a custom range | Thiru       |
| D2  | `S142_1_I`, `S148`, `S268_1_A` and `S280` are for replies to tax notices. Recommended: leave them out and offer only the everyday kinds                                  | Thiru       |
| A1  | ⚠️ `isProfit` probably arrives as `profit` in JSON. It is not needed, so it will not be used                                                                             | —           |
| R1  | Regime and return-kind codes fixed in the frontend need an update for each new tax year                                                                                  | —           |

## Changelog

| Version | Date       | Change        |
| ------- | ---------- | ------------- |
| 1.0     | 2026-12-24 | First version |

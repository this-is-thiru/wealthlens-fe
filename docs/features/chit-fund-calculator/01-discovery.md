# Phase 1 — Discovery: Chit Fund Calculator (`chit-fund-calculator`)

- **Track:** Feature · **Backend source (read-only):** `origin/master` of `/Users/pthirumalayadav/IdeaProjects/wealthlens` (PR #125, commit `d109343b`; the local checkout is on another branch and does not contain it)
- **Files read:** `finance/chit/{ChitMonthlyRequest,ChitMonthlyResponse,ChitMonthlyCalculator,ChitXirr}.java`, `shared/util/money/RupeeAmount.java`, `FinancesController.java`, `ChitMonthlyIntegrationTest.java`, `docs/chit-fund-build/{MVP,README,REVIEW}.md`
- **Backend status:** MVP. Backend notes say "full CI tiers remain pending".

---

## 1. The feature in plain language

A **chit fund** is a monthly savings/borrowing group. A subscriber pays a fixed instalment every month. In one month they "win" the pot (the **prize**) and receive cash. If they win early, the cash received is less than the face value, because of an auction discount.

The calculator takes one **full ticket** of a **monthly INR chit** and projects:
- every instalment: date, amount due, any credit or offset, cash actually paid;
- when and how much is received (the payout, plus an optional later "deferred" payment);
- totals: cash paid, cash received, net gain or cost, and cash still payable after the payout;
- the **prize gap**: face value (gross) against the payout, and how much of the difference the user has explained (auction discount, deferred cash, offset). Anything left is "unexplained";
- the **XNPV** (present value) at a benchmark rate the user supplies, and the **XIRR** (effective annual rate) when it can be verified.

**Business rules**
- Length is an instalment count, or years + months. If both are given they must agree. Max 1,200 instalments.
- Dates are monthly from the first date. A missing day falls back to the month's last day (31 Jan gives 28/29 Feb, then 31 Mar).
- Overrides replace the planned amount for specific instalments. Zero is allowed. One override per instalment.
- Payout needs **exactly one** of a month number or an explicit date.
- Payout plus auction discount plus deferred plus offsets must not exceed the gross amount.
- A deferred receipt must be dated after the payout date.
- An offset cannot cover an instalment due before the payout. It is limited to one per instalment and cannot exceed what is still due.
- A subscriber credit (single, one month) cannot exceed that month's planned amount. It is a benefit against subscriptions only and never part of the prize reconciliation.
- Amounts are exact to paise: more than two decimals is **refused**, not rounded. Maximum ₹99,99,99,99,999.99.
- If part of the gap is unexplained, the result is **conditional**: a warning is returned and XIRR is withheld (`INCOMPLETE_SETTLEMENT`).

**Who:** anyone. The route is `@PublicApi` (no login), stateless, nothing stored.

**Typical scenarios:** a 20-month ₹10 lakh chit at ₹50,000/month won in month 10 for ₹9 lakh, with a ₹1 lakh auction discount. Or a later win with a deferred tranche. Or a win with part of the prize offsetting later instalments.

---

## 2. Endpoints

| Method | Path | Purpose | Auth/roles | Notes |
|---|---|---|---|---|
| `POST` | `/api/v1/public/finances/chits/monthly` | Monthly chit projection | `@PublicApi`, none | Stateless compute; zero writes. The full path comes from the backend integration test (`ROUTE`). The controller itself declares `/chits/monthly` under the existing finances prefix, which matches the existing `/api/v1/public/finances/calculate`. |

This is the only chit endpoint. No list, save or retrieve endpoints exist.

---

## 3. Contract

### 3.1 Request — `ChitMonthlyRequest`
| Field | Type | Required | Validation | Example |
|---|---|---|---|---|
| `grossAmount` | number (BigDecimal) | ✅ | `>= 0.01`, ≤ 2 decimals | `1000000` |
| `instalmentCount` | integer | one of count / duration | `>= 1`, `<= 1200` | `20` |
| `durationYears` | integer | optional | `>= 0` | `1` |
| `durationMonths` | integer | optional | `>= 0` | `8` |
| `firstInstalmentDate` | `YYYY-MM-DD` | ✅ | valid date | `"2026-01-01"` |
| `defaultMonthlyAmount` | number | ✅ | `>= 0.01` | `50000` |
| `overrides[]` | `{ instalmentNumber:int ≥1, amount:number ≥0.00 }` | optional | number in `1..count`, no duplicates | `[{"instalmentNumber":3,"amount":0}]` |
| `payout.amount` | number | ✅ | `>= 0.01` | `900000` |
| `payout.monthNumber` | integer `>=1` | exactly one of the two | in `1..count` | `10` |
| `payout.date` | `YYYY-MM-DD` | exactly one of the two | | |
| `difference` | object | optional | | |
| `difference.auctionDiscount` | number `>= 0.00` | optional | | `100000` |
| `difference.deferred` | `{ amount ≥0.01, date }` (both required) | optional | date after the payout date | |
| `difference.offsets[]` | `{ month:int ≥1, amount ≥0.01 }` | optional | one per month; month not before the payout; ≤ still-due | |
| `difference.subscriberCredit` | `{ month:int ≥1, amount ≥0.01 }` | optional | ≤ planned amount of that month | |
| `benchmark` | number | optional | **decimal fraction** (`0.08` = 8%); must be `> -1` | `0.08` |
| `valuationDate` | `YYYY-MM-DD` | optional | defaults to `firstInstalmentDate` | |
| `mirrAssumptions` | `{ fundingRate, reinvestmentRate }` | optional | both required when object is sent; decimal fractions `> -1` (`0.08` = 8%) | `{"fundingRate":0.08,"reinvestmentRate":0.12}` |

### 3.2 Response — `ChitMonthlyResponse` (money = JSON number, 2 decimals)
| Field | Type | Nullable | Notes |
|---|---|---|---|
| `payoutDate` | date | no | |
| `schedule[]` | `Row` | no | `instalmentNumber:int`, `dueDate`, `plannedAmount`, `credit`, `offset`, `cashOutflow`, `payout` (0 if no receipt that day) |
| `receipts[]` | `{ date, amount }` | no | primary payout first, then the deferred one if any |
| `totals` | `{ totalCashPaid, totalCashReceived, nominalNet, remainingAfterPayout }` | no | `nominalNet = received − paid` |
| `prizeGap` | `{ grossBasis, primaryReceipt, auctionDiscount, deferred, offset, unexplained }` | no | |
| `valuationDate` | date | no | |
| `xnpv` | number | ⚠️ see Q3 | An `Optional`: empty unless `xnpvStatus = AVAILABLE` |
| `xnpvStatus` | enum | no | `AVAILABLE` · `NOT_REQUESTED` · `OUTSIDE_NUMERICAL_RANGE` |
| `xirr` | `{ status, annualRate, reason, interpretation }` | no | `annualRate` and `interpretation` (`INVESTMENT_RETURN` \| `FINANCING_COST`, omitted when absent) only for `UNIQUE_RATE`; `reason` otherwise |
| `xirr.status` | string (**not** a typed enum on the backend) | no | `UNIQUE_RATE` · `MIXED_SIGN_CHANGES` · `NO_FINITE_RATE` · `INSUFFICIENT_DATA` · `INCOMPLETE_SETTLEMENT` · `RATE_NOT_VERIFIED` |
| `warnings[]` | string | no | Non-empty means conditional |
| `conditional` | boolean | no | `true` when `prizeGap.unexplained ≠ 0` |
| `mirr` | `{ status, fundingRate, reinvestmentRate, annualRate?, startDate?, endDate? }` | omitted when `mirrAssumptions` not sent | `status` enum: `AVAILABLE` · `INSUFFICIENT_DATA` · `INCOMPLETE_SETTLEMENT` · `OUTSIDE_NUMERICAL_RANGE`; `annualRate` is decimal fraction |

**Example (backend integration test)**: 20 instalments, ₹50,000, payout ₹9,00,000 in month 10, auction discount ₹1,00,000, benchmark 0.08. Result: `totalCashPaid 1000000.00`, `totalCashReceived 900000.00`, `nominalNet -100000.00`, `remainingAfterPayout 500000.00`, `unexplained 0.00`, `receipts[0].date 2026-10-01`, `xnpv -92047.99`, `xirr.status MIXED_SIGN_CHANGES`. Without `difference`: `unexplained 100000.00`, `conditional true`, `xirr.status INCOMPLETE_SETTLEMENT`, one warning.

### 3.3 Errors
| Status | Source | Meaning |
|---|---|---|
| 400 | Bean validation (`@NotNull`, `@Min`, `@DecimalMin`) | Field-level validation failure |
| 400 | `IllegalArgumentException` from the calculator (assumed mapped to 400) | Business rule messages, e.g. "The instalment count 20 does not agree with the duration …", "The payout needs exactly one of a month number or an explicit date", "The payout and its components (…) exceed the prize basis …", "The benchmark must be above -100%", "An amount is exact to paise …" |
| 400 | Unreadable body | Existing handler names the field and the accepted type |

The integration test confirms that a benchmark of `-1` returns 400. The exact error body is the project's existing RFC 9457 shape (see `finances-helper-alignment`); not re-verified for this route (Q1).

### 3.4 Pagination, sorting, filters
None. One POST returns the whole schedule (up to 1,200 rows).

---

## 4. Relationships and flow

```mermaid
flowchart LR
  IN[Inputs: gross, length, dates, monthly amount, overrides] --> SCH[Schedule + planned amounts]
  PAY[Payout: amount + month or date] --> REC[Receipts]
  DIFF[Difference: discount, deferred, offsets, credit] --> GAP[Prize gap]
  SCH --> TOT[Totals]
  REC --> TOT
  GAP -->|unexplained != 0| COND[conditional=true, warning, XIRR withheld]
  GAP -->|unexplained = 0| XIRR[XIRR solve]
  BM[benchmark + valuationDate] --> XNPV[XNPV]
```

No status transitions or persistence.

---

## 5. What the UI can use

| UI need | Source |
|---|---|
| Existing public calculators page | `src/app/features/finances` (`/calculators` route, `FinancesService`, `calculators.component`) already holds the Loan/EMI and Step-Up SIP calculators; the chit calculator can be a new tab or page here |
| Form | All request fields above; the benchmark input should be shown as a % and sent as `% / 100` (same pattern as `stepUpRate` in the SIP calculator) |
| Result | Schedule table, totals cards, prize-gap breakdown, XNPV, XIRR status, warnings banner |
| Display-ready fields | `xirr.reason` and `warnings[]` are backend-written text; show them as-is |
| Demo mode | Public stateless compute; same precedent as the existing calculators (Q2 of the earlier feature was resolved to allow it). To be confirmed in planning. |

---

## 6. Gaps and risks (questions)

**For the backend developer**
1. ❓ **Error mapping:** is `IllegalArgumentException` from the calculator mapped to 400 RFC 9457 `ProblemDetail`, and which field carries the message (`detail`)? Can business errors carry a field pointer, or must the UI show them as a form-level error?
2. ❓ **Absent-value shape:** does the API omit `xnpv` and `xirr.annualRate`/`reason` when empty, or return `null`? `Optional` is used; the Jackson module config was not checked. The UI will treat both as absent.
3. ❓ **`xirr.status` is a free string.** Is the set of six values stable? The UI will map unknown values to a generic message.
4. ❓ `ChitMonthlyRequest` has no `@Max` on `instalmentCount` or `durationYears`, but the calculator rejects more than 1,200 months. The UI will pre-validate `≤ 1200`.
5. ❓ `xirr.annualRate` is a double (e.g. `0.2861…`), not rounded. The UI will format it to 2 decimals as a percentage.
6. ⚠️ MVP is not CI-complete on the backend, so contract changes are possible.

**For Thiru**
- ❓ **Q1 Placement:** add a **third tab "Chit Fund"** in the existing `/calculators` page (recommended), or a separate route `/calculators/chit`?
- ❓ **Q2 Scope of the form:** include **all** optional sections (overrides, deferred, offsets, subscriber credit), or ship the MVP subset first (count/duration, default amount, payout, auction discount, benchmark)? Recommended: all of them, as collapsible optional sections, because the backend supports them.
- ❓ **Q3 Money display:** Indian grouping (₹10,00,000.00) via the app's existing currency pipe?

**Risks**
- Large schedules (up to 1,200 rows) need a scrollable/virtualised table.
- Amounts must be sent as exact numbers with at most 2 decimals; avoid floating-point drift (round to 2 decimals and block more).
- Money is JSON numbers (not strings), so large values lose no precision in the supported range (≤ ~1e11).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initial discovery from backend `origin/master` (PR #125) |
| 1.1 | 2026-12-14 | Added `W-563` local BE changes: `mirrAssumptions`/`mirr` (`ChitMirr`) and `xirr.interpretation` (`INVESTMENT_RETURN` \| `FINANCING_COST`) |

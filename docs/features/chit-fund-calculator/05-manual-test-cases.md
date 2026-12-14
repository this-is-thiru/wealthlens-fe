# Manual Test Cases — Chit Fund Calculator

**Environment:** local (`npm start`) against a backend that includes chit PR #125 · **Build/commit:** `feature/chit-fund-calculator` (uncommitted at Phase 5) · **Tested by:** Thiru · **Date:** ____
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · (blank = not run)
**Route:** `/calculators` → tab **Chit Fund Calculator**. **Endpoint:** `POST /api/v1/public/finances/chits/monthly`.

**Reference data "BASE":** gross `1000000`, instalments `20`, first date `2026-01-01`, monthly `50000`, payout `900000`, month `10`.
- **BASE-A** = BASE plus auction discount `100000`, benchmark `8` %, valuation date `2026-01-01`. Expected, from the backend integration test: paid 1,000,000.00 · received 900,000.00 · net −100,000.00 · still payable 500,000.00 · payout date 01 Oct 2026 · unexplained 0.00 · XNPV −92,047.99 · XIRR status `MIXED_SIGN_CHANGES` · not conditional.
- **BASE-B** = BASE with no difference section. Expected: unexplained 100,000.00 · conditional · XIRR `INCOMPLETE_SETTLEMENT` · exactly 1 warning.

## Summary
| Priority | Cases | Pass | Fail |
|---|---|---|---|
| P1 | 36 | | |
| P2 | 31 | | |
| P3 | 14 | | |

**Test these first (highest risk):**
1. TC-FN-01 / TC-FN-02: the reference numbers match the backend.
2. TC-API-01 to TC-API-04: payload shape (single length mode, single payout timing, omitted empty sections, benchmark as a fraction).
3. TC-ERR-01 to TC-ERR-04: server 400 text shown, and no crash on null or absent `xnpv` / `annualRate` (backend questions still open).
4. TC-REG-01 to TC-REG-03: the two existing calculators still work after the host component change.
5. TC-FN-12: a 1,200-instalment chit (table performance).

## Functional — journeys
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-01 | Reference calculation with an explained gap | BASE-A | 1. Open the tab. 2. Enter BASE-A (expand "Explain the difference" and "Benchmark"). 3. Click Calculate. | Results equal the BASE-A values above. Badge "Computed". No warnings. Schedule has 20 rows; row 10 is highlighted with payout 900,000.00 | P1 | | |
| TC-FN-02 | Unexplained gap is conditional | BASE-B | 1. Enter BASE-B. 2. Calculate. | Badge "Conditional projection". One warning alert. Unexplained 100,000.00 with a "Needs explanation" badge. XIRR row labelled "Withheld until the prize gap is explained" with the backend reason. XNPV row says to enter a benchmark | P1 | | |
| TC-FN-03 | Explain the gap and recalculate | After TC-FN-02 | 1. Open "Explain the difference". 2. Enter auction discount 100000. 3. Calculate. | Warning and conditional badge disappear. Unexplained 0.00. XIRR shows `MIXED_SIGN_CHANGES` label ("More than one possible rate") | P1 | | |
| TC-FN-04 | Years + months length | BASE with length "Years + months" = 1 y 8 m | Calculate | Same as BASE (20 rows) | P1 | | |
| TC-FN-05 | Payout by date | BASE with payout "Specific date" `2026-10-01` | Calculate | Same totals as BASE; payout date 01 Oct 2026; payout appears on row 10 | P2 | | |
| TC-FN-06 | Payout on an off-cycle date | BASE with payout date `2026-10-15` | Calculate | Payout date 15 Oct 2026; receipt listed; no schedule row has a payout (none falls on a due date) | P2 | | |
| TC-FN-07 | Monthly override with zero | BASE-A plus override instalment 3 = 0 | Calculate | Row 3 planned 0.00, cash paid 0.00; total paid 950,000.00 | P2 | | |
| TC-FN-08 | Deferred cash | BASE with discount 50000, deferred 50000 dated `2027-01-01` | Calculate | Receipts has two rows (01 Oct 2026 900,000.00 and 01 Jan 2027 50,000.00). Total received 950,000.00. Unexplained 0.00 | P2 | | |
| TC-FN-09 | Subscription offset | BASE with discount 50000, offset month 12 amount 50000 | Calculate | Row 12 offset 50,000.00, cash paid 0.00. Prize gap "Subscription offsets" 50,000.00. Unexplained 0.00 | P2 | | |
| TC-FN-10 | Subscriber credit | BASE-A plus credit month 11 amount 2500 | Calculate | Row 11 credit 2,500.00, cash paid 47,500.00. Credit does not change the prize gap | P2 | | |
| TC-FN-11 | Month-end dates | First date `2026-01-31`, 4 instalments, monthly 1000, payout 3000 month 2 | Calculate | Due dates are 31 Jan, 28 Feb, 31 Mar, 30 Apr 2026 | P2 | | |
| TC-FN-12 | Maximum length | BASE with 1200 instalments, monthly 100, gross 1000000, payout 500000 month 600 | Calculate | The page stays responsive. The table scrolls inside its card with a sticky header. 1,200 rows. No console errors | P2 | | |
| TC-FN-13 | Zero benchmark | BASE-A with benchmark 0 | Calculate | XNPV equals the net gain/(cost) (−100,000.00) | P3 | | |
| TC-FN-14 | Reset | After any result | 1. Click Reset. | Form returns to defaults (gross 1,000,000; 20; 50,000; month 10; payout empty), optional rows removed, result cleared, empty state shown, error cleared | P2 | | |
| TC-FN-15 | State survives tab switch | A result is shown | 1. Switch to the Loan / EMI tab. 2. Switch back. | The form values and the result are unchanged | P2 | | |
| TC-FN-16 | Unique rate — Financing cost vs Investment return | BASE-A with payout month `1` (early win) and then payout month `20` (late win) | Calculate each | Month 1: XIRR `UNIQUE_RATE` with warning badge **Financing cost** and caption "Effective annual borrowing cost (XIRR)". Month 20: success badge **Investment return** and caption "Effective annual investment return (XIRR)" | P1 | | |
| TC-FN-17 | Dated MIRR on mid-tenure chit | Gross `300`, 3 instalments, first date `2027-01-01`, monthly `100`, payout `250` month `2`, discount `50`, benchmark `8`, MIRR funding `8`, reinvestment `12` | Calculate | XIRR shows `MIXED_SIGN_CHANGES`; **Dated MIRR** row shows `-81.50%`, caption `01 Jan 2027 – 01 Mar 2027`, funding `8% · Reinvestment 12%` | P1 | | |
| TC-FN-18 | Dated MIRR withheld when gap unexplained | TC-FN-17 without auction discount | Calculate | Dated MIRR row shows `Withheld until the prize gap is explained.` | P2 | | |

## API integration and data (Network tab)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-API-01 | Request URL and method | BASE-A | Calculate; inspect the request | `POST {baseUrl}/api/v1/public/finances/chits/monthly`, `Content-Type: application/json`, status 200 | P1 | | |
| TC-API-02 | Payload, count mode | BASE-A | Inspect the body | Contains `instalmentCount: 20`; has **no** `durationYears` or `durationMonths`. `payout` has `monthNumber: 10` and no `date`. Amounts are numbers, not strings. `benchmark: 0.08`, `valuationDate: "2026-01-01"` | P1 | | |
| TC-API-03 | Payload, duration and date mode | Years+months 1/8 and payout by date | Inspect the body | Has `durationYears: 1`, `durationMonths: 8` and no `instalmentCount`. `payout.date` set, no `monthNumber` | P1 | | |
| TC-API-04 | Empty optional sections omitted | BASE only (no optional sections filled) | Inspect the body | No `overrides`, `difference`, `benchmark`, `valuationDate`, or `mirrAssumptions` keys; response omits `mirr` | P1 | | |
| TC-API-11 | MIRR payload conversion | Funding `8`, reinvestment `12` | Inspect the body | `mirrAssumptions: { fundingRate: 0.08, reinvestmentRate: 0.12 }` | P1 | | |
| TC-API-05 | Valuation date without benchmark | BASE with a valuation date but no benchmark | Inspect the body | `valuationDate` is **not** sent | P3 | | |
| TC-API-06 | Blank rows ignored | Add an empty override row and an empty offset row | Calculate | Request has no `overrides` or `difference.offsets`; no error | P2 | | |
| TC-API-07 | Negative benchmark | Benchmark `-5` | Inspect the body | `benchmark: -0.05` (not clamped to 0). Server answers 200 | P2 | | |
| TC-API-08 | Response mapping | BASE-A | Compare the screen with the response JSON | Every shown number matches its JSON field (`totals.*`, `prizeGap.*`, `receipts[]`, `schedule[]`, `xnpv`, `valuationDate`) | P1 | | |
| TC-API-09 | No auth header needed | Signed out | Calculate | Works without login, no redirect to sign-in | P2 | | |
| TC-API-10 | Demo mode | Demo session | Calculate | Works (stateless public endpoint); no other write calls fired | P3 | | |

## Backend–UI compatibility
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-CMP-01 | Omitted vs null `xnpv` | BASE-B (no benchmark) | Check the response: is `xnpv` absent or `null`? | UI shows the hint "Enter a benchmark rate…" either way, with no error. **Record which shape the backend returns** (answers open backend question 2) | P1 | | |
| TC-CMP-02 | Omitted vs null `annualRate` / `reason` | Any non-unique XIRR | Check the response | UI shows the status label and the reason with no error | P1 | | |
| TC-CMP-03 | Unknown `xirr.status` | In DevTools, override the response with `status: "FOO"` | Calculate | Label "Rate not available" plus `reason`; no crash | P3 | | |
| TC-CMP-04 | Backend business-error shape | Trigger TC-ERR-03 | Inspect the 400 body | Record whether the body is RFC 9457 with `detail` (answers open backend question 1) | P1 | | |
| TC-CMP-05 | Backend deployed with chit endpoint | Backend without PR #125 | Calculate | 404 handled by the generic error message; no crash | P3 | | |

## Validation (client side, no request sent)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-VAL-01 | Missing first date | BASE with an empty first date | Calculate | Alert "Enter a valid first instalment date."; no request in the Network tab | P1 | | |
| TC-VAL-02 | Missing payout amount | BASE with an empty payout amount | Calculate | Alert about the payout amount; no request | P1 | | |
| TC-VAL-03 | More than two decimals | Gross `1000.005` | Calculate | Alert naming "at most two decimals"; no request | P1 | | |
| TC-VAL-04 | Gross zero / negative | Gross `0`, then `-5` | Calculate | Alert; no request | P2 | | |
| TC-VAL-05 | Instalments out of range | `0`, `1201`, `2.5` | Calculate each | Alert "whole number from 1 to 1200"; no request | P1 | | |
| TC-VAL-06 | Duration out of range | Years 0, months 0; then years 101, months 0 | Calculate each | Alert "between 1 and 1200 months" | P2 | | |
| TC-VAL-07 | Payout month out of range | Month `0`, `21` (for 20 instalments) | Calculate each | Alert "whole number from 1 to 20" | P1 | | |
| TC-VAL-08 | Payout plus components exceed gross | Payout 900000, discount 200000 | Calculate | Alert "cannot exceed the gross chit amount"; no request | P1 | | |
| TC-VAL-09 | Duplicate override / offset | Two overrides with instalment 3 | Calculate | Alert "entered twice"; no request | P2 | | |
| TC-VAL-10 | Override / offset number out of range | Override instalment 25 (for 20) | Calculate | Alert "whole number from 1 to 20" | P2 | | |
| TC-VAL-11 | Partial deferred cash | Deferred amount without a date | Calculate | Alert asking for the deferred date | P2 | | |
| TC-VAL-12 | Deferred not after payout | Deferred date `2026-10-01` for a month-10 payout | Calculate | Alert "must be dated after the payout"; no request | P1 | | |
| TC-VAL-13 | Partial credit | Credit month without an amount | Calculate | Alert about the credit amount | P3 | | |
| TC-VAL-14 | Benchmark at or below −100 | Benchmark `-100` | Calculate | Alert "above -100%"; no request | P2 | | |
| TC-VAL-16 | Partial MIRR assumptions | Funding `8`, reinvestment blank (and vice versa) | Calculate | Alert asking for both MIRR rates or neither; no request | P1 | | |
| TC-VAL-17 | MIRR rate at or below −100 | Funding `-100`, reinvestment `8` | Calculate | Alert "MIRR funding rate must be above -100%"; no request | P2 | | |
| TC-VAL-15 | One alert at a time | Two invalid fields | Calculate | Only the first error shows. Fixing it and recalculating shows the next | P3 | | |

## Error handling
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-ERR-01 | Server 400 shows its message | In DevTools, block or mock the call to return 400 with `{"detail":"The payout needs exactly one…"}` | Calculate | That `detail` text is shown in the red alert (`role="alert"`). Inputs and the previous result are kept | P1 | | |
| TC-ERR-02 | Dismiss the alert | After TC-ERR-01 | Click the alert's dismiss | The alert disappears | P3 | | |
| TC-ERR-03 | Real business-rule 400 | Credit on month 11 of 99999 (above the planned 50000), which the client does not check | Calculate | The server's message (credit exceeds planned amount) is shown | P1 | | |
| TC-ERR-04 | Offset before payout (server rule) | Offset on month 3 with payout in month 10 | Calculate | The server 400 message is shown | P2 | | |
| TC-ERR-05 | 500 error | Mock a 500 | Calculate | Fallback message "Could not complete the chit calculation…" | P2 | | |
| TC-ERR-06 | Network failure | DevTools offline | Calculate | Fallback message; the spinner stops; the button is enabled again | P1 | | |
| TC-ERR-07 | Slow response | Throttle to Slow 3G | Calculate | Button shows a loading state and is disabled; the old result is dimmed; the result appears on completion | P2 | | |
| TC-ERR-08 | Double submit | Slow 3G | Click Calculate twice quickly / press Enter twice | Only **one** request in the Network tab | P1 | | |
| TC-ERR-09 | Error clears on success | After a failed request | Fix the input and Calculate | The alert is gone and the result is shown | P2 | | |
| TC-ERR-10 | 401 / 403 / 404 / 409 | Mock each | Calculate | No crash, no redirect loop; a message is shown (public endpoint) | P3 | | |

## Security
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-SEC-01 | Route is public | Signed out | Open `/calculators` | Page loads without sign-in | P2 | | |
| TC-SEC-02 | No sensitive data in URL | Any calculation | Check the address bar and the request URL | No chit values in the URL or query string | P1 | | |
| TC-SEC-03 | Nothing stored | Any calculation | DevTools → Application: localStorage, sessionStorage, cookies | No chit inputs or results stored | P1 | | |
| TC-SEC-04 | No console logging | Any calculation | Check the Console | No form values or responses logged | P2 | | |
| TC-SEC-05 | XSS in backend text | Mock a response with `warnings: ["<img src=x onerror=alert(1)>"]` and `reason` the same | Calculate | The text is shown literally; no script runs | P1 | | |
| TC-SEC-06 | Demo mode isolation | Demo session | Calculate | No write call to any non-public endpoint | P3 | | |

## UI consistency, responsiveness and accessibility
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-UI-01 | Visual consistency | Compare with the Loan / EMI tab | Look at cards, inputs, buttons, badges, spacing | Same look. No off-theme colours. Net is green when ≥ 0 and red when negative | P1 | | |
| TC-UI-02 | Desktop layout (≥ 1024px) | BASE-A | Look at the page | Form on the left, projection on the right, schedule full width below | P2 | | |
| TC-UI-03 | Mobile layout (~375px) | BASE-A | Look at the page | One column. Summary cards 2 per row. Schedule scrolls horizontally in its card. No page-level horizontal scroll | P1 | | |
| TC-UI-04 | Collapsible sections | — | Click each section header; use Enter and Space | Opens and closes; `aria-expanded` toggles; the chevron changes | P2 | | |
| TC-UI-05 | Add / remove rows | Overrides and offsets | Add 3 rows, remove the middle one | The right row is removed; remaining values are kept; remove buttons have accessible names | P2 | | |
| TC-UI-06 | Keyboard use | — | Tab through the whole form, submit with Enter | Logical order; visible focus; Enter submits; only Calculate submits (Reset and Add do not) | P1 | | |
| TC-UI-07 | Labels and table semantics | Screen reader or Accessibility tree | Inspect | Every input has a label; table headers have `scope="col"`; the result region is `aria-live="polite"`; the error has `role="alert"` | P1 | | |
| TC-UI-08 | Radio switching | — | Switch the length and payout radios | The matching input appears; the other is hidden; typed values are kept on switching back | P3 | | |
| TC-UI-09 | Number formatting | BASE-A | Look at the amounts | All amounts show 2 decimals with thousands separators and the ₹ prefix; dates show `dd MMM yyyy` | P2 | | |
| TC-UI-10 | Header and tab copy | — | Look at the header and tabs | Title mentions Chit Fund; tab label and icon show; three tabs fit on mobile | P3 | | |

## Regression
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-REG-01 | Loan / EMI tab | Default values | Calculate Monthly EMI | Same result as before the change; no console errors | P1 | | |
| TC-REG-02 | Step-Up SIP tab | Default values | Calculate | Same result as before; tab switching works | P1 | | |
| TC-REG-03 | Tab switching with all three tabs | — | Cycle Loan → SIP → Chit → Loan | Each shows only its own content; the chit tab is never visible on the others | P1 | | |
| TC-REG-04 | Other app areas | — | Open Home, Portfolio, Upload Transactions | Load as before | P3 | | |

## Case count by priority
P1: 36 · P2: 31 · P3: 14 · Total: 81

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created in Phase 5 |
| 1.1 | 2026-12-14 | Added MIRR (`W-563`) and XIRR interpretation (`FINANCING_COST`/`INVESTMENT_RETURN`) cases |

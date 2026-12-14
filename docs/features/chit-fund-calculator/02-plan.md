# Phase 2 — Plan: Chit Fund Calculator (`chit-fund-calculator`)

Backend contract: see [01-discovery.md](./01-discovery.md). Endpoint: `POST /api/v1/public/finances/chits/monthly`.

> Discovery questions Q1–Q3 were not answered explicitly when Phase 1 was approved. This plan adopts the recommended options. They are marked ⚠️ and can be changed with `REVISE`.

## 0. Existing app scan (reuse, don't duplicate)

| Area | Found | Decision |
|---|---|---|
| Route | `/calculators` → `finances.routes.ts` → `CalculatorsComponent` (lazy, standalone) | Reuse; no new route (⚠️ Q1 = third tab) |
| Tabs | `ui-tabs` with `TabItem[]`, `activeTab` signal, `@if (activeTab() === …)` | Add a third tab `chit-fund` |
| HTTP | `FinancesService` (root, `BaseurlService`, `/api/v1/public/finances`) | Add one method `calculateMonthlyChit()` |
| Models | `models/finances.model.ts`, `percentToFraction()` | Add chit types; reuse `percentToFraction` |
| Errors | `extractErrorMessage()` (RFC 9457 `detail` → `title` → fallback) | Reuse |
| UI primitives | `ui-card`, `ui-button`, `ui-badge`, `ui-alert`, `ui-empty-state`, `ui-input`, `ui-toggle`, `ui-spinner` | Reuse; tokens only, per `docs/design-system.md` |
| Forms | Sibling calculators use template-driven `[(ngModel)]` forms with `ngSubmit`, `novalidate`, hand-written `validateXxx()`, and `loading`/`error`/`result` signals | Follow the same pattern |
| Money format | `₹{{ v \| number:'1.0-2' }}` in the sibling tabs | Reuse, for consistency (⚠️ Q3: no new currency pipe) |
| Size | `calculators.component` is already 307 ts / 520 html lines | Put the chit tab in a **new child component**, so the host only gains a tab entry and one `<app-chit-fund-calculator />` |
| Demo mode | Calculators are stateless `@PublicApi` and allowed in Demo and Guest (earlier decision, `finances-helper-alignment` Q2 Option A) | Same; no Demo gate |
| Backend changes | — | None |

## 1. User journeys

1. **Happy path:** open `/calculators` → "Chit Fund" tab → enter the chit (gross, length, first date, monthly amount) and the payout (amount + month or date) → optionally add the explanation of the difference → "Calculate" → read the totals, prize gap, schedule, XNPV and XIRR.
2. **Explain the gap:** the result shows "unexplained ₹X, projection conditional". The user adds an auction discount, deferred cash or offsets, then recalculates. The warning disappears and XIRR appears or gets its own status.
3. **Benchmark:** the user enters 8% (and optionally a valuation date) → XNPV shown.
4. **Fix an error:** the server returns a 400 → the message is shown above the form → the user edits and resubmits. Inputs are kept.
5. **Reset:** "Reset" restores defaults and clears the result.

## 2. Screen inventory

| Screen | Route | Purpose | Entry points | Endpoints |
|---|---|---|---|---|
| Calculators → "Chit Fund" tab | `/calculators` (tab state is local, as for the other tabs) | Form + result for the monthly chit projection | Existing navigation entry to `/calculators` | `POST /api/v1/public/finances/chits/monthly` |

## 3. Screen: Chit Fund tab

### 3.1 Components
| Component | Type | Notes |
|---|---|---|
| `CalculatorsComponent` | modify | Add tab `{ label: 'Chit Fund Calculator', value: 'chit-fund', icon: <existing Lucide icon> }`, widen `CalculatorTab`, add `@if` branch. Header copy updated to include chit funds. |
| `ChitFundCalculatorComponent` (`features/finances/components/chit-fund-calculator/`) | **new**, standalone | Form, result, state signals |
| `FinancesService.calculateMonthlyChit()` | modify | One POST |
| `finances.model.ts` | modify | `ChitMonthlyRequest`, `ChitMonthlyResponse` and sub-types, `XnpvStatus`, `ChitXirrStatus` |
| Reused UI | — | `ui-card`, `ui-button`, `ui-badge`, `ui-alert`, `ui-empty-state` |

### 3.2 Field → API mapping (form)
| Form control (label) | Request field | Client validation |
|---|---|---|
| Gross chit amount (₹) | `grossAmount` | required, `≥ 0.01`, ≤ 2 decimals |
| Length mode: "Instalments" / "Years + months" | `instalmentCount` or `durationYears` + `durationMonths` | exactly one mode is sent (never both, so the "must agree" error can't occur from the UI); count is `1..1200`; years/months `≥ 0`, total `1..1200` |
| First instalment date | `firstInstalmentDate` | required, valid date |
| Default monthly amount (₹) | `defaultMonthlyAmount` | required, `≥ 0.01`, ≤ 2 decimals |
| Overrides (repeatable rows: instalment #, amount) | `overrides[]` | `# ∈ 1..count`, no duplicates, amount `≥ 0`, ≤ 2 decimals; empty list is omitted |
| Payout amount (₹) | `payout.amount` | required, `≥ 0.01`, ≤ 2 decimals, `≤ gross` |
| Payout timing: "Month number" / "Date" | `payout.monthNumber` or `payout.date` | exactly one is sent; month `1..count` |
| Auction discount (₹) | `difference.auctionDiscount` | `≥ 0`, ≤ 2 decimals |
| Deferred cash: amount + date | `difference.deferred` | both or neither; amount `≥ 0.01`; date after the payout date, checked only when the payout date is known (month mode needs the computed due date; otherwise left to the server) |
| Offsets (repeatable: month, amount) | `difference.offsets[]` | month `1..count`, no duplicates, amount `≥ 0.01` |
| Subscriber credit: month + amount | `difference.subscriberCredit` | both or neither; month `1..count`, amount `≥ 0.01` |
| Benchmark rate (% p.a.) | `benchmark` = `percentToFraction(x)` | optional; must be `> -100` (note: `percentToFraction` clamps negatives to 0, so a signed conversion `x/100` is used for the benchmark; see ⚠️ A3) |
| Valuation date | `valuationDate` | optional; only sent if a benchmark is entered |
| MIRR funding rate (% p.a.) & reinvestment rate (% p.a.) | `mirrAssumptions.fundingRate`, `mirrAssumptions.reinvestmentRate` = `percent / 100` | optional; both or neither; each `> -100%`; omitted when both blank |
| Sum check | — | payout + discount + deferred + offsets `≤ gross` (mirrors the server) |

The "Difference", "Overrides" and "Benchmark" sections are collapsible optional sections, closed by default. Empty optional sections are omitted from the payload (never sent as empty strings or zeros).

### 3.3 Action → API call
| Action | Call |
|---|---|
| Calculate (submit) | `FinancesService.calculateMonthlyChit(payload)` via `takeUntilDestroyed` |
| Reset | local only |
| Add/remove override, offset row | local only |

### 3.4 Result display (field → UI)
| Block | Source |
|---|---|
| Summary cards | `totals.totalCashPaid`, `totalCashReceived`, `nominalNet` (positive/negative tone), `remainingAfterPayout`, `payoutDate` |
| Prize gap | `prizeGap.*`; `unexplained ≠ 0` → warning tone badge |
| Warnings / conditional banner | `warnings[]` (shown verbatim in `ui-alert`), `conditional` → "Conditional projection" badge |
| XNPV | `xnpv` + `valuationDate` when `xnpvStatus = AVAILABLE`; `NOT_REQUESTED` → hint to enter a benchmark; `OUTSIDE_NUMERICAL_RANGE` → "Could not be computed for this benchmark" |
| XIRR | `UNIQUE_RATE` → `annualRate × 100` to 2 decimals, labelled by `xirr.interpretation` (`Investment return` / `Financing cost`, or fallback "Effective annual rate, not a loan APR" when absent); every other status → a plain-language label (mapping table below) plus `reason` |
| MIRR (when `mirr` present) | `AVAILABLE` → `annualRate × 100` to 2 decimals with assumptions (`fundingRate`, `reinvestmentRate`) and span (`startDate`–`endDate`); other statuses (`INSUFFICIENT_DATA`, `INCOMPLETE_SETTLEMENT`, `OUTSIDE_NUMERICAL_RANGE`) → plain-language status note |
| Receipts | `receipts[]` (date, amount) |
| Schedule table | `schedule[]` columns: #, due date, planned, credit, offset, cash paid, payout. Payout rows are highlighted. Scrollable container with a sticky header; `scope="col"`. |

XIRR status labels (the UI-only text; unknown values → "Rate not available" + `reason`):
`MIXED_SIGN_CHANGES` "More than one possible rate", `NO_FINITE_RATE` "No finite rate", `INSUFFICIENT_DATA` "Not enough data", `INCOMPLETE_SETTLEMENT` "Withheld until the prize gap is explained", `RATE_NOT_VERIFIED` "Rate could not be verified".

### 3.5 States
| State | Behaviour |
|---|---|
| Initial / empty | Result area shows `ui-empty-state` ("Enter your chit details and calculate") |
| Loading | Submit disabled and spinner; the previous result is kept dimmed; double-submit blocked |
| Validation error (client) | Message in `ui-alert` with `role="alert"`; no HTTP call |
| Server error 400 | `extractErrorMessage()` text in `ui-alert`; inputs preserved |
| Network / 5xx | Generic fallback message, retry by resubmitting |
| Success | Result blocks; scroll the result into view on small screens |
| Conditional success | Success plus the warning banner and the withheld-XIRR label |
| No permission | Not applicable (public route, any session) |

### 3.6 Navigation
Tab switch only (local signal). The sibling tabs keep their form state when the user switches tabs, because their state lives in the host. To match this, the chit component stays mounted and is hidden with the `hidden` attribute while another tab is active (no `@if` destroy), so its form and result survive tab switches.

## 4. Data and state
- Models are typed to match Phase 1 exactly: money `number`, dates `string` (`YYYY-MM-DD`), `xnpv?: number | null`, `xirr: { status: string; annualRate?: number | null; reason?: string | null }` (`status` typed as the known union `| string`).
- No caching, no store; component-local signals (`loading`, `error`, `result`), the same as the siblings.
- Amount precision: inputs are rounded and checked to 2 decimals before sending. A value with more than 2 decimals is blocked on the client with a clear message, because the backend refuses it rather than rounding.

## 5. Cross-cutting
| Topic | Plan |
|---|---|
| Roles | None, public |
| Confirmations | None, no destructive action |
| Messages | Backend text shown verbatim for `detail`, `warnings[]`, `reason`; the client text only for client validation |
| Responsiveness | Form is a 1-col grid on mobile, 2-col on `lg`; the schedule scrolls horizontally on small screens |
| Accessibility | `<label for>`, `type="button"` on non-submit buttons, `role="alert"` on errors, `scope="col"`, `aria-live="polite"` on the result region, keyboard-operable collapsible sections with `aria-expanded` |
| Security | No auth data, no storage, no values in URLs or logs |
| Demo mode | Allowed (stateless public compute) |

## 6. Out of scope
Saving or sharing a chit, multiple tickets, non-monthly chits, comparing chits, charts, CSV/PDF export, backend changes, new routes, new global styles or UI libraries, test spec files (rule 7).

## 7. Open questions and assumptions
| # | Item | Status |
|---|---|---|
| A1 | ⚠️ Tab placement (Q1): third tab on `/calculators` | Assumed (recommended option) |
| A2 | ⚠️ Form scope (Q2): all optional sections | Assumed (recommended option) |
| A3 | ⚠️ Money (Q3): sibling `number` pipe pattern, `₹` prefix, no new pipe | Assumed |
| A4 | ⚠️ Benchmark conversion: `percent / 100` with its own rounding; `percentToFraction` is not used because it clamps negatives to 0 and the benchmark may be negative down to > −100% | Assumed |
| A5 | ❓ Error mapping, absent-value shape, stable `xirr.status` set (backend questions 1–3 in the discovery doc) | OPEN — the UI tolerates both answers |
| A6 | ⚠️ Rule 7: no `*.spec.ts` are created for the new files. The pipeline `test:ci` must still pass with the existing specs; if `calculators.component.spec.ts` breaks because of the tab change, I will stop and ask before editing it. | Assumed |

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initial plan |
| 1.1 | 2026-12-14 | Added `mirrAssumptions`/`mirr` inputs, validation & display, and `xirr.interpretation` labelling (`W-563`) |

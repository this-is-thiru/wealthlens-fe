# Phase 3 — Design: Chit Fund Calculator (`chit-fund-calculator`)

Layout and flow only. No new colours, fonts or styles. Everything uses existing `@theme` tokens and `ui-*` primitives from [design-system.md](../../design-system.md) (already exists, no change).

## 1. Modelled on
The existing `/calculators` page (`calculators.component.html`):
- page header strip, `ui-tabs variant="underline"`;
- a 12-column grid with the inputs in a `ui-card` (`lg:col-span-6`) and the results in another `ui-card`;
- the same label, input and select classes as the Loan/EMI tab, and the same result tiles.

The only departure is that the chit result needs full width for the schedule table, so the result sits **below** the form on mobile and tablet. On `lg` the form is the left column (`col-span-5`), and the summary cards sit in the right column (`col-span-7`). The schedule table spans the full width underneath.

## 2. Screen: `/calculators` → "Chit Fund" tab

### 2.1 Desktop wireframe (`lg`)
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ▣ FINANCIAL CALCULATORS                                                      │
│ Loan, EMI, Step-Up SIP & Chit Fund Calculators                           (1) │
│ [Loan / EMI] [Step-Up SIP Rate] [Chit Fund Calculator]  ← active tab     (2) │
├──────────────────────────────────────────────────────────────────────────────┤
│ ┌─ Chit details ──────────────[Public API]┐ ┌─ Result ─────────────────────┐ │
│ │ [alert: client/server error]        (3) │ │ (empty state / spinner)  (11)│ │
│ │ Gross chit amount (₹)         [______]  │ │ ┌──────┐┌──────┐┌──────┐     │ │
│ │ Length  (•) Instalments ( ) Yrs+Months  │ │ │Paid  ││Recvd ││Net   │ (12)│ │
│ │         [ 20 ]  or  [ 1 ]y [ 8 ]m   (4) │ │ └──────┘└──────┘└──────┘     │ │
│ │ First instalment date         [date]    │ │ ┌──────┐┌──────────────┐     │ │
│ │ Default monthly amount (₹)    [______]  │ │ │Still ││ Payout date  │     │ │
│ │                                         │ │ │payable│└──────────────┘     │ │
│ │ ── Payout ────────────────────────  (5) │ │ └──────┘                      │ │
│ │ Payout amount (₹)             [______]  │ │ [Conditional projection] (13)│ │
│ │ Received in (•) Month # ( ) Date [__]   │ │ [alert: warnings[]]          │ │
│ │                                         │ │                              │ │
│ │ ▸ Explain the difference (optional) (6) │ │ Prize gap                (14)│ │
│ │ ▸ Monthly overrides (optional)      (7) │ │  Gross · Payout · Discount · │ │
│ │ ▸ Benchmark & valuation (optional)  (8) │ │  Deferred · Offset ·         │ │
│ │                                         │ │  Unexplained [badge]         │ │
│ │ [ Calculate ]  [ Reset ]            (9) │ │                              │ │
│ └─────────────────────────────────────────┘ │ XNPV @ 8% on 01 Jan  ₹ …(15) │ │
│                                              │ Effective annual rate… (16)  │ │
│                                              │ Receipts  date · amount (17) │ │
│                                              └──────────────────────────────┘ │
│ ┌─ Instalment schedule ───────────────────────────────────────────────  (18)┐ │
│ │ #  │ Due date │ Planned │ Credit │ Offset │ Cash paid │ Payout           │ │
│ │ 1  │ 01 Jan   │ 50,000  │   0    │   0    │ 50,000    │   —              │ │
│ │ …  │ …        │         │        │        │           │ ▌900,000 (hl)    │ │
│ │ (scrolls vertically, max height; sticky header)                           │ │
│ └───────────────────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────────┤
│ footer                                                                       │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Expanded optional sections
```
▾ Explain the difference (optional)                                     (6)
   Auction discount (₹)                     [______]
   Deferred cash   amount (₹) [______]  date [date]
   Subscription offsets             [+ Add offset]
      Month # [__]  Amount (₹) [______]   [remove]
   Subscriber credit  Month # [__]  Amount (₹) [______]
   hint: "Payout + discount + deferred + offsets must not exceed the gross amount"

▾ Monthly overrides (optional)                                          (7)
   Instalment # [__]  Amount (₹) [______]   [remove]      [+ Add override]
   hint: "Zero is allowed. One override per instalment."

▾ Benchmark, valuation & MIRR (optional)                                (8)
   Benchmark rate (% p.a.) [____]   Valuation date [date]
   MIRR funding rate (% p.a.) [____]   Reinvestment rate (% p.a.) [____]
   hint: "Leave rates empty to skip XNPV or MIRR"
```

### 2.2 Mobile (`< lg`)
Single column, in order: form card → result card (summary cards in a 2-column grid) → schedule card. The schedule table scrolls horizontally inside its card. Collapsible sections stay collapsed. Add/remove row controls stack vertically.

### 2.3 Callouts
| # | Element | Behaviour |
|---|---|---|
| 1 | Header copy | Existing text updated to mention chit funds |
| 2 | `ui-tabs` | New third tab; the other two are unchanged |
| 3 | Error `ui-alert tone="danger"` | One message at a time, `role="alert"`; shows client validation or the server `detail`. Hidden when there is no error |
| 4 | Length selector | Radio pair switches between a count input and a years + months pair. Only the chosen mode is sent |
| 5 | Payout block | Amount plus a radio pair: month number or explicit date. Only one is sent |
| 6 | Difference section | Collapsible (`aria-expanded`). Offsets are repeatable rows |
| 7 | Overrides section | Collapsible, repeatable rows |
| 8 | Benchmark section | Collapsible. Valuation date is only sent with a benchmark |
| 9 | Actions | "Calculate" (submit, disabled while loading), "Reset" (`type="button"`) |
| 10 | Info badge | `ui-badge tone="info"` "Public API", same as the sibling tabs |
| 11 | Result area | Empty state → spinner (with the old result dimmed) → result |
| 12 | Summary cards | Paid, Received, Net (success tone if ≥ 0, danger if negative), Still payable after payout, Payout date |
| 13 | Conditional badge and warnings | `ui-badge tone="warning"` plus `ui-alert tone="warning"` listing `warnings[]`, shown only when `conditional` |
| 14 | Prize gap list | Label/value rows; Unexplained gets a warning badge when ≠ 0 |
| 15 | XNPV row | Value, benchmark and date. Otherwise a muted hint for `NOT_REQUESTED` or `OUTSIDE_NUMERICAL_RANGE` |
| 16 | XIRR & MIRR rows | XIRR `UNIQUE_RATE` → rate % + `Investment return` / `Financing cost` badge (from `xirr.interpretation`, fallback note when absent); other statuses → status label + `reason`. MIRR (shown when returned) → `annualRate` % + assumptions & `startDate`–`endDate` span, or status note |
| 17 | Receipts | Date and amount rows, primary first |
| 18 | Schedule table | Full-width card, sticky header, `scope="col"`, payout rows highlighted with an existing surface token, right-aligned numbers |

### 2.4 Screen states
| State | What shows |
|---|---|
| Initial | Result card: `ui-empty-state` "Enter your chit details and calculate"; schedule card hidden |
| Loading | Calculate button disabled with spinner; previous result dimmed |
| Client error | (3) shows a message; the result is unchanged |
| Server error | (3) shows the server message; the result is unchanged |
| Success | (11)–(18) |
| Success, conditional | Success plus (13); XIRR row shows "Withheld until the prize gap is explained" |

## 3. Screen flow
```mermaid
flowchart TD
  A["/calculators"] --> B{"Tab"}
  B -->|Loan / EMI| L["Existing"]
  B -->|Step-Up SIP| S["Existing"]
  B -->|Chit Fund| C["Chit form + empty result"]
  C -->|Calculate: client invalid| E["Error alert (3)"]
  E --> C
  C -->|Calculate: valid| R{"POST /finances/chits/monthly"}
  R -->|200| OK["Result (11-18)"]
  R -->|200 conditional| CO["Result + warning (13)"]
  R -->|400 / network| E
  OK -->|Edit inputs + Calculate| R
  CO -->|Add explanation + Calculate| R
  OK -->|Reset| C
```

## 4. Styling rules for development
- Use only `bg-*`, `text-*`, `border-*` utilities from the existing tokens. The success, warning and danger tones come from `ui-badge` and `ui-alert`.
- Inputs reuse the sibling class string (`rounded-lg border border-border bg-surface-alt px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent`).
- Icons: PascalCase Lucide names that already exist in `LucideIconsModule`. The icon names for the tab and the section chevrons will be verified in Phase 4. If none fits, I stop and ask.

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Initial design |
| 1.1 | 2026-12-14 | Added MIRR funding/reinvestment inputs, MIRR result row, and XIRR interpretation badge (`W-563`) |

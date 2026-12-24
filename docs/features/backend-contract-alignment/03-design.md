# Phase 3 — Design: Backend Contract Alignment

Layout and flow only. Every screen uses the existing tokens and `ui-` components in `docs/design-system.md`; nothing new is styled.

## 1. Screen flow

```mermaid
flowchart LR
  subgraph Investments
    Upload[Tradebook upload] --> Pending[Waiting sales]
    Pending --> Movements[Movements: suggested openings]
    Coverage[Coverage] -->|Import this period| Upload
    Coverage --> Reset[Reset broker data]
    Fixes[Trade Fixes & History] --> History[Holding history]
  end
  Analytics[Analytics: Tax tab] --> Tax[Tax Filing]
  subgraph Tax Filing
    Tax --> Compute[Computation] --> Compare[Compare regimes]
    Tax --> Diagnostics[Calendar, forecast, claims]
  end
  subgraph Admin
    Instruments[Holdings & Instruments] --> Registers[Registers tab]
  end
```

## 2. Wireframes

### ITR computation — modelled on the current panel

```
Regime [New tax regime v] (1)   Return [Original return v] (2)   [Compute]
+--------------------+ +-----------+ +-----------+ +--------------+
| Tax after credits  | | Total tax | | Credits   | | Total income |
| ₹ 12,500 (3)       | | ₹ 62,500  | | ₹ 50,000  | | ₹ 11,20,000  |
+--------------------+ +-----------+ +-----------+ +--------------+
Not included in this figure (4)
 - Foreign income
Compare regimes
 New tax regime                       ₹ 62,500   [Open]
 Old regime rates (First Schedule)    ₹ 71,200   [Not available] (5)
   Reason from the server, in full
```

1. Labels, never codes. 2. Only the kinds the year's forms accept. 3. A missing amount shows `—`. 4. Hidden when empty. 5. Standing badge.

### Charge simulator — no layout change

The holding-days field stays. The date sent is counted back from the trade date.

### Tradebook upload — modelled on the Zerodha IPO date block

```
IPO shares found in this file
 543210   [ credit date ] (1)
Period this file covers (optional)
 From [ date ]   To [ date ] (2)
```

1. One date per scrip code. 2. Both or neither.

### Movements — modelled on the current form

```
Suggested openings (1)
 INFY · Zerodha · Asha    Opening on 2024-03-31, at least 40   [Use this]
 TCS  · Upstox  · Asha    a corporate action falls between...  [Use this]
Reason [Opening position v]
 Acquired on [ date ]  ( ) Exact  ( ) On or before
 How acquired [ Purchase v ]     [ ] I don't know the cost (2)
 Unit cost [    ]   Total cost [    ]
```

1. Hidden when empty. 2. Clears and disables both costs.

### Analytics Tax tab — modelled on the current tab

```
Account holder [ Asha v ]   Financial year [ 2025-2026 v ]
| Net profit | Bought | Sold | Charges |
By asset type and segment (table)
By month (table)
Sales with unknown cost, not in the figures above (table)
See your tax in Tax Filing ->
```

### Holding history — modelled on the trade amendments panel

```
Date | Stock | What happened | Broker | Qty | Price | Charges | Cash
2025-06-02 | INFY | Transfer | Zerodha -> Upstox | 10 | — | ₹15 | Not recorded
                                         [Prev] Page 1 of 4 [Next]
```

### Coverage and reset

```
Missing periods that hold back sales
 2024-04-01 to 2024-06-30   2 sales waiting   [Import this period]
[Reset broker data]  -> dialog:
 This permanently deletes Zerodha data for Asha.
 Type "Asha" to confirm [        ]   [Cancel] [Delete data] (disabled until exact)
```

### Admin Registers tab — modelled on the Bond Facts tab

```
[Bond maturities] [REIT / InvIT units] [Valuations]
! These cannot be removed from the app once saved. (maturities, valuations)
 Stock code [      ]  Matures on [ date ]  [+ Row]  [Save all]
 Registered: table, paged (not available for valuations)
```

## 3. States

Loading, empty, error, success and demo behaviour follow section 5 of [02-plan.md](02-plan.md).

## Changelog

| Version | Date       | Change        |
| ------- | ---------- | ------------- |
| 1.0     | 2026-12-24 | First version |

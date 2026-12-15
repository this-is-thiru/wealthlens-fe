# Design — Transactions & Corporate Actions UX Simplification (`transactions-corporate-actions-ux`)

| Field | Value |
|---|---|
| Slug | `transactions-corporate-actions-ux` |
| Design System | `docs/design-system.md` (existing tokens & shared `<ui-*>` components only) |
| Date | 2026-12-16 |

---

## 1. Simplified 3-Tab Layout (`TempCorporateTabsComponent`)

```text
+-------------------------------------------------------------------------+
| [Database] Transactions & Corporate Actions                             |
|   [ Pending Trades (N) ]  [ Corporate Actions ]  [ Trade Fixes & Hist ] |
+-------------------------------------------------------------------------+
| Tab 1 — Pending Trades:                                                 |
|   Toolbar: [Status Filter] [Refresh] [Release (disabled if 0, tooltip)] |
|   - If 0 rows -> "All caught up" + [Apply Corporate Actions] [Fix Trade]|
|   - If AWAITING_CORPORATE_ACTION -> inline [Apply Corporate Actions ->] |
|                                                                         |
| Tab 2 — Corporate Actions:                                              |
|   1. Apply corporate actions for a quarter (TOP — primary user action)  |
|   2. Registered Actions catalog (compact single-card overview below)    |
|                                                                         |
| Tab 3 — Trade Fixes & History:                                          |
|   1. Void or Amend Recorded Trade (with Searchable Trade Picker)        |
|   2. History sub-toggle: [ Amendment Log ] | [ Holding Rebuild History ]|
+-------------------------------------------------------------------------+
```

---

## 2. Searchable Trade Picker (`TradeAmendmentsPanelComponent`)

```text
+-------------------------------------------------------------------------+
| Select Recorded Trade *                     [ Enter UUID manually ]     |
| [ Search by stock, broker, or date (e.g. SUZLON, 2025-02)...          ] |
| +---------------------------------------------------------------------+ |
| | SUZLON · BUY · 10 @ ₹52.45 · 2025-02-12 · FYERS           [Select]  | |
| | IRFC   · BUY ·  9 @ ₹124.14 · 2025-03-28 · FYERS          [Select]  | |
| +---------------------------------------------------------------------+ |
|                                                                         |
| (Once selected):                                                        |
| +---------------------------------------------------------------------+ |
| | Selected: SUZLON · BUY · 10 @ ₹52.45 · 2025-02-12 · FYERS [Change]  | |
| +---------------------------------------------------------------------+ |
+-------------------------------------------------------------------------+
```

- Already-voided trades (`voidedAt != null`) are automatically excluded from the picker.
- If `getUserTransactions()` fails or returns empty, shows a non-blocking note and allows manual UUID entry seamlessly.
- Every `<input>` has an explicit `id` + matching `<label for="...">` for WCAG & SonarCloud compliance.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 3 design wireframes for `transactions-corporate-actions-ux`. |

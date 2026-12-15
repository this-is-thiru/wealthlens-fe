# Manual Test Checklist — UI Base Scale (`13px`), Quick-Actions Overlap & Settings Spacing (`ui-scale-and-quick-actions-overlap`)

| Field | Value |
|---|---|
| Slug | `ui-scale-and-quick-actions-overlap` |
| Overall Status | **Not Run** (all 5 cases pending live browser check) |

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-UI-01 | P0 | App renders cleanly at 100% browser zoom (`13px` root scale) | Browser at 100% zoom on `/investments-tracking`, `/portfolio-analytics`, `/tax-filing`, `/settings`, `/admin/tax-jobs`. | Inspect headings, body copy, tables, cards, and inputs across pages. | Compact, crisp fintech density with no oversized text or clipped buttons. | Not Run |
| TC-UI-02 | P0 | Floating `Expand All` / `Collapse All` pill never overlaps panel `Expand` buttons | Visit `/investments-tracking` and `/settings` (2+ expansion panels). | Scroll up and down; click the bottom-right `Expand All` / `Collapse All` pill and individual panel `Expand v` buttons. | Pill sits cleanly at bottom-right (`bottom-5 right-5`), never collides with any panel header button, and toggles all panels properly. | Not Run |
| TC-UI-03 | P1 | Settings Account tab panels have consistent vertical spacing | Open `/settings` → Account tab. | Inspect spacing between `Account`, `Account Holders`, and `Business Time Zone` panels (both collapsed and expanded). | Clean `gap-6` vertical gap between all 3 panels; none touch. | Not Run |
| TC-UI-04 | P1 | Quick-actions pill stays hidden on pages with fewer than 2 panels | Visit `/home` or `/admin/tax-jobs`. | Inspect bottom-right corner. | Floating pill does not render when `< 2` panels are registered. | Not Run |
| TC-UI-05 | P2 | Responsive layout (`375px` mobile & `1440px` desktop) | Resize viewport on `/investments-tracking` and `/settings`. | Verify bottom-right pill shows compact icon-only button on mobile (`< sm`) and `Expand All` / `Collapse All` on desktop (`sm+`). | No horizontal overflow or clipped elements. | Not Run |

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created manual test checklist (5 cases, all `Not Run`). |

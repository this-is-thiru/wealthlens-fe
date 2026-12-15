# Implementation Notes — UI Base Scale (`13px`), Quick-Actions Overlap & Settings Spacing (`ui-scale-and-quick-actions-overlap`)

| Field | Value |
|---|---|
| Slug | `ui-scale-and-quick-actions-overlap` |
| Branch | `fix/ui-scale-and-quick-actions-overlap` (from `origin/development` `adad553`) |
| Date | 2026-12-16 |

## Changes
1. **`src/styles.scss`:** Updated `html { font-size: 13px; }` (from `15px`) so all `rem`-scaled typography, spacing, and components render cleanly without feeling zoomed in at 100% browser zoom.
2. **`src/app/shared/components/page-quick-actions/page-quick-actions.component.html`:** Moved the floating dock from `fixed right-0 top-1/2 -translate-y-1/2` (which overlapped right-side `Expand` / `Collapse` panel buttons) to a compact bottom-right floating pill (`fixed bottom-5 right-5 z-30 rounded-full`) labelled `Expand All` / `Collapse All`.
3. **`src/app/shared/components/settings/settings.component.html`:** Changed the Account tab panel container from `space-y-6` (ineffective on inline custom Angular hosts) to `flex flex-col gap-6` so `Account`, `Account Holders`, and `Business Time Zone` have uniform vertical spacing.

## Verification (Docker-Free)
- `npm run format:changed` → **PASS**
- `npm run verify` → **PASS**
- `npm run test:ci` → **PASS** (`110 passed (110)` test files, `512 passed (512)` tests; `76.21%` lines)
- `npm run build` → **PASS**

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Recorded implementation and verification results. |

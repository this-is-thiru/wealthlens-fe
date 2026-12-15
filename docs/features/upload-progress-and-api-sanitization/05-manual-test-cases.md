# Manual Test Checklist — Upload Progress Alignment & App-Wide API Path Sanitization (`upload-progress-and-api-sanitization`)

| Field | Value |
|---|---|
| Slug | `upload-progress-and-api-sanitization` |
| Branch | `fix/upload-progress-and-api-sanitization` |
| Date | 2026-12-15 |
| Overall Status | **Not Run** (all 12 cases pending live browser/backend execution) |

---

## 1. Upload Progress Bar & Spinner Alignment

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-UP-01 | P0 | Tradebook import never shows `100%` while server is still processing | Signed in on `/investments-tracking`; select valid FYERS/Zerodha/Upstox tradebook (throttle network or use a 40+ row file). | Click **Import Tradebook** and observe the progress card & button spinner until the API responds. | During file transfer: shows `Uploading <BROKER> tradebook… <1–99>%`. Once file bytes finish sending: switches to `Processing <BROKER> tradebook on server…` with `Processing` label and animated indeterminate bar (never `100%`). Spinner & progress card disappear immediately when the HTTP response arrives. | Not Run |
| TC-UP-02 | P0 | Error response stops spinner and resets progress phase immediately | Trigger a `400` or `500` error on broker import (e.g., invalid row or network error). | Observe progress card and button spinner. | Spinner stops immediately, progress card hides, and sanitized error alert renders cleanly. | Not Run |
| TC-UP-03 | P1 | Missing Import Start Date auto-flow still triggers after sanitization | Broker + account holder without a configured Import Start Date. | Upload tradebook and click **Import**. | Auto-opens Step 1 **Set Import Start Date** panel (preserving uploaded file) and shows clean warning toast with **no** `PUT /api/v1/...` text. | Not Run |
| TC-UP-04 | P1 | `Choose Different` clears upload state cleanly | After a completed or failed import. | Click **Choose Different** / **Import Another File**. | Progress phase resets to idle, previous result alert clears, and new file can be imported cleanly. | Not Run |

---

## 2. App-Wide API Path Sanitization

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-UP-05 | P0 | Rows-on-hold upload banner rewrites `GET /api/v1/me/portfolio/pending-trades` | Upload a tradebook that produces held/pending rows (like FYERS 37 recorded + 3 held). | Inspect the yellow `Completed with rows on hold` alert AND the notification toast / bell entry. | Displays `...3 held for your answer in the Pending Trades tab` — zero `/api/v1/...` path in banner or notification. | Not Run |
| TC-UP-06 | P0 | Unregistered symbol / missing ISIN error rewrites `/api/v1/admin/portfolio/instrument-aliases` | Upload a tradebook with an unregistered symbol or missing ISIN. | Inspect the error alert and toast. | Displays `...register it in Admin Portal → Holdings & Instruments` — zero `/api/v1/...` path visible. | Not Run |
| TC-UP-07 | P1 | Portfolio Analytics Official Holdings panel shows no API path | Signed in on `/portfolio-analytics` → Holdings tab. | Inspect panel title & subtitle. | Title reads `Official Holdings` and subtitle reads `All open holdings (equities, mutual funds, ETFs, bonds, gold)` with no `/api/v1/...` string. | Not Run |
| TC-UP-08 | P1 | Admin Portal Holding Rebuild shows no API path in card subtitle | Signed in as `SUPER_USER` on `/admin/holding-rebuild`. | Inspect `Admin Void / Amend User Trade` card subtitle. | Subtitle reads `Void or correct a recorded trade on behalf of any user.` with no `/api/v1/...` path. | Not Run |
| TC-UP-09 | P1 | Generic error sanitization across other modules (Tax, Charges, Privacy) | Trigger any backend `400` error that includes an `/api/v1/...` route (e.g., unknown account holder or missing gazette cursor). | Inspect inline alert and toast. | Route is rewritten to friendly UI guidance (e.g., `in Settings → Account Holders`, `in Admin Portal → Gazette Watch`) or cleanly stripped. | Not Run |

---

## 3. Accessibility, Responsiveness & Regression

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-UP-10 | P2 | Screen-reader status attributes on upload progress card | Inspect DOM during active import. | Check progress card attributes. | Has `role="status"`, `aria-live="polite"`, and `aria-busy="true"` while importing. | Not Run |
| TC-UP-11 | P2 | Responsive layout at `375px` mobile & `1440px` desktop | Open Upload Tradebook during import and after completion. | Verify progress card and sanitized banners at both widths. | No horizontal overflow or clipped text. | Not Run |
| TC-UP-12 | P1 | Zero regression on normal clean tradebook import (`N recorded, 0 already recorded`) | Upload a clean tradebook with no holds or errors. | Import and verify success banner + holdings refresh. | Green `Transactions imported` banner appears immediately on response; holdings and pending trades refresh normally. | Not Run |

---

## Summary
- **Total Cases:** 12 (`P0`: 4, `P1`: 6, `P2`: 2)
- **Execution Status:** **0 / 12 Run** (`12 Not Run`)
- **Riskiest Areas to Test First:**
  1. `TC-UP-01` (Two-phase `Uploading…` → `Processing…` progress card alignment with actual API response)
  2. `TC-UP-05` & `TC-UP-06` (Sanitized held-rows & instrument-alias messages in both inline banner and notification toast)
  3. `TC-UP-03` (Missing Import Start Date auto-guidance still triggers after sanitization)

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-15 | Created Phase 5 manual test checklist (12 cases, all marked `Not Run`). |

# Phase 5 — Manual Test Checklist: Upload Transactions UI & Backend Alignment

> **Branch:** `feature/upload-transactions-alignment`  
> **Automated verification already completed (Phase 4):** `npm run verify` PASS · `npm run test:ci` PASS (59/59 files, 240/240 tests) · `npm run build` PASS.  
> **Manual execution status:** All manual cases below are **Not Run** pending human/browser verification against a live WealthLens backend.

---

## 1. Excel Template Mode (`MT-01` – `MT-09`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-01` | P0 | Download official Excel template (`B1`, `G4`) | Signed in on Investments Tracking → Upload Transactions (`Excel Template` tab); DevTools Network tab open | Click **Download Template** (attempt double-click quickly) | Button disables & shows spinner while in flight (single request only); `GET /api/v1/public/templates` returns `200`; browser downloads `transactions-template.xlsx` (or filename from `Content-Disposition`); success toast shown | Not Run |
| `MT-02` | P0 | Reject non-`.xlsx` and legacy `.xls` files | On `Excel Template` tab | Pick or drop a `.csv` file, then a `.xls` file | Both rejected with dismissible `ui-alert` (`tone="danger"`) and error toast; `.xls` shows save-as `.xlsx` hint; no file preview opens | Not Run |
| `MT-03` | P0 | Enforce 20 MB file size cap (`D3`) | On `Excel Template` tab; have one `.xlsx` ~15 MB and one > 20 MB | Pick the 15 MB `.xlsx`, clear, then pick the > 20 MB `.xlsx` | 15 MB file is accepted and parsed; > 20 MB file is rejected with `"Maximum size is 20 MB..."` alert | Not Run |
| `MT-04` | P0 | Preview shows `STOCK CODE` & skips blank rows (`D4`, `B3`) | `.xlsx` with `EMAIL`, `STOCK CODE`, `STOCK NAME`, `BROKER NAME`, `ASSET TYPE`, `TRANSACTION TYPE`, `QUANTITY`, `PRICE`, `TRANSACTION DATE`, plus empty formatted rows inside the used range | Select the `.xlsx` file | Preview table displays `STOCK CODE` column (and hides `EMAIL`); empty rows are skipped silently with **no** blank-row warning; row count reflects only populated rows | Not Run |
| `MT-05` | P0 | Client pre-upload validation matrix (`B4`) | `.xlsx` containing rows with: lowercase `Zerodha`, `LAND_OR_BUILDING`, `SEGMENT = F_AND_O`, `ACCOUNT TYPE = PERSONAL`, `STOCK CODE = " INFY "`, `QUANTITY = 0`, `PRICE = -5`, future `TRANSACTION DATE`, text-formatted date, and a value in a headerless column | Select the `.xlsx` file | Danger `ui-alert` lists each row issue (first 5 + `…and N more`) and text-date alert appears; **Confirm & Upload** button stays disabled | Not Run |
| `MT-06` | P1 | Quarter-to-sheet mapping, mismatch warning & >4 sheets info | Multi-sheet `.xlsx` with 5 sheets where Sheet 1 is named `Q3` | Select file, toggle `Q1`–`Q4` radio buttons | `Q1`–`Q4` map to sheets 1–4; `sheetNameMismatch` warning appears on `Q1` (`"Q3" looks like Q3...`); info alert reports `1 extra sheet is ignored`; search filter filters preview rows | Not Run |
| `MT-07` | P0 | Successful Excel template upload & deduplication | Valid `.xlsx` for `Q1`, no pending temporary transactions or open held trades | Click **Confirm & Upload to Q1**, wait for completion, then upload the same file again | Progress bar animates 0→100% and resets after 1.5s; first run shows green `Transactions imported` alert with `<n> recorded, 0 already recorded...`; second run shows `0 recorded, <n> already recorded...`; `uploadComplete` refreshes portfolio | Not Run |
| `MT-08` | P0 | Corporate-action hold & held-trades warning (`B5`) | Upload `.xlsx` triggering a corporate-action hold and/or a held-trade response (`held for your answer at GET /api/v1/me/portfolio/held-trades`) | Click **Confirm & Upload** | Amber `ui-alert` (`tone="warning"`, title `Completed with rows on hold`) displays server summary + actionable bullet(s) for Temporary tab / Held Trades; blocker check refreshes | Not Run |
| `MT-09` | P1 | Cancel / Choose Different & `ngOnDestroy` cleanup (`G3`) | File selected or upload in progress | Click **Choose Different** or navigate away mid-upload | File state resets cleanly; navigating away unsubscribes active request with no console errors or stale state updates | Not Run |

---

## 2. Broker Tradebook Mode (`MT-10` – `MT-17`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-10` | P0 | Switch to Broker Tradebook tab independently | On Upload Transactions panel | Click **Broker Tradebook** tab in `ui-tabs` | Panel switches to Broker mode without altering Excel Template state; default broker `ZERODHA`, account type `SELF`, exchange selector hidden | Not Run |
| `MT-11` | P0 | Set Import Start Date (one-time prerequisite) | On `Broker Tradebook` tab; expand **First time importing...** card; enter `Account Holder` and `Start Date` (`yyyy-MM-dd`) | Click **Save Start Date**; repeat with same date; repeat with a different date | First & identical calls send `PUT /api/v1/me/portfolio/broker-import-starts` → `200` green `ui-alert`; different date returns `400` danger `ui-alert` preserving backend immutability message | Not Run |
| `MT-12` | P0 | Broker-specific file formats & extension switch guard | On `Broker Tradebook` tab | Pick `.xlsx` under `ZERODHA`, switch broker to `FYERS`, attempt `.xlsx` under `FYERS`, then pick `.csv` | Switching `ZERODHA` → `FYERS` clears mismatched `.xlsx`; `.xlsx` is rejected under `FYERS` (`FYERS tradebooks must be .csv files`); `.csv` accepted under `FYERS` | Not Run |
| `MT-13` | P0 | Zerodha `.xlsx` direct import (V2) | Valid Zerodha tradebook `.xlsx` dated on/after import start date; aliases registered; no blockers | Select `ZERODHA`, enter `Account Holder`, select `SELF`, attach `.xlsx`, click **Import Broker Tradebook** | `POST /api/v1/me/portfolio/transactions/broker-imports` omits `exchangeName`; progress bar shows; `200` summary displayed; portfolio refreshes | Not Run |
| `MT-14` | P0 | Upstox `.xlsx` direct import (V2) | Valid Upstox equity or MF statement `.xlsx` dated on/after import start date | Select `UPSTOX`, enter `Account Holder`, select `OUTSOURCED`, attach `.xlsx`, click **Import Broker Tradebook** | `POST .../broker-imports` sends `brokerName=UPSTOX`, `accountType=OUTSOURCED`, no `exchangeName`; `200` summary displayed | Not Run |
| `MT-15` | P0 | Fyers `.csv` direct import with conditional `NSE`/`BSE` exchange & `SELL`-only note | Valid Fyers UTF-8 `.csv` (`SELL` rows) dated on/after import start date | Select `FYERS` | Exchange radio group (`NSE`/`BSE`) and Fyers `SELL`-only info alert appear; `POST .../broker-imports` includes `exchangeName=NSE` or `BSE`; `200` summary displayed | Not Run |
| `MT-16` | P1 | Broker import `400` domain errors (missing start date, pre-start trade, unregistered alias) | Trigger each condition against backend | Submit broker import for each case | Danger `ui-alert` renders exact RFC 9457 `ProblemDetail.detail` (naming missing start date, row/date before start, or unregistered ISIN/symbol) without crashing | Not Run |
| `MT-17` | P1 | Broker import response with held trades (`B5`) | Import tradebook row resembling a hand-entered trade | Click **Import Broker Tradebook** | Amber `ui-alert` (`tone="warning"`) displays server summary and held-trade count; subsequent pre-upload blocker check displays open held-trades warning | Not Run |

---

## 3. API & Network Verification (`MT-18` – `MT-20`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-18` | P0 | Verify exact endpoint paths, HTTP methods & response types | DevTools Network tab open | Exercise Template Download, Excel Upload, Broker Import, Set Import Start Date, and Pre-upload Checks | `GET /api/v1/public/templates` (`blob`), `POST /api/v1/me/portfolio/transactions/uploads?quarter=Qx` (`text`), `POST /api/v1/me/portfolio/transactions/broker-imports` (`text`), `PUT /api/v1/me/portfolio/broker-import-starts` (`text`), `GET /api/v1/me/portfolio/temporary-transactions`, `GET /api/v1/me/portfolio/held-trades?page=0&size=1` | Not Run |
| `MT-19` | P1 | Verify `Content-Disposition` filename extraction | Network response includes `Content-Disposition: attachment; filename="transactions-template.xlsx"` | Click **Download Template** | Saved file matches header filename (falls back to `transactions-template.xlsx` if header absent) | Not Run |
| `MT-20` | P1 | Verify JWT Authorization header & no email/token leakage in URLs | Signed-in session; DevTools Network & Console open | Run both upload modes | Authenticated `/api/v1/me/...` calls include `Authorization: Bearer ...` header; no JWT, password, or PII in query strings or `console.log` | Not Run |

---

## 4. Error & Security Scenarios (`MT-21` – `MT-26`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-21` | P0 | HTTP `409 Conflict` concurrent trade collision (`G2`) | Simulate or trigger `409` on upload/broker import | Submit upload/import | Danger `ui-alert` titled `Concurrent trade collision` shows retry guidance; submit button re-enables for immediate retry | Not Run |
| `MT-22` | P0 | HTTP `5xx` preserves `Quote X-Request-Id` (`G7`) | Simulate `500` RFC 9457 `ProblemDetail` containing `Quote X-Request-Id <uuid>` | Submit upload/import | Danger `ui-alert` titled `Server error` displays the `ProblemDetail.detail` including the correlation ID | Not Run |
| `MT-23` | P1 | HTTP `401`, `403`, `413`, `429` & network offline errors | Simulate each status / toggle DevTools Offline | Trigger upload/import under each condition | `401`: Session expired; `403`: Not allowed; `413`: Server rejected file; `429`: Too many requests (formatted wait time); Offline: Connection problem; loading spinner stops cleanly | Not Run |
| `MT-24` | P0 | Guest / Demo account (`demo@wealthlens.com`) read-only guard | Signed in as demo user | Attempt Excel upload, Broker import, and Save Import Start Date | All three blocked client-side with `403` message; no mutating HTTP request sent; `getOpenHeldTradesCount` returns `0` without hitting backend | Not Run |
| `MT-25` | P1 | Oversized broker file (> 20 MB) rejected client-side | On `Broker Tradebook` tab | Pick a > 20 MB `.xlsx` (Zerodha) or `.csv` (Fyers) | Rejected client-side with `"Maximum size is 20 MB..."` before any network request | Not Run |
| `MT-26` | P2 | XSS safety in preview table & error banners | `.xlsx` containing `<script>alert(1)</script>` in `STOCK NAME` or `STOCK CODE` | Select file and inspect preview | Rendered as plain escaped text in table cells; no script execution | Not Run |

---

## 5. Pre-Upload Blockers (`MT-27` – `MT-28`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-27` | P0 | Pending temporary transactions block both modes | Account has >= 1 pending temporary transaction | Open Upload Transactions panel; check both `Excel Template` and `Broker Tradebook` tabs | Warning `ui-alert` (`Redrive pending transactions first`) visible above both tabs; both **Confirm & Upload** and **Import Broker Tradebook** are disabled | Not Run |
| `MT-28` | P0 | Open held trades block both modes (`D2`) | Account has >= 1 open held trade (`HELD` or `WAITING`) | Open Upload Transactions panel; check both tabs | Warning `ui-alert` (`Resolve held trades before importing`) displays exact count; both **Confirm & Upload** and **Import Broker Tradebook** are disabled | Not Run |

---

## 6. Accessibility & Responsive Checks (`MT-29` – `MT-30`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-29` | P1 | Keyboard navigation, focus rings & ARIA labels | Keyboard only (Tab, Shift+Tab, ArrowLeft/ArrowRight, Enter, Space) | Navigate mode tabs (`ui-tabs`), dropzones, broker/account-type/exchange radio groups, `Account Holder` input, Import Start Date collapsible button & date input | Arrow keys switch `ui-tabs`; Enter/Space triggers file dropzone; visible focus ring on interactive controls; labels associated via `for`/`id` and `aria-label` | Not Run |
| `MT-30` | P1 | Mobile & tablet responsive layout | Browser DevTools responsive viewport (`375px` mobile, `768px` tablet, `1280px` desktop) | Inspect both tabs, preview table, broker metadata grid, and action footers | Broker grid collapses cleanly to 1 column on mobile; action buttons stack full-width (`flex-col-reverse`); preview table scrolls horizontally without breaking page layout | Not Run |

---

## 7. Regression Checks (`MT-31` – `MT-32`)

| ID | Priority | Description | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| `MT-31` | P1 | Existing Investments Tracking tabs unaffected | Signed in on `/investments-tracking` | Switch across Portfolio Stocks, Current Transactions, Temporary Transactions (redrive), and Corporate Actions | All existing tabs load, filter, and behave identically to before this change | Not Run |
| `MT-32` | P2 | Auth & Navigation regression | Signed in | Navigate across Home, Portfolio Analytics, Tax Filing, Broker Charges, and back to Investments Tracking | No console errors, broken styles, or regressions in shared `ui-*` components | Not Run |

---

## Summary & Risk-Prioritized Execution Order

| Priority | Count |
|---|---|
| **P0 (Critical)** | 19 |
| **P1 (High)** | 11 |
| **P2 (Medium)** | 2 |
| **Total** | **32** |

### Riskiest Areas to Test First
1. **Template Download (`MT-01`, `MT-19`):** Previously 100% broken (`404`); verify live `GET /api/v1/public/templates` + `Content-Disposition` filename.
2. **Broker Tradebook Import & Fyers Exchange (`MT-11`–`MT-16`):** Brand-new multipart workflow, set-once start-date immutability, and strict Fyers-only `exchangeName` contract.
3. **Pre-Upload Blockers & Held-Trades Warning (`MT-08`, `MT-17`, `MT-27`, `MT-28`):** Ensure `GET /held-trades?page=0&size=1` blocks accurately and held-trade responses render amber `warn` instead of green `success`.
4. **Client Pre-Validation & `STOCK CODE` Preview (`MT-03`–`MT-05`):** Verify 20 MB cap, silent blank-row skipping, and `B4` validation against live backend rejection rules.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 5 Manual Test Checklist (32 cases across 7 areas, all initially `Not Run`). |

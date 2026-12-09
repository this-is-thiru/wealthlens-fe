# Phase 5 — Manual Test Checklist: Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`admin-isin-alignment`)

- **Feature slug:** `admin-isin-alignment` (Feature B, Row `#24`)
- **Branch:** `feature/admin-isin-alignment` (base `origin/development` `e3a21f7`; 4 local implementation commits `ce9a5f7`, `009aa69`, `e028e12`, `95ece20` — not pushed)
- **Automated Verification Status (Phase 4, Docker-Free Rule 11):** `npm run verify` ✅ · `npm run test:ci` ✅ (**94/94 files, 434/434 tests (+6 new), 76.05% line coverage** vs **76.02%** baseline on `origin/development` `e3a21f7`, `+0.03%`) · `npm run build` ✅.
- **Manual Execution Status:** **0 / 16 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance. Automated Vitest runs do not substitute for manual verification.

---

## 1. WI-1 — Admin Tax Job Failures Dead-Letter Queue (`W-488`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AI-01 | P0 | Initial load, pagination & empty state on **Open Job Failures** | Signed in as non-Demo `SUPER_USER` on `/admin` (default **Tax Jobs** tab); DevTools Network tab open | 1. Hard-refresh `/admin`.<br>2. Inspect `GET /api/v1/admin/tax/jobs/failures?page=0&size=10`.<br>3. If > 10 failures exist, click **Next** and **Previous**.<br>4. If 0 failures exist, inspect empty state. | Table displays `Job`, `Subject`, `Reason`, `Failed At`, `Action (Dismiss)` with total badge; pagination advances cleanly; empty state renders `<ui-empty-state>` (`No open job failures`). | Not Run |
| TC-AI-02 | P0 | Confirmed **Dismiss** (cancel vs confirm `204`) & in-flight lock | At least 1 open job failure visible | 1. Click **Dismiss** → click **Cancel** in confirmation dialog.<br>2. Click **Dismiss** → confirm.<br>3. Inspect Network tab (`DELETE /api/v1/admin/tax/jobs/failures/{id}`). | 1. Cancel fires **zero** HTTP requests.<br>2. Confirm sends `DELETE` with URL-encoded `{id}`, locks button while in-flight, receives `204 No Content`, and refreshes the queue (stepping back a page if the last row on page > 0 was dismissed). | Not Run |
| TC-AI-03 | P1 | Fetch error + inline **Retry** & `404` already-dismissed handling | Simulate `500` on `GET /jobs/failures` and `404` on `DELETE /jobs/failures/{id}` | 1. Trigger Refresh on `500` → inspect `role="alert"` → unblock and click **Retry**.<br>2. Dismiss a failure that returns `404`. | RFC 9457 error renders inside `role="alert"`; clicking **Retry** recovers cleanly; `404` surfaces cleanly without leaving button locked. | Not Run |

---

## 2. WI-2 — Admin ISIN Validity Dates (`W-521`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AI-04 | P0 | Register ISIN alias with `validFrom` / `validTo` (and verify non-ISIN hides dates) | On `/admin` → **Holdings & Instruments** → **Aliases** | 1. Select `ISIN` → verify `Valid From` & `Valid To` date inputs appear; enter `validFrom: 2024-01-01`, leave `validTo` blank → confirm register.<br>2. Switch kind to `SCRIP_CODE` → verify date inputs disappear and payload omits `validFrom`/`validTo`. | `ISIN` `POST /api/v1/admin/portfolio/instrument-aliases` sends `brokerName: null`, `validFrom: "2024-01-01"`, `validTo: null`. `SCRIP_CODE` sends `brokerName` and omits validity dates. Registry displays `2024-01-01 → Open`. | Not Run |
| TC-AI-05 | P0 | Inline **Edit Dates** (`PUT /isins/{isin}/validity`) & open-end reopen | At least 1 `ISIN` alias in registry table | 1. Click **Edit Dates** on an `ISIN` row.<br>2. Set `Valid From: 2024-01-01`, `Valid To: 2024-12-31` → click **Save Dates**.<br>3. Click **Edit Dates** again, clear both dates → click **Save Dates**. | 1. First save sends `PUT /api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity` `{ validFrom: "2024-01-01", validTo: "2024-12-31" }` → `200 OK` and updates table.<br>2. Second save sends `{ validFrom: null, validTo: null }` → reopens as `Open → Open`. | Not Run |
| TC-AI-06 | P0 | Client invalid date range (`validFrom > validTo`) & backend overlapping ISIN `400` refusal | On **Aliases** with two ISINs for the same stock code | 1. Enter `Valid From: 2025-06-01`, `Valid To: 2024-01-01` → click **Save Dates**.<br>2. Enter a date range overlapping another ISIN of the same stock code → click **Save Dates**. | 1. Inverted dates blocked client-side inside `role="alert"` with **zero** HTTP calls.<br>2. Overlapping range returns backend `400` RFC 9457 error rendered inside `role="alert"`; nothing changed. | Not Run |

---

## 3. WI-2 — Admin Stock Code Fold (`W-532`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AI-07 | P0 | Stock Code Fold mandatory Danger confirmation (cancel vs confirm) & 11-count receipt | On `/admin` → **Holdings & Instruments** → **Stock Code Fold** (5th sub-tab) | 1. Enter Source Code, Target Code, Target Name → click **Fold Stock Code** → click **Cancel**.<br>2. Click **Fold Stock Code** → confirm in Danger modal.<br>3. Inspect Network response and receipt grid. | 1. Cancel fires **zero** HTTP requests.<br>2. Danger dialog names source → target code + target name and states 11-table irreversibility.<br>3. Confirm sends `POST /api/v1/admin/portfolio/stock-codes/{stockCode}/fold` `{ toStockCode, toStockName }` and displays all 11 moved counts (`lots`, `transactions`, `heldTrades`, `saleOutcomes`, `aliases`, `fundShares`, `bondFacts`, `chargeProfiles`, `recordedCharges`, `corporateActions`, `guards`) inside `role="status"`. | Not Run |
| TC-AI-08 | P0 | Self-fold client guard & dual-ISIN backend `400` refusal | On **Stock Code Fold** sub-tab | 1. Enter identical Source & Target codes (`INFY` → `INFY`) → click **Fold Stock Code**.<br>2. Enter two codes that both have registered ISINs → confirm fold. | 1. Self-fold blocked client-side inside `role="alert"` (0 HTTP calls, no modal).<br>2. Dual-ISIN returns backend `400` RFC 9457 message inside `role="alert"`; nothing moved. | Not Run |

---

## 4. WI-3 — Corporate Actions `ISIN_CHANGE`, Conditional `toIsin` & Demerger ISIN (`W-523`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AI-09 | P0 | `ISIN_CHANGE` requires valid 12-char `toIsin` & displays in list/effect | Signed in on `/investments-tracking` → **Add Corporate Action** | 1. Select `ISIN Change (ISIN_CHANGE)`.<br>2. Submit with blank `toIsin` and then invalid `BAD` → observe client validation.<br>3. Enter valid 12-char ISIN (`INE009A01021`), ex-date → submit.<br>4. Inspect Corporate Actions list & detail modal. | 1. Blank/invalid `toIsin` blocked client-side (0 HTTP calls).<br>2. Valid submit sends `{ type: "ISIN_CHANGE", toIsin: "INE009A01021", ... }` → `200 OK`.<br>3. List filter includes `ISIN Change`; detail modal shows effect summary carrying quantity & cost over to `INE009A01021`. | Not Run |
| TC-AI-10 | P0 | Conditional `toIsin` visibility & blank-to-omit normalization | On **Add Corporate Action** | 1. Switch to `BONUS`, `DIVIDEND`, `BUYBACK`, `RIGHTS_ISSUANCE` → verify `New ISIN (toIsin)` input is hidden and `toIsin` key is absent from POST payload.<br>2. Switch to `STOCK_SPLIT` / `NAME_OR_SYMBOL_CHANGE`, leave `toIsin` blank (or whitespace) → submit.<br>3. Repeat with a valid 12-char `toIsin`. | Blank `toIsin` is **omitted** from JSON payload (never `""`); non-ISIN action types never include `toIsin`; valid `toIsin` is trimmed/uppercased and included cleanly. | Not Run |
| TC-AI-11 | P1 | `DEMERGER` optional child stock `isin` (valid vs blank-to-omit) | On **Add Corporate Action** → select `DEMERGER` | 1. Enter resulting company code + name + invalid ISIN (`123`) → submit.<br>2. Clear child ISIN (blank) → submit and inspect JSON.<br>3. Enter valid 12-char child ISIN → submit and inspect JSON. | Invalid child ISIN blocked client-side; blank child ISIN omitted from `demergerDetail.demergerStocks[0]` (never `""`); valid child ISIN sent uppercase. | Not Run |

---

## 5. WI-4 — Trades `isin` & Holdings Reconciliation `isinNotice` (`W-522`, `W-523`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AI-12 | P0 | Holdings Reconciliation `isinNotice` warning display (present vs absent) | Signed in on `/portfolio-analytics` → **Holdings Reconciliation** | 1. Upload a broker holdings statement where a line returns a non-null `isinNotice` (e.g. post-split/ISIN-change mismatch) alongside a normal line with `isinNotice: null`.<br>2. Inspect both rows in the discrepancy table. | Row with `isinNotice` displays compact `AlertTriangle` warning callout (`text-warning`, `role="status"`) directly below the broker ISIN; row without `isinNotice` renders cleanly with no empty box. | Not Run |
| TC-AI-13 | P1 | Optional `isin` on portfolio trade responses (no regression) | Signed in on `/investments-tracking` | 1. Inspect `GET /api/v1/me/portfolio/stocks` & temporary transactions responses containing `isin` (or `null` for FD/Insurance). | Tables render cleanly with zero console errors or deserialization issues for both populated and `null` `isin` values. | Not Run |

---

## 6. Authorization, Demo Isolation, Accessibility, Responsiveness & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-AI-14 | P0 | `SUPER_USER` isolation & Demo-mode restrictions | Test as Guest, Demo user, and ordinary `USER` | 1. Attempt direct navigation to `/admin`.<br>2. Inspect Network tab.<br>3. As Demo user, visit `/portfolio-analytics` → Holdings Reconciliation. | Guest/Demo/`USER` redirected away from `/admin` with zero `/api/v1/admin/*` requests; Demo user sees read-only notice on Holdings Reconciliation. | Not Run |
| TC-AI-15 | P1 | Keyboard accessibility, ARIA & RFC 9457 error presentation | On `/admin` (Tax Jobs, Aliases, Stock Code Fold) & `/investments-tracking` (Add Corporate Action) | 1. Tab through all new inputs, date pickers, inline Edit Dates controls, and buttons.<br>2. Verify `<label for>`, `scope="col"`, `type="button"`, `role="alert"`, and `role="status" aria-live="polite"`. | Full keyboard operation with visible focus states; zero unlabelled controls; all backend RFC 9457 `detail` errors read cleanly inside `role="alert"`. | Not Run |
| TC-AI-16 | P1 | Responsive layouts (`1440px`, `768px`, `375px`) & regression of existing `/admin` tabs | Resize viewport across Desktop, Tablet, and Mobile | 1. Inspect **Open Job Failures**, **Aliases** inline date editor, **Stock Code Fold** 11-count grid, **Add Corporate Action** `toIsin`, and **Holdings Reconciliation** `isinNotice`.<br>2. Switch across `Gazette Watch`, `Charges Admin`, `DPDP Privacy`, `Bond Facts`, `Fund Shares`. | All grids stack cleanly on mobile; tables scroll inside `overflow-x-auto` with zero page overflow; zero regressions in existing admin tabs or portfolio workflows. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 11 (`TC-AI-01`, `02`, `04`, `05`, `06`, `07`, `08`, `09`, `10`, `12`, `14`) | 0 | 11 |
| **P1 (High)** | 5 (`TC-AI-03`, `11`, `13`, `15`, `16`) | 0 | 5 |
| **Total** | **16** | **0** | **16** |

**Riskiest areas to test first:**
1. **`TC-AI-07` & `TC-AI-08` (Stock Code Fold):** Verify mandatory Danger confirmation, 11-table receipt counts, self-fold guard, and dual-ISIN refusal.
2. **`TC-AI-04`, `TC-AI-05`, `TC-AI-06` (ISIN Validity):** Verify `validFrom`/`validTo` open-end `null` handling, client date-order guard, and backend overlap `400` error display.
3. **`TC-AI-09` & `TC-AI-10` (Corporate Actions `toIsin`):** Verify `ISIN_CHANGE` required `toIsin` and strict blank-to-omit normalization (never sending `""`).
4. **`TC-AI-01`, `TC-AI-02` (Tax Job Failures):** Verify dead-letter pagination, confirmed `DELETE` (`204`), and `404` handling.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 5 Manual Test Checklist (`TC-AI-01`–`TC-AI-16`, all `Not Run`) for `admin-isin-alignment`. |

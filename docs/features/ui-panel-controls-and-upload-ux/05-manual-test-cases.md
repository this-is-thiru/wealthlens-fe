# Phase 5 — Manual Test Checklist: Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

- **Feature slug:** `ui-panel-controls-and-upload-ux` (Row `#29`)
- **Branch:** `feature/ui-panel-controls-and-upload-ux` (7 local commits, HEAD `99c5524`)
- **Status:** All manual test cases are **Not Run** (documentation-only phase).

---

## 1. Floating Page Quick Actions Dock (Part A)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-UX-01** | P0 | Dock visibility threshold (`>= 2` vs `< 2` panels) | Signed in; browser open | 1. Navigate to `/home` and `/admin` (`< 2` expansion panels).<br>2. Navigate to `/investments-tracking`, `/broker-charges`, `/portfolio-analytics`, `/tax-filing`, and `/settings` (`>= 2` panels each). | 1. Right-edge dock is **not rendered** on `/home` or `/admin`.<br>2. Compact right-edge floating dock appears on all 5 multi-panel pages and automatically updates when switching routes. | Not Run |
| **TC-UX-02** | P0 | Expand All / Collapse All synchronization | On `/investments-tracking` (4 independent panels) | 1. Click **Collapse** in the right-edge dock.<br>2. Manually expand 1 panel.<br>3. Click **Expand** in the right-edge dock.<br>4. Click **Collapse** again. | 1. All 4 panels collapse simultaneously; dock switches icon to `chevrons-up-down` and label to `Expand` (`aria-pressed="false"`).<br>2. Dock stays in `Expand` state (mixed panels).<br>3. All 4 panels expand; dock switches to `chevrons-down-up` and `Collapse` (`aria-pressed="true"`).<br>4. All 4 panels collapse again cleanly. | Not Run |
| **TC-UX-03** | P1 | Dock keyboard accessibility, focus ring & responsive mobile layout | Desktop (`1440px`) and mobile (`375px`) viewports on `/investments-tracking` | 1. Tab to the right-edge dock button and press `Enter` / `Space`.<br>2. Resize viewport to `375px` and scroll through tables/forms. | 1. Visible emerald `focus-visible` ring; `Enter`/`Space` toggles all panels; `aria-label` toggles between `"Collapse all sections"` and `"Expand all sections"`.<br>2. At `375px`, dock collapses to compact icon-only pill (`sm:block` hides text label) flush to `right-0` (`z-30`, below modals/toasts) without obscuring horizontal scrolling. | Not Run |

---

## 2. Error-Triggered Auto-Guided Import Start Date Flow (Part B)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-UX-04** | P0 | No proactive Start Date clutter on Step 1 | Signed in; navigate to `/investments-tracking`; expand **Import Broker Tradebook** | 1. Select `ZERODHA`, `UPSTOX`, and `FYERS` in Step 1. | Step 1 header does **not** render *"First time for `<BROKER>`? Set Import Start Date"* by default; user proceeds directly via **Continue to Upload**. | Not Run |
| **TC-UX-05** | P0 | Missing-import-start `400` auto-guides to Start Date form & preserves file | First-time broker/holder with no start date set on backend | 1. Confirm Step 1 for `FYERS (NSE) · Self`.<br>2. Drop a valid Fyers `.csv` and click **Import FYERS Tradebook**.<br>3. Observe UI transition. | 1. Backend returns `400` (`No import start is set for FYERS... PUT /api/v1/me/portfolio/broker-import-starts first`).<br>2. UI shows amber warning toast (`Import start date required`) and **automatically opens** the amber-bordered Set Import Start Date form in Step 1 naming `FYERS (NSE) · Self` and the dropped filename (file is preserved, not lost). | Not Run |
| **TC-UX-06** | P0 | Successful Start Date save auto-returns to Step 2 with file & preview intact | Immediately after **TC-UX-05** with Start Date form open | 1. Pick a valid date (e.g. `2025-04-01`) and click **Save Start Date**.<br>2. Observe UI transition.<br>3. Click **Import FYERS Tradebook**. | 1. `PUT /api/v1/me/portfolio/broker-import-starts` returns `200`; success toast shown.<br>2. Start Date form closes and UI **automatically returns to Step 2** with the dropped `.csv` and live preview table intact.<br>3. Clicking **Import FYERS Tradebook** succeeds cleanly. | Not Run |
| **TC-UX-07** | P1 | Start Date close `×` button & broker/holder switch reset | Start Date form open in Step 1 | 1. Click the `×` close button on the Start Date form.<br>2. Re-trigger Start Date form, then switch Broker or Account Holder. | 1. Form closes cleanly and clears `returnToUploadAfterStartSave`.<br>2. Switching Broker or Account Holder immediately closes the Start Date form, clears any prior Start Date error, and re-checks the new `(broker, holder)` state. | Not Run |

---

## 3. User-Scoped Storage, Isolation & Sign-Out Cleanup (Part B)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-UX-08** | P0 | User-scoped `localStorage` isolation & sign-out wipe | DevTools Application → Local Storage open | 1. Save a start date or complete an import as User A (`wealthlens_broker_import_starts` written with `owner: "usera@..."`).<br>2. Sign out.<br>3. Sign in as User B (or verify key). | 1. Envelope stores `{ owner, entries }` keyed by `${brokerName}::${holderId \|\| 'SELF'}`.<br>2. Signing out (`AuthService.clearLocalSession()`) immediately removes `wealthlens_broker_import_starts` from `localStorage`.<br>3. User B never sees User A's entries; demo account (`demo@wealthlens.com`) never writes to storage. | Not Run |
| **TC-UX-09** | P1 | Stale local flag cleared on missing-start-date `400` | Manually seed `wealthlens_broker_import_starts` with a broker that has no backend start date | 1. Attempt to import for that broker. | Missing-start-date `400` removes the stale entry from `localStorage` and automatically opens the Start Date form. | Not Run |

---

## 4. Upload Tradebook Simplifications (Part C)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-UX-10** | P0 | Single-holder `Account: Self` pill vs multi-holder dropdown | Account A with only `Self` (1 holder); Account B with `Self` + family holder (2+ holders) | 1. Inspect Step 1 on Account A.<br>2. Inspect Step 1 on Account B. | 1. Account A renders compact `h-[42px]` read-only `Account: Self` pill (no 1-option `<p-select>` dropdown), aligned flush with Broker pills.<br>2. Account B renders PrimeNG `<p-select>` dropdown defaulting to `Self`. | Not Run |
| **TC-UX-11** | P0 | Header mismatch detection & 1-click `Switch to <BROKER>` | Step 1 confirmed for `UPSTOX` (`.xlsx`) | 1. Drop a **Zerodha** `.xlsx` tradebook.<br>2. Observe `Header check` warning banner.<br>3. Click **`Switch to ZERODHA`**. | 1. Amber `Header check` alert reports *"this file looks like a ZERODHA tradebook"* and displays **`Switch to ZERODHA`** + **`Change Broker`**.<br>2. Clicking **`Switch to ZERODHA`** updates broker to `ZERODHA`, updates Step 1 summary bar, and **automatically re-parses** the already-dropped file cleanly (warning disappears; proper Zerodha headers & rows render). | Not Run |
| **TC-UX-12** | P1 | `BUY / SELL` count summary badges above preview table | Drop a tradebook containing both BUY and SELL rows (e.g. 3 BUY, 2 SELL) | 1. Inspect the bar above the preview table. | Compact emerald `3 BUY` and red `2 SELL` badges appear beside `Showing 5 of 5 rows`. When a file has neither BUY nor SELL values, badges are omitted. | Not Run |

---

## 5. Error Handling, Security & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| **TC-UX-13** | P1 | Non-start-date `400` / `409` / `500` errors stay in Step 2 | Trigger a normal validation `400` (e.g. bad row) or `500` during import | 1. Attempt import. | Error stays in Step 2 as a red alert (`Couldn't process file` / server message); does **not** falsely redirect to the Start Date form. | Not Run |
| **TC-UX-14** | P1 | Demo-mode refusal & regression on existing `/investments-tracking` panels | Sign in as Demo user and as real user | 1. Verify Demo mode refuses `PUT /broker-import-starts` and `POST /broker-imports` with `403` and writes nothing to `localStorage`.<br>2. Verify Holdings, Pending/Corporate Actions, Property Sales, and duplicate-import amber warning (`0 recorded, N already recorded`) still work identically. | All existing flows work with zero console errors or regressions. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | IDs |
|---|---|---|
| **P0** | 8 | `TC-UX-01`, `TC-UX-02`, `TC-UX-04`, `TC-UX-05`, `TC-UX-06`, `TC-UX-08`, `TC-UX-10`, `TC-UX-11` |
| **P1** | 6 | `TC-UX-03`, `TC-UX-07`, `TC-UX-09`, `TC-UX-12`, `TC-UX-13`, `TC-UX-14` |
| **Total** | **14** | **14/14 Not Run** (`8 P0`, `6 P1`) |

**Riskiest areas to test first:**
1. **`TC-UX-05` & `TC-UX-06`:** Missing-import-start `400` auto-guiding into the Start Date form (file preserved) and auto-returning straight to Step 2 after saving.
2. **`TC-UX-01` & `TC-UX-02`:** Floating right-side Expand/Collapse All dock appearing only on pages with `>= 2` panels and keeping all independent panels in sync.
3. **`TC-UX-11`:** Dropping a Zerodha `.xlsx` while `UPSTOX` is selected and verifying 1-click **`Switch to ZERODHA`** re-parses without losing the file.
4. **`TC-UX-08`:** `localStorage` owner isolation and complete wipe on sign-out.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Created Phase 5 manual test checklist (`TC-UX-01`–`TC-UX-14`, all marked **Not Run**). |

# Manual Test Checklist — Transactions & Corporate Actions UX Simplification (`transactions-corporate-actions-ux`)

| Field | Value |
|---|---|
| Slug | `transactions-corporate-actions-ux` |
| Branch | `feature/transactions-corporate-actions-ux` |
| Date | 2026-12-16 |
| Overall Status | **Not Run** (all 12 cases pending live browser/backend execution) |

---

## 1. 3-Tab Structure & Corporate Actions Ordering (`WI-1`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-TCA-01 | P0 | 3 task-oriented tabs render cleanly with zero feature loss | Signed in on `/investments-tracking`. | Inspect the **Transactions & Corporate Actions** tabs. | Exactly 3 tabs appear: `Pending Trades` (with badge when `> 0`), `Corporate Actions`, and `Trade Fixes & History`. | Not Run |
| TC-TCA-02 | P0 | Corporate Actions tab shows *Apply for Quarter* first and compact catalog below | Open `Corporate Actions` tab. | Scroll top-to-bottom. | *Apply corporate actions for a quarter* form is at the top; *Registered Actions* catalog is below with a single compact overview card (no admin *Execution order* card and no stale `"Temporary tab"` text). | Not Run |
| TC-TCA-03 | P1 | Admin Portal `/admin/corporate-actions` still shows *Execution order* card | Signed in as `SUPER_USER`, open `/admin/corporate-actions`. | Inspect overview cards. | Both *Registry overview* and *Execution order* cards remain visible in Admin Portal (`adminMode = true`). | Not Run |
| TC-TCA-04 | P1 | `Trade Fixes & History` sub-toggle switches between Amendments and Rebuild History | Open `Trade Fixes & History` tab. | Toggle between `Void / Amend & Audit Log` and `Holding Rebuild History`. | Both views render cleanly without errors; `Holding Rebuild History` shows read-only lot corrections. | Not Run |

---

## 2. Self-Guided Pending Trades (`WI-2`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-TCA-05 | P0 | `Release` button is disabled when 0 pending trades exist and shows tooltip | Signed in with 0 pending trades on `Pending Trades` tab. | Hover over `Release` button and inspect empty state. | `Release` is disabled and shows tooltip `"Re-check waiting trades and move ready rows into your portfolio"`. Empty state shows `"All caught up"` with **Apply Corporate Actions** and **Fix a Recorded Trade** quick links that switch tabs. | Not Run |
| TC-TCA-06 | P0 | `AWAITING_CORPORATE_ACTION` row has 1-click **Apply Corporate Actions →** shortcut | At least 1 pending trade with `reasonCode = AWAITING_CORPORATE_ACTION`. | Click **Apply Corporate Actions →** on that row. | Switches directly to `Corporate Actions` tab with the *Apply for Quarter* form immediately visible at the top. | Not Run |
| TC-TCA-07 | P1 | Post-import auto-focus switches to `Pending Trades` when rows are held | Start on `Corporate Actions` tab with 0 pending trades; upload a tradebook that produces held rows. | Wait for import completion. | Pending badge updates to `N` and tab automatically switches to `Pending Trades`. | Not Run |

---

## 3. Searchable Recorded-Trade Picker in Amendments (`WI-3`)

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-TCA-08 | P0 | Search and select a recorded trade to auto-fill `transactionId` | Signed in with recorded trades on `Trade Fixes & History` tab. | 1. Type a stock code/broker/date in the search box.<br>2. Click a trade row.<br>3. Verify selected summary pill and click **Change**. | Matching non-voided trades filter live; clicking selects the trade and enables Submit once reason (and amend fields) are filled; **Change** returns to the picker. Already-voided trades do not appear. | Not Run |
| TC-TCA-09 | P0 | Submit `VOID` / `AMEND` using a picked trade | Select a recorded trade, enter reason, click Submit, confirm Danger modal. | Verify Network request and UI refresh. | `POST /api/v1/me/portfolio/transactions/{id}/amendments` uses the picked trade's ID; on success, selected trade clears and both Amendment History and picker list refresh. | Not Run |
| TC-TCA-10 | P1 | Manual UUID fallback toggle works (including API error fallback) | On `Trade Fixes & History` tab. | Click **Enter Transaction ID manually**, type a UUID, and toggle back. | Switches cleanly between manual UUID input and recorded trade picker; if `getUserTransactions()` fails, shows non-blocking warning and allows manual UUID entry. | Not Run |

---

## 4. Accessibility, Responsiveness & Regression

| ID | Priority | Title | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-TCA-11 | P2 | Responsive layout at `375px` mobile & `1440px` desktop | Check all 3 tabs at both viewport widths. | Inspect tabs, sub-toggle, trade picker list, and empty state buttons. | No horizontal overflow; picker scrolls cleanly within `max-h-48`. | Not Run |
| TC-TCA-12 | P2 | Keyboard navigation & form labels | Tab through Trade Picker search, toggle, `<ui-select>`, and buttons. | Verify focus rings and `<label for="...">` associations. | Every input has a valid associated label and visible keyboard focus state. | Not Run |

---

## Summary
- **Total Cases:** 12 (`P0`: 6, `P1`: 4, `P2`: 2)
- **Execution Status:** **0 / 12 Run** (`12 Not Run`)
- **Riskiest Areas to Test First:**
  1. `TC-TCA-08` & `TC-TCA-09` (Searchable Trade Picker selection, voided-trade exclusion, and real `VOID`/`AMEND` submission)
  2. `TC-TCA-02` & `TC-TCA-06` (Corporate Actions primary-action-first layout + 1-click jump from `AWAITING_CORPORATE_ACTION` row)
  3. `TC-TCA-05` & `TC-TCA-07` (`Release` disabled at 0 + post-upload auto-focus on held rows)

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Created Phase 5 manual test checklist (12 cases, all marked `Not Run`). |

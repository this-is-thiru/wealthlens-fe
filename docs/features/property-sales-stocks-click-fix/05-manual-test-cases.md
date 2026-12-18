# Manual Test Cases — Property Sales, Portfolio Stocks & `(clicked)` Alignment

**Environment:** local / development · **Build/commit:** uncommitted working tree on `feature/property-sales-stocks-click-fix` · **Tested by:** Thiru · **Date:** —
**Status values:** PASS · FAIL · BLOCKED · SKIPPED · Not Run

## Summary
| Priority | Cases | Pass | Fail | Not Run |
|---|---:|---:|---:|---:|
| P1 | 15 | 0 | 0 | 15 |
| P2 | 9 | 0 | 0 | 9 |
| P3 | 3 | 0 | 0 | 3 |
| **Total** | **27** | **0** | **0** | **27** |

**Test these first (highest risk):**
1. **TC-FN-01 / TC-FN-02:** Real button clicks in Property Sales, Broker Import, and ITR Workspace panels.
2. **TC-CMP-01 / TC-CMP-02:** Recording a received-mode property sale (`GIFT` / `INHERITANCE` / `PARTITION`) and a `PURCHASE` sale with improvements, agreement, and pre-2001 valuation (verify HTTP 200 and Network payload).
3. **TC-FN-06 / TC-FN-07:** Portfolio Stocks composite row expansion (same stock across two brokers), search across stock name/broker/holder, and Excel export (`/stocks/download`).

---

## 1. Functional — Dead Button Fixes (`(clicked)` → `(click)`)
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-01 | Property Sales buttons respond to clicks | Signed-in real user on Investments Tracking → Property Sales | 1. Click **Record Sale**. 2. Click **Cancel**. 3. Click **Refresh**. 4. If paginated, click **Next** / **Prev**. | Form opens on Record Sale, closes on Cancel, Refresh triggers `GET /properties/sales`, pagination navigates pages. | P1 | Not Run | |
| TC-FN-02 | Broker Import & ITR Tax Filing buttons respond to clicks | Signed-in real user on Broker Import panel and Tax Filing ITR panels | 1. On Broker Import, click **Save Start Date** and **Import**. 2. On Tax Filing ITR Workspace / Computation / Diagnostics / Documents / Salary Import / References / Erasure panels, click primary & refresh buttons. | Every `<ui-button>` fires its handler and network request (no silent no-ops). | P1 | Not Run | |

---

## 2. Functional & Backend Compatibility — Property Sales
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-CMP-01 | Record a `PURCHASE` sale with all 8 expenses, improvements, valuation & agreement | Signed-in real user | 1. Open Record Sale form. 2. Fill Property Name, Mode = `Purchase`, Acquired `1998-06-01`, Cost `500000`, all 4 acquisition expenses. 3. Fill Sold `2025-09-01`, Consideration `9000000`, SDV `9100000`, all 4 transfer expenses. 4. Add an improvement (`2012-08-10`, `400000`). 5. Enable Pre-2001 Valuation and Prior Sale Agreement with a payment (`RTGS`). 6. Click **Record Sale**. | `POST /api/v1/me/portfolio/properties/sales` returns `200`; payload uses `improvedOn`/`costRupees`, `valuation`, `agreement.payments`, and all 8 expense keys; new row appears in table. | P1 | Not Run | |
| TC-CMP-02 | Record a received-mode sale (`GIFT`, `WILL`, `INHERITANCE`, `PARTITION`, `LIQUIDATION`, `DISSOLUTION`) | Signed-in real user | 1. Open form, select Mode = `Purchase`, type Acq. Stamp Duty `50000`. 2. Switch Mode to `HUF Partition` (or `Gift` / `Inheritance`). 3. Verify own Cost and own Acquisition Expenses are hidden. 4. Enter Received On, Previous Owner Acquired On, Cost (not FMV), previous-owner expenses & improvement. 5. Submit. | Request sends `costRupees: 0`, `acquisitionExpenses: {}`, and `previousOwner` with `acquisitionExpenses` and `improvements`; backend accepts with `200`. | P1 | Not Run | |
| TC-CMP-03 | Record received-mode sale using Previous Owner FMV (unknown cost) | Signed-in real user | 1. Select Mode = `Inheritance`. 2. Leave Previous Owner Cost blank and enter Previous Owner FMV `800000`. 3. Submit. | Request sends `previousOwner.costRupees: null` and `previousOwner.fairMarketValueRupees: 800000`; backend returns `200`. | P1 | Not Run | |
| TC-FN-03 | View Property Sale Details & plain-English labels | At least 1 recorded sale with expenses/improvements | 1. Inspect table columns. 2. Click **Details** on a row. 3. Click **Hide**. | Mode and Kind show plain-English labels (e.g., `Purchase`, `Other Land or Building`); holding period, total expenses, and improvements count/total appear; Details drawer displays full breakdown cleanly. | P2 | Not Run | |
| TC-FN-04 | Delete a recorded Property Sale | At least 1 recorded sale | 1. Click **Delete** on a row. 2. Cancel confirmation dialog -> row remains. 3. Click **Delete** again and confirm Danger dialog. | `DELETE /api/v1/me/portfolio/properties/sales/{id}` returns `200`; row is removed and list refreshes. | P1 | Not Run | |
| TC-FN-05 | Property Sales empty state help message | User with 0 recorded property sales | 1. Open Property Sales panel. | Empty state displays title `"No property sales recorded"` AND help message `"Record land or building sales here..."`. | P2 | Not Run | |

---

## 3. Validation — Property Sales
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-VAL-01 | Reject same-day sale date | Open Record Sale form | 1. Enter `Acquired On = 2025-05-01` and `Sold On = 2025-05-01`. 2. Click **Record Sale**. | Inline error next to Sold On: `"Sale date must be after the acquired date."`; no API call sent. | P1 | Not Run | |
| TC-VAL-02 | Reject both Previous Owner Cost and FMV filled | Open form, Mode = `Gift` | 1. Enter both Previous Owner Cost `500000` and FMV `600000`. 2. Click **Record Sale**. | Inline error: `"Enter either previous owner cost or fair market value, not both."`; no API call sent. | P1 | Not Run | |
| TC-VAL-03 | Reject improvement date outside ownership window | Open form | 1. Enter Acquired `2020-01-01`, Sold `2025-01-01`. 2. Add improvement dated `2019-06-01` or `2025-06-01`. 3. Click **Record Sale**. | Inline error next to improvement date citing valid range; no API call sent. | P2 | Not Run | |
| TC-VAL-04 | Reject agreement payments exceeding sale consideration | Open form, Prior Sale Agreement enabled | 1. Set Sale Consideration `1000000`. 2. Add payment of `1200000`. 3. Click **Record Sale**. | Inline error: `"Total agreement payments cannot exceed the sale consideration."`; no API call sent. | P2 | Not Run | |

---

## 4. Functional & API Integration — Portfolio Stocks
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-FN-06 | Columns, summary totals & plain-English asset types | Signed-in user with holdings across brokers/holders | 1. Open Portfolio Stocks panel. | Table shows Stock (name + code), Broker, Holder, Asset Type (plain English), Quantity, Invested, Avg ₹, Charges, % Share (no Bought/Sold/Net ₹/Txns columns). Summary strip above table shows matching Holdings count, Total Invested, and Total Charges. | P1 | Not Run | |
| TC-FN-07 | Composite row key prevents collision across brokers | User holds same stock (e.g., `INFY`) in `ZERODHA` and `UPSTOX` | 1. Expand the `ZERODHA` `INFY` row. 2. Observe the `UPSTOX` `INFY` row and inner transactions. | Only the `ZERODHA` row expands; inner table displays only `ZERODHA` transactions for `INFY`; `All / BUY / SELL` buttons filter inner transactions. | P1 | Not Run | |
| TC-FN-08 | Search matches name, code, broker, holder & asset type with debounce | Signed-in user with multiple holdings | 1. Type a stock name (e.g., `"Infosys"`), then a broker, then an asset type (`"Mutual Fund"`). 2. Watch Network tab while typing quickly. | Matching rows appear for all 5 attributes; rapid typing does not fire per-keystroke overlapping API requests. | P1 | Not Run | |
| TC-API-01 | Filtered `/assets/search` excludes 0-quantity fully sold stocks | User has at least one fully sold stock in history | 1. Select a Broker or Asset Type filter. 2. Inspect returned rows. | No row with `Quantity = 0` appears in the table. | P1 | Not Run | |
| TC-API-02 | Rapid filter switching cancels stale requests | Slow network throttling in DevTools | 1. Select Broker A, then immediately switch to Broker B before Broker A finishes. | Final rendered table reflects Broker B only; Broker A's late response does not overwrite it. | P2 | Not Run | |
| TC-API-03 | Export holdings to Excel via `/stocks/download` | Signed-in real user with holdings | 1. Click **Export (.xlsx)** (with and without a Broker filter). | `POST /api/v1/me/portfolio/stocks/download` sends `{ entityName: "assets", selectedColumns: [], queryFilters: [...] }`; browser downloads `.xlsx` file and shows success toast. | P1 | Not Run | |
| TC-UI-01 | Long expanded rows are not clipped at 3000px | Holding with 30+ transactions or multiple expanded rows | 1. Expand multiple rows or a stock with many transactions. 2. Scroll to the bottom of the panel. | All expanded rows and pagination controls remain visible with no vertical cutoff. | P2 | Not Run | |

---

## 5. Error Handling & Resilience
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-ERR-01 | Property Sales API error (`400` duplicate / `500`) | Trigger duplicate sale or simulate `500` via DevTools | 1. Submit an already-recorded sale or block `GET /properties/sales`. | Inline error banner displays server detail; Retry button works; no silent mock fallback for real users. | P1 | Not Run | |
| TC-ERR-02 | Portfolio Stocks load / export error (`500` / network offline) | Block `/stocks` or `/stocks/download` in DevTools | 1. Refresh holdings or click Export while blocked. | Inline danger alert with working **Retry** button for load errors; error toast for export failures; loading/exporting spinners reset cleanly. | P2 | Not Run | |
| TC-ERR-03 | Double-submit prevention | Slow network throttling | 1. Click **Record Sale** or **Export (.xlsx)** rapidly twice. | Button disables while in-flight (`saving()` / `exporting`); only one request is sent. | P2 | Not Run | |

---

## 6. Security & Demo Mode Isolation
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-SEC-01 | Demo mode blocks Property Sales mutations & Stocks export | Signed in as Demo user | 1. Open Property Sales and Portfolio Stocks. | Record Sale, Delete, and Export (.xlsx) buttons are disabled; no mutation requests are sent. | P1 | Not Run | |
| TC-SEC-02 | No sensitive data or raw API paths leaked in UI/console | Authenticated user | 1. Exercise both panels and inspect console & error messages. | No tokens, emails, or unhandled exceptions logged; error banners show clean user-facing text. | P2 | Not Run | |

---

## 7. UI Consistency, Responsiveness, Accessibility & Regression
| ID | Scenario | Preconditions / test data | Steps | Expected result | Priority | Status | Notes |
|---|---|---|---|---|---|---|---|
| TC-UI-02 | Mobile & tablet responsiveness (375px / 768px / 1440px) | DevTools responsive mode | 1. View Property Sales form/table and Portfolio Stocks summary/table at 375px, 768px, and 1440px. | Form grids stack cleanly without horizontal overflow; tables scroll horizontally inside their bordered containers. | P3 | Not Run | |
| TC-UI-03 | Keyboard navigation & inline error accessibility | Keyboard only (`Tab`, `Enter`, `Space`) | 1. Tab through Property Sales form and trigger validation errors. | All inputs have associated `<label for>`, invalid inputs have `aria-invalid="true"`, alerts use `role="alert"`. | P3 | Not Run | |
| TC-REG-01 | Other `app-expansion-panel` sections across Investments Tracking & Settings | Signed-in user | 1. Expand and collapse other panels (e.g., Broker Import, Trade Amendments, Upload Tradebook). | Panels expand/collapse smoothly with no layout regression from the grid-rows animation change. | P3 | Not Run | |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-17 | Created comprehensive manual test checklist (27 cases, all `Not Run`) |

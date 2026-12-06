# Phase 5 — Manual Test Checklist: Portfolio Analytics Alignment

> **Branch:** `feature/portfolio-analytics-alignment`  
> **Status Legend:** `Not Run` | `Pass` | `Fail` | `Blocked`  
> **Environment Column:** Distinguishes **Manual Browser (UI / Demo)** checks from **Requires Live Backend / Test Data** checks (where real JWT-authenticated backend responses or Network tab throttling/failure injection are needed).

---

## 1. Overview (KPIs, Asset Allocation, Performance Metrics, Date Filters & States)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-OV-01` | P0 | Live Backend | All-time KPIs & Asset Allocation from authoritative server endpoints | Signed in as real user with recorded buys, sells, and open holdings; DevTools Network tab open. | 1. Open `/portfolio-analytics` with Period = `All time`.<br>2. Inspect Network calls and Overview KPIs + Asset Allocation chart. | Fires `GET /api/v1/me/portfolio/analytics/portfolio-summary`, `/asset-allocation`, and `/performance-metrics`. Source badge shows **Server-calculated (All time)**. Invested, Realized P&L, and Holdings match server JSON. | Not Run |
| `TC-OV-02` | P0 | Live Backend | Unavailable valuation fields rendered as `—` (never `₹0`) | Signed in as real user (backend returns `currentPortfolioValue: null`, `winLossRatio: null` when 0 losses). | 1. Inspect the **Current Value** KPI card and **Win/Loss Ratio** in Trading Performance. | Current Value shows **`—`** with subtitle **"Live price unavailable"** (never `₹0.00`). Win/Loss Ratio shows **`—`** when `lossCount === 0`. | Not Run |
| `TC-OV-03` | P1 | Live Backend | Server Performance Metrics & `stockName` resolution | Signed in as real user with >= 1 closed trade outcome (`bestPerformingStock.stockName === null`). | 1. Inspect the **Trading Performance** card on Overview. | Displays Closed Outcomes, Wins/Losses/Even, Avg Win, Avg Loss, Avg Hold Period (days), Turnover, and Best/Worst Performing Stock resolved to human-readable `stockName` (or `stockCode` fallback). | Not Run |
| `TC-OV-04` | P1 | Manual Browser (UI / Demo) | Date-filter switching (`All time` → `Last 30 days` / `Custom range` → `Reset`) | Open `/portfolio-analytics` (real or demo). | 1. Change Period dropdown to `Last 30 days`, then `Custom range` (`from` / `to`).<br>2. Click chip `X` or **Reset**. | Source badge switches to **Client-filtered**, KPIs & charts recompute for the date window, and **Reset** restores `All time` + **Server-calculated (All time)** badge. | Not Run |
| `TC-OV-05` | P0 | Live Backend | Loading skeletons & partial/full error + Retry | Signed in as real user; throttle network or block `/portfolio/stocks` / `/portfolio/analytics/*` in DevTools. | 1. Reload `/portfolio-analytics` on Slow 3G.<br>2. Block `/portfolio/stocks` (500) and reload.<br>3. Unblock and click **Retry**. | Loading skeletons display during fetch. Blocking core API shows inline `role="alert"` error banner (**Unable to load portfolio data**) with **Retry** button and **zero mock data**. Clicking **Retry** recovers cleanly. | Not Run |

---

## 2. XIRR Calculator Panel (`POST /api/v1/me/portfolio/analytics/xirr`)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-XI-01` | P0 | Live Backend | Realized-only XIRR default on load | Signed in as real user with closed trades and >= 1 open holding. | 1. Open Overview and inspect the **XIRR Return** panel and Network payload for `POST /api/v1/me/portfolio/analytics/xirr`. | Request sends `{ "currentPrices": [] }`. Badge reads **`Realized-only XIRR`** (never total portfolio XIRR). Displays `Converged` / `Did not converge`, `cashFlowsCount`, `calculationDate`, and backend `message` listing excluded unpriced holdings. | Not Run |
| `TC-XI-02` | P0 | Live Backend | Optional current-price inputs & open-position XIRR | Open XIRR panel with open holdings listed. | 1. Click **Include open positions**.<br>2. Enter valid positive prices for open holdings and click **Calculate XIRR**.<br>3. Click **Reset to Realized-only**. | Sends `{ currentPrices: [{ stockCode, price }] }`. When `includesOpenPositions === true`, badge switches to **`Portfolio XIRR (includes open positions)`**. Reset clears inputs and re-queries `{ currentPrices: [] }`. | Not Run |
| `TC-XI-03` | P1 | Manual Browser (UI / Demo) | Invalid price validation & error/retry state | Open XIRR price editor. | 1. Enter `0` or `-100` for a holding and click **Calculate XIRR**.<br>2. Block `POST .../xirr` (500) and trigger calculate; click **Retry**. | Inline `role="alert"` validation blocks negative/zero price without firing HTTP. On HTTP failure, inline error banner + **Retry** appears and recovers on retry. | Not Run |

---

## 3. Tax & Capital Gains Tab (Client FIFO + Disclaimer)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-TX-01` | P0 | Manual Browser (UI / Demo) | **"Estimated (client FIFO)"** disclaimer & preserved FIFO tables | Open `/portfolio-analytics` → **Tax & Capital Gains** tab. | 1. Inspect disclaimer banner, 4 KPI cards, By-FY table, By-Asset-Type table, and FIFO Matching Log.<br>2. Click **Open Tax Filing** link. | Prominent amber banner displays **"Estimated (client FIFO)"** and limitations (12m/36m, flat 20%/12.5%, no grandfathering/corporate-action adjustments). All existing FIFO tables render unchanged. Link navigates to `/tax-filing`. | Not Run |

---

## 4. Current Holdings Tab (`GET /api/v1/me/portfolio/stocks` + `X-Held-Trades`)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-HL-01` | P0 | Live Backend | Single `/portfolio/stocks` call covers all asset types (including Mutual Funds) | Signed in as real user holding both Equities and Mutual Funds; DevTools Network tab open. | 1. Open `/portfolio-analytics` → **Current Holdings** tab.<br>2. Inspect Network tab and asset-type filter dropdown. | Calls `GET /api/v1/me/portfolio/stocks` **once** (zero calls to `/portfolio/mutual-funds`). Both Equities and Mutual Funds appear without duplication; search & asset-type filter work cleanly. | Not Run |
| `TC-HL-02` | P0 | Live Backend | `X-Held-Trades` warning banner | Signed in as real user with >= 1 open held trade (`X-Held-Trades: N` header > 0). | 1. Open `/portfolio-analytics`.<br>2. Click **Review Held Trades**. | Amber status banner states `N trade(s) are currently held awaiting corporate-action answers and are excluded from holdings and analytics.` Clicking link navigates to `/investments-tracking`. | Not Run |

---

## 5. Portfolio Export (`POST /api/v1/me/portfolio/stocks/download`)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-EX-01` | P0 | Live Backend | Export Holdings & Export Transactions `.xlsx` downloads | Signed in as real user with holdings and transactions. | 1. Click **Export Holdings** in header; verify button spinner/disabled state and downloaded file.<br>2. Click **Export Transactions**; verify downloaded file and notification toast. | Posts `{ entityName: 'assets' }` and `{ entityName: 'transactions' }` with JWT auth. Downloads valid `.xlsx` files named from `Content-Disposition`, shows success toast, and re-enables buttons cleanly. | Not Run |
| `TC-EX-02` | P1 | Live Backend | Export failure & retry handling | Signed in as real user; block `POST .../stocks/download` (500) in DevTools. | 1. Click **Export Holdings**.<br>2. Unblock endpoint and click **Retry Export**. | Shows inline error banner + error toast without crashing; **Retry Export** succeeds cleanly. | Not Run |
| `TC-EX-03` | P1 | Manual Browser (UI / Demo) | Export disabled in Demo mode | Click **Explore Demo Dashboard** (`demo@wealthlens.com`) → `/portfolio-analytics`. | 1. Inspect **Export Holdings** and **Export Transactions** buttons. | Both buttons are disabled with tooltip explaining a personal signed-in account is required; zero HTTP calls made. | Not Run |

---

## 6. Read-Only Holdings Reconciliation (`POST /api/v1/me/portfolio/holdings/reconciliations`)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-RC-01` | P0 | Live Backend | Strictly read-only reconciliation workflow (`ZERODHA` / `UPSTOX` / `FYERS`) | Signed in as real user with open holdings and a valid broker holdings `.xlsx`/`.csv` statement. | 1. Open **Reconcile Holdings** tab and verify read-only notice.<br>2. Select Broker, enter `Account Holder` (verify `<datalist>` suggestions), attach valid file, and click **Reconcile Holdings**.<br>3. Check **Current Holdings** tab afterward. | Sends multipart `FormData` (`file`, `brokerName`, `accountHolder`). Renders report with Broker Qty, App Qty, Gap, side-by-side Avg Prices, Last Trade, and Row #. Holdings & transactions remain **100% unmodified**. | Not Run |
| `TC-RC-02` | P1 | Live Backend | Date-gap warnings & clickable status filter pills | Reconciliation response containing `recordedThrough < statementDate`, `tradeDatesAfterStatement`, and mixed statuses. | 1. Verify amber "app behind statement" warning and blue "trades after statement" notice.<br>2. Click each status filter pill (`All`, `Equal`, `Qty Differs`, `Only at Broker`, `Only in App`, `Unregistered ISIN`). | Date warnings display exact server dates. Each pill displays accurate count and filters table rows to that status. | Not Run |
| `TC-RC-03` | P1 | Manual Browser (UI / Demo) | Client validation (blank holder, bad extension, > 20 MB) & Demo guard | Signed in as real user on **Reconcile Holdings** tab; also test in Demo mode. | 1. Click **Reconcile Holdings** with blank holder → error.<br>2. Select `.pdf`/`.txt` file → error.<br>3. Switch to Demo mode and open **Reconcile Holdings**. | Validation errors block submit without HTTP calls. Demo mode hides upload form and shows "Available for signed-in accounts" empty state. | Not Run |

---

## 7. Demo vs. Real-User Isolation

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-DM-01` | P0 | Manual Browser (UI / Demo) | Demo mode uses fixtures only with zero backend 401s | Signed in via **Explore Demo Dashboard** (`demo@wealthlens.com`); Network tab open. | 1. Load `/portfolio-analytics` and switch across all 4 tabs. | `ui-sample-data-notice` and `Sample data` badge display. Overview, XIRR, Tax, and Holdings render demo fixtures with **zero** failed HTTP calls to `/api/v1/me/portfolio/*`. | Not Run |
| `TC-DM-02` | P0 | Live Backend | Real user NEVER sees mock data on API failure | Signed in as real user; block all `/api/v1/me/portfolio/*` calls in DevTools. | 1. Reload `/portfolio-analytics`. | `Sample data` badge and `ui-sample-data-notice` do **NOT** appear; `QUANT SMALL CAP` / `SBI BLUECHIP` demo data never appears; inline error banner with **Retry** is shown. | Not Run |

---

## 8. Accessibility & Design-System Compliance

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-A11Y-01` | P1 | Manual Browser (UI / Demo) | Keyboard navigation, labels, `scope="col"`, button types & live regions | Open `/portfolio-analytics` across all 4 tabs; inspect Elements/Accessibility tree. | 1. Tab through header buttons, date inputs, tabs, XIRR price inputs, holdings search, and reconciliation form.<br>2. Verify every `<th>` has `scope="col"`, every `<input>`/`<select>` has associated `<label for>`, and error/status banners expose `role="alert"` / `role="status"`. | Full keyboard reachability with visible focus rings; zero unlabeled inputs; zero missing `scope="col"`; zero non-submit buttons missing `type="button"`. | Not Run |
| `TC-A11Y-02` | P2 | Manual Browser (UI / Demo) | Responsive layout (`375px`, `768px`, `1440px`) & theme tokens | DevTools Device Toolbar. | 1. Inspect all 4 tabs at `375px`, `768px`, and `1440px`.<br>2. Verify header gradient, HHI/Charges badges, and progress bars use `@theme` tokens (no `#0F0F0F`, `#121212`, `#7C3AED`, `#A78BFA`). | No broken layouts or clipped controls; tables scroll horizontally inside bordered containers; visual palette matches `docs/design-system.md`. | Not Run |

---

## 9. Regression

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-RG-01` | P1 | Live Backend | Navigation between `/portfolio-analytics`, `/investments-tracking`, and `/tax-filing` | Signed in as real user. | 1. Navigate rapidly between `/portfolio-analytics`, `/investments-tracking`, and `/tax-filing` while requests are in flight.<br>2. Check DevTools Console. | Zero unhandled errors, zero post-destroy subscription leaks, and all sibling pages continue functioning normally. | Not Run |

---

## Summary & Risk-Based Test Order

### Case Count by Priority & Environment
| Priority | Count | IDs |
|---|---|---|
| **P0 (Critical)** | 12 | `TC-OV-01`, `TC-OV-02`, `TC-OV-05`, `TC-XI-01`, `TC-XI-02`, `TC-TX-01`, `TC-HL-01`, `TC-HL-02`, `TC-EX-01`, `TC-RC-01`, `TC-DM-01`, `TC-DM-02` |
| **P1 (High)** | 9 | `TC-OV-03`, `TC-OV-04`, `TC-XI-03`, `TC-EX-02`, `TC-EX-03`, `TC-RC-02`, `TC-RC-03`, `TC-A11Y-01`, `TC-RG-01` |
| **P2 (Medium)** | 1 | `TC-A11Y-02` |
| **Total** | **22** | **14 Live Backend / Test Data · 8 Manual Browser (UI / Demo)** — all currently **`Not Run`** |

### Riskiest Areas to Test First
1. **Real-User Error & Demo Isolation (`TC-DM-02`, `TC-OV-05`):** Verify blocking `/api/v1/me/portfolio/*` shows inline error + Retry and NEVER renders mock data.
2. **Authoritative Server Metrics & Unavailable Valuations (`TC-OV-01`, `TC-OV-02`, `TC-HL-01`):** Verify exact `/api/v1/me/portfolio/analytics/*` URLs, `—` for null valuations (never `₹0`), and zero duplicate `/mutual-funds` requests.
3. **XIRR Open-Position Semantics & Read-Only Reconciliation (`TC-XI-01`, `TC-XI-02`, `TC-RC-01`):** Verify realized-only default labeling, open-position pricing, and zero portfolio mutations after reconciliation.

### Final Execution Summary
- **Executed:** 0 / 22 (`Not Run` — awaiting manual browser execution against live backend and demo mode)
- **Automated Unit Suite (Phase 4):** 64/64 test files, 281/281 tests passing (`73.15%` line coverage)
- **Blockers / Deviations:** None.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 5 manual test checklist (22 cases across 9 areas, all `Not Run`) |

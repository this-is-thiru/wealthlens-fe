# Phase 3 — Design: Investments Tracking Components & Held Trades Alignment

> **Design System Reference:** [docs/design-system.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/design-system.md)  
> **Reference Pages:** `features/investments-tracking/components/{temp-corporate-tabs,temp-transactions-table,corporate-action-list,add-corporate-action,portfolio-stocks}` (zero new colours, fonts, or external UI libraries; hard-coded hex values `#EAB308`, `#0F0F0F`, `#121212` replaced with `@theme` tokens per `M2`).

---

## 1. Design-System Token & Primitive Mapping

| UI Element | Primitive / Token | Traceability |
|---|---|---|
| Section panels | `app-expansion-panel` with `bg-gradient-to-br from-warning to-warning/80` (replacing `#EAB308`) | `M2` |
| Tab switcher | `ui-tabs` (`variant="segmented"`, `badge` counts on `Temporary` & `Held Trades`) | `Q1`, `Q2`, `C4`, `C5` |
| Status & side badges | `ui-badge` (`warning` for `HELD`, `neutral` for `WAITING`, `success` for `BUY`, `danger` for `SELL`) | `Q2` |
| Alerts & banners | `ui-alert` (`warning`, `danger`, `success`, `info`, `[dismissible]`) | `Q3`, `P3`, `P4`, `M3` |
| Confirmations | `ConfirmDialogService` (`tone="warning"` for `SAME_TRADE`, `tone="accent"` for `DIFFERENT_TRADE`) | `Q2`, `C5` |
| Buttons & loading | `ui-button` (`variant="primary" \| "secondary" \| "danger"`, `[loading]`, `[disabled]`) | `WI-3`–`WI-5` |
| Tables & empty states | PrimeNG `p-table` (all `<th>` with `scope="col"` for Sonar a11y) + `ui-empty-state` | `WI-3`–`WI-5` |
| Page header strip | `bg-surface-alt` / `bg-background`, `text-warning` (replacing `#0F0F0F`, `#121212`, `#EAB308`) | `M2` |

---

## 2. Low-Fidelity Wireframes

### 2.1 `TempCorporateTabsComponent` Shell (Role-Gated Tabs + Live Badges)

```text
+-----------------------------------------------------------------------------+
| [Database] Transactions & Corporate Actions                           [v/^] |
|            (1) Dynamic subtitle summarizing pending temp & open held counts |
+-----------------------------------------------------------------------------+
|                                                                             |
|  (2) [ Temporary (3) | Held Trades (2) | All Actions | Add Action* ]        |
|      (*Add Action tab rendered ONLY when authService.isSuperUserRole())     |
|                                                                             |
|  ---------------------- Active Tab Content (2.2–2.5) ---------------------  |
+-----------------------------------------------------------------------------+
```

**Callouts:**
1. **Dynamic Subtitle:** Summarizes active action items (e.g., `"3 temporary transactions · 2 held trades need your answer"` or default guidance when both are `0`).
2. **Role-Gated `ui-tabs` (`Q1`, `Q2`, `C4`):** `Temporary` (badge = `pendingCount`), `Held Trades` (badge = `heldCount`), `All Actions` (always visible), and `Add Action` (**hidden** for non-`SUPER_USER`).

---

### 2.2 Held Trades Tab — `HeldTradesTableComponent` (`WI-3.1`, `Q2`, `C5`)

```text
+-----------------------------------------------------------------------------+
|  Toolbar:  [AlertTriangle] HELD TRADES (N open)            [ Refresh ]  (3) |
|            Trades resembling existing entries wait for your answer in       |
|            execution order; WAITING rows auto-release once the HELD row     |
|            ahead of them is answered.                                       |
+-----------------------------------------------------------------------------+
|  (4) Outcome / Error Banners (ui-alert, dismissible):                       |
|      - success / warning: Server text/plain answer summary (e.g. "dropped;  |
|        2 waiting rows recorded" or "warning" if another row became HELD)    |
|      - danger: Load error (+ Retry button) or answer error (400/404/409/5xx)|
+-----------------------------------------------------------------------------+
|  (5) PrimeNG p-table (server pagination: rows=20, lazy/page events)         |
|  -------------------------------------------------------------------------  |
|  | STOCK (col) | SIDE | DATE | QTY | PRICE | BROKER/HOLDER | STATUS | ACT | |
|  |-------------|------|------|-----|-------|---------------|--------|-----| |
|  | INFY        | BUY  | 2026 | 10  | ₹1500 | ZERODHA       | [HELD] | (6) | |
|  | Infosys     |      | -03  |     |       | Thiru         |        | [Same| |
|  | Source: BROKER_IMPORT (zerodha.xlsx row 14)             |        | Trade]| |
|  | Reason: Resembles hand-entered trade on 2026-03-10      |        | [Diff| |
|  |                                                         |        | Trade]| |
|  |-------------|------|------|-----|-------|---------------|--------|-----| |
|  | INFY        | SELL | 2026 | 5   | ₹1550 | ZERODHA       | [WAIT] | (7) | |
|  | Infosys     |      | -03  |     |       | Thiru         |        | Wait- | |
|  | Reason: Waiting behind earlier held trade for INFY      |        | ing   | |
|  -------------------------------------------------------------------------  |
|  (8) Paginator: [<] Page 1 of N (totalElements items) [>]                   |
|                                                                             |
|  (9) Empty State (when totalElements === 0 and not loading):                |
|      ui-empty-state (icon="check-circle-2", title="No held trades")         |
+-----------------------------------------------------------------------------+
```

**Callouts:**
3. **Header & Refresh:** Reloads current page from `GET /api/v1/me/portfolio/held-trades?page=<p>&size=20`.
4. **Answer & Error Feedback:** Shows exact server `text/plain` summary on `200`; `tone="warning"` if server text indicates another waiting row was held on release, else `tone="success"`. Shows RFC 9457 / `409 Conflict` error in `tone="danger"`.
5. **Accessible Table:** Every `<th>` includes `scope="col"`. Displays `source`, `fileName`, `fileRow`, and `reason` cleanly under the stock/row info.
6. **`HELD` Row Actions:** Two compact `ui-button` controls — **Same Trade** (`SAME_TRADE`, `ConfirmDialogService` explains dropping duplicate while keeping idempotency key) and **Different Trade** (`DIFFERENT_TRADE`, `ConfirmDialogService` explains recording as a distinct trade). Buttons disable for the row being answered (`answeringId === row.id`) with loading indicator.
7. **`WAITING` Row State:** Read-only neutral badge + `"Auto-releases after earlier HELD row"` text (never sends `POST /answers` for `WAITING`).
8. **Server Pagination:** Uses `PagedResponse.page.totalElements` (`size=20`); emits updated `totalElements` to `temp-corporate-tabs` badge.
9. **Empty & Loading States:** Shows loading skeleton/spinner while fetching, `ui-empty-state` when 0 open held trades.

---

### 2.3 Temporary Transactions Tab — `TempTransactionsTableComponent` (`WI-4.3`, `M1`, `M3`)
- Preserves existing 2-step workflow (**Step 1: Apply Quarterly Corporate Actions** → **Step 2: Redrive Pending Transactions**).
- Enhances error alerts (`performOutcome`, `redriveError`) to classify `409 Conflict` (`"Another trade was being recorded at the same moment — please try again"`) and surface backend `400` open-held-trade blocker messages clearly.
- Adds `ngOnDestroy` subscription cleanup (`M1`).

---

### 2.4 Corporate Actions (`AddCorporateActionComponent` & `CorporateActionListComponent`) (`WI-4.1`, `WI-4.2`, `C1`–`C4`)

```text
[Add Action Tab — SUPER_USER ONLY (hidden for regular users per Q1)]
+-----------------------------------------------------------------------------+
|  Stock Code *   Stock Name *      Action Type *       Asset Type * (10)     |
|  [ RELIANCE ]   [ Reliance Ind ]  [ STOCK_SPLIT v ]   [ EQUITY v ]          |
|                                   (No "OTHER" — valid AssetType enum only)  |
|  Ex-Date *      Record Date *     Allotment Date (11) Priority              |
|  [ yyyy-MM-dd ] [ yyyy-MM-dd ]    [ yyyy-MM-dd ]      [ 0 ]                 |
|                                   (*Required for BONUS per IT Act rule)     |
|  Conditional Section:                                                       |
|  - STOCK_SPLIT (12): Ratio [ 10:1 ] -> "New : Old whole numbers (10:1 =     |
|                      10 new shares per 1 old share; 2:1 doubles shares)"    |
|  - BONUS (12):       Ratio [ 1:1 ]  -> "Bonus : Held whole numbers"         |
|  - DIVIDEND (11):    Action Price ₹ [ 12.50 ] (sent as actionPrice string)  |
|  - DEMERGER (13):    Share Ratio (whole new:held) + Cost Split (sum = 100)  |
+-----------------------------------------------------------------------------+

[All Actions Tab — CorporateActionListComponent]
- Header / Empty CTA "Add Action": shown ONLY when authService.isSuperUserRole()
- Inline Edit Priority button:     shown ONLY when authService.isSuperUserRole()
- Detail Modal:
  * Timeline: Ex-date -> Record date -> Allotment date (action.allotmentDate)
  * Effect Illustration: STOCK_SPLIT uses new:old; DIVIDEND uses actionPrice
  * Footer "Apply now" (NAME_OR_SYMBOL_CHANGE) & "Delete": SUPER_USER ONLY
```

**Callouts:**
10. **Valid `AssetType` Dropdown (`C1`):** `EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`, `FD`, `INSURANCE` (removes invalid `OTHER`).
11. **Aligned DTO Fields (`C1`, `C3`):** Renames `date` → `allotmentDate` (marked required for `BONUS`); sends `actionPrice` string for `DIVIDEND` (removes unknown `dividendAmount`).
12. **Corrected `STOCK_SPLIT` Ratio (`C2`, `C3`):** Whole-number validation `^[1-9]\d{0,8}:[1-9]\d{0,8}$` with `new:old` help text and matching `describeEffect()` math.
13. **Demerger Validation (`C3`):** Share ratio whole numbers `new:held`; price ratio two positive numbers summing to `100` (e.g. `86.49:13.51`).

---

### 2.5 Independent Track — `PortfolioStocksComponent` (`WI-5.1`, `P1`–`P4`, `Q3`)

```text
+-----------------------------------------------------------------------------+
| [TrendingUp] Portfolio Stocks (N holdings)                   [ Refresh ]    |
+-----------------------------------------------------------------------------+
|  (14) [!] ui-alert (warning) — Shown ONLY if X-Held-Trades > 0 (non-blocking)|
|       Holdings may be incomplete                                            |
|       You have M open held trade(s) waiting for your answer. Resolve them   |
|       in the Held Trades tab above to include them in your holdings.        |
|                                                                             |
|  (15) [!] ui-alert (danger) — Shown on load error, with inline [ Retry ]    |
|                                                                             |
|  Toolbar: [ Search... ] [ Asset Type v ] [ Broker v (16) ] [ Side v ] [Clr] |
|                                                                             |
|  (17) PrimeNG p-table (expandable rows -> per-stock transactions)           |
|       * refresh() clears stockTransactions cache & expandedRows (P1)        |
|       * Every <th> has scope="col"                                          |
+-----------------------------------------------------------------------------+
```

**Callouts:**
14. **Non-Blocking `X-Held-Trades` Banner (`P3`, `Q3`):** Driven by `X-Held-Trades` response header from `GET /api/v1/me/portfolio/stocks`; never blocks viewing or expanding holdings.
15. **Inline Error + Retry (`P4`):** Persistent `ui-alert` (`tone="danger"`) with a Retry `ui-button` if holdings fail to load.
16. **Strict Broker Filter (`P2`):** `if (this.filterBroker && h.brokerName !== this.filterBroker) return false;` — never leaks rows with empty `brokerName`.
17. **Cache Reset & Cleanup (`P1`, `P4`):** `refresh()` clears `stockTransactions` and `expandedRows` before reloading; `ngOnDestroy` unsubscribes all active requests.

---

## 3. Cross-Component Synchronization Flow (Mermaid)

```mermaid
flowchart TD
    Page["InvestmentsComponent (email via AuthService)"]

    Upload["UploadTransactionsComponent"]
    Tabs["TempCorporateTabsComponent"]
    Temp["TempTransactionsTableComponent"]
    Held["HeldTradesTableComponent (NEW)"]
    CAList["CorporateActionListComponent"]
    CAAdd["AddCorporateActionComponent (SUPER_USER only)"]
    Stocks["PortfolioStocksComponent (Independent)"]

    Page --> Upload
    Page --> Tabs
    Page --> Stocks

    Tabs --> Temp
    Tabs --> Held
    Tabs --> CAList
    Tabs --> CAAdd

    Upload -- "uploadComplete" --> Page
    Page -- "refresh()" --> Tabs
    Page -- "refresh()" --> Stocks

    Held -- "resolved (dataChanged)" --> Tabs
    Temp -- "actionApplied (dataChanged)" --> Tabs
    CAList -- "actionExecuted (dataChanged)" --> Tabs

    Tabs -- "dataChanged" --> Page
    Page -- "checkPreUploadBlockers()" --> Upload
    Page -- "refresh() [clears cache]" --> Stocks
```

---

## 4. Accessibility, Responsiveness & Quality Checklist
- **Table a11y:** Every `<th>` in new/modified templates carries `scope="col"` (prevents SonarCloud a11y warnings).
- **Keyboard & Focus:** `ui-tabs` arrow navigation, `ConfirmDialogService` modal focus trap/ESC handling, labelled form inputs (`for`/`id`), visible focus rings.
- **Responsive Layouts:** Filter bars wrap cleanly (`flex-col sm:flex-row`), tables scroll horizontally (`overflow-x-auto`), action buttons stack cleanly on narrow viewports.
- **Zero hard-coded colours:** All surfaces, borders, text, and warning gradients use Tailwind `@theme` tokens (`M2`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-02 | Initial Phase 3 Design with low-fidelity wireframes (callouts 1–17), Mermaid synchronization flow, and design-system mapping for all 5 components + Held Trades UI. |

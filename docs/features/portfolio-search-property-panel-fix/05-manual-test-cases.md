# Phase 5 — Manual Test Checklist: Portfolio Server-Side Search & Property Sales Expansion Panel Fix (`portfolio-search-property-panel-fix`)

- **Feature slug:** `portfolio-search-property-panel-fix` (Row `#22`)
- **Branch:** `fix/portfolio-search-property-panel` (base `origin/development` `9e4bd27`)
- **Automated Verification Status (Phase 4, Docker-Free Rule 11):** `npm run verify` ✅ · `npm run test:ci` ✅ (**94/94 files, 430/430 tests (+4 new), 75.99% line coverage**) · `npm run build` ✅ (`investments-component` lazy chunk `219.68 kB` raw / `41.97 kB` transfer).
- **Manual Execution Status:** **0 / 12 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance. Automated Vitest runs do not substitute for manual verification.

---

## 1. Bug #1 — Server-Side Portfolio Search (`POST /stocks/search` & `POST /assets/search`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-PS-01 | P0 | Initial Portfolio Stocks load (`GET /api/v1/me/portfolio/stocks`) & held-trades banner | Signed in as authenticated user with portfolio holdings on `/investments-tracking` | 1. Open DevTools Network tab.<br>2. Navigate to `/investments-tracking`.<br>3. Inspect **Portfolio Stocks** panel. | Initial load fires `GET /api/v1/me/portfolio/stocks`; holdings render in table; if `X-Held-Trades` header > 0, warning banner displays exact count. | Not Run |
| TC-PS-02 | P0 | Server-side Stock Search by date range (`POST /api/v1/me/portfolio/stocks/search`) | On **Portfolio Stocks** panel | 1. Select valid **From** date (e.g. `2025-04-01`) and **To** date (e.g. `2026-03-31`).<br>2. Click **Search**.<br>3. Inspect Network tab request & response. | Fires `POST /api/v1/me/portfolio/stocks/search` with body `{ "dateRange": { "startDate": "2025-04-01", "endDate": "2026-03-31" } }`. Returned `AssetResponse[]` lots aggregate cleanly into `PortfolioStockRow[]` and `X-Held-Trades` header updates banner count. | Not Run |
| TC-PS-03 | P0 | Server-side Asset Search by snake_case filters (`POST /api/v1/me/portfolio/assets/search`) | On **Portfolio Stocks** panel with no date range entered | 1. Select an **Asset type**, **Broker**, and/or **Type** dropdown (or enter a stock code in search box) and trigger search.<br>2. Inspect Network tab payload. | Fires `POST /api/v1/me/portfolio/assets/search` with `{ "queryFilters": [...] }` using exact snake_case `AssetEntity.ALLOWED_FIELDS` (`stock_code`, `asset_type`, `broker_name`, `transaction_type`) and mandatory `"isDateField": false` on every filter. Table renders aggregated matching rows (or clean empty state). | Not Run |
| TC-PS-04 | P0 | Reset filters restores full holdings (`GET /api/v1/me/portfolio/stocks`) | Active search/date filters applied on **Portfolio Stocks** | 1. Click **Reset** / clear all filters.<br>2. Inspect Network tab and table rows. | All search inputs, dropdowns, and From/To dates clear; `GET /api/v1/me/portfolio/stocks` fires and restores the full holdings list. | Not Run |
| TC-PS-05 | P0 | Invalid date range client validation (`startDate > endDate`) | On **Portfolio Stocks** panel | 1. Set **From** date to `2026-03-31` and **To** date to `2025-04-01`.<br>2. Click **Search**. | Blocked client-side with clear inline/alert error message; **zero** HTTP requests fired to `/stocks/search` or `/assets/search`. | Not Run |
| TC-PS-06 | P1 | Error handling (`400` / `401` / `500` / offline) & Retry on server-side search | Simulate `400`/`500` or network failure on `POST /stocks/search` or `POST /assets/search` | 1. Execute a search.<br>2. Observe error alert.<br>3. Restore network and click **Retry** / re-run search. | Error renders cleanly inside danger `<ui-alert>` without crashing or leaving stale loading spinner; Retry recovers cleanly. | Not Run |

---

## 2. Bug #2 — Property Sales Expand/Collapse Panel (`<app-expansion-panel>`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-PS-07 | P0 | Property Sales renders inside `<app-expansion-panel>` matching sibling panels | Signed in on `/investments-tracking` | 1. Scroll to **Property Sales (Land & Building Capital Gains)**.<br>2. Compare header icon (`Home`), title, subtitle, chevron, and spacing against **Portfolio Stocks** and **Upload Transactions**. | Panel uses `<app-expansion-panel>` with `Home` icon, subtitle, and collapse chevron matching all sibling panels; expanded by default. | Not Run |
| TC-PS-08 | P0 | Collapse and re-expand Property Sales panel & preserve inner actions | On `/investments-tracking` → **Property Sales** | 1. Click the panel header/chevron to collapse.<br>2. Click again to expand.<br>3. Test **Refresh** and **+ Record Sale** buttons while expanded. | Body collapses smoothly (hiding table/empty state and pagination) and re-expands cleanly; **Refresh** and **+ Record Sale** remain functional without accidentally toggling or breaking layout. | Not Run |
| TC-PS-09 | P1 | Property Sales CRUD & pagination regression inside expansion panel | Authenticated non-Demo user on `/investments-tracking` | 1. Record a property sale (or view existing rows).<br>2. Test pagination controls if > 1 page.<br>3. Delete a test sale with confirmation dialog. | Create, list, paginate, and delete flows work identically to prior behavior with zero regressions. | Not Run |

---

## 3. Security, Demo Isolation, Accessibility & Responsiveness

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-PS-10 | P0 | Demo mode isolation & auth security | Sign in as Demo user on `/investments-tracking` | 1. Inspect **Property Sales** panel (**+ Record Sale** / Delete) and **Portfolio Stocks** search.<br>2. Check console, URL query string, and `localStorage`. | Demo mutations remain blocked cleanly; no auth tokens, emails, or sensitive payloads leaked in URLs or console logs. | Not Run |
| TC-PS-11 | P1 | Keyboard accessibility & ARIA on search controls and expansion panel | On `/investments-tracking` | 1. Tab through search input, filter dropdowns, From/To date inputs, **Search** button, and **Property Sales** expansion panel header.<br>2. Press `Enter`/`Space` on the **Property Sales** expansion header. | All inputs have paired `<label for>` / `sr-only` labels; keyboard toggle collapses/expands **Property Sales** cleanly with visible focus indicators. | Not Run |
| TC-PS-12 | P1 | Responsive layout (Desktop `1440px`, Tablet `768px`, Mobile `375px`) | Resize browser viewport across all 3 breakpoints on `/investments-tracking` | 1. Inspect **Portfolio Stocks** filter bar (search + dropdowns + From/To dates + Search button).<br>2. Inspect **Property Sales** expansion panel header & table. | Filter controls wrap/stack cleanly without horizontal page overflow; **Property Sales** expansion panel header and body adapt cleanly across desktop, tablet, and mobile. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 8 (`TC-PS-01`, `02`, `03`, `04`, `05`, `07`, `08`, `10`) | 0 | 8 |
| **P1 (High)** | 4 (`TC-PS-06`, `09`, `11`, `12`) | 0 | 4 |
| **Total** | **12** | **0** | **12** |

**Riskiest areas to test first:**
1. **`TC-PS-03` (`POST /api/v1/me/portfolio/assets/search`):** Verify exact snake_case `AssetEntity.ALLOWED_FIELDS` and mandatory `"isDateField": false` in the live Network payload, plus lot aggregation into `PortfolioStockRow[]`.
2. **`TC-PS-02` & `TC-PS-05` (`POST /api/v1/me/portfolio/stocks/search`):** Verify `{ dateRange: { startDate, endDate } }` wire format, `X-Held-Trades` header handling, and client-side guard against `startDate > endDate`.
3. **`TC-PS-07` & `TC-PS-08` (`<app-expansion-panel>`):** Verify visual parity and smooth expand/collapse behavior on **Property Sales** without regressing Refresh, Record Sale, or Delete.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 5 Manual Test Checklist (`TC-PS-01`–`TC-PS-12`, all `Not Run`) for `portfolio-search-property-panel-fix`. |

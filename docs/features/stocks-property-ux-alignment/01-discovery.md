# Phase 1 — Discovery: Portfolio Stocks, Property Sales & Investments Tracking Alignment

- **Feature slug:** `stocks-property-ux-alignment`
- **Track:** Feature (Backlog `#37`)
- **Backend source of truth (read-only):** `this-is-thiru/wealthlens` `master` @ **`4f3cbee`** (2026-12-20, PR `#134` / `m1.38`)
- **Frontend baseline:** `development` @ `daa99d7`
- **Base API zone:** `@MeApi` (`/api/v1/me/portfolio/*`)

---

## 1. What Changed on Backend `master` Since `04e90c2` (62 Commits)

Verified via live GitHub API against `this-is-thiru/wealthlens`:

| Area | Backend Commit / Work ID | What Changed | Frontend Status |
|---|---|---|---|
| **Opening Holdings Import** | `131b607` (`W-591`, `HoldingsOpeningController`) | **NEW endpoint:** `POST /api/v1/me/portfolio/holdings/openings` — opens today's positions from a broker holdings statement (`confirm=false` preview, `confirm=true` commit + sets import start to tomorrow, `allowUnknownCost` flag). | **MISSING** |
| **Coverage Timeline** | `21bcd34`, `3fc68d1` (`W-586e`, `BrokerImportController`) | **NEW endpoint:** `GET /api/v1/me/portfolio/covered-periods?brokerName=&accountHolderId=` — returns `CoverageTimeline { islands[], gaps[] }`. | **MISSING** |
| **Pending Trade Reason Codes** | `adfa863` (`W-586b`), `79ca552` (`W-596`), `49aab60` (`W-586e`), `13cfd20` (`W-586e e4`) | **4 NEW `PendingReasonCode` values:** `EXCEEDS_HOLDING`, `UNKNOWN_INSTRUMENT`, `BEFORE_OPENING`, `REBUILD_REFUSED`. | **MISSING** |
| **Pending Trade Resolution** | `cffb0ab` (`W-602`) | **1 NEW `PendingTradeResolution` value:** `KEEP_RESIDUAL_OPENING` (keep unexplained difference as a smaller opening and record backfill). | **MISSING** |
| **Cost Evidence & Date Bound** | `bd7e4c5` (`W-586c`), `131b607` (`W-591`) | **NEW enums:** `CostEvidence` (`COMPLETE`, `STATED_OPENING`, `UNKNOWN_COST`) and `AcquisitionDateBound` (`EXACT`, `ON_OR_BEFORE`). | **MISSING** |
| **Property Sales (`PropertySaleController` / `Service`)** | `master` @ `4f3cbee` | Exact contract matches `04e90c2` (`POST /properties/sales`, `GET /properties/sales`, `DELETE /properties/sales/{id}`). All 7 acquisition modes, 4 expense types, `improvements` (`improvedOn`, `costRupees`), `valuation`, `agreement` + 14 `PaymentMode`s, `previousOwner`, `taxedOnReceiptRupees`, `propertyKind`, `accountHolderId` unchanged. | **Aligned contract; UX needs simplification** |
| **Portfolio Stocks (`PortfolioController`)** | `master` @ `4f3cbee` | `GET /stocks`, `POST /stocks/search`, `POST /assets/search`, `GET /stocks/{stockCode}`, `POST /stocks/download` unchanged. `X-Held-Trades` header still set by backend. | **Aligned contract; UX & filters need simplification** |

---

## 2. Portfolio Stocks — UX & Feature Gaps Found

1. **Account Holder filter missing:** Table shows `Holder` column and `POST /assets/search` accepts `account_holder_id`, but the filter bar has no Holder dropdown.
2. **Cluttered single-row filter bar:** Search, Asset Type, Broker, From Date, To Date, Search button, Reset, and Refresh are packed on one row; unclear that `Search` is for date range.
3. **Validation error vs server error conflated:** Date-range validation errors (`From date cannot be later than To date`) overwrite `loadError` and display a red `"Could not load portfolio stocks"` alert with a `Retry` button!
4. **Expanded row missing holding context:** Does not show holding age (`daysHeld` from `AssetResponse`), exchange badge, or segment (`DELIVERY`/`INTRADAY`) when present.
5. **No quick summary on filtered empty state:** When filters hide all rows, users see `"No holdings yet"` instead of `"No matching holdings"` with a clear `Reset filters` button.

---

## 3. Property Sales — UX & Feature Gaps Found

1. **Overwhelming 4-section open form (`1,373` lines HTML):** Opening **Record Sale** shows all 4 sections including optional Pre-2001 Valuation, Prior Sale Agreement (with 14 payment modes), Improvements, and Taxed on Receipt all expanded at once.
2. **No live indicative summary / holding period preview:** Users can't see total acquisition expenses, total transfer expenses, total improvements, holding duration (STCG vs LTCG > 24 months), or indicative net gain before submitting.
3. **No table search / acquisition mode filter:** Users with multiple property sales can't filter by name or mode (`Purchase`, `Gift`, `Inheritance`, etc.).
4. **No duplicate / "Use as template" action:** Entering a similar property sale requires retyping everything from scratch.
5. **Section 4 optional details should use progressive disclosure:** Collapsed by default with a pill showing how many optional items are filled.

---

## 4. Investments Tracking Page — Missing Backend Features (`master` @ `4f3cbee`)

1. **Opening Holdings Statement Import (`POST /holdings/openings`, `W-591`):**
   - Users joining mid-journey with existing shares can upload their broker holdings statement (`.csv`/`.xlsx`), **preview** every opening position (including `costUnknown` / `costEvidence` / `acquisitionDateBound`) and **skipped rows** with reasons, and **confirm** in one atomic transaction (which also sets `importStartsOn`).
   - Can live cleanly in the **Upload / Import** flow or as a dedicated expandable panel inside `/investments-tracking`.
2. **Broker Coverage Timeline (`GET /covered-periods`, `W-586e`):**
   - Lets users see covered upload **islands** (date ranges uploaded) and **gaps** (missing days that can hold sales) per broker & account holder!
3. **Pending Trades new reason codes & `KEEP_RESIDUAL_OPENING` resolution (`W-586b`, `W-596`, `W-586e`, `W-602`):**
   - Add the 4 new `PendingReasonCode` values (`EXCEEDS_HOLDING`, `UNKNOWN_INSTRUMENT`, `BEFORE_OPENING`, `REBUILD_REFUSED`) with plain-English badges/descriptions.
   - Add `KEEP_RESIDUAL_OPENING` to `PendingTradeResolution` so users can resolve a backfill that derives less than an opening.

---

## 5. Backend Gaps Out of Scope (Frontend Only)
- **`X-Held-Trades` CORS header:** Backend still must add `X-Held-Trades` to CORS `exposedHeaders` for cross-origin browsers.
- **`PropertySaleResponse.accountHolderId`:** Backend response does not return `accountHolderId`, so it cannot be displayed in the Property Sales list table.
- **`AssetResponse.buyTransactionIds`:** Still copied from first lot only on grouped rows.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-20 | Audited live backend `master` @ `4f3cbee` (62 commits since `04e90c2`) and current frontend code for Portfolio Stocks, Property Sales, and Investments Tracking page. |

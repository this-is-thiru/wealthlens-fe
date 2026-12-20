# Phase 2 — Plan: Portfolio Stocks, Property Sales & Investments Tracking Alignment

## 1. Architecture & Reuse
- **Existing components to enhance (no duplicate components):**
  - `portfolio-stocks.component.{ts,html}`
  - `property-sales-panel.component.{ts,html}`
  - `portfolio-workflows.model.ts` & `portfolio-workflows.service.ts`
  - `asset-request.model.ts`
  - `pending-trades-table.component.{ts,html}` (for new `PendingReasonCode` & `KEEP_RESIDUAL_OPENING` labels/options only)
- **New focused component (single responsibility, reused inside `/investments-tracking`):**
  - `holdings-opening-panel.component.{ts,html}` — integrates the 2 new backend `master` (`4f3cbee`) features cleanly:
    1. **Open Positions from Broker Holdings Statement** (`POST /api/v1/me/portfolio/holdings/openings` — Preview → Confirm flow with `allowUnknownCost` toggle, `acquiredOnOrBefore` `<ui-date-picker>`, `openings[]` & `skipped[]` tables).
    2. **Broker Coverage Timeline** (`GET /api/v1/me/portfolio/covered-periods` — visual islands & uncovered gaps per broker + account holder).
- **Theme & UI Primitives:** Reuse only `src/styles.scss` `@theme` tokens and `src/app/shared/ui/*` (`ui-button`, `ui-badge`, `ui-alert`, `ui-select`, `ui-date-picker`, `ui-empty-state`, `ui-toggle`, `app-expansion-panel`).

## 2. Work Breakdown

### WI-1 — Align Models & Services to Backend `master` (`4f3cbee`)
- **WI-1.1:** Add `CostEvidence`, `AcquisitionDateBound`, `HoldingsOpeningResponse`, `OpeningLine`, `SkippedLine`, `CoverageTimeline`, and `CoverageRange` types to `portfolio-workflows.model.ts`.
- **WI-1.2:** Add `EXCEEDS_HOLDING`, `UNKNOWN_INSTRUMENT`, `BEFORE_OPENING`, `REBUILD_REFUSED` to `PendingReasonCode` and `KEEP_RESIDUAL_OPENING` to `PendingTradeResolution` (plus plain-English labels/descriptions).
- **WI-1.3:** Add `daysHeld`, `exchangeName`, `segment` optional fields on `AssetHoldingResponse` (`asset-request.model.ts`) if missing.
- **WI-1.4:** Add `openHoldingsFromStatement(...)` (`POST /holdings/openings`) and `getCoveredPeriods(...)` (`GET /covered-periods`) to `PortfolioWorkflowsService`.

### WI-2 — Simplify & Enhance Portfolio Stocks Tab
- **WI-2.1:** Separate client/filter validation errors (`filterError` inline warning) from server `loadError` (`Retry`).
- **WI-2.2:** Reorganize filter bar into a clean 2-row responsive layout: Row 1 = Search + Asset Type + Broker + **Holder** dropdown; Row 2 = Optional Date Range (`From` / `To` + `Apply dates`) + `Reset` + `Refresh`.
- **WI-2.3:** Differentiate **empty portfolio** (`"No holdings yet"`) vs **no filter matches** (`"No matching holdings"` + `Reset filters` button).
- **WI-2.4:** Show `Exchange`, `Segment`, and oldest lot holding age (`daysHeld` → e.g. `1y 4m` / `ST`/`LT` hint) in the expanded row header.

### WI-3 — Simplify & Enhance Property Sales Tab
- **WI-3.1:** Add **progressive disclosure** for Section `4. Optional Details` (collapsed by default; shows active count badge when valuation, agreement, improvements, or taxed-on-receipt are entered).
- **WI-3.2:** Add a compact **Live Estimate Strip** inside the form (Effective Cost, Expenses, Improvements, Consideration/SDV, Holding Period & Indicative Gain — clearly marked *Indicative only; tax is computed in Tax Filing*).
- **WI-3.3:** Add **Search + Acquisition Mode filter** bar above the Property Sales table + clear `No matching property sales` empty state.
- **WI-3.4:** Add **Duplicate** action on existing rows to prefill the form quickly (user adjusts dates/name and saves as new).

### WI-4 — New Investments Tracking Features (`master` @ `4f3cbee`)
- **WI-4.1:** Create `HoldingsOpeningPanelComponent` with:
  - **Coverage Timeline** section (`brokerName` + `accountHolderId` → `GET /covered-periods` displaying green covered islands & amber uncovered gaps).
  - **Import Holdings Statement (Opening Positions)** 2-step flow: Upload (`brokerName`, `accountHolderId`, `acquiredOnOrBefore`, `allowUnknownCost` toggle, file) → **Preview** table (`openings[]` with cost-evidence badges + `skipped[]` reasons) → **Confirm & Record Openings** button.
- **WI-4.2:** Wire `HoldingsOpeningPanelComponent` into `investments.component.html` (collapsed by default so returning users keep a clean page; expands cleanly on click and emits `(openingsConfirmed)` to refresh Portfolio Stocks).
- **WI-4.3:** Add the 4 new `PendingReasonCode` labels/guidance and `KEEP_RESIDUAL_OPENING` resolution option in `pending-trades-table.component.{ts,html}`.

### WI-5 — Verification & Docs
- **WI-5.1:** Update/add focused unit tests for `PortfolioStocksComponent`, `PropertySalesPanelComponent`, `PortfolioWorkflowsService`, and `HoldingsOpeningPanelComponent`.
- **WI-5.2:** Run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test:ci`, and `npm run build`.
- **WI-5.3:** Write `04-implementation-notes.md` and `05-manual-test-cases.md`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-20 | Created Phase 2 plan and work item breakdown. |

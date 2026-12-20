# Phase 5 — Manual Test Checklist (`stocks-property-ux-alignment`)

> All cases are marked **Not Run** pending manual testing.

## 1. Portfolio Stocks
| ID | Priority | Scenario | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| PS-1 | P1 | 2-row filter bar & Holder filter | Open Portfolio Stocks; filter by Holder, Broker, Asset type | Dropdowns filter rows accurately; Reset clears all filters including Holder | Not Run |
| PS-2 | P1 | Date range validation vs server error | Enter only `From date` and click `Apply dates`; then invert `From > To` | Yellow inline warning (`Check date range`), NO red server error / Retry button | Not Run |
| PS-3 | P2 | Distinct empty states | Search a nonexistent stock when holdings exist | Shows `"No matching holdings"` with `Reset filters` button | Not Run |
| PS-4 | P2 | Expanded row badges | Expand a holding row with `exchangeName`, `segment`, `daysHeld` | Header shows Exchange, Segment, and `Oldest lot: Xy Xm` badges | Not Run |

## 2. Property Sales
| ID | Priority | Scenario | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| PR-1 | P1 | Progressive disclosure Section 4 | Click `Record Sale` | Section `4. Optional Details` starts collapsed; expanding reveals Improvements, Valuation, Agreement | Not Run |
| PR-2 | P1 | Live indicative summary strip | Enter cost, sale price, SDV, dates (> 24 months apart) | Summary shows Cost+Exp+Impr, Sale/SDV higher, Indicative Gain, and `Long-term (>24m)` | Not Run |
| PR-3 | P2 | Search & Mode filter | Filter recorded sales by property name and by mode | Table updates live; `"No matching property sales"` shown when empty | Not Run |
| PR-4 | P2 | Duplicate row action | Click `Duplicate` on a saved sale | Opens form prefilled with `(Copy)` suffix and expands Section 4 if source had optional fields | Not Run |

## 3. Opening Holdings & Coverage Timeline
| ID | Priority | Scenario | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| HO-1 | P1 | Preview holdings statement | Select broker, `Acquired On or Before`, file → `Preview Openings` | Calls `POST /holdings/openings?confirm=false`; renders `openings[]` (with cost-basis badge) and `skipped[]` rows | Not Run |
| HO-2 | P1 | Confirm openings | After preview, click `Confirm & Record (N)` | Calls `confirm=true`; shows `importStartsOn` date and refreshes Portfolio Stocks | Not Run |
| HO-3 | P1 | Coverage Timeline | Select broker & holder → `Check Coverage` | Calls `GET /covered-periods`; renders green covered islands and amber uncovered gaps | Not Run |
| HO-4 | P2 | Demo mode guard | Open panel in Demo mode | Preview/Confirm buttons are disabled cleanly | Not Run |

## 4. Pending Trades (New `master` Codes)
| ID | Priority | Scenario | Steps | Expected Result | Status |
|---|---|---|---|---|---|
| PT-1 | P1 | New reason code labels | View pending trades with `EXCEEDS_HOLDING`, `UNKNOWN_INSTRUMENT`, `BEFORE_OPENING`, `REBUILD_REFUSED` | Plain-English reason text displays cleanly (no raw enum fallback) | Not Run |
| PT-2 | P1 | `KEEP_RESIDUAL_OPENING` resolution | Expand Resolve on a pending trade | `Keep residual opening` choice is available | Not Run |

## Summary
- **Total cases:** 14 (`P1`: 9, `P2`: 5) — all **Not Run**
- **Riskiest areas to test first:** `HO-1` / `HO-2` (holdings statement preview/confirm against real backend CSV/XLSX), `PS-2` (date range filter), `PR-1` / `PR-2` (property sale form progressive disclosure & estimate).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-20 | Initial Phase 5 manual test checklist (all Not Run). |

# Phase 4 — Implementation Notes: Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`admin-isin-alignment`)

- **Feature slug:** `admin-isin-alignment` (Row `#24`)
- **Branch:** `feature/admin-isin-alignment` (branched from verified `origin/development` at `e3a21f7`; 4 local commits — not pushed, no PR opened)
- **Rule 7 Waiver (`Q0`):** GRANTED (all modified `*.spec.ts` executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Self-Contained Commits Executed (Independently Verified, Tested & Built)

| WI | Commit Hash | Conventional Commit Message | Files |
|---|---|---|---|
| **WI-1** | `ce9a5f7` | `feat(admin): add Tax Job Failures dead-letter queue and dismiss action` | 6 (`+321 / -2`) |
| **WI-2** | `009aa69` | `feat(admin): add ISIN validity dates and Stock Code Fold sub-tab` | 6 (`+671 / -5`) |
| **WI-3** | `e028e12` | `feat(corporate-actions): support ISIN_CHANGE, conditional toIsin, and demerger ISIN` | 7 (`+175 / -9`) |
| **WI-4** | `95ece20` | `feat(portfolio): add optional trade ISIN field and reconciliation isinNotice warning` | 5 (`+24 / -0`) |

---

## 2. Summary of What Was Built

1. **WI-1 (`ce9a5f7`) — Admin Tax Job Failures Dead-Letter Queue (`W-488`):**
   - Added `JobFailureResponse` to `admin-operations.model.ts`, `getJobFailures()` (`GET /api/v1/admin/tax/jobs/failures`) and `dismissJobFailure()` (`DELETE /api/v1/admin/tax/jobs/failures/{id}` with `encodeURIComponent`) to `admin-operations.service.{ts,spec.ts}`.
   - Wired the **Open Job Failures (Dead-Letter Queue)** card into the `/admin` **Tax Jobs** tab (`admin-console.component.{ts,html,spec.ts}`) with initial load on `ngOnInit`, pagination, Retry on error, empty state, and Danger-confirmed Dismiss with in-flight lock.
2. **WI-2 (`009aa69`) — Admin ISIN Validity & Stock Code Fold (`W-521`, `W-532`):**
   - Extended `admin-instruments.model.ts` with `validFrom`/`validTo` on `InstrumentAliasRequest`/`Response`, `IsinValidityRequest`, `StockCodeFoldRequest`, `StockCodeFold`, `isValidIsinFormat()`, and `isValidDateRange()`.
   - Added `setIsinValidity()` (`PUT /api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity`) and `foldStockCode()` (`POST /api/v1/admin/portfolio/stock-codes/{stockCode}/fold`) to `admin-instruments.service.{ts,spec.ts}`.
   - Updated `admin-instruments-panel.component.{ts,html,spec.ts}` with conditional `Valid From`/`Valid To` inputs when `kind === 'ISIN'`, inline **Edit Dates** validity editor on ISIN rows (date-order validation + RFC 9457 overlap alert), and the new 5th **Stock Code Fold** sub-tab with mandatory Danger `ConfirmDialogService` modal and 11-table moved-count receipt grid.
3. **WI-3 (`e028e12`) — Corporate Actions `ISIN_CHANGE`, `toIsin` & `DemergerStock.isin` (`W-523`):**
   - Extended `corporate-action.model.ts` with `'ISIN_CHANGE'`, `toIsin?: string | null`, and `DemergerStock.isin?: string | null`.
   - Updated `add-corporate-action.component.{ts,html,spec.ts}` with `ISIN_CHANGE`, conditional `toIsin` input (required for `ISIN_CHANGE`; optional for `STOCK_SPLIT`/`DEMERGER`/`NAME_OR_SYMBOL_CHANGE`; hidden & omitted for others), optional demerger child `isin`, 12-char ISIN shape validation, and strict blank-to-omit normalization.
   - Updated `corporate-action-effect.{ts,spec.ts}` and `corporate-action-list.component.ts` for `ISIN_CHANGE` and `toIsin` display.
4. **WI-4 (`95ece20`) — Portfolio Trades `isin` & Holdings Reconciliation `isinNotice` (`W-522`, `W-523`):**
   - Added optional `isin?: string | null` to `AssetRequest` and `TransactionsResponse`, and `isinNotice?: string | null` to `ReconciliationLine`.
   - Rendered the non-blocking `isinNotice` warning callout (`AlertTriangle` + `text-warning`) in `holdings-reconciliation-panel.component.{ts,spec.ts}`.

---

## 3. Local Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` | ✅ PASS |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; `eslint-suppressions.json` unchanged) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **94/94 test files, 434/434 tests (+6 new), 76.05% line coverage** (vs **76.02%** baseline on `origin/development` `e3a21f7` → **+0.03%**, no drop) |
| Production build | `npm run build` | ✅ PASS (`admin-console-component` 113.75 kB · `investments-component` 223.51 kB · `portfolio-analytics-routes` 92.03 kB) |

- **Manual Testing:** Not yet executed (Phase 5 checklist next).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 4 Implementation Notes for `admin-isin-alignment` with 4 independently verified commits (`ce9a5f7`, `009aa69`, `e028e12`, `95ece20`) and full Docker-free verification results. |

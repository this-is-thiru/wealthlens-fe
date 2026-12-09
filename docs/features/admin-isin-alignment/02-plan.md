# Phase 2 — Planning: Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`admin-isin-alignment`)

- **Feature slug:** `admin-isin-alignment` (Row `#24`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`)
- **Frontend baseline:** `origin/development` at `e3a21f7` (76.02% line coverage)
- **Rule 7 Waiver (`Q0`):** GRANTED (`*.spec.ts` executed via `npm run test:ci` in Phase 4)

---

## 1. Architecture & Reusable Patterns
- **Admin Console (`/admin`, guarded by `[authGuard, blockDemoGuard, superUserGuard]`):**
  - Reuse `AdminOperationsService` + `AdminConsoleComponent` (`Tax Jobs` tab) for Tax Job Failures (`W-488`).
  - Reuse `AdminInstrumentsService` + `AdminInstrumentsPanelComponent` (`Aliases` sub-tab + new 5th `Stock Code Fold` sub-tab) for ISIN Validity (`W-521`) and Stock Code Fold (`W-532`).
  - Reuse `ConfirmDialogService` (`tone: 'danger'`), `extractErrorMessage()`, `CardComponent`, `ButtonComponent`, `BadgeComponent`, `EmptyStateComponent`, and `TabsComponent`.
- **Investments Tracking (`/investments-tracking`):**
  - Extend existing `corporate-action.model.ts`, `AddCorporateActionComponent`, and `CorporateActionListComponent` for `ISIN_CHANGE`, `toIsin`, and `DemergerStock.isin`.
  - Extend `asset-request.model.ts` and `transactions-response.model.ts` with optional `isin?: string | null`.
- **Portfolio Analytics (`/portfolio-analytics`):**
  - Extend `ReconciliationLine` in `portfolio-analytics-api.models.ts` and `HoldingsReconciliationPanelComponent` to surface `isinNotice`.

---

## 2. Screen, API & Validation Plan (4 Independently Buildable & Testable Units)

### 2.1 `WI-1` — Admin Tax Job Failures Dead-Letter Queue (`W-488`)
- **Endpoints:**
  - `GET /api/v1/admin/tax/jobs/failures?page=<p>&size=<s>` → `PagedAdminResponse<JobFailureResponse>`
  - `DELETE /api/v1/admin/tax/jobs/failures/{id}` → `204 No Content` / `404 Not Found`
- **Model (`admin-operations.model.ts`):** `JobFailureResponse { id, job, subject, reason, failedAt }`.
- **Service (`admin-operations.service.ts` + `.spec.ts`):** `getJobFailures(page = 0, size = 10)` and `dismissJobFailure(id)` (`encodeURIComponent(id)`).
- **UI (`admin-console.component.{ts,html,spec.ts}` — inside **Tax Jobs** tab):**
  - Loads page 0 automatically on init (since `Tax Jobs` is the default active tab) with manual **Refresh** button and pagination (`Previous` / `Next`).
  - Displays table columns: `Job`, `Subject`, `Reason`, `Failed At`, `Action (Dismiss)`.
  - **Dismiss flow:** Requires confirmation via `ConfirmDialogService` (`tone: 'warning'` or `'danger'`), locks the row button while in-flight (`dismissingFailureId`), handles `204` (removes row / refreshes page) and `404`/RFC 9457 error cleanly inside `role="alert"`.
  - States: loading, empty (`<ui-empty-state>`), error with inline **Retry**, success.

### 2.2 `WI-2` — Admin ISIN Validity & Stock Code Fold (`W-521`, `W-532`)
- **Endpoints:**
  - `POST /api/v1/admin/portfolio/instrument-aliases` (extended `InstrumentAliasRequest` with optional `validFrom`, `validTo` for `ISIN` only)
  - `PUT /api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity` (`IsinValidityRequest { validFrom: string | null, validTo: string | null }` → `InstrumentAliasResponse`)
  - `POST /api/v1/admin/portfolio/stock-codes/{stockCode}/fold` (`StockCodeFoldRequest { toStockCode, toStockName }` → `StockCodeFold`)
- **Models & Helpers (`admin-instruments.model.ts`):**
  - Extend `InstrumentAliasRequest` & `InstrumentAliasResponse` with `validFrom?: string | null` and `validTo?: string | null`.
  - Add `IsinValidityRequest`, `StockCodeFoldRequest`, `StockCodeFold` (11 integer counts).
  - Add pure helpers: `isValidIsinFormat(value: string)` (`^[A-Z]{2}[A-Z0-9]{9}[0-9]$`) and `isValidDateRange(from: string | null, to: string | null)` (`!from || !to || from <= to`).
- **Service (`admin-instruments.service.ts` + `.spec.ts`):**
  - `setIsinValidity(isin, request)` (`encodeURIComponent(isin)`).
  - `foldStockCode(stockCode, request)` (`encodeURIComponent(stockCode)`).
- **UI (`admin-instruments-panel.component.{ts,html,spec.ts}`):**
  - **Aliases sub-tab:**
    - When `kind === 'ISIN'`, show optional `Valid From` (`type="date"`) and `Valid To` (`type="date"`) inputs (validate `validFrom <= validTo`; normalize `''` → `null`; omit/null for non-ISIN kinds).
    - Registry table displays `Valid From` and `Valid To` (or `Open` / `—`), plus an inline **Edit Validity** action on `ISIN` rows opening an inline editor to update `validFrom`/`validTo` (or clear both to reopen) and submit `PUT /isins/{isin}/validity` with RFC 9457 overlap/error display.
  - **New 5th sub-tab `Stock Code Fold` (`'fold'`):**
    - Inputs: `Source Stock Code` (`stockCode`), `Target Stock Code` (`toStockCode`), `Target Stock Name` (`toStockName`).
    - Client validation: all 3 non-blank, `stockCode.trim() !== toStockCode.trim()`.
    - **Mandatory Danger Confirmation (`ConfirmDialogService` with `tone: 'danger'`):** Explicitly names source code → target code + target name and states the 11-table fold is irreversible. Cancel fires zero HTTP requests.
    - Displays 11-count `StockCodeFold` receipt inside `role="status" aria-live="polite"` and RFC 9457 errors (e.g. dual-ISIN refusal) inside `role="alert"`.

### 2.3 `WI-3` — Corporate Actions `ISIN_CHANGE`, `toIsin` & `DemergerStock.isin` (`W-523`)
- **Model (`corporate-action.model.ts`):**
  - Add `'ISIN_CHANGE'` to `CorporateActionType`.
  - Add `toIsin?: string | null` to `CorporateActionDto` and `isin?: string | null` to `DemergerStock`.
- **Add Form (`add-corporate-action.component.{ts,html,spec.ts}`):**
  - Add `ISIN_CHANGE` (`ISIN Change`) to action type dropdown.
  - Show `New ISIN (toIsin)` input ONLY for `ISIN_CHANGE` (required), `STOCK_SPLIT`, `DEMERGER`, `NAME_OR_SYMBOL_CHANGE` (optional).
  - Show optional `ISIN` input per demerged stock in `DEMERGER` details.
  - Client validation: trim input; if non-empty, validate 12-char ISIN shape (`^[A-Z]{2}[A-Z0-9]{9}[0-9]$`); for `ISIN_CHANGE`, require non-empty valid `toIsin`.
  - **Strict blank normalization:** Always omit `toIsin` / `demergerStock.isin` when blank (never send `""`) and never send `toIsin` on `DIVIDEND`, `BONUS`, `BUYBACK`, or `RIGHTS_ISSUANCE`.
- **List & Effects (`corporate-action-list.component.{ts,html,spec.ts}`, `corporate-action-effect.ts`):**
  - Support `ISIN_CHANGE` label/badge/effect summary and display `toIsin` (and demerged stock `isin`) when present.

### 2.4 `WI-4` — Trades `isin` & Holdings Reconciliation `isinNotice` (`W-522`, `W-523`)
- **Models:**
  - `asset-request.model.ts`: add optional `isin?: string | null` to `AssetRequest`.
  - `transactions-response.model.ts`: add optional `isin?: string | null` to `TransactionsResponse`.
  - `portfolio-analytics-api.models.ts`: add optional `isinNotice?: string | null` to `ReconciliationLine`.
- **UI (`holdings-reconciliation-panel.component.{ts,html,spec.ts}`):**
  - When `line.isinNotice` is present on a reconciliation row, render a clear non-blocking warning callout/badge (`text-warning`, `AlertTriangle` icon) displaying the notice text; render nothing extra when absent.

---

## 3. Security, Permissions & Safeguards
- All 4 new `@AdminApi` endpoints live exclusively inside `/admin` (`[authGuard, blockDemoGuard, superUserGuard]`) with zero Demo fallbacks.
- All path params (`id`, `isin`, `stockCode`) are URL-encoded with `encodeURIComponent()`.
- No auto-retry on failed mutations; in-flight loading locks prevent double-submission on dismiss, validity update, fold, and corporate action creation.
- Stock Code Fold always requires Danger `ConfirmDialogService` confirmation.

---

## 4. Test Coverage & Manual Verification Strategy
- **Unit tests (`npm run test:ci`):** Update/add specs for every touched service and component (`admin-operations.service.spec.ts`, `admin-console.component.spec.ts`, `admin-instruments.service.spec.ts`, `admin-instruments-panel.component.spec.ts`, `add-corporate-action.component.spec.ts`, `corporate-action-effect.spec.ts`, `holdings-reconciliation-panel.component.spec.ts`). Maintain or exceed the `76.02%` baseline on `origin/development` (`e3a21f7`).
- **Phase 5 Manual Test Cases (planned preview):**
  - P0: Tax Jobs dead-letter pagination & dismiss (`204` + `404` error handling).
  - P0: ISIN alias registration with `validFrom`/`validTo` + `PUT /isins/{isin}/validity` update, open-end clear, and date-overlap `400` handling.
  - P0: Stock Code Fold Danger confirmation cancel (0 requests) vs confirm (`POST /stock-codes/{code}/fold` 11-count receipt) + self-fold / dual-ISIN refusal.
  - P0: Corporate Action `ISIN_CHANGE` (required `toIsin`), `STOCK_SPLIT`/`DEMERGER` optional `toIsin`/`isin` (omitted when blank, never `""`), and non-ISIN types omitting `toIsin`.
  - P1: Holdings Reconciliation `isinNotice` warning rendering + Guest/Demo/USER isolation on `/admin`.

---

## 5. Out of Scope
- Backend repository (`this-is-thiru/wealthlens`) — strictly read-only.
- New design tokens, fonts, or UI libraries.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 2 Plan splitting Feature B (`admin-isin-alignment`) into 4 independently buildable & testable work items (`WI-1`–`WI-4`) + `WI-5` verification. |

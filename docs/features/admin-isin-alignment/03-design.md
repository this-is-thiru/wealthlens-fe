# Phase 3 — Design: Admin Dead-Letter, Stock Code Fold & ISIN Alignment (`admin-isin-alignment`)

- **Feature slug:** `admin-isin-alignment` (Row `#24`)
- **Design System Reference:** `docs/design-system.md` (strictly reuse `@theme` tokens: `bg-surface`, `bg-surface-alt`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-danger`, `bg-danger/10`, `text-warning`, `bg-warning/10`, `text-success`, `bg-success/10`, `ui-card`, `ui-button`, `ui-badge`, `ui-tabs`, `ui-empty-state`, `ConfirmDialogService`)
- **Modelled On:** `AdminConsoleComponent` (`Gazette Watch` / `Tax Jobs`), `AdminInstrumentsPanelComponent` (`Aliases`), `AddCorporateActionComponent`, and `HoldingsReconciliationPanelComponent`

---

## 1. Interaction & Screen Flow

```mermaid
flowchart LR
  Admin["/admin (SUPER_USER)"] --> TaxJobs["Tab 1: Tax Jobs"]
  TaxJobs --> JobFail["Open Job Failures Queue (GET /jobs/failures)"]
  JobFail --> Dismiss["ConfirmDialog -> DELETE /jobs/failures/{id}"]

  Admin --> HI["Tab 5: Holdings & Instruments"]
  HI --> Aliases["Sub-tab: Aliases (validFrom / validTo)"]
  Aliases --> EditVal["Inline Edit Validity -> PUT /isins/{isin}/validity"]
  HI --> Fold["Sub-tab 5: Stock Code Fold"]
  Fold --> FoldConfirm["Danger ConfirmDialog -> POST /stock-codes/{code}/fold"]

  Inv["/investments-tracking"] --> AddCA["Add Corporate Action (ISIN_CHANGE + toIsin + Demerger isin)"]
  Inv --> ListCA["Corporate Actions List (ISIN_CHANGE badge & toIsin)"]

  PA["/portfolio-analytics"] --> Recon["Holdings Reconciliation (line.isinNotice warning)"]
```

---

## 2. Low-Fidelity Wireframes

### 2.1 Wireframe 1 — Admin Tax Job Failures Queue (`WI-1`, inside `/admin` → **Tax Jobs** tab)
Placed in a full-width `<ui-card>` below the existing 12-column Tax Job Runner card:
```text
+------------------------------------------------------------------------------+
| Open Job Failures (Dead-Letter Queue)               [ Total: N ]  [ Refresh ]|  (1)
|------------------------------------------------------------------------------|
| [!] role="alert": RFC 9457 error message                       [ Retry ]     |  (2)
|------------------------------------------------------------------------------|
| Job              | Subject         | Reason                  | Failed At |   |  (3)
|------------------|-----------------|-------------------------|-----------|---|
| parse-documents  | doc-123         | PDF text truncated      | 2026-12-08| X |  (4)
|------------------------------------------------------------------------------|
| Page 1 of 3                                           [ Previous ] [ Next ]  |  (5)
+------------------------------------------------------------------------------+
```
- **(1)** Header with count `<ui-badge>` and manual **Refresh** (`variant="secondary"`, `size="sm"`).
- **(2)** Error banner (`role="alert"`) with inline **Retry** button on fetch/dismiss failure.
- **(3)** Horizontally scrollable `overflow-x-auto` table (`<th scope="col">` on every column). Empty state uses `<ui-empty-state icon="CheckCircle2" title="No open job failures">`.
- **(4)** Per-row **Dismiss** button (`variant="secondary"`, `size="sm"`, `[loading]="dismissingFailureId() === row.id"`, `[disabled]="!!dismissingFailureId()"`) → opens `ConfirmDialogService` (`tone: 'danger'`) before `DELETE /api/v1/admin/tax/jobs/failures/{id}`.
- **(5)** Standard `Previous` / `Next` pagination controls matching `Gazette Watch`.

---

### 2.2 Wireframe 2 — ISIN Validity Registration & Inline Edit (`WI-2`, `/admin` → **Holdings & Instruments** → **Aliases**)
```text
+-----------------------------------+  +---------------------------------------+
| Register Alias (lg:col-span-5)    |  | Alias Registry (lg:col-span-7)        |
|-----------------------------------|  |---------------------------------------|
| Kind:       [ ISIN          v ]   |  | Kind | Broker | Value | Code | Dates  |
| Value:      [ INE009A01021    ]   |  |------|--------|-------|------|--------|
| Stock Code: [ INFY            ]   |  | ISIN |   —    | INE.. | INFY | Open   |
| (Shown ONLY when Kind === ISIN):  |  |                                [Edit] | (2)
| Valid From: [ 2024-01-01      ]   |  |  +--- Inline Validity Editor --------+| (3)
| Valid To:   [                 ]   |  |  | From [yyyy-mm-dd] To [yyyy-mm-dd] ||
| (Leave blank for open-ended)  (1) |  |  | [!] role="alert" (overlap/order)  ||
| [!] role="alert"                  |  |  |       [ Cancel ]  [ Save Dates ]  ||
|                [ Register Alias ] |  |  +-----------------------------------+|
+-----------------------------------+  +---------------------------------------+
```
- **(1)** Optional `Valid From` & `Valid To` `<input type="date">` fields shown **only** when `kind === 'ISIN'` (hidden & sent as `null`/omitted for `SCRIP_CODE` and `BROKER_SYMBOL`). Client validates `validFrom <= validTo` when both are non-empty.
- **(2)** Registry table displays `Valid From` / `Valid To` (or `Open` when both `null`) and an **Edit** (`Edit Validity`) button on `ISIN` rows only.
- **(3)** Inline row editor pre-fills existing `validFrom`/`validTo`; clearing both reopens the ISIN (`{ validFrom: null, validTo: null }`); **Save Dates** calls `PUT /api/v1/admin/portfolio/instrument-aliases/isins/{isin}/validity` and updates the table or surfaces RFC 9457 overlap error inside `role="alert"`.

---

### 2.3 Wireframe 3 — Stock Code Fold Sub-Tab (`WI-2`, 5th sub-tab in **Holdings & Instruments**)
```text
+-----------------------------------+  +---------------------------------------+
| Fold Stock Code (lg:col-span-5)   |  | Fold Result Receipt (lg:col-span-7)   |
|-----------------------------------|  |---------------------------------------|
| Source Stock Code: [ INFY_OLD  ]  |  | [ Folded INFY_OLD -> INFY ]           | (3)
| Target Stock Code: [ INFY      ]  |  | +--------+--------+--------+--------+ |
| Target Stock Name: [ Infosys   ]  |  | | Lots 4 | Txns 9 | Held 0 | Out 2  | |
|                                   |  | | Alias1 | Fund 0 | Bond 0 | Prof 1 | |
| [!] role="alert" (same code /     |  | | Chrg 9 | CA   1 | Grd  1 |        | |
|     dual-ISIN / blank fields) (1) |  | +--------+--------+--------+--------+ |
|                                   |  | (Empty: <ui-empty-state> before run)  |
|             [ Fold Stock Code ]   |  |                                       |
+-----------------------------------+  +---------------------------------------+
                     |
                     v  (2) Mandatory Danger ConfirmDialogService
  "Fold stock code INFY_OLD into INFY (Infosys)? This permanently moves all
   lots, transactions, aliases, charges, and corporate action references across
   11 tables and cannot be undone."  [ Cancel ]  [ Fold Stock Code ]
```
- **(1)** Client validates all 3 fields non-blank and `source !== target` before opening the confirmation modal.
- **(2)** Mandatory `ConfirmDialogService.confirm({ tone: 'danger', ... })`; cancelling fires zero HTTP requests.
- **(3)** `role="status" aria-live="polite"` receipt grid showing all 11 integer counts from `StockCodeFold`.

---

### 2.4 Wireframe 4 — Corporate Actions `ISIN_CHANGE` & Conditional `toIsin` (`WI-3`, `/investments-tracking`)
```text
+------------------------------------------------------------------------------+
| Add Corporate Action                                                         |
| Type:       [ ISIN Change (ISIN_CHANGE)  v ]  Stock Code: [ INFY           ] | (1)
| Ex Date:    [ yyyy-mm-dd ]                    Record Date: [ yyyy-mm-dd ]    |
| New ISIN (toIsin): [ INE009A01021 ]   (Required for ISIN_CHANGE;             | (2)
|                                        Optional for SPLIT/DEMERGER/RENAME;   |
|                                        Hidden & omitted for others)          |
| (If DEMERGER): Demerged Stock Row -> [ Code ] [ Name ] [ ISIN (optional) ]   | (3)
+------------------------------------------------------------------------------+
```
- **(1)** `ISIN_CHANGE` added to action type dropdown & list badges/effect summaries.
- **(2)** `toIsin` input rendered conditionally; trimmed and validated against 12-char ISIN shape (`^[A-Z]{2}[A-Z0-9]{9}[0-9]$`) when non-empty; **blank string `""` always omitted** (never sent).
- **(3)** Optional `isin` input per demerged child stock; omitted when blank.

---

### 2.5 Wireframe 5 — Holdings Reconciliation `isinNotice` Callout (`WI-4`, `/portfolio-analytics`)
```text
| Stock Code | Broker Qty | App Qty | Gap | Status  |
|------------|------------|---------|-----|---------|
| INFY       | 100        | 100     | 0   | MATCHED |
|   [!] ISIN notice: Statement ISIN INE... differs from registry ISIN INE...   | (1)
```
- **(1)** When `line.isinNotice` is non-empty, render a compact non-blocking warning line (`text-xs text-warning bg-warning/10 border border-warning/30 rounded px-2 py-1 mt-1`, `AlertTriangle` icon) inside the stock cell; render nothing when absent.

---

## 3. States, Responsiveness, Accessibility & Security Matrix

| Aspect | Specification |
|---|---|
| **States** | Every async panel handles Loading (spinner/button `[loading]`), Empty (`<ui-empty-state>`), Success (`role="status" aria-live="polite"`), Client Validation (`role="alert"` blocking HTTP), and RFC 9457 Error (`extractErrorMessage()` inside `role="alert"` + inline **Retry** on reads, zero auto-retry on mutations). |
| **Responsiveness** | `1440px` (`lg:grid-cols-12` 5/7 split), `768px` (stacked cards), `375px` (single column, all tables inside `overflow-x-auto` with zero horizontal page overflow). |
| **Accessibility** | Paired `<label for>` on every input/select, `scope="col"` on every `<th>`, `type="button"` on all non-submit buttons, `aria-hidden="true"` on decorative icons, `role="alert"` / `role="status" aria-live="polite"` for dynamic feedback. |
| **Permissions & Security** | All 4 new `@AdminApi` calls stay inside `/admin` (`[authGuard, blockDemoGuard, superUserGuard]`), zero Demo fallbacks, all path params URL-encoded via `encodeURIComponent()`, in-flight submission locks prevent duplicate mutations, Danger confirmation required before Stock Code Fold and Failure Dismiss. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 3 Design (`03-design.md`) with interaction flow, 5 wireframes, and state/a11y/security matrix for `admin-isin-alignment`. |

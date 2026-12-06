# Phase 3 — Design: Portfolio Advanced Workflows (`portfolio-advanced-workflows`)

- **Feature slug:** `portfolio-advanced-workflows`
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts`)
- **Modelled on existing pages:** `/upload-transactions`, Settings → `AccountHoldersPanelComponent`, and `/investments`

---

## 1. Low-Fidelity Wireframes for All Three Approved Placements

### 1.1 Broker Tradebook Import & Start Date (`BrokerImportPanelComponent` inside `/upload-transactions`)

```text
+----------------------------------------------------------------------------------+
| BROKER TRADEBOOK IMPORT (mounted cleanly below existing template upload)         |
| [1] NATIVE BROKER TRADEBOOK UPLOAD (POST /api/v1/me/portfolio/transactions/      |
|                                           broker-imports)                        |
|   Broker*: [ ZERODHA | UPSTOX | FYERS v ]   Holder (opt): [ Own (default) v ]    |
|   (If FYERS) Exchange Name (opt): [ NSE / BSE ]                                  |
|   Tradebook File* (.csv, .xlsx, .xls, max 15 MB): [ Choose file... ]             |
|   [ Import Broker Tradebook ]  (disabled in Demo mode, 0 HTTP calls)             |
|   Status Banner (role="status") / Error Alert (role="alert")                     |
+----------------------------------------------------------------------------------+
| [2] BROKER IMPORT START DATE (PUT /api/v1/me/portfolio/broker-import-starts)     |
|   Broker*: [ ZERODHA v ]  Holder (opt): [ Own v ]  Starts On*: [ YYYY-MM-DD ]    |
|   [ Save Start Date ]  (disabled in Demo mode, 0 HTTP calls)                     |
+----------------------------------------------------------------------------------+
```

### 1.2 Move Outsourced Trades (`AccountHoldersPanelComponent` inside Settings → Account & Preferences)

```text
+----------------------------------------------------------------------------------+
| ACCOUNT HOLDERS TABLE (existing rows preserved)                                  |
|   Holder Name         | Role    | Actions                                        |
|   Thiru (Own)         | Own     | [ Rename ]                                     |
|   Spouse Holder       | Linked  | [ Rename ] [ Merge ] [ Move Outsourced ]       |
+----------------------------------------------------------------------------------+
| [1] CLICKING [ Move Outsourced ] OPENS DANGER ConfirmDialogService:              |
|   Title: "Move OUTSOURCED trades to Spouse Holder?"                              |
|   Message: "Moves all OUTSOURCED lots, transactions, and trade outcomes from     |
|             your own holder to Spouse Holder. This cannot be automatically       |
|             undone."                                                             |
|   [ Cancel ]   [ Move Outsourced Trades ] (tone: 'danger')                       |
+----------------------------------------------------------------------------------+
| [2] RESULT BANNER (role="status" aria-live="polite" after 200 OK):               |
|   "Moved to Spouse Holder: 12 lots · 24 transactions · 8 trade outcomes."        |
+----------------------------------------------------------------------------------+
```

### 1.3 Property Sales — Land & Building CG (`PropertySalesPanelComponent` inside `/investments`)

```text
+----------------------------------------------------------------------------------+
| PROPERTY SALES (LAND & BUILDING CAPITAL GAINS)              [ + Record Sale ]    |
|   (Logically separated ui-card section in /investments; Create/List/Delete only) |
+----------------------------------------------------------------------------------+
| [1] INLINE RECORD SALE FORM (collapsible; POST /api/v1/me/portfolio/properties/  |
|                                                sales)                            |
|   Property Name*: [ Whitefield Plot ]    Property Kind: [ OTHER_LAND_OR_BLDG v ] |
|   Acquisition Mode*: [ PURCHASE | GIFT | WILL | INHERITANCE v ]                  |
|   Holder (opt): [ Own (default) v ]                                              |
|   Acquired On*: [ YYYY-MM-DD ]           Transferred On*: [ YYYY-MM-DD ]         |
|   Cost (₹)*: [ 2500000 ]                 Consideration (₹)*: [ 4500000 ]         |
|   Stamp Duty Value (₹)*: [ 4600000 ]     Taxed on Receipt (₹, opt): [ ____ ]     |
|   Acquisition Expenses (₹): Stamp Duty [ ] Registration [ ] Brokerage [ ] Legal[]|
|   Transfer Expenses (₹):    Stamp Duty [ ] Registration [ ] Brokerage [ ] Legal[]|
|   ------------------------------------------------------------------------------ |
|   [2] CONDITIONAL PREVIOUS OWNER (shown & REQUIRED for GIFT / WILL / INHERITANCE;|
|       hidden & OMITTED from payload for PURCHASE):                               |
|     Prev Owner Acquired On*: [ YYYY-MM-DD ]                                      |
|     Prev Owner Cost (₹, opt): [ ______ ]   OR   FMV on Acquired Date (₹): [ ___ ]|
|   ------------------------------------------------------------------------------ |
|   Validation alert (role="alert")                [ Cancel ]  [ Record Sale ]     |
+----------------------------------------------------------------------------------+
| [3] RECORDED SALES TABLE (GET /properties/sales, overflow-x-auto, scope="col")   |
|   Property | Mode / Kind | Acquired -> Sold | Cost | Sale / SDV | Action         |
|   Plot A   | PURCHASE    | 2019 -> 2025     | ₹25L | ₹45L / ₹46L| [ Delete ]*    |
|   (*Delete opens Danger ConfirmDialogService before DELETE /properties/sales/id) |
|   [ Prev ] Page 1 of 1 [ Next ]                                                  |
+----------------------------------------------------------------------------------+
```

---

## 2. Visual Consistency: `@theme` Token & Verified Lucide Icon Audit

- **Allowed `@theme` Tokens (zero hard-coded colors):** `bg-background`, `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent`, `bg-accent/10`, `border-accent`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `border-warning/40`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`src/app/core/icons/lucide-icons.ts`):** `Upload`, `FileSpreadsheet`, `Calendar`, `ArrowRight`, `Home`, `Plus`, `Trash2`, `RotateCw`, `AlertTriangle`, `CheckCircle2`, `Info`, `Users`. (All 12 verified present in `LUCIDE_ICONS`.)

---

## 3. States, Accessibility, Responsiveness & Demo Isolation

- **Loading / Empty / Validation / Error / Retry:** `aria-busy="true"` during reads; `ui-empty-state` when 0 property sales exist; inline `role="alert"` for client validation (file extension/size, `transferredOn >= acquiredOn`, positive `considerationRupees` & `stampDutyValueRupees`, conditional `previousOwner` for `GIFT`/`WILL`/`INHERITANCE`) and RFC 9457 `extractErrorMessage()` errors with Retry on `GET`.
- **Demo Mode vs. Authenticated Isolation:** Demo mode serves a static fixture for `GET /properties/sales` with 0 HTTP calls and disables/blocks all 5 write/upload/delete endpoints with 0 HTTP calls. Authenticated users hit live `/api/v1/me/portfolio/*` exclusively with zero silent fallback.
- **Accessibility & Responsiveness:** `scope="col"` on every `<th>`, paired `id` + `<label for>` on every input/select, `type="button"` on all non-submit buttons, `role="alert"` on errors, `role="status" aria-live="polite"` on success/impact banners, Danger `ConfirmDialogService` modal focus trap, mobile-first stacked grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`) and `overflow-x-auto` tables.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design for `portfolio-advanced-workflows` (all 3 Option A wireframes, Danger confirmations, conditional `previousOwner` rules, token/icon audit, a11y & responsive specs). |

# Phase 3 — Design: Finances & Helper Alignment (`finances-helper-alignment`)

- **Feature slug:** `finances-helper-alignment`
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts`)
- **Modelled on existing pages:** `/tax-filing` (header strip + `ui-tabs` + `ui-card` layout), `/upload-transactions` (Excel Template tab), and Settings → `PrivacyRightsPanelComponent`

---

## 1. Low-Fidelity Wireframes

### 1.1 Calculators Page (`/calculators` — `CalculatorsComponent`)

```text
+----------------------------------------------------------------------------------+
| HEADER STRIP (border-b border-divider bg-background)                             |
|   [Calculator] FINANCIAL CALCULATORS                                             |
|   Loan, EMI & Step-Up SIP Calculators                                            |
|   Stateless server-computed financial projections (works in Demo & Signed-In)    |
+----------------------------------------------------------------------------------+
| [1] ui-tabs (variant="underline", ariaLabel="Financial calculators")             |
|   [ *Loan / EMI Calculator* ]    [ Step-Up SIP Rate Calculator ]                 |
+----------------------------------------------------------------------------------+
| TAB 1: LOAN / EMI CALCULATOR (POST /api/v1/public/finances/calculate)            |
|   +------------------------------------+  +------------------------------------+ |
|   | INPUTS (lg:col-span-6)             |  | RESULT (lg:col-span-6, role=status)| |
|   | Solve For*: [ EMI | TOTAL_AMOUNT | |  |   EMI Amount:     ₹21,247          | |
|   |  PRINCIPAL | RATE | TIME_PERIOD v ]|  |   Principal:      ₹10,00,000       | |
|   | Principal (₹):   [ 1000000 ]       |  |   Total Amount:   ₹12,74,820       | |
|   | Rate (% p.a.):   [ 10      ]       |  |   Rate of Int.:   10.00%           | |
|   | Time Period:     [ 60      ]       |  |   Time Period:    60               | |
|   | Final Amount (₹):[ disabled/0 ]    |  |   (Empty state before first run;   | |
|   | EMI Amount (₹):  [ disabled/0 ]    |  |    role="alert" on RFC 9457 err)  | |
|   | (Target field disabled & auto-0)   |  |                                    | |
|   | [ Reset ]        [ Calculate ]     |  |                                    | |
|   +------------------------------------+  +------------------------------------+ |
+----------------------------------------------------------------------------------+
| TAB 2: STEP-UP SIP RATE CALCULATOR (POST /api/v1/public/finances/interest-rate)  |
|   +------------------------------------+  +------------------------------------+ |
|   | INPUTS (lg:col-span-6)             |  | RESULT (lg:col-span-6, role=status)| |
|   | Initial SIP Amount (₹)*: [ 10000 ] |  |   Required Annual Rate:  12.48%    | |
|   | Step-Up Rate (%)*:       [ 10    ] |  |   Required Monthly Rate:  1.04%    | |
|   |   Helper: "Sent as fraction: 0.10" |  |   (Explicit precision: 1.2-2)      | |
|   | Step-Up Frequency*:                |  |                                    | |
|   |   [ MONTHLY|QUARTERLY|HALF_YEARLY| |  |                                    | |
|   |     YEARLY v ]                     |  |                                    | |
|   | Duration (Months)*:      [ 120   ] |  |                                    | |
|   | Target Corpus (₹)*:      [ 3500000]|  |                                    | |
|   | [ Reset ] [ Calculate Return Rate ]|  |                                    | |
|   +------------------------------------+  +------------------------------------+ |
+----------------------------------------------------------------------------------+
```

### 1.2 Official Template Fields Reference Strip (`UploadTransactionsComponent` → Excel Template Tab)

```text
+----------------------------------------------------------------------------------+
| [FileSpreadsheet] OFFICIAL TEMPLATE COLUMNS (GET /api/v1/public/templates/fields)|
|   (Loading: "Loading official template columns…" | Error: inline Retry button)   |
|   [ Stock Name ] [ Stock Code ] [ Asset Type ] [ Exchange ] [ Broker ] ...       |
|   (Rendered as compact ui-badge chips; never blocks template upload if API fails)|
+----------------------------------------------------------------------------------+
```

### 1.3 Printable Privacy Notice Link (`PrivacyRightsPanelComponent`)

```text
+----------------------------------------------------------------------------------+
| PRIVACY RIGHTS HEADER BAR                                                        |
|   "Your DPDP Rights & Privacy Notice"                                            |
|   [Globe] [ Open Printable Privacy Notice -> ]                                   |
|     <a [href]="printableNoticeUrl" target="_blank" rel="noopener noreferrer">    |
+----------------------------------------------------------------------------------+
```

---

## 2. Design-System Audit (`@theme` Tokens & Verified Lucide Icons)

- **Allowed `@theme` Tokens (zero hard-coded colors):** `bg-background`, `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-white`, `text-accent`, `bg-accent/10`, `border-accent`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`src/app/core/icons/lucide-icons.ts`):** `Calculator`, `TrendingUp`, `FileSpreadsheet`, `Globe`, `ArrowRight`, `RotateCw`, `AlertTriangle`, `Info`, `CheckCircle2`. (All 9 verified present in `LUCIDE_ICONS`.)
- **Reusable Primitives:** `ui-tabs`, `ui-card`, `ui-button`, `ui-badge`, `ui-empty-state`, `FooterComponent`.

---

## 3. Responsive, Accessibility & Behavior Specifications

- **Responsive Breakpoints:**
  - Mobile (`< 768px`): Single-column stacked inputs & result card (`grid-cols-1`); wrapped template-field chips (`flex-wrap gap-1.5`).
  - Tablet / Desktop (`>= 1024px`): 12-column split (`lg:grid-cols-12`: 6-col inputs + 6-col result card) on `/calculators`.
- **Accessibility & Keyboard Navigation:**
  - Every `<input>` and `<select>` has an explicit `id` + paired `<label for>`; every non-submit button has `type="button"`.
  - Validation and RFC 9457 API errors render inside `role="alert"`; calculation results render inside `role="status" aria-live="polite"`.
  - External `/privacy` link includes `target="_blank" rel="noopener noreferrer"` and accessible text clearly indicating it opens in a new tab.
- **Demo & Authenticated Behavior (`Q2` Option A):**
  - Stateless `@PublicApi` endpoints (`POST /api/v1/public/finances/calculate`, `POST /api/v1/public/finances/interest-rate`, `GET /api/v1/public/templates/fields`) work identically in Demo, Authenticated, and Guest sessions with zero DB writes and zero PII transmission.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design for `finances-helper-alignment` (wireframes for `/calculators`, template-fields strip, printable `/privacy` link, token/icon audit, responsive & a11y specs). |

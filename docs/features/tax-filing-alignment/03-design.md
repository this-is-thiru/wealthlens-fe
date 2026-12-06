# Phase 3 — Design: Tax Filing Alignment (`tax-filing-alignment`)

- **Feature Slug:** `tax-filing-alignment`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Design System Reference:** `docs/design-system.md` (modelled on `SettingsComponent` `ui-tabs` + `app-expansion-panel` and `PortfolioAnalyticsComponent`)

---

## 1. Component Architecture & API / Data Flow

```mermaid
flowchart LR
  Page["TaxFilingComponent (/tax-filing)\nui-tabs: summary | profiles | held-assets"]
  Profiles["TaxProfilesPanelComponent\n(Tab 2: Taxpayer Profiles)"]
  Held["HeldAssetsPanelComponent\n(Tab 3: Held Assets by Term)"]

  TaxSvc["TaxFilingService\n(/api/v1/me/tax/*)"]
  HolderSvc["AccountHolderService\n(/api/v1/me/portfolio/account-holders)"]
  Auth["AuthService (isDemo, userEmail)"]
  TxSvc["TransactionService"]
  LiveSvc["LivePriceService"]
  Analytics["PortfolioAnalyticsService"]

  Page --> TaxSvc
  Page --> Auth
  Page --> TxSvc
  Page --> LiveSvc
  Page --> Analytics
  Page --> Profiles
  Page --> Held

  Profiles --> TaxSvc
  Profiles --> HolderSvc
  Profiles --> Auth
  Held --> TaxSvc
  Held --> Auth

  TaxSvc -- "GET/POST/PUT /profiles\nGET /profiles/{id}/capital-gains/{taxYear}\nGET /profiles/{id}/held-assets & /excel" --> BE["@MeApi TaxPlanning Backend"]
```

- **Shared Profile Sync:** `TaxFilingComponent` loads `TaxpayerProfileResponse[]` once via `TaxFilingService.getProfiles()` and passes `profiles` (plus a `profilesChanged` output from `TaxProfilesPanelComponent`) so Tab 1 (Server Capital Gains), Tab 2 (Taxpayer Profiles), and Tab 3 (Held Assets by Term) stay immediately in sync whenever a profile is created or edited.

---

## 2. Low-Fidelity Wireframes (All 3 Tabs)

### 2.1 Page Header & `ui-tabs` Bar
```text
+---------------------------------------------------------------------------------+
| [FileText] TAX FILING                                                           |
| Capital gains & tax summary                                                     |
| Server-computed capital gains, taxpayer profiles, held assets by term & FIFO    |
+---------------------------------------------------------------------------------+
| [ Capital Gains & Tax Summary ]  |  Taxpayer Profiles  |  Held Assets by Term   |
+---------------------------------------------------------------------------------+
```

### 2.2 Tab 1 — Capital Gains & Tax Summary (`summary`)
```text
+---------------------------------------------------------------------------------+
| (If isDemo(): <ui-sample-data-notice context="tax figures" />)                  |
| (If real user load error: [!] RFC 9457 error alert + [ Retry ])                 |
+---------------------------------------------------------------------------------+
| [v] Server-Computed Capital Gains (/api/v1/me/tax)                              |
|   If no profiles:                                                               |
|     "Create a Taxpayer Profile to view server-computed capital gains."          |
|     [ Manage Taxpayer Profiles -> ] (switches to Tab 2)                         |
|   If profiles exist:                                                            |
|     Profile [ Self (INDIVIDUAL) v ]  Tax Year [ 2026 v ]  As Of [date] [Load]   |
|     Table (scope="col"): Asset Kind | Term | Acquired -> Sold | Gain | Charges  |
|       | Rule / Months | Status (Included / Left Out)                            |
+---------------------------------------------------------------------------------+
| Filter Bar: FY [ All FYs v ]   Asset [ All | Equity | MF | ETF | Debt | Other ] |
+---------------------------------------------------------------------------------+
| KPI Grid (lg:grid-cols-4):                                                      |
| [Total Realized P&L] [STCG (20% post-Jul'24)] [LTCG (12.5% > ₹1.25L)] [Est.Tax] |
|                                                              (client FIFO est.) |
+---------------------------------------------------------------------------------+
| [v] Capital Gains Reports (Client FIFO)                                         |
|   - Per-stock Tax Report (7 cols, fixed footer colspan, Export CSV/Excel)       |
|   - Accrual / Receipt of Capital Gains (Table F, scope="col" on all <th>)       |
+---------------------------------------------------------------------------------+
| [v] Tax Loss Harvesting Optimizer                                               |
|   - Real user & livePriceStatus !== 'success':                                  |
|       [Globe] Live prices required for Tax-Loss Harvesting                      |
|       "Connect your Google Sheet price feed in Settings to evaluate unrealized  |
|        losses. WealthLens never fabricates prices for real accounts."           |
|       [ Configure Google Sheet URL -> ]                                         |
|   - Real user with live prices OR Demo mode:                                    |
|       3 KPI cards + Opportunities Table (scope="col" on all <th>)               |
+---------------------------------------------------------------------------------+
| [v] Tax FAQ / Notes (consistent post-Jul-2024 & pre-Budget FY rules)            |
+---------------------------------------------------------------------------------+
```

### 2.3 Tab 2 — Taxpayer Profiles (`profiles`)
```text
+---------------------------------------------------------------------------------+
| [v] Taxpayer Profiles                                                           |
|   (If isDemo(): [i] Demo mode is read-only. Sign in to create/edit profiles.)   |
|                                                                                 |
|   Header: Registered Profiles (N)                      [ + New Profile ]        |
|                                                                                 |
|   [Create / Edit Profile Form — toggled inline]                                 |
|   Name * [________________]   PAN * [ABCDE1234F]   Kind * [ INDIVIDUAL v ]      |
|   Date of Birth * (req for INDIVIDUAL) [date]  Residential Status * [RESIDENT v]|
|   Disability [ None v ]       Date of Death (opt) [date]                        |
|   Linked Account Holder (AccountHolderService) [ Select holder (optional) v ]   |
|   (Inline role="alert" validation / RFC 9457 error)                             |
|                                               [ Cancel ]  [ Save Profile ]      |
|                                                                                 |
|   Profile Cards Grid (md:grid-cols-2):                                          |
|   +------------------------------------+  +-----------------------------------+ |
|   | Thiru              [INDIVIDUAL]    |  | Family HUF              [HUF]     | |
|   | PAN: XXXXX1234F · RESIDENT         |  | PAN: XXXXX5678G · RESIDENT        | |
|   | DOB: 1992-05-10 · Holder: Self     |  | Holder: Family HUF                | |
|   |                           [ Edit ] |  |                          [ Edit ] | |
|   +------------------------------------+  +-----------------------------------+ |
+---------------------------------------------------------------------------------+
```

### 2.4 Tab 3 — Held Assets by Term (`held-assets`)
```text
+---------------------------------------------------------------------------------+
| [v] Held Assets by Term (/api/v1/me/tax/profiles/{id}/held-assets)              |
|   If no profiles:                                                               |
|     "Create a Taxpayer Profile first."  [ Go to Taxpayer Profiles -> ]          |
|   Filter Bar:                                                                   |
|     Profile [ Thiru v ]  As Of [ date ]  Term [ All | Short Term | Long Term ]  |
|     [ Refresh ]   [ Download Excel (.xlsx) ]                                    |
|   (If isDemo(): Read-only Demo notice; Download Excel disabled with notice)     |
|                                                                                 |
|   Table 1: Per-Stock Quantity by Term (scope="col" on all <th>)                 |
|     Stock Code | Long-Term Qty | Short-Term Qty | Unclassified Qty              |
|                                                                                 |
|   Table 2: Held Lots Detail (scope="col" on all <th>)                           |
|     Stock | Broker | Account Holder | Qty | Acquired On | Term | Months |       |
|     Long-Term From | Notes                                                      |
+---------------------------------------------------------------------------------+
```

---

## 3. State Flows (Demo vs Authenticated, Profile Save, Held Assets Export)

```mermaid
stateDiagram-v2
  [*] --> LoadContext
  LoadContext --> DemoMode: authService.isDemo() === true
  LoadContext --> RealMode: authService.isDemo() === false

  DemoMode --> DemoData: Deterministic fixtures (0 HTTP calls); mutations disabled
  RealMode --> LiveAPI: GET /profiles + TransactionService + LivePriceService
  LiveAPI --> ErrorState: HTTP failure -> role="alert" RFC 9457 + Retry (NO mock fallback)
  LiveAPI --> Ready: Render server CapitalGainsView, Profiles, HeldAssets, FIFO reports

  Ready --> TLH_Live: Live prices connected -> show real TLH table
  Ready --> TLH_Prompt: Live prices unavailable -> honest "Live prices required" CTA (0 fake prices)
```

---

## 4. Design-System Token & Verified Icon Audit

### 4.1 `@theme` Token Replacements (`docs/design-system.md`)
| Current Hard-Coded Class | Replacement `@theme` Token |
|---|---|
| `from-[#0F0F0F] via-[#121212] to-background` | `from-surface-alt via-background to-background` |
| `from-warning to-[#D8B4FE]` | `from-warning to-purple-accent` |

### 4.2 Verified Lucide Icons (`src/app/core/icons/lucide-icons.ts`)
Only icons verified present in `LUCIDE_ICONS` will be used:
- `FileText`, `FileSpreadsheet` *(replaces unregistered lowercase `"file-spreadsheet"`)*, `Info` *(replaces lowercase `"info"`)*, `Filter`, `X`, `RotateCw`, `TrendingUp`, `TrendingDown`, `Clock`, `Calendar`, `Download`, `ChevronDown`, `Upload`, `Sparkles`, `AlertCircle`, `AlertTriangle`, `Globe`, `ArrowRight`, `CheckCircle2`, `Users`, `User`, `Plus`, `Edit`, `Layers`.

---

## 5. Accessibility & Responsive Specifications
- **Tables:** `scope="col"` on every `<th>` across all 6 tables (Per-Stock, Table F, TLH, Server Capital Gains, Held Assets Totals, Held Assets Lots); fix Per-Stock footer `colspan="1"` + `colspan="2"` (7 columns matching 7 headers).
- **Forms & Buttons:** Explicit `<label for>` on every `<input>` and `<select>` (profile form, server CG filters, held-assets filters); `type="button"` on all non-submit buttons (filter chip remove, export menu items, Edit, Cancel, Refresh, Download Excel).
- **Live Regions:** `role="alert"` on all inline validation and RFC 9457 error banners; `role="status"` on Demo read-only banners.
- **Lifecycle:** `DestroyRef` + `takeUntilDestroyed(this.destroyRef)` on every `.subscribe()`.
- **Responsive Layout:** Mobile (`< 640px`) stacks filter bars, KPI cards (`1 → 2 → 4`), profile cards (`1 → 2`), and form fields vertically; all tables stay inside `.table-scroll-container` (`overflow-x-auto`) with zero page-level horizontal overflow.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design with architecture diagram, wireframes for all 3 tabs, Demo vs Real state machine, verified `@theme` tokens & Lucide icons, and accessibility specs. |

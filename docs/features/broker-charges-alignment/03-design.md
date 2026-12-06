# Phase 3 — Design: Broker Charges Alignment (`broker-charges-alignment`)

- **Feature Slug:** `broker-charges-alignment`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Design System Reference:** `docs/design-system.md` (modelled on `features/portfolio-analytics` and `features/broker-charges` existing expansion-panel layout)

---

## 1. Architecture & Data Flow

### 1.1 Component & Service Responsibilities
```mermaid
flowchart LR
  UI["BrokerChargesComponent (/broker-charges)"]
  Auth["AuthService (isDemo, isSuperUser, currentUser)"]
  Holders["AccountHolderService (core/services)"]
  Charges["BrokerChargesService (features/broker-charges/services)"]
  Util["charge-deductibility.util.ts (ChargeCategory Breakdown)"]

  UI --> Auth
  UI --> Holders
  UI --> Charges
  UI --> Util

  Holders -- "GET /api/v1/me/portfolio/account-holders" --> BE_Me["@MeApi Backend"]
  Charges -- "POST /simulate, GET /charge-catalogue,\nGET/POST /charge-accounts, GET /charge-schedules*,\nGET /user-charges*" --> BE_Me
  Charges -- "SUPER_USER ONLY:\nPOST /seed, PATCH /charge-schedules/{code}/close,\nGET /charge-schedules/drift, GET /charge-accounts/due,\nPOST /amc/impose, GET /user-charges/{email}/reconciliation" --> BE_Admin["@AdminApi Backend (SUPER_USER)"]
```

### 1.2 Service & Utility Contracts
- **`AccountHolderService` (`src/app/core/services/account-holder.service.ts`):**
  - `getAccountHolders(): Observable<AccountHolderResponse[]>` → `GET /api/v1/me/portfolio/account-holders`.
  - In Demo mode (`authService.isDemo()`): returns deterministic demo holders (`[{ id: 'demo-holder-primary', name: 'Thiru (Primary)', own: true }, { id: 'demo-holder-spouse', name: 'Priya (Spouse)', own: false }]`) without hitting the network.
  - For real users: propagates HTTP errors directly (no silent fallback).
- **`BrokerChargesService` (`src/app/features/broker-charges/services/broker-charges.service.ts`):**
  - All 9 corrected paths + `getAdminUserChargeReconciliation(email)` (`GET /api/v1/admin/charges/user-charges/${encodeURIComponent(email)}/reconciliation`).
  - `registerDematAccount(req: ChargeAccountRequest)` sends strictly whitelisted fields (`accountHolderId`, `brokerName`, `dematAccountId`, `planCode`, `openedOn`, `amcFrequency`, `status`).
  - Demo mock ID generator uses deterministic counter/timestamp (eliminates `Math.random()` Sonar hotspot `S2245`).
- **`charge-deductibility.util.ts` (Honest `ChargeCategory` Breakdown):**
  - Classifies lines into:
    - `statutoryCharges`: sum of lines with `category === 'STATUTORY'` (e.g. STT, Stamp Duty).
    - `otherCharges`: sum of lines with any other verified `ChargeCategory` (`BROKERAGE`, `EXCHANGE`, `REGULATORY`, `DEPOSITORY`, `TAX`, `SUBSCRIPTION`, `FUND`).
  - Resolves category from `line.category` first, falling back to `ChargeCatalogueEntry.category` when aggregating `amountByCode`.
  - Never claims or implies capital-gains tax deductibility (optional backend enhancement remains separate in `backend-requests.md` as `BE-BC-01`).

---

## 2. UI Wireframes (Low-Fidelity)

### 2.1 Overview & KPI Ribbon (Desktop `lg:grid-cols-4`, Mobile `grid-cols-1`)
```text
+---------------------------------------------------------------------------------+
| [Icon] TRADING FRICTION & TAXES                                                 |
| Broker charges & contract notes                                                 |
| Automated trade fee calculation, official contract notes, and Demat AMC tracking|
+---------------------------------------------------------------------------------+
| [1] Total Charges      | [2] Broker, Exchange   | [3] Statutory Levies | [4]    |
|     Incurred           |     & Other Charges    |     (STT / Stamp)    | Demat  |
|     ₹1,245.50          |     ₹412.00            |     ₹833.50          | 2 Acct |
+------------------------+------------------------+----------------------+--------+
| (Only if isSuperUser())                                                         |
| Workspace Mode:   [ (o) Investor Suite ]   [ ( ) Admin & Operations (SuperUser)]|
+---------------------------------------------------------------------------------+
```
- **Callout [1]–[4]:** Uses `@theme` border accents (`border-l-warning`, `border-l-accent`, `border-l-danger`, `border-l-blue-accent`). KPI [2] explicitly avoids claiming tax deductibility.
- **Role Gate:** When `isSuperUser()` is `false`, the Workspace Mode bar is not rendered at all.

### 2.2 Investor Suite Panels (Simulator, Ledger, Linked Demat Accounts)
```text
+-[v] Panel 1: Pre-Trade Fee Simulator -------------------------------------------+
| [Order Inputs]                     | [Turnover] [Total] [Net] [Break-Even]      |
| Action: [BUY] [SELL]               | Statutory Levies: ₹X | Other Charges: ₹Y   |
| Broker / Asset / Segment* / Exch   | +----------------------------------------+ |
| Symbol / Date / Qty / Price        | | Component | Category | Taxable | Amt   | |
| [Recalculate Friction]             | +----------------------------------------+ |
+------------------------------------+--------------------------------------------+
* Segment options aligned to backend: DELIVERY, INTRADAY, FUTURES, OPTIONS, NA.

+-[v] Panel 2: Charges Ledger & Contract Notes -----------------------------------+
| [!] Coverage Gaps Alert (if ledgerGaps().length > 0)                            |
| Asset: [All][Equity][MF]    From [date] to [date] [Filter]                      |
| (Inline warning if only From OR only To is filled — blocks 400 half-open call)  |
| Table (scope="col" on all <th>): Date | Txn ID | Scrip | Action | Broker |      |
|   Total Charges | Resolution | [View Note] -> Accessible Contract Note Modal    |
+---------------------------------------------------------------------------------+

+-[v] Panel 3: Linked Demat Accounts ---------------------------------------------+
| Depository Participant (DP) Accounts                 [+ Link Demat Account]     |
| +-------------------------------+  +-------------------------------+            |
| | BOID: 1208160012345678 [ZRD]  |  | BOID: 1208160098765432 [UPS]  |            |
| | Holder | AMC Freq | Opened    |  | Recent AMC Billings (track userChargeId)   |
| +-------------------------------+  +-------------------------------+            |
+---------------------------------------------------------------------------------+
```

### 2.3 Link Demat Account Modal (`role="dialog"`, `aria-modal="true"`, `Escape` to close)
```text
+---------------------------------------------------+
| Link New Demat Account                        [X] |
+---------------------------------------------------+
| (If isDemo(): Warning banner — Demo read-only)    |
| Demat Account ID (16-Digit BOID) * [____________] |
| Broker *                           [Zerodha    v] |
| Account Holder *                                  |
|   - Loading:  [ Loading account holders... ]      |
|   - Error:    [!] Failed to load. [Retry]         |
|   - Empty:    [!] No account holders found.       |
|   - Ready:    [ Select account holder          v] |
| Opening Date [date]   AMC Freq [Quarterly      v] |
|                           [Cancel] [Save Account] |
+---------------------------------------------------+
```

### 2.4 Admin & Operations Console (`SUPER_USER` Only)
```text
+-[v] Panel 4: Broker Rate Cards & Taxonomy --------------------------------------+
| Rate Card Governance                              [Seed Reference Pricing]      |
| Tabs: [Active Schedules] [Unverified (N)] [Drift Audit] [Charge Catalogue]      |
| - Drift Audit: scheduleCode | fileName | differingFields[] | [Drift Detected]   |
| - Catalogue:   Code | Name | Category | Description | Status | Statutory Act    |
+---------------------------------------------------------------------------------+
+-[v] Panel 5: Demat AMC Periodic Billing Operations -----------------------------+
| Frequency [Quarterly v] | Target Date [date] | [Preview Due] [Impose Charges]   |
| Due Accounts Table (scope="col" on all <th>)                                    |
+---------------------------------------------------------------------------------+
+-[v] Panel 6: Shadow Mode & Audit Reconciliation --------------------------------+
| Target User [email] [Run Audit] -> GET /api/v1/admin/charges/user-charges/{e}/..|
| Table: Date | Txn ID | Stock | Engine Computed (computed) | Entered (entered) | |
|        Delta | Notes                                                            |
+---------------------------------------------------------------------------------+
```

---

## 3. Security, Initialization & Authorization State Flow

```mermaid
stateDiagram-v2
  [*] --> Init
  Init --> LoadInvestorData: Always load Simulator, Ledger, Gaps, Catalogue, Demat Accounts
  LoadInvestorData --> InvestorView: Non-SUPER_USER (Zero @AdminApi calls)
  LoadInvestorData --> SuperUserReady: isSuperUser() === true
  SuperUserReady --> InvestorView: Default mode (Zero @AdminApi calls yet)
  SuperUserReady --> AdminView: User clicks Admin toggle (or :tab='admin')
  AdminView --> LazyLoadAdminData: First entry -> loadSchedules + getScheduleDrift()
  InvestorView --> BlockedAdmin: Non-SUPER_USER attempts setViewMode('admin') -> stays InvestorView
```

- **Demo-Mode Mutation Guards:**
  - `saveDematAccount()`, `triggerSeed()`, `retireSchedule()`, and `imposeAmcBilling()` check `if (this.authService.isDemo())` upfront, display an informative warning toast/banner (`"Mutations are disabled in Demo mode. Sign in to save changes."`), and return immediately without calling HTTP or mutating server state.

---

## 4. Validation & Error States
- **Half-open Date Range (`UserChargesController.history`):**
  - `hasHalfOpenDateRange = computed(() => Boolean(from) !== Boolean(to))`.
  - When `true`, displays inline error text (`role="alert"`) below the filter bar (`"Select both From and To dates, or clear both to view all charges."`) and skips the API call until both dates are set or both are cleared.
- **Loading / Empty / Error / Retry States:**
  - Account Holders modal dropdown: dedicated `holdersLoading`, `holdersError`, `accountHolders` signals with inline spinner, error alert + **Retry** button, and empty-state guidance.
  - All real-user HTTP failures extract RFC 9457 `detail`/`title` via `extractErrorMessage(err, fallback)` and surface them in the accessible status toast — never falling back to mock data.

---

## 5. Accessibility, Design-System Tokens & SonarQube Checklist

### 5.1 Token Replacements (`docs/design-system.md`)
| Current Hard-Coded Class | Replacement `@theme` Token |
|---|---|
| `from-[#0F0F0F] via-[#121212] to-background` | `from-surface-alt via-background to-background` |
| `bg-purple-600`, `from-purple-600 to-purple-700` | `bg-purple-accent`, `from-purple-accent to-accent` |
| `bg-purple-950/20 border-purple-500/20 text-purple-300` | `bg-purple-accent/10 border-purple-accent/30 text-purple-accent` |
| `from-blue-600 to-blue-700` | `from-blue-accent to-blue-accent-hover` |
| `from-amber-600 to-amber-700` | `from-warning to-warning` (or `bg-warning/20 text-warning`) |

### 5.2 Accessibility & SonarQube Requirements
- **Tables:** `scope="col"` on every `<th>` across all 8 tables (`S5256` / a11y).
- **Buttons:** Explicit `type="button"` on all non-submit buttons; `aria-label` on icon-only close buttons.
- **Modals (Contract Note, Link Demat, View Rules):** `role="dialog"`, `aria-modal="true"`, `aria-labelledby="..."`, and `(document:keydown.escape)` handler to close the active modal cleanly.
- **Toast:** `role="status"`, `aria-live="polite"`, timer cleared via `DestroyRef.onDestroy`.
- **Subscriptions:** `takeUntilDestroyed(this.destroyRef)` on every `.subscribe()`.
- **Security Hotspot (`S2245`):** Replace `Math.random()` in `broker-charges.service.ts` with a deterministic counter.

---

## 6. Testing Strategy (Unit Tests under Approved `Q0` Waiver)
| Work Item | Spec File | Key Scenarios Verified |
|---|---|---|
| `WI-1.2` | `account-holder.service.spec.ts` | `GET /api/v1/me/portfolio/account-holders`, Demo isolation (0 HTTP calls), real-user error propagation. |
| `WI-2.2` | `broker-charges.service.spec.ts` | All 9 corrected URLs, `ChargeAccountRequest` sanitization (`accountHolderId` kept, `accountHolder`/read-only stripped), Admin reconciliation URL encoding, Demo isolation, real-user HTTP error propagation. |
| `WI-3.1` | `charge-deductibility.util.spec.ts` | Honest `ChargeCategory` (`STATUTORY` vs other) breakdown from lines and `amountByCode` + catalogue, unmapped/empty/null handling. |
| `WI-5.1` | `broker-charges.component.spec.ts` | Non-`SUPER_USER` hides Admin toggle & fires 0 `@AdminApi` calls on init; `SUPER_USER` lazily loads Admin data on switch; Demo mode blocks all mutations; half-open date range blocked with message; Account Holder loading/empty/error/retry/select submits `accountHolderId`; Escape closes modals. |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design with architecture diagram, wireframes, auth/init state machine, token audit, a11y/Sonar checklist, and testing strategy. |

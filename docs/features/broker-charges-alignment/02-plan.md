# Phase 2 — Plan: Broker Charges Alignment (`broker-charges-alignment`)

- **Feature Slug:** `broker-charges-alignment`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Approved Decisions:**
  - `Q0` (Rule 7 waiver): Feature-scoped unit-test waiver granted (`*.spec.ts` verified via `npm run test:ci`).
  - `Q1` (Admin & Operations Console): Keep console, strictly gate visibility/access/API calls behind `authService.isSuperUser()`, fix all `/api/v1/admin/charges/*` contracts, and prevent `@AdminApi` calls for non-super-users (including on init).
  - `Q2` (Charge Breakdown): Remove fabricated `deductibleForCapitalGains` assumptions; use an honest `ChargeCategory`-based breakdown (**Statutory Levies (`STATUTORY`)** vs **Broker, Exchange & Other Charges**) without implying tax deductibility; log `BE-BC-01` in `backend-requests.md`.
  - `Q3` (Link Demat Account): Create reusable `AccountHolderService` (`GET /api/v1/me/portfolio/account-holders`), render `<select>` with loading/empty/validation/error states, and submit `accountHolderId`.

---

## 1. Existing App Scan & Reuse Strategy
- **Route:** `/broker-charges` and `/broker-charges/:tab` (`src/app/features/broker-charges/broker-charges.routes.ts`).
- **Shared primitives to reuse:** `app-expansion-panel`, `app-footer`, `ui-button`, `ui-badge`, `lucide-icon` (only icons registered in `src/app/core/icons/lucide-icons.ts`), `extractErrorMessage` (`@core/utils/http-error.util`), `AuthService` (`isDemo`, `isSuperUser`, `currentUser`), `BaseurlService`, `fetchAllPages` (`@core/utils/pagination.util`).
- **New reusable service:** `src/app/core/services/account-holder.service.ts` — wraps `GET /api/v1/me/portfolio/account-holders` returning `AccountHolderResponse[]` (`{ id, name, own }`), with Demo-mode isolation (deterministic demo holders in Demo mode; real HTTP errors propagated for authenticated users).

---

## 2. User Journeys (End to End)

1. **Investor — Pre-Trade Fee Simulation:**
   - Enters trade action (`BUY`/`SELL`), broker, asset class, segment (`DELIVERY`/`INTRADAY`/`FUTURES`/`OPTIONS`/`NA`), exchange, symbol, date, quantity, price (and optional MF holding days).
   - Calls `POST /api/v1/me/charges/simulate` (or Demo mock in Demo mode).
   - Displays Turnover, Total Charges, Net Settlement, Break-Even/Share, **Statutory Levies (`STATUTORY`) vs Broker/Exchange/Other Charges** sub-banner, and itemized contract note lines.
2. **Investor — Charges Ledger & Contract Notes:**
   - Loads `GET /api/v1/me/charges/user-charges` (paginated) + `GET /api/v1/me/charges/user-charges/gaps` + `GET /api/v1/me/charges/charge-catalogue`.
   - Validates date filters: if only `from` OR only `to` is filled, shows an inline validation hint and does **not** send a half-open range (prevents `400 Bad Request`). Both dates or neither triggers `loadLedger()`.
   - Clicking **View Note** calls `GET /api/v1/me/charges/user-charges/transaction/{transactionId}` and opens an accessible modal (`role="dialog"`, `aria-modal="true"`, `Escape` to close).
3. **Investor — Linked Demat Accounts & AMC:**
   - Loads `GET /api/v1/me/charges/charge-accounts` and displays cards with BOID, broker, holder name, AMC frequency, opening date, last billed through, and `billingEvents` tracked by `userChargeId`.
   - Clicking **Link Demat Account** opens the modal, loads account holders via `AccountHolderService.getAccountHolders()` (with loading, empty, error/retry states), validates required fields (`dematAccountId`, `accountHolderId`), blocks mutations in Demo mode with a clear notice, and submits a sanitized `ChargeAccountRequest` (`accountHolderId`, `brokerName`, `dematAccountId`, `planCode`, `openedOn`, `amcFrequency`, `status`) to `POST /api/v1/me/charges/charge-accounts`.
4. **Super User — Admin & Operations Console (`authService.isSuperUser()` only):**
   - Workspace Mode switcher is rendered **only** when `authService.isSuperUser()` is `true`. Non-super-users never see the button, cannot switch to `'admin'` (including via `:tab` route param), and never trigger `@AdminApi` calls on init.
   - Switching to Admin lazily loads Rate Cards (`GET /api/v1/me/charges/charge-schedules`, `/unverified`) and Drift Audit (`GET /api/v1/admin/charges/charge-schedules/drift`).
   - **Rate Card Governance:** Seed Reference Pricing (`POST /api/v1/admin/charges/seed`) displays `schedulesCreated.length`, `catalogueCreated.length`, `schedulesSkipped.length`; Close Schedule calls `PATCH /api/v1/admin/charges/charge-schedules/{code}/close`; Drift tab renders `scheduleCode`, `fileName`, and `differingFields` with a `"Drift Detected"` warning badge; Charge Catalogue tab displays `code`, `displayName`, `category`, `description`, `status`, and `statutoryReference`.
   - **Demat AMC Billing Operations:** Preview Due calls `GET /api/v1/admin/charges/charge-accounts/due`; Impose Charges calls `POST /api/v1/admin/charges/amc/impose`.
   - **Shadow Mode Audit Reconciliation:** Calls `GET /api/v1/admin/charges/user-charges/{email}/reconciliation` for the target email and renders `row.computed`, `row.entered`, `row.delta`, `row.note`.
   - All Admin mutations (`seed`, `close`, `impose`) are blocked in Demo mode with a clear message.

---

## 3. Screen Inventory & Endpoint Mapping

| Screen / Panel | Route | Visibility | Endpoints |
|---|---|---|---|
| KPI Ribbon | `/broker-charges` | All authenticated / Demo | Derived from `user-charges`, `charge-catalogue`, `charge-accounts` |
| Panel 1: Pre-Trade Fee Simulator | `/broker-charges` | All | `POST /api/v1/me/charges/simulate` |
| Panel 2: Charges Ledger & Contract Notes | `/broker-charges` | All | `GET /api/v1/me/charges/user-charges`, `/gaps`, `/transaction/{id}` |
| Panel 3: Linked Demat Accounts | `/broker-charges` | All | `GET /api/v1/me/charges/charge-accounts`, `POST /api/v1/me/charges/charge-accounts`, `GET /api/v1/me/portfolio/account-holders` |
| Panel 4: Rate Cards & Taxonomy | `/broker-charges` (Admin mode) | `SUPER_USER` only | `GET /api/v1/me/charges/charge-schedules`, `/unverified`, `GET /api/v1/me/charges/charge-catalogue`, `GET /api/v1/admin/charges/charge-schedules/drift`, `POST /api/v1/admin/charges/seed`, `PATCH /api/v1/admin/charges/charge-schedules/{code}/close` |
| Panel 5: Demat AMC Billing Operations | `/broker-charges` (Admin mode) | `SUPER_USER` only | `GET /api/v1/admin/charges/charge-accounts/due`, `POST /api/v1/admin/charges/amc/impose` |
| Panel 6: Shadow Mode Reconciliation | `/broker-charges` (Admin mode) | `SUPER_USER` only | `GET /api/v1/admin/charges/user-charges/{email}/reconciliation` |

---

## 4. Detailed Contract & Model Alignment

### 4.1 All 9 Endpoint Path Corrections (`broker-charges.service.ts`)
1. `getUserDematAccounts`: `/api/v1/me/charges/accounts` → `/api/v1/me/charges/charge-accounts`
2. `registerDematAccount`: `/api/v1/me/charges/accounts` → `/api/v1/me/charges/charge-accounts`
3. `getChargeSchedulesByBroker`: `/api/v1/admin/charges/schedules` → `/api/v1/me/charges/charge-schedules`
4. `getChargeScheduleByCode`: `/api/v1/admin/charges/schedules/{code}` → `/api/v1/me/charges/charge-schedules/{code}`
5. `getUnverifiedSchedules`: `/api/v1/admin/charges/schedules/unverified` → `/api/v1/me/charges/charge-schedules/unverified`
6. `publishSchedule`: `/api/v1/admin/charges/schedules` → `/api/v1/admin/charges/charge-schedules`
7. `closeSchedule`: `/api/v1/admin/charges/schedules/{code}/close` → `/api/v1/admin/charges/charge-schedules/{code}/close`
8. `getScheduleDrift`: `/api/v1/admin/charges/schedules/drift` → `/api/v1/admin/charges/charge-schedules/drift`
9. `getAmcDue`: `/api/v1/admin/charges/accounts/due` → `/api/v1/admin/charges/charge-accounts/due`
10. **Admin Reconciliation fix:** `getAdminUserChargeReconciliation(email)` → `GET /api/v1/admin/charges/user-charges/${encodeURIComponent(email)}/reconciliation` (keep `getUserChargeReconciliation()` on `/api/v1/me/charges/user-charges/reconciliation` for caller's own audit).

### 4.2 DTO & Enum Fixes (`broker-charges.model.ts`)
- `TradeSegment`: `'DELIVERY' | 'INTRADAY' | 'FUTURES' | 'OPTIONS' | 'NA'`
- `ChargeEvent`: `'BUY' | 'SELL' | 'ACCOUNT_OPENING' | 'AMC_CYCLE' | 'CALL_AND_TRADE' | 'AUTO_SQUARE_OFF' | 'PLEDGE'`
- `ChargeResolution`: `'RESOLVED' | 'NO_SCHEDULE' | 'NO_INSTRUMENT_PROFILE' | 'NO_STATUTORY_SCHEDULE' | 'RULE_NOT_PRICED' | 'NO_MATCHING_RULES' | 'CORPORATE_ACTION_EXEMPT'`
- `ChargeCategory`: `'BROKERAGE' | 'STATUTORY' | 'EXCHANGE' | 'REGULATORY' | 'DEPOSITORY' | 'TAX' | 'SUBSCRIPTION' | 'FUND'`
- `ChargeAccountRequest`: `{ accountHolderId: string; brokerName: BrokerName; dematAccountId: string; planCode?: string; openedOn?: string; amcFrequency: AmcChargeFrequency; status?: EntityStatus }`
- `ChargeAccount` (`ChargeAccountResponse`): includes `accountHolderId`, `accountHolder`, `billingEvents: BillingEvent[]` where `BillingEvent` has `userChargeId`, `periodFrom`, `periodTo`, `chargedOn`, `amount`.
- `ChargeCatalogueEntry` (`ChargeCatalogueResponse`): `code`, `displayName`, `category`, `description?`, `statutoryReference?`, `status?` (remove fabricated `deductibleForCapitalGains`).
- `ChargeReconciliationRow`: `computed`, `entered?`, `delta?`, `comparable`, `note?` (replace `computedTotal` / `enteredTotal`).
- `ChargeScheduleDrift`: `scheduleCode`, `fileName`, `differingFields: string[]` (replace `field` / `fileValue` / `databaseValue`).
- `ChargeSeedReport`: `seededBy`, `catalogueCreated: string[]`, `schedulesCreated: string[]`, `schedulesSkipped: string[]`, `instrumentsCreated: string[]`, `instrumentsSkipped: string[]`, `drift: ChargeScheduleDrift[]`.

### 4.3 Honest Category Breakdown (`charge-deductibility.util.ts`)
- Replace `deductibleForCapitalGains`-based classification with `ChargeCategory`-based breakdown (`statutoryCharges` where `category === 'STATUTORY'` vs `otherCharges` for all other categories), using line `category` directly (falling back to catalogue `category` lookup for `amountByCode`).
- UI labels:
  - KPI 2: **Broker, Exchange & Other Charges** (`brokerage, exchange, SEBI, DP, GST`) — explicitly does **not** claim capital-gains tax deductibility.
  - KPI 3: **Statutory Levies (STT / Stamp)** (`government statutory levies`).
  - Simulator & Contract Note sub-banners match the same honest labels.

---

## 5. Quality, Security, Demo Mode, Accessibility & SonarQube Requirements
- **Role gating:** `isSuperUser = this.authService.isSuperUser`; Admin switcher hidden for non-super-users; `setViewMode('admin')` ignores non-super-users; `ngOnInit()` never calls `@AdminApi` endpoints (Admin data loads lazily only when a `SUPER_USER` enters Admin mode).
- **Demo-mode mutation guard:** Block `saveDematAccount()`, `triggerSeed()`, `retireSchedule()`, and `imposeAmcBilling()` when `authService.isDemo()` is `true`, showing an informative banner/toast without making HTTP calls.
- **SonarCloud compliance:**
  - Remove `Math.random()` (`S2245`) in `broker-charges.service.ts` (use deterministic counter/timestamp for demo ID).
  - Add `scope="col"` on every `<th>` across all 6 tables (simulator, ledger, schedules, catalogue, AMC due, reconciliation, contract note modal, rules modal).
  - Add `type="button"` on every non-submit `<button>`, `aria-label` on icon-only close buttons, `role="dialog"` + `aria-modal="true"` + `aria-labelledby` + `Escape` close on all 3 modals, and `role="status"` + `aria-live="polite"` on the toast.
  - Replace hard-coded colors (`from-[#0F0F0F]`, `via-[#121212]`, `bg-purple-600`, `bg-purple-950/20`, `from-blue-600`, `from-amber-600`) with `docs/design-system.md` tokens (`bg-surface`, `bg-surface-alt`, `bg-accent`, `border-accent`, `bg-warning`, `bg-blue-accent`).
- **RxJS & timer cleanup:** Inject `DestroyRef` and apply `takeUntilDestroyed(this.destroyRef)` to all subscriptions; clear toast `setTimeout` via `destroyRef.onDestroy(...)`.
- **Track keys:** Fix `@for` track expressions (`row.transactionId` + fallback for `UserCharge`, `b.userChargeId` for `BillingEvent`).

---

## 6. Out of Scope
- Backend changes (tracked separately as optional `BE-BC-01` in `backend-requests.md`).
- Creating new rate cards via UI form (`POST /api/v1/admin/charges/charge-schedules` remains service-aligned; no new authoring modal in this PR).
- `PUT /api/v1/admin/charges/charge-schedules/{code}/shipped` and admin user-charge history/gaps endpoints (`GET /api/v1/admin/charges/user-charges/{email}`, `/gaps`).

---

## 7. Verification Commands (Phase 4)
```powershell
npx eslint src --prune-suppressions
npm run verify
npm run test:ci
npm run build
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan incorporating approved `Q0`–`Q3` decisions, all 9 endpoint fixes, DTO/enum alignment, `AccountHolderService`, role gating, Demo guards, a11y, and Sonar compliance. |

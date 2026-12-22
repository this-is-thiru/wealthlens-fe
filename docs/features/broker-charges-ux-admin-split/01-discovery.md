# Phase 1 — Discovery: Broker Charges User Workflow, Admin Separation & Backend Alignment

- **Feature slug:** `broker-charges-ux-admin-split`
- **Track:** Feature (Backlog `#38`, folds Backlog `#27` `broker-charges-signal-fix`)
- **Backend source of truth (read-only):** `this-is-thiru/wealthlens` `master` @ **`072c1b52`** (2026-12-22, PR `#137` / `m1.41`)
- **Frontend audit scope:** `src/app/features/broker-charges/**`, `src/app/features/admin/**`

---

## 1. Plain-Language Overview

The **Broker Charges & Contract Notes** capability has two distinct audiences that are currently mixed together:

1. **Investors (`/broker-charges` — strictly user-facing, even for `SUPER_USER` accounts):**
   - **Pre-Trade Fee Simulator:** Estimate exact trading friction (brokerage, STT, exchange fees, SEBI fee, IPFT, stamp duty, DP charge, GST, MF exit load), net settlement, and break-even per share before placing a trade.
   - **Charges Ledger & Contract Notes:** Browse historical trade and AMC charges filtered by asset class and date range, inspect line-by-line contract notes, and see unresolved **Coverage Gaps** (trades where a rate card or statutory schedule was missing).
   - **My Charge Reconciliation:** Compare what the WealthLens charge engine computed against what the investor entered in their tradebook, spotting discrepancies and unresolved trades.
   - **Linked Demat Accounts & AMC:** Register and view Depository Participant (DP) accounts (BOID, broker, account holder, plan code, opening date, AMC frequency) and review periodic AMC billing events.
   - **Broker Rate Cards & Charge Catalogue (Read-Only Reference):** View the active broker fee schedules and statutory charge definitions that govern their trades.

2. **Platform Operators (`/admin/charges` inside the standalone Admin Portal — `SUPER_USER` only):**
   - **Seed & Drift Governance:** Run idempotent reference seeding (`POST /seed`), detect and resolve **Schedule Drift** and **Instrument Profile Drift** (`PUT .../shipped`).
   - **Rate Card Lifecycle:** Browse broker schedules, inspect rules, review unverified schedules, **publish** new rate cards (`POST /charge-schedules`), and **retire/close** active schedules (`PATCH .../close?endDate=`) with explicit end dates and confirmation.
   - **Demat AMC Periodic Billing:** Preview overdue accounts across all users (`GET /charge-accounts/due`) and execute billing cycles (`POST /amc/impose`) with destructive-action confirmation.
   - **User Charges Inspector:** Inspect any user's reconciliation (KPIs + filterable row table), unresolved gaps, and individual transaction contract notes.

---

## 2. Complete Backend API Inventory (`master` @ `072c1b52`)

Base module mapping: `com.thiru.wealthlens.brokercharges` → `/charges`
- `@MeApi` → `/api/v1/me/charges` (any authenticated user; identity from JWT `@CallerEmail`)
- `@AdminApi` → `/api/v1/admin/charges` (`@PreAuthorize("hasRole('SUPER_USER')")`)

### 2.1 User-Facing Endpoints (`@MeApi` — 11 endpoints)

| Method | Path | Purpose | Auth | Current Frontend Status |
|---|---|---|---|---|
| `POST` | `/api/v1/me/charges/simulate` | Dry-run charge calculation (read-only) | Authenticated | Wired in `/broker-charges`, **broken `<ui-select>` signal bindings** (`#27`), missing `accountHolderId`/`lotSize` options & `resolution` explanation |
| `GET` | `/api/v1/me/charges/charge-catalogue` | Active charge code taxonomy | Authenticated | Loaded on init for KPI classification, **only displayed in Admin tab** (hidden from users) |
| `GET` | `/api/v1/me/charges/charge-schedules?broker=` | Read broker rate cards | Authenticated | **Only in Admin tab** — not exposed to regular users |
| `GET` | `/api/v1/me/charges/charge-schedules/{scheduleCode}` | Read single rate card by code | Authenticated | Service method exists, unused in UI |
| `GET` | `/api/v1/me/charges/charge-schedules/unverified` | Rate cards not yet verified against broker pages | Authenticated | **Only in Admin tab** |
| `GET` | `/api/v1/me/charges/charge-accounts` | List caller's linked Demat accounts | Authenticated | Wired in `/broker-charges` |
| `POST` | `/api/v1/me/charges/charge-accounts` | Register a Demat account | Authenticated | Wired in `/broker-charges` (missing optional `planCode` input) |
| `GET` | `/api/v1/me/charges/user-charges` | Paginated charge history (`from`, `to`, `assetType`, `page`, `size`) | Authenticated | Wired (`fetchAllPages`); both date bounds or neither |
| `GET` | `/api/v1/me/charges/user-charges/transaction/{transactionId}` | Itemized contract note for one trade | Authenticated | Wired in `/broker-charges` modal |
| `GET` | `/api/v1/me/charges/user-charges/gaps` | Caller's unresolved charge computations | Authenticated | Loaded, but **only shows count banner** (no gap rows list) |
| `GET` | `/api/v1/me/charges/user-charges/reconciliation` | Caller's own engine-vs-entered reconciliation | Authenticated | **MISSING in User UI** (service method exists, never called) |

### 2.2 Admin Endpoints (`@AdminApi` — 12 endpoints, `SUPER_USER` only)

| Method | Path | Purpose | Current Frontend Location | Gap / Action |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/charges/seed` | Idempotently seed catalogue, schedules & instruments | `/broker-charges` Admin tab | **Move to `/admin/charges`** + show full `ChargeSeedReport` |
| `POST` | `/api/v1/admin/charges/charge-schedules` | Publish a new rate card | Service only (no UI) | **Add to `/admin/charges`** (JSON/form publish modal) |
| `PATCH` | `/api/v1/admin/charges/charge-schedules/{code}/close?endDate=` | Retire a rate card on `endDate` | `/broker-charges` Admin tab (hardcodes today, no confirm) | **Move to `/admin/charges`** + date picker + confirm dialog |
| `GET` | `/api/v1/admin/charges/charge-schedules/drift` | Shipped rate-card vs DB drift | Duplicated in `/broker-charges` & `/admin/charges` | **Keep only in `/admin/charges`** |
| `PUT` | `/api/v1/admin/charges/charge-schedules/{code}/shipped` | Overwrite DB schedule with shipped file | `/admin/charges` | **Keep in `/admin/charges`** |
| `GET` | `/api/v1/admin/charges/instrument-profiles/drift` | Shipped instrument profile vs DB drift | `/admin/charges` | **Keep in `/admin/charges`** |
| `PUT` | `/api/v1/admin/charges/instrument-profiles/{stockCode}/shipped?startDate=` | Overwrite DB instrument profile with shipped file | `/admin/charges` | **Keep in `/admin/charges`** |
| `GET` | `/api/v1/admin/charges/charge-accounts/due?frequency=&billedThrough=` | Preview Demat accounts due for AMC billing | `/broker-charges` Admin tab | **Move to `/admin/charges`** |
| `POST` | `/api/v1/admin/charges/amc/impose?frequency=&billedThrough=` | Bill AMC for all due accounts across all users | `/broker-charges` Admin tab (no confirm!) | **Move to `/admin/charges`** + confirm dialog + billed results table |
| `GET` | `/api/v1/admin/charges/user-charges/users/{email}/reconciliation` | Target user's charge reconciliation | Duplicated: `/broker-charges` (table) & `/admin/charges` (KPIs only) | **Consolidate in `/admin/charges`** (KPIs + filterable rows table + contract note drill-down) |
| `GET` | `/api/v1/admin/charges/user-charges/users/{email}/gaps` | Target user's unresolved charge gaps | `/admin/charges` | **Keep in `/admin/charges`** |
| `GET` | `/api/v1/admin/charges/user-charges/users/{email}/transaction/{txId}` | Target user's contract note | `/admin/charges` | **Keep in `/admin/charges`** |

---

## 3. Verified Contracts, Enums & Mismatches

### 3.1 Enums vs Current Frontend (`broker-charges.model.ts`)
- **`BrokerName`:** `UPSTOX | FYERS | ZERODHA` — ✅ matches.
- **`AssetType`:** Backend has `EQUITY | MUTUAL_FUND | BOND | GOLD_BOND | FD | INSURANCE | LAND_OR_BUILDING`.
  - ❌ **Mismatch:** Frontend `broker-charges.model.ts` has `'GOLD' | 'REAL_ESTATE'` (stale values that do not exist in backend).
- **`TradeSegment`:** `DELIVERY | INTRADAY | FUTURES | OPTIONS | NA` — ✅ matches.
- **`ChargeEvent`:** `BUY | SELL | ACCOUNT_OPENING | AMC_CYCLE | CALL_AND_TRADE | AUTO_SQUARE_OFF | PLEDGE` — ✅ matches.
- **`ChargeCategory`:** `BROKERAGE | STATUTORY | EXCHANGE | REGULATORY | DEPOSITORY | TAX | SUBSCRIPTION | FUND` — ✅ matches.
- **`ChargeResolution`:** `RESOLVED | NO_MATCHING_RULES | NO_SCHEDULE | NO_INSTRUMENT_PROFILE | NO_STATUTORY_SCHEDULE | RULE_NOT_PRICED | CORPORATE_ACTION_EXEMPT` — ✅ matches (`UNRESOLVED` = all except `RESOLVED` and `CORPORATE_ACTION_EXEMPT`).
- **`AmcChargeFrequency`:** `ANNUALLY | QUARTERLY` — ✅ matches.
- **`AmountBasis`:** `TURNOVER | NOTIONAL | PREMIUM | INTRINSIC | PRINCIPAL` — ❌ missing from frontend model.

### 3.2 Request / Response DTO Mismatches
1. **`ChargeSimulationRequest`:** Backend supports `accountHolderId`, `stockCode`, `orderId`, `brokerName`, `assetType`, `segment`, `exchange`, `planCode`, `event`, `transactionDate` (`yyyy-MM-dd`), `corporateActionType`, `quantity`, `price` (0 allowed), `lotSize`, `baseAmounts` (`Map<AmountBasis, Double>`), `lots` (`List<LotSlice>`), `attributes`.
   - Frontend model omits `corporateActionType`, `baseAmounts`, `attributes`.
2. **`ChargeScheduleRequest`:** Backend record has `scheduleCode`, `brokerName`, `assetType`, `segment`, `exchange`, `planCode`, `startDate`, `endDate`, `status`, `requiresInstrumentProfile`, `rules`, `sourceUrl`, `verifiedOn`.
   - Frontend `ChargeScheduleRequest` omits `status` and `requiresInstrumentProfile` (and `publishSchedule` strips them).
3. **`ChargeRule`:** Backend entity has `code`, `displayName`, `category`, `basis`, `source`, `side`, `events`, `amountBasis`, `rate`, `flatAmount`, `perUnitAmount`, `slabs`, `slabBandBasis`, `baseCodes`, `formula`, `eligibility`, `minAmount`, `maxAmount`, `aggregator`, `dedupeScope`, `rounding`, `perLot`, `appliesToCorporateActions`, `order`, `taxable`, `active`, `notes`.
   - Frontend `ChargeRule` omits `side`, `amountBasis`, `slabBandBasis`, `baseCodes`, `formula`, `eligibility`, `aggregator`, `dedupeScope`, `rounding`, `perLot`, `appliesToCorporateActions`.
4. **`ChargeLine`:** Backend `ChargeLine` has `code`, `displayName`, `category`, `basis`, `source`, `rate`, `baseAmount`, `amount`, `taxable` (no `notes` field; frontend mock adds `notes`).
5. **`ChargeAccountRequest`:** Strict (`fail-on-unknown-properties: true`): `accountHolderId`, `brokerName`, `dematAccountId`, `planCode`, `openedOn`, `amcFrequency`, `status` — ✅ service payload matches.
6. **Errors:** RFC 9457 Problem Details (`status`, `title`, `detail`, `errors`). Half-open date range on `GET /user-charges` returns `400 Bad Request`. Unknown properties on strict records return `400 Bad Request`.

---

## 4. Critical Bugs & Admin Leakage Found in Current Frontend

1. **Admin features exposed on `/broker-charges`:**
   - `BrokerChargesComponent` renders the `Workspace Mode` toggle (`Investor Suite` / `Admin & Operations Console`) whenever `isSuperUser()` is true, plus Panels 4, 5, and 6 and the View Rules modal.
   - `admin-console.component.html` has an `"Open Full Schedule & AMC Admin"` button linking back to `/broker-charges` because `/admin/charges` is incomplete.
2. **Critical Signal Corruption Bug (`#27` `broker-charges-signal-fix`):**
   - `broker-charges.component.html` lines 318–365 bind `[ngModel]="simBroker"` + `(ngModelChange)="simBroker = $event; runSimulation()"` (and same for `simAssetType`, `simSegment`, `simExchange`) on writable signals. Changing any of those 4 `<ui-select>` dropdowns overwrites the signal function with a string, crashing `runSimulation()` with `TypeError`.
3. **Missing Broker Selector in Admin Rate Cards:**
   - `BrokerChargesComponent` has `adminBrokerFilter = signal('ZERODHA')`, but the HTML never renders a broker selector, making it impossible to view `UPSTOX` or `FYERS` rate cards!
4. **Destructive Admin Actions Without Confirmation:**
   - `retireSchedule()` immediately calls `PATCH .../close` with today's date (no date picker, no confirmation dialog).
   - `imposeAmcBilling()` immediately bills real AMC charges across all users with no confirmation dialog, and never displays `amcBilledResult` in the template!

---

## 5. Recommended Workflow Improvements for `/broker-charges` (User Experience)

1. **Pure User-Only Page:** Remove all `isSuperUser()`, `viewMode`, Admin panels (4/5/6), and `@AdminApi` calls from `/broker-charges`. Even a `SUPER_USER` visiting `/broker-charges` sees the exact same clean investor experience (and uses the standalone Admin Portal `/admin/charges` for admin work).
2. **Fix Simulator Reliability & Ergonomics:**
   - Fix the 4 broken `<ui-select>` signal bindings.
   - Debounce text/numeric inputs (`300ms`) so typing quantity/price/symbol doesn't spam `POST /simulate` on every keystroke.
   - Auto-sync `segment` when `assetType` changes (`MUTUAL_FUND`/`BOND`/`GOLD_BOND` → `NA`; `EQUITY` → `DELIVERY`).
   - Add `BOND` and `GOLD_BOND` to asset class options, plus an optional collapsible "Advanced" row for `accountHolderId` (accurate same-day DP deduplication), `planCode`, and `lotSize` (for F&O).
   - Show a clear resolution status badge & plain-English explanation when `resolution !== 'RESOLVED'` (e.g., `NO_SCHEDULE`, `NO_STATUTORY_SCHEDULE`, `NO_INSTRUMENT_PROFILE`) and show `statutoryScheduleCode` alongside `scheduleCode`.
3. **Upgrade Charges Ledger & Gaps Workflow:**
   - Add client-side search (symbol / transaction ID), quick date presets (`This FY`, `Last 90 Days`, `Clear`), and a **`Gaps Only`** filter pill (turning the Coverage Gaps alert into an actionable view where users can inspect every gap row).
   - Support `BOND` and `GOLD_BOND` in asset filters.
   - Show `statutoryScheduleCode`, `resolution`, and `rate`/`baseAmount` details in the Contract Note modal.
4. **Add Missing User Feature — "My Charge Reconciliation" Panel:**
   - Wire `GET /api/v1/me/charges/user-charges/reconciliation` into a clean expandable panel on `/broker-charges` showing KPIs (Engine Computed, User Entered, Total Delta, Comparable / Unresolved / Missing Computation counts), filter pills (`All`, `Discrepancies`, `Unresolved`), and a click-through to open each trade's Contract Note.
5. **Add Read-Only "Broker Rate Cards & Fee Catalogue" Reference Panel:**
   - Expose the `@MeApi` read-only endpoints (`GET /charge-schedules?broker=` with broker selector + View Rules modal, and `GET /charge-catalogue`) so investors can transparently verify the broker fee schedules and statutory tax definitions applied to their trades.
6. **Improve Demat Account Linking:**
   - Expose the optional `planCode` field in the Link Demat Account modal (instead of silently hardcoding `'STANDARD'`) and add an empty state when no Demat accounts are linked yet.

---

## 6. Architecture Note for `/admin/charges`

- `AdminConsoleComponent` is already `829` lines TS / `1,452` lines HTML.
- Extracting all Charges Admin features into a dedicated standalone `AdminChargesPanelComponent` (following the exact pattern of `AdminPrivacyPanelComponent` and `AdminInstrumentsPanelComponent`) and routing `/admin/charges` directly to it will keep the Admin Portal clean and host 100% of the 12 `@AdminApi` charges endpoints in one cohesive place.

---

## 7. Gaps / Risks / Open Questions

- **Backend Gap (Read-Only, Informational):** `ChargeAccountController` only supports `GET` and `POST` (register); there is no `PUT`/`PATCH`/`DELETE` endpoint to edit or archive a Demat account, so Demat accounts remain create-and-view only.
- **No other backend gaps:** All 23 backend endpoints (`11 @MeApi` + `12 @AdminApi`) are verified on `master` @ `072c1b52`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Complete read-only audit of backend `this-is-thiru/wealthlens` `master` @ `072c1b52` (7 controllers, 23 endpoints, DTOs, enums) vs. frontend `broker-charges` and `admin` features. |

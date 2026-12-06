# Phase 1 — Discovery: Broker Charges Alignment (`broker-charges-alignment`)

- **Feature Slug:** `broker-charges-alignment`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Backend Source (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master`)
- **Frontend Audit Scope:** `src/app/features/broker-charges/**`

---

## 1. Plain-Language Overview

The **Broker Charges & Contract Notes** feature (`/broker-charges`) helps investors understand and audit trading friction (brokerage, STT, exchange fees, SEBI turnover fees, GST, stamp duty, DP charges, and Demat AMC) across their Indian brokerage accounts:

1. **Pre-Trade Fee Simulator:** Investors enter order parameters (action, broker, asset class, segment, exchange, symbol, date, quantity, price, and optional MF holding days) to preview an itemized contract note, total charges, net settlement, and break-even cost per share before placing a trade.
2. **Charges Ledger & Contract Notes:** Investors review historical trade/AMC charges filtered by asset class and date range, see coverage gaps (trades where rate cards or statutory schedules were missing), and open the itemized contract note for any transaction.
3. **Linked Demat Accounts & AMC:** Investors register and view their Depository Participant (DP) accounts (BOID, broker, account holder, opening date, AMC frequency) and review periodic AMC billing events.
4. **Admin & Operations Console (`SUPER_USER` only):** Platform operators inspect/publish/retire broker rate cards, review unverified schedules, detect drift between shipped JSON files and database records, seed reference pricing, preview/impose periodic Demat AMC billing cycles, and run shadow-mode reconciliation audits for any user.

---

## 2. Verified Backend API Inventory (`this-is-thiru/wealthlens` `master`)

Per `ApiZones.java`, package `com.thiru.wealthlens.brokercharges` maps to module `/charges`:
- `@MeApi` → `/api/v1/me/charges` (authenticated caller; identity derived from JWT)
- `@AdminApi` → `/api/v1/admin/charges` (`@PreAuthorize("hasRole('SUPER_USER')")`)

### 2.1 User-Facing Endpoints (`@MeApi`)

| Method | Exact Backend Path | Purpose | Auth | Current Frontend Path (`broker-charges.service.ts`) | Status |
|---|---|---|---|---|---|
| `POST` | `/api/v1/me/charges/simulate` | Dry-run charge breakdown for a trade | Authenticated | `/api/v1/me/charges/simulate` | ✅ Match |
| `GET` | `/api/v1/me/charges/charge-catalogue` | List statutory/broker charge code taxonomy | Authenticated | `/api/v1/me/charges/charge-catalogue` | ✅ Match |
| `GET` | `/api/v1/me/charges/charge-accounts` | List caller's linked Demat accounts | Authenticated | `/api/v1/me/charges/accounts` | ❌ **404 Mismatch** |
| `POST` | `/api/v1/me/charges/charge-accounts` | Register a Demat account for caller | Authenticated | `/api/v1/me/charges/accounts` | ❌ **404 Mismatch + DTO Mismatch** |
| `GET` | `/api/v1/me/charges/charge-schedules?broker=` | List rate cards for a broker | Authenticated | `/api/v1/admin/charges/schedules` | ❌ **404 / Wrong Zone** |
| `GET` | `/api/v1/me/charges/charge-schedules/{code}` | Get single rate card by code | Authenticated | `/api/v1/admin/charges/schedules/{code}` | ❌ **404 / Wrong Zone** |
| `GET` | `/api/v1/me/charges/charge-schedules/unverified` | List schedules older than 90 days | Authenticated | `/api/v1/admin/charges/schedules/unverified` | ❌ **404 / Wrong Zone** |
| `GET` | `/api/v1/me/charges/user-charges` | Caller's charge history (`from`, `to`, `assetType`) | Authenticated | `/api/v1/me/charges/user-charges` | ✅ Match (needs half-open date validation) |
| `GET` | `/api/v1/me/charges/user-charges/transaction/{transactionId}` | Itemized contract note for one transaction | Authenticated | `/api/v1/me/charges/user-charges/transaction/{transactionId}` | ✅ Match |
| `GET` | `/api/v1/me/charges/user-charges/gaps` | Caller's unresolved charge computations | Authenticated | `/api/v1/me/charges/user-charges/gaps` | ✅ Match |
| `GET` | `/api/v1/me/charges/user-charges/reconciliation` | Caller's own shadow-mode reconciliation | Authenticated | `/api/v1/me/charges/user-charges/reconciliation` | ⚠️ Used for Admin tab instead of Admin endpoint |

### 2.2 Admin Endpoints (`@AdminApi`, `@PreAuthorize("hasRole('SUPER_USER')")`)

| Method | Exact Backend Path | Purpose | Current Frontend Path (`broker-charges.service.ts`) | Status |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/charges/seed` | Idempotently seed catalogue, schedules, instruments | `/api/v1/admin/charges/seed` | ✅ Path Match / ❌ **Response DTO Mismatch** |
| `POST` | `/api/v1/admin/charges/charge-schedules` | Publish a new rate card | `/api/v1/admin/charges/schedules` | ❌ **404 Mismatch** |
| `PATCH` | `/api/v1/admin/charges/charge-schedules/{code}/close?endDate=` | Retire a rate card on `endDate` | `/api/v1/admin/charges/schedules/{code}/close` | ❌ **404 Mismatch** |
| `GET` | `/api/v1/admin/charges/charge-schedules/drift` | List shipped-file vs DB schedule drift | `/api/v1/admin/charges/schedules/drift` | ❌ **404 Mismatch + Response DTO Mismatch** |
| `PUT` | `/api/v1/admin/charges/charge-schedules/{code}/shipped` | Overwrite DB schedule with shipped reference file | Not wired | ℹ️ Optional Admin capability |
| `GET` | `/api/v1/admin/charges/charge-accounts/due?frequency=&billedThrough=` | Preview Demat accounts due for AMC billing | `/api/v1/admin/charges/accounts/due` | ❌ **404 Mismatch** |
| `POST` | `/api/v1/admin/charges/amc/impose?frequency=&billedThrough=` | Impose AMC charges for due accounts | `/api/v1/admin/charges/amc/impose` | ✅ Match |
| `GET` | `/api/v1/admin/charges/user-charges/{email}/reconciliation` | Reconcile any target user's charges | Not wired (Admin panel hits `/me/...`) | ❌ **Wrong Endpoint for Admin Target Email** |
| `GET` | `/api/v1/admin/charges/user-charges/{email}` | Inspect any user's charge history | Not wired | ℹ️ Out of scope unless requested |
| `GET` | `/api/v1/admin/charges/user-charges/{email}/gaps` | Inspect any user's charge gaps | Not wired | ℹ️ Out of scope unless requested |

---

## 3. Verified Request/Response Contracts & Mismatches

### 3.1 `ChargeAccountRequest` (`POST /api/v1/me/charges/charge-accounts`)
Backend record:
```java
public record ChargeAccountRequest(
  String accountHolderId,
  @NotNull BrokerName brokerName,
  @NotBlank String dematAccountId,
  String planCode,
  LocalDate openedOn,
  @NotNull AmcChargeFrequency amcFrequency,
  EntityStatus status
)
```
- **Critical mismatch:** Frontend sends `accountHolder: string` (free text like `'Self'`). Backend expects `accountHolderId` (an ID from `portfolio.account_holders` via `AccountHolderService`) and **rejects unknown fields** (`400 Bad Request`).
- **Response (`ChargeAccountResponse`):** Returns `email`, `accountHolderId`, `accountHolder`, `brokerName`, `dematAccountId`, `planCode`, `openedOn`, `amcFrequency`, `lastBilledThrough`, `billingEvents: BillingEvent[]`, `status`.
- **`BillingEvent` mismatch:** Backend fields are `userChargeId`, `periodFrom`, `periodTo`, `chargedOn`, `amount`. Template currently tracks `b.transactionId` (undefined on live responses).

### 3.2 `ChargeCatalogueResponse` (`GET /api/v1/me/charges/charge-catalogue`)
Backend record:
```java
public record ChargeCatalogueResponse(
  String code,
  String displayName,
  ChargeCategory category,
  String description,
  String statutoryReference,
  EntityStatus status
)
```
- **Critical mismatch (`BE-BC-01`):** Backend **does NOT have a `deductibleForCapitalGains` field** on `ChargeCatalogueEntity` or `ChargeCatalogueResponse`.
- Currently `charge-deductibility.util.ts` reads `Boolean(entry.deductibleForCapitalGains)`, which evaluates to `false` for every live API entry, silently misclassifying **100% of charges as non-deductible** in the KPI ribbon, simulator banner, contract note modal, and Tax Catalogue table.

### 3.3 `ChargeReconciliationResponse` (`GET .../reconciliation`)
Backend record:
```java
public record ChargeReconciliationResponse(
  List<Row> rows,
  double totalComputed,
  double totalEntered,
  double totalDelta,
  int comparableCount,
  int unresolvedCount,
  int transactionsWithoutComputation
)
public record Row(
  String transactionId, String stockCode, LocalDate transactionDate,
  BrokerName brokerName, AssetType assetType, ChargeEvent event,
  ChargeResolution resolution, String scheduleCode,
  double computed, Double entered, Double delta,
  boolean comparable, String note
)
```
- **Critical mismatch:** Frontend model & template read `row.computedTotal` and `row.enteredTotal` instead of `row.computed` and `row.entered` (rendering `₹0.00` / `undefined` against live backend).

### 3.4 `ChargeScheduleDrift` (`GET /api/v1/admin/charges/charge-schedules/drift`)
Backend record:
```java
public record ChargeScheduleDrift(
  String scheduleCode,
  String fileName,
  List<String> differingFields
)
```
- **Critical mismatch:** Frontend model & template read `d.field`, `d.fileValue`, `d.databaseValue` (all `undefined` on live API) and hard-code an `"In Sync"` badge on drift items.

### 3.5 `ChargeSeedReport` (`POST /api/v1/admin/charges/seed`)
Backend record:
```java
public record ChargeSeedReport(
  String seededBy,
  List<String> catalogueCreated,
  List<String> schedulesCreated,
  List<String> schedulesSkipped,
  List<String> instrumentsCreated,
  List<String> instrumentsSkipped,
  List<ChargeScheduleDrift> drift
)
```
- **Critical mismatch:** Frontend model & toast read `report.schedulesWritten` and `report.catalogueEntriesWritten` (both `undefined`).

### 3.6 `UserChargeResponse` (`GET /api/v1/me/charges/user-charges`)
- Backend record has no `id` field; template line 798 tracks `row.id` (`undefined` on live API). Should track a stable key (e.g., `row.transactionId + '-' + row.computedOn` or `$index`).
- Backend `UserChargesController.history()` requires **both `from` and `to` dates or neither** — half-open ranges return `400 Bad Request`. UI currently sends partial ranges immediately on `(change)`.

### 3.7 Enum Mismatches
| Enum | Frontend (`broker-charges.model.ts`) | Backend `master` (Verified) |
|---|---|---|
| `TradeSegment` | `'DELIVERY' \| 'INTRADAY' \| 'F_AND_O'` | `'DELIVERY' \| 'INTRADAY' \| 'FUTURES' \| 'OPTIONS' \| 'NA'` |
| `ChargeEvent` | `'BUY' \| 'SELL' \| 'AMC'` | `'BUY' \| 'SELL' \| 'ACCOUNT_OPENING' \| 'AMC_CYCLE' \| 'CALL_AND_TRADE' \| 'AUTO_SQUARE_OFF' \| 'PLEDGE'` |
| `ChargeResolution` | `'RESOLVED' \| 'NO_SCHEDULE' \| 'NO_INSTRUMENT_PROFILE' \| 'NO_MATCHING_RULES'` | Adds `'NO_STATUTORY_SCHEDULE' \| 'RULE_NOT_PRICED' \| 'CORPORATE_ACTION_EXEMPT'` |
| `ChargeCategory` | `'BROKERAGE' \| 'STATUTORY' \| 'EXCHANGE' \| 'REGULATORY' \| 'DEPOSITORY' \| 'TAX'` | Adds `'SUBSCRIPTION' \| 'FUND'` |

---

## 4. Security, Demo Mode, Quality & Accessibility Audit

| Area | Finding | Severity |
|---|---|---|
| **Role Gating** | "Admin & Operations Console (Super User)" button in `broker-charges.component.html` (L217–234) is visible to **all** users; not gated by `authService.isSuperUser()`. | 🔴 High |
| **Init Admin Leak** | `ngOnInit()` calls `loadRateCards()`, which fires `getScheduleDrift()` (`@AdminApi` `SUPER_USER`-only) for every regular user on page load. | 🔴 High |
| **Demo-Mode Mutations** | `saveDematAccount()`, `triggerSeed()`, `retireSchedule()`, and `imposeAmcBilling()` are not explicitly blocked with a Demo-mode guard banner/message. | 🟠 Medium |
| **Sonar Hotspot (`S2245`)** | `broker-charges.service.ts` L152 uses `Math.random()` for mock account ID. | 🟠 Medium |
| **Memory Leaks** | `BrokerChargesComponent` has ~14 `.subscribe()` calls without `takeUntilDestroyed` and `setTimeout` in `showToast()` without `clearTimeout` on destroy. | 🟠 Medium |
| **Accessibility** | Tables lack `scope="col"` on `<th>`; filter/tab/modal close buttons lack `type="button"` and `aria-label`; custom modals lack `role="dialog"` / `aria-modal="true"` / `Escape` handling; toast lacks `role="status"` / `aria-live="polite"`. | 🟠 Medium |
| **Design Tokens** | Hard-coded colors (`from-[#0F0F0F] via-[#121212]`, `bg-purple-600`, `bg-purple-950/20`, `from-blue-600`, `from-amber-600`) violate `docs/design-system.md` token rules. | 🟡 Low |

---

## 5. Backend Gap to Log (`docs/backend-requests.md`)

- **`BE-BC-01` (Optional enhancement):** Expose `deductibleForCapitalGains` (boolean) on `ChargeCatalogueResponse` if backend-authoritative Income Tax capital-gains deductibility per charge code is desired in the UI.

---

## 6. Open Questions & Decisions Needed (`Q1`–`Q3`)

1. **`Q1` — Admin & Operations Console scope:**
   `BrokerChargesComponent` already contains the **Admin & Operations Console** (`Rate Cards & Taxonomy`, `Demat AMC Billing Operations`, `Shadow Mode & Audit Reconciliation`). Should we **keep it, strictly gate its visibility and API calls behind `authService.isSuperUser()`**, and fix all its broken `/api/v1/admin/charges/*` paths & DTOs (recommended), OR hide/remove the Admin console from `/broker-charges` entirely?
2. **`Q2` — Capital-gains deductibility display without `deductibleForCapitalGains` on `ChargeCatalogueResponse`:**
   Since backend `ChargeCatalogueResponse` returns `category: ChargeCategory` (`STATUTORY`, `BROKERAGE`, `EXCHANGE`, `REGULATORY`, `DEPOSITORY`, `TAX`, `SUBSCRIPTION`, `FUND`) and does **not** return `deductibleForCapitalGains`, should we:
   - **(Recommended)** Replace the fabricated `deductibleForCapitalGains` logic with honest, verified `ChargeCategory`-based breakdown (**"Statutory Levies (`STATUTORY`)"** vs **"Broker, Exchange & Other Charges"**) + log `BE-BC-01` in `docs/backend-requests.md`, AND show `Description` / `Status` / `Statutory Reference` in the Charge Catalogue table?
   - Or keep the KPI cards displaying `—` ("Unavailable from API") until `BE-BC-01` is implemented?
3. **`Q3` — Account Holder selection in "Link Demat Account" modal:**
   Since `POST /api/v1/me/charges/charge-accounts` requires `accountHolderId` (not a free-text `accountHolder` name), should we wire the modal's Account Holder field to a `<select>` populated from the existing `AccountHolderService` (with a clear empty-state prompt if no holders exist yet)?

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery audit across all 7 backend `brokercharges` controllers, DTOs, enums, and frontend `src/app/features/broker-charges/**`. |

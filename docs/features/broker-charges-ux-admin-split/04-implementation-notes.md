# Phase 4 — Implementation Notes: Broker Charges User Workflow, Admin Separation & Backend Alignment

- **Feature slug:** `broker-charges-ux-admin-split`
- **Branch:** `feature/broker-charges-ux-admin-split` (branched from `development`)
- **Backend contract baseline:** `this-is-thiru/wealthlens` `master` @ `072c1b52` (2026-12-22)

---

## 1. What Was Built

1. **Backend Contract & Model Alignment (`WI-1`):**
   - Aligned `AssetType` in `broker-charges.model.ts` to backend (`EQUITY | MUTUAL_FUND | BOND | GOLD_BOND | FD | INSURANCE | LAND_OR_BUILDING`, removing stale `'GOLD' | 'REAL_ESTATE'`).
   - Added `BrokerName`, `AmountBasis`, `CHARGE_RESOLUTION_DESCRIPTIONS`, `isUnresolvedResolution()`, and aligned `ChargeSimulationRequest`, `ChargeRule`, and `ChargeScheduleRequest` (`status`, `requiresInstrumentProfile`).
   - Updated `BrokerChargesService.publishSchedule()` to send `status` and `requiresInstrumentProfile` when provided and aligned demo seed mock to include `instrumentDrift: []`.

2. **Strictly User-Only `/broker-charges` (`WI-2`):**
   - Removed all `SUPER_USER` checks, `viewMode` switching, Admin panels (4/5/6), and `@AdminApi` calls from `BrokerChargesComponent`. Even a `SUPER_USER` visiting `/broker-charges` sees only the investor workspace.
   - **Fixed critical signal bug (`#27`):** Replaced broken split `[ngModel]="simBroker"` / `(ngModelChange)="simBroker = $event"` bindings on 4 writable signals (`simBroker`, `simAssetType`, `simSegment`, `simExchange`) with explicit signal reads + handler methods (`onSimBrokerChange`, `onSimAssetTypeChange`, `onSimSegmentChange`, `onSimExchangeChange`).
   - **Enhanced Pre-Trade Simulator:** 300ms input debounce on symbol/quantity/price/holdingDays/lotSize/planCode; automatic segment alignment on asset class switch (`MUTUAL_FUND`/`BOND`/`GOLD_BOND` → `NA`, `EQUITY` → `DELIVERY`); added `BOND` and `GOLD_BOND`; collapsible Advanced section (`accountHolderId`, `planCode`, `lotSize`); non-`RESOLVED` resolution banner + `statutoryScheduleCode` display.
   - **Upgraded Charges Ledger & Coverage Gaps:** Added client-side search, quick date presets (`This FY`, `Last 90d`, `Clear`), `BOND` & `GOLD_BOND` asset filters, reversed-date validation (`from > to`), actionable **Inspect Gap(s) / Show Full Ledger** toggle, and enriched Contract Note modal (`statutoryScheduleCode`, resolution explanation, `rate` / `baseAmount`).
   - **Added My Charge Reconciliation (`@MeApi`):** Lazy-loaded panel backed by `GET /api/v1/me/charges/user-charges/reconciliation` with 6 KPI tiles, `All` / `Discrepancies Only` / `Unresolved Gaps` filters, and click-through to Contract Note.
   - **Added Read-Only Broker Rate Cards & Fee Catalogue (`@MeApi`):** Lazy-loaded reference panel backed by `GET /charge-schedules?broker=` (with broker selector + View Rules modal) and `GET /charge-catalogue` (with client-side search).
   - **Improved Demat Accounts:** Exposed optional `planCode` field in Link Demat modal and added `<ui-empty-state>`.

3. **Dedicated Standalone `/admin/charges` (`WI-3`):**
   - Created `AdminChargesPanelComponent` (`src/app/features/admin/components/admin-charges-panel/`) with 4 `<ui-tabs>` views hosting all 12 `@AdminApi` charges endpoints + 3 `@MeApi` schedule/catalogue reads:
     - **Rate Cards & Seeding:** Reference Seed (`POST /seed` + full `ChargeSeedReport`), Browse by Broker, View Rules modal, **Publish Rate Card** modal (`POST /charge-schedules` with danger confirmation), **Retire Schedule** modal (`PATCH .../close?endDate=` with date picker + danger confirmation), Unverified Schedules, Charge Catalogue.
     - **Drift Governance:** Shipped Rate-Card Drift & Shipped Instrument Profile Drift with `Apply Shipped` (`PUT .../shipped`) + danger confirmation.
     - **AMC Periodic Billing:** Frequency + `billedThrough` date picker, `Preview Due` (`GET /charge-accounts/due`), `Impose Charges` (`POST /amc/impose` with danger confirmation) + billed accounts receipt table.
     - **User Charges Inspector:** Target user email + Txn ID → Reconciliation (6 KPIs + `All` / `Deltas Only` / `Unresolved Gaps` + rows table + click-through to Contract Note), Gaps (table + click-through to Contract Note), and Contract Note lookup.
   - Routed `/admin/charges` directly to `AdminChargesPanelComponent` in `admin.routes.ts` and removed ~680 lines of duplicated Charges Admin code and the obsolete `/broker-charges` link from `AdminConsoleComponent` (delegating its legacy `charges-admin` tab to `<app-admin-charges-panel>`).

---

## 2. Files Created & Modified

### Created
- `src/app/features/admin/components/admin-charges-panel/admin-charges-panel.component.ts`
- `src/app/features/admin/components/admin-charges-panel/admin-charges-panel.component.html`
- `src/app/features/admin/components/admin-charges-panel/admin-charges-panel.component.spec.ts`
- `docs/features/broker-charges-ux-admin-split/*` (`STATUS.md`, `WORK-ITEMS.md`, `01-discovery.md`, `02-plan.md`, `03-design.md`, `04-implementation-notes.md`, `05-manual-test-cases.md`)

### Modified
- `src/app/features/broker-charges/models/broker-charges.model.ts`
- `src/app/features/broker-charges/services/broker-charges.service.ts`
- `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.ts`
- `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.html`
- `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.spec.ts`
- `src/app/features/admin/admin.routes.ts`
- `src/app/features/admin/pages/admin-console/admin-console.component.ts`
- `src/app/features/admin/pages/admin-console/admin-console.component.html`
- `src/app/features/admin/pages/admin-console/admin-console.component.spec.ts`
- `docs/BACKLOG.md`

---

## 3. Verification Results (Local Node/Angular CLI — Docker-Free)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ PASS (0 errors) |
| Lint | `npm run lint` | ✅ PASS (0 errors, 0 warnings) |
| Format Check | `npm run format:check` | ✅ PASS (18/18 changed files formatted) |
| Unit Tests + Coverage | `npm run test:ci` | ✅ PASS (**118/118** files, **550/550** tests; Overall `74.78%` stmts / `75.78%` lines; `broker-charges.model.ts` `100%`, `broker-charges.component.ts` `75.81%`, `admin-charges-panel.component.ts` `71.88%`, `admin-console.component.ts` `81.25%`) |
| Production Build | `npm run build` | ✅ PASS (`dist/wealthlens`, 0 errors) |

---

## 4. Known Backend Limitations & Follow-Ups

- **Demat account edit/delete:** `ChargeAccountController` only provides `GET` and `POST` (`/api/v1/me/charges/charge-accounts`). Demat accounts remain create-and-view only.
- **Admin user history:** `UserChargesAdminController` exposes `/reconciliation`, `/gaps`, and `/transaction/{txId}` (no paginated charge history endpoint for another user).
- **How to run locally:** `npm start` → navigate to `http://localhost:4200/broker-charges` (user view) and `http://localhost:4200/admin/charges` (signed in as `SUPER_USER`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Documented Phase 4 implementation, verification results, and backend limitations. |

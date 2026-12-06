# Phase 4 — Implementation Notes: Portfolio Advanced Workflows (`portfolio-advanced-workflows`)

- **Branch:** `feature/portfolio-advanced-workflows` (branched from verified `origin/development` at `e8c2b88`)
- **Scope delivered:** All **6 user-facing `@MeApi` `/api/v1/me/portfolio/*` endpoints** across `BrokerImportController` (2), `OutsourcedTradeMoveController` (1), and `PropertySaleController` (3). `ProfitAndLossRebuildController` (`@AdminApi` / `SUPER_USER`) remains excluded under Feature #19 (`admin-operations-console`).

---

## 1. What Was Built

1. **Models & Services (`WI-1.1`, `WI-1.2`):**
   - Created `src/app/features/investments-tracking/models/portfolio-workflows.model.ts` (`BrokerName`, `PropertyAcquisitionMode`, `PropertyKind`, `PropertyExpense`, `BrokerImportStartRequest`, `PropertySaleRequest`, `PropertySaleResponse`, `PagedPropertySales`, `requiresPreviousOwner`).
   - Created `src/app/features/investments-tracking/services/portfolio-workflows.service.ts` + `.spec.ts` covering `POST /transactions/broker-imports`, `PUT /broker-import-starts`, `GET /properties/sales`, `POST /properties/sales`, and `DELETE /properties/sales/{id}` (`responseType: 'text'` where backend returns `String`), with static Demo fixture for `GET /properties/sales` and strict Demo blocking (0 HTTP calls) on all mutations/uploads.
   - Extended `src/app/core/services/account-holder.service.ts` + `.spec.ts` with `OutsourcedTradeMoveResponse` and `moveOutsourcedFromOwn(targetHolderId)` (`POST /account-holders/{id}/outsourced-from-own`, blocked in Demo mode).
2. **Broker Tradebook Import & Start Date (`WI-2.1`):**
   - Created `BrokerImportPanelComponent` (`.ts`, `.html`, `.spec.ts`) and mounted it cleanly inside `UploadTransactionsComponent` (`/upload-transactions` → Broker Tradebook tab) without modifying existing template upload logic.
3. **Move Outsourced Trades (`WI-3.1`):**
   - Extended `AccountHoldersPanelComponent` (`.ts`, `.html`, `.spec.ts`) with Danger-confirmed **Move Outsourced** action on non-own holders, impact summary banner (`lots`, `transactions`, `tradeOutcomes`), RFC 9457 error handling, and Demo guard.
4. **Property Sales Panel (`WI-4.1`):**
   - Created `PropertySalesPanelComponent` (`.ts`, `.html`, `.spec.ts`) with paginated list, Create form (conditional `previousOwner` required for `GIFT`/`WILL`/`INHERITANCE` and omitted for `PURCHASE`, `PropertyExpense` maps), Danger delete confirmation, and mounted it cleanly in `InvestmentsComponent` (`/investments`).

---

## 2. Files Created / Modified

### Created (9 source & test files)
- `src/app/features/investments-tracking/models/portfolio-workflows.model.ts`
- `src/app/features/investments-tracking/services/portfolio-workflows.service.{ts,spec.ts}`
- `src/app/features/investments-tracking/components/broker-import-panel/broker-import-panel.component.{ts,html,spec.ts}`
- `src/app/features/investments-tracking/components/property-sales-panel/property-sales-panel.component.{ts,html,spec.ts}`

### Modified (9 application & test files)
- `src/app/core/services/account-holder.service.{ts,spec.ts}`
- `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.{ts,html}`
- `src/app/shared/components/settings/components/account-holders-panel/account-holders-panel.component.{ts,html,spec.ts}`
- `src/app/features/investments-tracking/pages/investments/investments.component.{ts,html}`

---

## 3. Verification Results (Docker-Free Local Gates)

| Check | Command | Result |
|---|---|---|
| Format | `npm run format:changed` | **PASS** (24 changed files formatted) |
| Lint & Suppressions | `npx eslint src --prune-suppressions` | **PASS** (0 errors, 0 warnings) |
| Full Verify | `npm run verify` (`lint` + `format:check` + `typecheck`) | **PASS** |
| Unit Tests (Vitest) | `npm run test:ci` | **PASS** — **85/85 test files, 380/380 tests** (+3 new test files, +10 new tests), 75.62% overall line coverage |
| Production Build | `npm run build` | **PASS** (0 warnings; `investments-component` 213.78 kB raw / 40.92 kB transfer; `settings-component` 50.27 kB raw / 11.03 kB transfer) |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed Phase 4 Development (`WI-1.1`–`WI-4.1`) and recorded all local verification results. |

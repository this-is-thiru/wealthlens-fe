# Phase 1 — Discovery: AccountType & holdsPortfolio Removal + Dead Endpoint Cleanup (`account-type-holds-portfolio-removal`)

- **Feature slug:** `account-type-holds-portfolio-removal` (Row `#23`)
- **Track:** Feature (Breaking Backend Alignment — `W-505a`, `W-505b`, `W-512`–`W-520`, `V42`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`)
- **Frontend baseline:** `origin/development` at `69d80a5`

---

## 1. Plain-Language Summary
Backend `master` (`V42__drop_account_type_and_outsourced_profits.sql` and `W-505b` / `W-512`–`W-520`) retired the legacy `AccountType` (`SELF` / `OUTSOURCED`) concept and `holdsPortfolio` boolean in favor of **Account Holders** (`accountHolderId`), and deleted two retired migration endpoints (`OutsourcedTradeMoveController` and `ProfitAndLossRebuildController`).

This discovery audit verified every breaking contract change on `master` against our current Angular codebase so zero frontend actions trigger `400 Bad Request` or `404 Not Found`.

---

## 2. Verified Breaking Backend Changes & Frontend Impact Matrix

### 2.1 Active `400 Bad Request` Risks in Frontend Requests
| Backend Contract (`master` `e6b33b5`) | Current Frontend Behavior (`69d80a5`) | Impact |
|---|---|---|
| `AssetRequest.java`: removed `AccountType`, added `@JsonSetter("accountType")` → **throws `400 BadRequestException`**; also has `@JsonSetter("accountHolder")` → **throws `400 BadRequestException`**. Accepts `accountHolderId?: string` only. | `src/app/shared/models/asset-request.model.ts` still declares `AccountType`, `ALLOWED_ACCOUNT_TYPES`, `AssetRequest.accountType`, and `AssetRequest.accountHolder`. | Sending `accountType` or `accountHolder` on any manual/bulk trade returns `400`. |
| `BrokerImportController.java` (`POST /api/v1/me/portfolio/transactions/broker-imports`): removed `@RequestParam("accountType")`; expects `@RequestParam("accountHolderId") Optional<String>` (omitted = login's own holder). | `TransactionService.importBrokerTrades()` validates `ALLOWED_ACCOUNT_TYPES`, appends `accountType` and `accountHolder` (name!) to `FormData`; `UploadTransactionsComponent` renders `SELF` / `OUTSOURCED` radio buttons and free-text `accountHolder`. | Sending `accountType` / `accountHolder` instead of optional `accountHolderId` breaks broker imports (`400`). |
| `BrokerImportStartRequest.java` (`PUT /api/v1/me/portfolio/broker-import-starts`): `record BrokerImportStartRequest(@NotNull BrokerName brokerName, String accountHolderId, @NotNull LocalDate startsOn)`. | `TransactionService.setBrokerImportStart()` sends `{ brokerName, accountHolder, startsOn }` (fails Jackson `fail-on-unknown-properties`!). | Setting broker import start date fails with `400` until switched to `accountHolderId?: string \| null`. |
| `TaxpayerProfileRequest.java`: removed `holdsPortfolio`, added `@JsonSetter("holdsPortfolio")` → **throws `400 BadRequestException`**. `TaxpayerProfileResponse.java` removed `holdsPortfolio`. | **Already clean in production code!** Only `tax-filing.service.spec.ts:103` references `holdsPortfolio` (`expect(postReq.request.body.holdsPortfolio).toBeUndefined()`). | Zero production breakage; keep assertion in spec as regression guard. |

### 2.2 Deleted Backend Controllers (Active `404 Not Found` Risks in Frontend)
| Deleted Controller (`master` `e6b33b5`) | Endpoint Removed | Current Frontend References (`69d80a5`) |
|---|---|---|
| `OutsourcedTradeMoveController` (deleted in `V42` / `W-505b`) | `POST /api/v1/me/portfolio/account-holders/{id}/outsourced-from-own` | `AccountHolderService.moveOutsourcedFromOwn()` (`account-holder.service.{ts,spec.ts}`), `AccountHoldersPanelComponent` "Move Outsourced" button & modal (`account-holders-panel.component.{ts,html,spec.ts}`). |
| `ProfitAndLossRebuildController` (deleted in `W-512`–`W-520` runbook §1.33–§1.37 cleanup) | `POST /api/v1/admin/portfolio/users/{email}/profit-and-loss/by-holder` | `ProfitAndLossRebuildResponse` (`admin-operations.model.ts`), `AdminOperationsService.rebuildProfitAndLoss()` (`admin-operations.service.{ts,spec.ts}`), and `/admin` 1st tab **P&L Rebuild** (`admin-console.component.{ts,html,spec.ts}`). |

### 2.3 `GET /api/v1/me/portfolio/profit-and-loss` (`W-505a`)
- **Backend signature:** `GET /api/v1/me/portfolio/profit-and-loss?financialYear=...&accountHolderId=...` (`accountHolderId` optional).
- **Response (`ProfitAndLossResponse`):** removed `outSourcedRealisedProfits`; added `accountHolderId` and `accountHolder`.
- **Frontend status:** Not currently called anywhere in `src/` (realised P&L in `/portfolio-analytics` is computed via `/api/v1/me/portfolio/analytics/*` and `/stocks`). No broken UI bindings exist; we can optionally expose a typed `getProfitAndLoss(financialYear, accountHolderId?)` helper on `TransactionService` only if needed, or keep scope strictly focused on removing broken contracts.

---

## 3. Exact Frontend File Impact Summary
1. **Models & Services:**
   - `src/app/shared/models/asset-request.model.ts` — remove `AccountType`, `ALLOWED_ACCOUNT_TYPES`, `AssetRequest.accountType`, `AssetRequest.accountHolder` (replace with `accountHolderId?: string`), update `BrokerImportRequest` (`accountHolderId?: string | null`, remove `accountType`), update `BrokerImportStartRequest` (`accountHolderId?: string | null`).
   - `src/app/core/services/transaction.service.{ts,spec.ts}` — remove `ALLOWED_ACCOUNT_TYPES` check & `accountType` FormData append; send optional `accountHolderId` in `importBrokerTrades()` and `setBrokerImportStart()`.
   - `src/app/core/services/account-holder.service.{ts,spec.ts}` — remove deleted `OutsourcedTradeMoveResponse` & `moveOutsourcedFromOwn()`.
   - `src/app/features/admin/models/admin-operations.model.ts` & `src/app/features/admin/services/admin-operations.service.{ts,spec.ts}` — remove deleted `ProfitAndLossRebuildResponse` & `rebuildProfitAndLoss()`.
2. **Components:**
   - `src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.{ts,html,spec.ts}` — remove `SELF`/`OUTSOURCED` radio group (`accountTypeOptions`, `brokerAccountType`); replace free-text `accountHolder` with `AccountHolderService` holder dropdown (`accountHolderId`, defaulting to empty/own holder) for Broker Tradebook Import & Import Start Date.
   - `src/app/features/settings/components/account-holders-panel/account-holders-panel.component.{ts,html,spec.ts}` — remove deleted "Move Outsourced" button, handler, and summary/error banners.
   - `src/app/features/admin/pages/admin-console/admin-console.component.{ts,html,spec.ts}` — remove deleted **P&L Rebuild** tab (leaving the 5 active `@AdminApi` tabs: `Tax Jobs`, `Gazette Watch`, `Charges Admin`, `DPDP Privacy`, `Holdings & Instruments`, defaulting to `Tax Jobs`).

---

## 4. Gaps & Questions
- **Q1 (Confirmed scope expansion from Discovery):** Discovery uncovered **3 extra breaking items** beyond the initial intake summary:
  1. `OutsourcedTradeMoveController` (`POST /account-holders/{id}/outsourced-from-own`) was deleted on `master` → remove "Move Outsourced" from Settings → Account Holders.
  2. `ProfitAndLossRebuildController` (`POST /admin/portfolio/users/{email}/profit-and-loss/by-holder`) was deleted on `master` → remove the **P&L Rebuild** tab from `/admin`.
  3. `BrokerImportController` and `BrokerImportStartRequest` expect `accountHolderId` (not `accountHolder` name) → switch Broker Import / Import Start Date in `UploadTransactionsComponent` to use the Account Holders dropdown (`accountHolderId`).
  - Confirm including all 3 in Feature A (`account-type-holds-portfolio-removal`) so zero `400` / `404` endpoints remain anywhere in the UI? *(Recommended: Yes.)*

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 1 Discovery auditing backend `master` (`e6b33b5`) vs frontend `origin/development` (`69d80a5`). |

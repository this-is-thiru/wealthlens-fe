# Phase 4 — Implementation Notes: AccountType & holdsPortfolio Removal + Dead Endpoint Cleanup (`account-type-holds-portfolio-removal`)

- **Feature slug:** `account-type-holds-portfolio-removal` (Row `#23`)
- **Branch:** `fix/account-type-holds-portfolio-removal` (branched from verified `origin/development` at `69d80a5`; local commits only — not pushed)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` updated and executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Self-Contained Commits Executed (Verified & Built Independently)

| WI | Commit Hash | Conventional Commit Message | Files |
|---|---|---|---|
| **WI-1** | `707f5bd` | `fix(portfolio): remove AccountType and switch broker import to accountHolderId` | 8 (`+176 / -124`) |
| **WI-2** | `eb0455c` | `fix(settings): remove retired Move Outsourced workflow` | 5 (`+1 / -150`) |
| **WI-3** | `da36b9e` | `fix(admin): remove retired P&L Rebuild tab and service method` | 6 (`+8 / -274`) |
| **WI-1 (follow-up)** | `f0a6031` | `fix(upload): reject legacy ACCOUNT TYPE column matching backend parser` | 2 (`+33 / -0`) |

---

## 2. Summary of Changes & Confirmations

1. **WI-1 (`707f5bd`) — `AccountType` Removal & Broker Import `accountHolderId` Dropdown:**
   - Deleted `AccountType` and `ALLOWED_ACCOUNT_TYPES` from `src/app/shared/models/asset-request.model.ts`; replaced `accountType` / `accountHolder` with optional `accountHolderId` in `AssetRequest`, `BrokerImportRequest`, and `BrokerImportStartRequest`.
   - Updated `TransactionService.importBrokerTradebook()` to omit `accountHolderId` from `FormData` when unselected (`''` / `null` / `undefined`) and never append `accountType` or `accountHolder`; updated `setBrokerImportStart()` to normalize empty `accountHolderId` to `null` (never `''`).
   - Updated `UploadTransactionsComponent` (`.ts`, `.html`, `.spec.ts`) to remove `SELF`/`OUTSOURCED` radios and replace the free-text holder input with `<select id="broker-account-holder">` populated via `AccountHolderService.getAccountHolders()` (default `"My Own Account (Default)"` always rendered; non-blocking inline error if loading holders fails).
   - Removed the dropped `'account type'` / `ALLOWED_ACCOUNT_TYPES` column rule from `upload-validation.util.ts` + `.spec.ts` (caught by `npm run typecheck` & `test:ci` during WI-1 verification).
   - Preserved `expect(postReq.request.body.holdsPortfolio).toBeUndefined()` regression guard in `src/app/features/tax-filing/services/tax-filing.service.spec.ts`.
2. **WI-2 (`eb0455c`) — Remove Retired "Move Outsourced" Workflow:**
   - Removed `OutsourcedTradeMoveResponse` and `moveOutsourcedFromOwn()` from `account-holder.service.{ts,spec.ts}`.
   - Removed the **Move Outsourced** row button, handlers, and summary/error alerts from `account-holders-panel.component.{ts,html,spec.ts}`.
3. **WI-3 (`da36b9e`) — Remove Retired Admin "P&L Rebuild" Tab:**
   - Removed `ProfitAndLossRebuildResponse` from `admin-operations.model.ts` and `rebuildProfitAndLoss()` from `admin-operations.service.{ts,spec.ts}`.
   - Removed the **P&L Rebuild** tab from `admin-console.component.{ts,html,spec.ts}`, leaving the 5 active `@AdminApi` tabs defaulting to `'tax-jobs'`.
   - **Admin tab persistence check:** Confirmed `AdminConsoleComponent.activeTab` is an in-memory Angular signal only (not persisted in URL query params or storage), so no stale-tab fallback is required.

---

## 3. Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format changed | `npm run format:changed` | ✅ PASS |
| ESLint prune | `npx eslint src --prune-suppressions` | ✅ PASS (0 errors; `eslint-suppressions.json` unchanged) |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **94/94 test files, 428/428 tests, 76.02% line coverage** (baseline on `origin/development` `69d80a5`: **75.99%** → **+0.03%**, no drop) |
| Production build | `npm run build` | ✅ PASS (`investments-component` 220.39 kB / `admin-console-component` 96.84 kB / `settings-component` 48.32 kB) |

### Legacy `ACCOUNT TYPE` Column Compatibility (`f0a6031`)
- **Backend behavior (`AssetRequestParser.java` on `master`):** Explicitly **rejects** any uploaded spreadsheet containing an `ACCOUNT TYPE` column with `400 BadRequestException`: `"The ACCOUNT TYPE column is no longer read: a row's ACCOUNT HOLDER names whose trade it is; remove the column"`.
- **Frontend alignment:** Added matching header detection in `upload-validation.util.ts` (`hasRetiredAccountTypeColumn` → flags the exact refusal message in `rowIssues` during preview) + unit test in `upload-validation.util.spec.ts` (`f0a6031`).
- **Templates & copy audit:** Downloadable templates are served dynamically by the backend (`GET /api/v1/public/templates/transactions`, column list via `GET /api/v1/public/templates/fields`); zero frontend files, sample CSVs, or UI help texts mention `Account Type` or `OUTSOURCED`.

### Broker Import Network Payload Check (Selected vs. Unselected Holder)
- **Automated (`HttpTestingController` in `transaction.service.spec.ts` & `upload-transactions.component.spec.ts`):** ✅ Verified:
  - Unselected (`''` / `null`): `POST /api/v1/me/portfolio/transactions/broker-imports` omits `accountHolderId` (`formData.has('accountHolderId') === false`), `accountHolder`, and `accountType`; `PUT /api/v1/me/portfolio/broker-import-starts` sends `{ brokerName, accountHolderId: null, startsOn }`.
  - Selected (`'holder-spouse'` / `'holder-1'`): multipart includes `accountHolderId`, JSON sends trimmed `accountHolderId`, and `accountType` is never present.
- **Manual Browser DevTools Network Smoke Check:** **Not Run** (requires live browser + running backend server; scheduled as P0 verification in Phase 5 manual test checklist).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 4 Implementation Notes with per-WI independent commits (`707f5bd`, `eb0455c`, `da36b9e`) and verification results. |
| 1.1 | 2026-12-09 | Added legacy `ACCOUNT TYPE` column rejection confirmation & commit `f0a6031`, plus `origin/development` (`69d80a5`) 75.99% → 76.02% coverage baseline comparison. |

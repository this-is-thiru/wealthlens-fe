# Phase 2 — Planning: AccountType & holdsPortfolio Removal + Dead Endpoint Cleanup (`account-type-holds-portfolio-removal`)

- **Feature slug:** `account-type-holds-portfolio-removal` (Row `#23`)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` at `e6b33b5`)
- **Frontend baseline:** `origin/development` at `69d80a5`
- **Confirmed Scope (`Q0` GRANTED, `Q1` APPROVED):**
  1. Replace `accountType` + `accountHolder` (name) with optional `accountHolderId` in `AssetRequest`, `BrokerImportRequest`, `BrokerImportStartRequest`, `TransactionService`, and `UploadTransactionsComponent`. Delete `AccountType` and `ALLOWED_ACCOUNT_TYPES` completely.
  2. Switch Broker Import & Import Start Date free-text holder input to an `accountHolderId` dropdown populated from `AccountHolderService.getAccountHolders()` (`GET /api/v1/me/portfolio/account-holders`), where empty/unselected = `null` / omitted = own (self) account — verified verbatim against `BrokerImportController` (`@RequestParam("accountHolderId") Optional<String>`) and `BrokerImportStartRequest` (`String accountHolderId`, Javadoc: *"none means the login's own (W-502a)"*).
  3. Remove `moveOutsourcedFromOwn()` and the "Move Outsourced" UI from Settings → Account Holders (`OutsourcedTradeMoveController` deleted).
  4. Remove `rebuildProfitAndLoss()` and the **P&L Rebuild** tab from `/admin` (`ProfitAndLossRebuildController` deleted; verified `/admin` has no separate route or header nav entry for P&L Rebuild — only the tab inside `AdminConsoleComponent`).
  5. Remove any dropped fields (`accountType`, `outSourcedRealisedProfits`) from frontend models/interfaces; keep the `holdsPortfolio === undefined` regression assertion in `tax-filing.service.spec.ts`.

---

## 1. Backend Contract Verification (Empty/Unselected `accountHolderId` = Self)

| Endpoint | Backend Parameter / DTO (`master` `e6b33b5`) | Frontend Wire Behavior |
|---|---|---|
| `POST /api/v1/me/portfolio/transactions/broker-imports` | `@RequestParam("file") MultipartFile`, `@RequestParam("brokerName") BrokerName`, `@RequestParam("accountHolderId") Optional<String>`, `@RequestParam("exchangeName") Optional<String>` | When `accountHolderId` is selected (non-empty trimmed string), append `formData.append('accountHolderId', id)`. When unselected/empty (`null` / `''`), **omit** `accountHolderId` so Spring binds `Optional.empty()` (= login's own holder). Never send `accountType` or `accountHolder`. |
| `PUT /api/v1/me/portfolio/broker-import-starts` | `record BrokerImportStartRequest(@NotNull BrokerName brokerName, String accountHolderId, @NotNull LocalDate startsOn)` | Send `{ brokerName, accountHolderId: id \|\| null, startsOn }`. Never send `accountHolder`. |
| `AssetRequest` (manual/bulk trades) | `accountHolderId?: string` (optional); `@JsonSetter("accountType")` & `@JsonSetter("accountHolder")` throw `400` | Remove `accountType` and `accountHolder` from `AssetRequest`; expose `accountHolderId?: string`. |

---

## 2. Screen & Module Impact Plan

### 2.1 Models & Services (`WI-1` — Commit 1)
- **`src/app/shared/models/asset-request.model.ts`:**
  - Delete `AccountType` and `ALLOWED_ACCOUNT_TYPES`.
  - In `AssetRequest`: remove `accountType` and `accountHolder`; add `accountHolderId?: string`.
  - In `BrokerImportRequest`: remove `accountType` and `accountHolder`; add `accountHolderId?: string | null`.
  - In `BrokerImportStartRequest`: replace `accountHolder: string` with `accountHolderId?: string | null`.
  - Audit `src/app/models/` and `src/app/shared/models/` for any dropped fields (`accountType`, `outSourcedRealisedProfits`, `holdsPortfolio`) and remove them if present.
- **`src/app/core/services/transaction.service.ts` + `.spec.ts`:**
  - Remove `ALLOWED_ACCOUNT_TYPES` import and validation in `importBrokerTradebook()`.
  - Remove mandatory `accountHolder` non-empty validation (since `accountHolderId` is now optional and empty = own account).
  - Append `accountHolderId` to `FormData` **only** when non-empty; never append `accountType` or `accountHolder`.
  - In `setBrokerImportStart()`: send `{ brokerName, accountHolderId: trimmedId || null, startsOn }`.
  - Update `transaction.service.spec.ts` to assert `accountHolderId` omitted when unselected, sent when provided, and `accountType` / `accountHolder` never sent.
- **`tax-filing.service.spec.ts`:** Preserve `expect(postReq.request.body.holdsPortfolio).toBeUndefined();` intact.

### 2.2 Upload / Broker Tradebook Import UI (`WI-2` — Commit 2)
- **`src/app/features/investments-tracking/components/upload-transactions/upload-transactions.component.{ts,html,spec.ts}`:**
  - Inject `AccountHolderService` and load `accountHolders: AccountHolderResponse[]` on `ngOnInit()` (graceful fallback to `[]` if call fails so user can still import for Own Account without being blocked).
  - Remove `AccountType`, `ALLOWED_ACCOUNT_TYPES`, `accountTypeOptions`, `brokerAccountType`, and the `SELF`/`OUTSOURCED` radio group in HTML + summary line.
  - Replace free-text `brokerAccountHolder` input with `<select id="broker-account-holder" [(ngModel)]="brokerAccountHolderId">` containing:
    - Default option: `<option value="">My Own Account (Default)</option>` (maps to `null`/omitted = self).
    - Dynamic options from `accountHolders`: `<option [value]="holder.id">{{ holder.name }}{{ holder.own ? ' (Own)' : '' }}</option>`.
  - Update `canSubmitBrokerImport` and `canSaveImportStart` so selecting a holder is **optional** (empty `''` is valid and means own account).
  - Pass `accountHolderId: this.brokerAccountHolderId || null` to both `importBrokerTradebook()` and `setBrokerImportStart()`.
  - Update `upload-transactions.component.spec.ts` with mock `AccountHolderService`, verifying dropdown rendering, default own-account submission (`accountHolderId: null`), explicit holder selection, and zero `accountType` references.

### 2.3 Remove "Move Outsourced" (`WI-3` — Commit 3)
- **`src/app/core/services/account-holder.service.{ts,spec.ts}`:**
  - Remove `OutsourcedTradeMoveResponse` interface and `moveOutsourcedFromOwn()` method + its unit tests.
- **`src/app/features/settings/components/account-holders-panel/account-holders-panel.component.{ts,html,spec.ts}`:**
  - Remove `movingOutsourcedId`, `outsourcedMoveSummary`, `outsourcedMoveError`, `moveOutsourcedTo()`, the "Move Outsourced" button in the holders table, and the outsourced move summary/error alerts.
  - Remove corresponding orphaned unit tests in `account-holders-panel.component.spec.ts` while preserving list, register, rename, merge, and Demo isolation tests.

### 2.4 Remove Admin "P&L Rebuild" (`WI-4` — Commit 4)
- **`src/app/features/admin/models/admin-operations.model.ts`:**
  - Remove `ProfitAndLossRebuildResponse` interface.
- **`src/app/features/admin/services/admin-operations.service.{ts,spec.ts}`:**
  - Remove `rebuildProfitAndLoss()` method, unused imports, and its unit tests.
- **`src/app/features/admin/pages/admin-console/admin-console.component.{ts,html,spec.ts}`:**
  - Remove `'pnl-rebuild'` from `AdminTab`, remove the `P&L Rebuild` tab entry from `tabs` (5 active tabs remain: `Tax Jobs`, `Gazette Watch`, `Charges Admin`, `DPDP Privacy`, `Holdings & Instruments`), and set default `activeTab = signal<AdminTab>('tax-jobs')`.
  - Remove `pnlEmail`, `pnlLoading`, `pnlError`, `pnlResult`, `pnlLastWasDryRun`, `runPnlRebuild()`, and the `@if (activeTab() === 'pnl-rebuild')` template block.
  - Remove orphaned P&L Rebuild specs from `admin-console.component.spec.ts` and update default-tab assertions to `'tax-jobs'`.
  - *(Verified: no separate route in `app.routes.ts` or nav item in `HeaderComponent` exists for P&L Rebuild.)*

---

## 3. States, Validation, Demo Mode & Accessibility
- **Broker Import Holder Dropdown:**
  - Loading: dropdown defaults cleanly to `My Own Account (Default)` while `AccountHolderService.getAccountHolders()` resolves.
  - Error loading holders: non-blocking — default `My Own Account (Default)` remains selectable.
  - Demo mode: `AccountHolderService.getAccountHolders()` returns `DEMO_ACCOUNT_HOLDERS`; upload/import start mutations remain blocked with existing Demo guard.
  - Accessibility: paired `<label for="broker-account-holder">` with existing `@theme` surface/border tokens.
- **Admin Console:** Defaulting `activeTab` to `'tax-jobs'` keeps all 5 remaining tabs intact with zero broken routes or empty initial view.

---

## 4. Out of Scope
- Feature B (4 new `@AdminApi` endpoints: `Tax Jobs` failures, ISIN validity, Stock Code Fold; and ISIN fields `ISIN_CHANGE`, `toIsin`, `isin`, `isinNotice`).
- Backend repository (`this-is-thiru/wealthlens`) — strictly read-only.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 2 Plan covering `Q1` approved scope across 4 separately committable work items. |

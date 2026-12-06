# Phase 1 — Discovery: Account Holders Management UI (`account-holders-management`)

- **Feature Slug:** `account-holders-management`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Backend Source (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master`)
- **Frontend Audit Scope:** `src/app/core/services/account-holder.service.ts`, `src/app/shared/components/settings/**`

---

## 1. Plain-Language Overview

In WealthLens, a single login can track investments for multiple family members or entities (e.g., **Self**, **Spouse**, **HUF**, **Parents**). Every trade, holding, broker import start, linked Demat account, recorded charge, and tax profile references an **Account Holder** by its immutable UUID (`accountHolderId`), never by a free-text name.

This feature lets signed-in users manage their Account Holders register:
1. **List Account Holders:** View all registered holders for the login, with the login's primary (`own: true`) holder always listed first.
2. **Register a New Holder:** Add a new family member or entity name (e.g. `"Priya (Spouse)"`), enforcing case- and whitespace-insensitive uniqueness.
3. **Rename a Holder:** Update any holder's display name (including the primary `own` holder). Because all downstream modules store `accountHolderId`, renaming updates the displayed name everywhere automatically.
4. **Merge a Holder into Another:** Consolidate a duplicate or obsolete non-primary holder into another holder. In a single atomic transaction, the backend moves all portfolio holdings, transactions, trade outcomes, held trades, broker import starts, linked Demat accounts, and recorded charges from the source holder to the target holder, then permanently removes the source holder.

---

## 2. Verified Backend API Inventory (`AccountHolderController`)

Package `com.thiru.wealthlens.portfolio` + `@MeApi` + `@RequestMapping("/account-holders")` → base path **`/api/v1/me/portfolio/account-holders`**. Caller identity (`@CallerEmail`) is derived exclusively from the JWT.

| Method | Exact Backend Path | Purpose | Auth | Request Body | Success Response |
|---|---|---|---|---|---|
| `GET` | `/api/v1/me/portfolio/account-holders` | List all holders (`own` first, then alphabetical by `name`); auto-creates default `"Self"` (`own: true`) on first use | Authenticated | None | `200 OK` — `AccountHolderResponse[]` |
| `POST` | `/api/v1/me/portfolio/account-holders` | Register a new non-primary account holder | Authenticated | `AccountHolderRequest` | `200 OK` — `AccountHolderResponse` |
| `PUT` | `/api/v1/me/portfolio/account-holders/{id}` | Rename an existing holder (including `own: true`) | Authenticated | `AccountHolderRequest` | `200 OK` — `AccountHolderResponse` |
| `POST` | `/api/v1/me/portfolio/account-holders/{id}/merge` | Atomically move all records from `{id}` into `intoId` and delete `{id}` | Authenticated | `AccountHolderMergeRequest` | `200 OK` — `AccountHolderResponse` (the surviving target holder) |

> **Note:** There is intentionally **no `DELETE`** endpoint. Holders are removed only by merging them into another holder so no trades or charge records are orphaned.

---

## 3. Verified Request/Response DTOs & Validation Rules

### 3.1 DTO Contracts (No Enums)
- **`AccountHolderResponse`:**
  ```ts
  export interface AccountHolderResponse {
    id: string;     // UUID assigned by server
    name: string;   // Trimmed display name
    own: boolean;   // true for the login's primary holder (exactly 1 per login)
  }
  ```
- **`AccountHolderRequest`** (`POST` & `PUT /{id}`):
  ```ts
  export interface AccountHolderRequest {
    name: string;   // @NotBlank; server strips leading/trailing whitespace
  }
  ```
- **`AccountHolderMergeRequest`** (`POST /{id}/merge`):
  ```ts
  export interface AccountHolderMergeRequest {
    intoId: string; // @NotBlank; target holder UUID owned by the same login
  }
  ```

### 3.2 Business Rules, Merge Eligibility & Ownership Constraints
1. **Unique Name Folding (`AccountHolders.folded`):** Names are compared ignoring case and collapsing consecutive whitespace (`name.replaceAll("\\s+", " ").strip().toLowerCase()`). `"Spouse"` and `"  spouse  "` are treated as duplicates.
2. **Primary (`own: true`) Holder Rules:**
   - Auto-created by backend as `"Self"` on first `GET` or `POST`.
   - **Can** be renamed via `PUT /{id}`.
   - **Cannot** be merged into another holder (`own: true` is never eligible as the *source* of a merge).
   - **Can** be selected as the *target* (`intoId`) when merging a secondary holder into the primary holder.
3. **Self-Merge Prohibited:** A holder cannot be merged into itself (`id === intoId`).
4. **Atomic Cross-Module Merge (`AccountHolderMoved` event):**
   - Moves: `PortfolioRepository`, `TransactionRepository`, `TradeOutcomeRepository`, `HeldTradeRepository`, `BrokerImportStartRepository`, `ChargeAccountRepository`, `UserChargeRepository` (and any other listeners).
   - **Import-Start Conflict Guard (`AccountHolderRows`):** If both source and target holders have a `BrokerImportStart` for the same broker (e.g., both have a Zerodha import start), the merge is rejected with `400 Bad Request` and rolled back completely.
   - **Irreversible:** Once committed, the source holder is deleted and cannot be un-merged.

```mermaid
stateDiagram-v2
  [*] --> Listed: GET /account-holders
  Listed --> Registered: POST /account-holders (name unique & non-blank)
  Listed --> Renamed: PUT /account-holders/{id} (any holder incl. own)
  Listed --> MergeConfirm: Select Merge on non-own holder (requires >= 2 holders)
  MergeConfirm --> Merged: POST /{id}/merge (intoId != id, no broker import conflict)
  MergeConfirm --> MergeRejected: 400 RFC 9457 (conflict/invalid) — state preserved
```

---

## 4. RFC 9457 Error Mapping

All domain validation errors throw `BadRequestException` → HTTP `400` RFC 9457 `ProblemDetail` (`detail` field extracted via `extractErrorMessage`).

| HTTP Status | Backend `detail` Message (Verified) | UI Handling |
|---|---|---|
| `400` | `"This account already has an account holder of that name"` | Inline form validation + RFC 9457 alert on register/rename |
| `400` | `"The account's own holder cannot be merged into another"` | Prevented in UI (Merge action hidden/disabled for `own: true`) + RFC 9457 fallback |
| `400` | `"A holder cannot be merged into itself"` | Prevented in UI (source excluded from target `<select>`) + RFC 9457 fallback |
| `400` | `"Both holders have an import start for [BROKER]; the merge would leave two starts for one holder"` | Displayed verbatim in merge error alert; holder list preserved |
| `400` | `"No account holder of this account has that id; GET /api/v1/me/portfolio/account-holders lists them"` | Displayed in error alert + refresh list |
| `400` | Bean validation (`@NotBlank` on `name` or `intoId`) | Prevented by client validation + RFC 9457 fallback |
| `401` / `403` | Authentication / authorization failure | Handled by auth interceptor + RFC 9457 fallback |
| `500` / Network | Unexpected server/network error | Inline error banner with **Retry** action; zero silent mock fallback |

---

## 5. Existing Frontend Audit & Placement Options

### 5.1 Existing `AccountHolderService` (`src/app/core/services/account-holder.service.ts`)
- Already exists (introduced in PR #40 `broker-charges-alignment`) with `getAccountHolders()` and `AccountHolderResponse`.
- Already handles Demo-mode isolation (`authService.isDemo()` returns deterministic `DEMO_ACCOUNT_HOLDERS` with 0 HTTP calls) and real-user HTTP error propagation.
- **Extension needed:** Add `registerAccountHolder(name: string)`, `renameAccountHolder(id: string, name: string)`, and `mergeAccountHolder(id: string, intoId: string)` matching `AccountHolderController` verbatim, with explicit Demo-mode error/guard protection.

### 5.2 Reusable UI Primitives (`docs/design-system.md`)
- `app-expansion-panel`, `ui-tabs`, `ui-button`, `ui-badge`, `ui-alert`, `ui-confirm-dialog` / `ConfirmDialogService`, `ui-spinner`, `lucide-icon`, `extractErrorMessage`.

### 5.3 Placement Options
Account Holders are account-wide entities shared across Portfolio, Investments Tracking, Broker Charges, and Tax Filing. Two clean placement options exist inside `/settings` (`SettingsComponent`):
- **Option A (Recommended):** Add a dedicated **`AccountHoldersPanelComponent`** inside `/settings` → **Tab 1 (`Account & Preferences`)** as an `app-expansion-panel` right below **Account** (keeping Settings at 3 clean tabs while making Account Holders immediately discoverable alongside account identity).
- **Option B:** Add a 4th tab **`Account Holders`** to `SettingsComponent`'s `ui-tabs`.

---

## 6. Security, Demo Mode & Accessibility Requirements
- **Auth:** `/settings` is already protected by `authGuard`; `@MeApi` derives email from JWT.
- **Demo Mode:** Displays Demo holders (`Thiru (Primary)`, `Priya (Spouse)`) with a read-only Demo notice banner; disables/blocks `register`, `rename`, and `merge` with zero HTTP calls.
- **Irreversible Merge Safeguard:** Requires explicit Danger confirmation dialog (`ConfirmDialogService`) clearly naming the source holder, target holder, and irreversible impact (all trades, holdings, Demat accounts, charges, and import starts move to the target holder and the source holder is permanently removed).
- **Accessibility & Sonar:** `<label for>` on every input/select, `scope="col"` on any table headers, `type="button"` on non-submit buttons, `role="alert"` on errors, `takeUntilDestroyed` on all subscriptions, and `@theme` tokens only.

---

## 7. Open Questions & Decisions Needed (`Q1`–`Q2`)

1. **`Q1` — UI Placement in `/settings`:**
   - **Option A (Recommended):** Place `AccountHoldersPanelComponent` as an `app-expansion-panel` inside **Settings → Account & Preferences** (below the Account panel), keeping the existing 3-tab structure (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`).
   - **Option B:** Add a 4th tab (`Account Holders`) to Settings `ui-tabs`.
2. **`Q2` — Merge Confirmation UX:**
   - Use `ConfirmDialogService` (`tone: 'danger'`) displaying source holder name, target holder name, and irreversible-merge warning before calling `POST /{id}/merge` (**Recommended**)?

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery audit of backend `AccountHolderController`, `AccountHolders`, `AccountHolderRows`, DTOs, error messages, and frontend `AccountHolderService` / `SettingsComponent`. |

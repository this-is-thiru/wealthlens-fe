# Phase 3 — Design (Lightweight): AccountType & holdsPortfolio Removal (`account-type-holds-portfolio-removal`)

- **Feature slug:** `account-type-holds-portfolio-removal` (Row `#23`)
- **Design System Reference:** `docs/design-system.md` (strictly reuse existing `@theme` tokens, `bg-surface-hover`, `border-border`, `text-white`, `text-text-secondary`, `text-error`)

---

## 1. Broker Import & Import Start Date — Account Holder Dropdown (`UploadTransactionsComponent`)

- **Placement:** Replaces the free-text `Account Holder` input and removes the `Account Type (SELF / OUTSOURCED)` radio group in the Broker Tradebook Import form on `/investments-tracking` (also shared by the collapsible **Import Start Date** panel).
- **Label:** `<label for="broker-account-holder">Account Holder (optional)</label>`
- **Control:** Native `<select id="broker-account-holder" [(ngModel)]="brokerAccountHolderId">` styled with existing theme tokens (`bg-surface-hover border border-border text-white rounded-lg focus:ring-1 focus:ring-purple-accent`).
- **Options:**
  - Default (always rendered first): `<option value="">My Own Account (Default)</option>`
  - Populated from `AccountHolderService.getAccountHolders()`: `<option [value]="holder.id">{{ holder.name }}{{ holder.own ? ' (Own)' : '' }}</option>`
- **Wire Mapping (Empty `''` Never Sent):**
  - `POST /api/v1/me/portfolio/transactions/broker-imports` (multipart): omit `accountHolderId` part entirely when `brokerAccountHolderId === ''`; append `accountHolderId` when non-empty.
  - `PUT /api/v1/me/portfolio/broker-import-starts` (JSON): send `accountHolderId: brokerAccountHolderId || null` (never `''`).
- **States:**
  - **Loading:** Dropdown immediately renders `"My Own Account (Default)"` (`value=""`) while `getAccountHolders()` resolves; non-blocking.
  - **Empty (`[]`):** Dropdown renders `"My Own Account (Default)"`; import works normally for the login's own account.
  - **Error (`getAccountHolders()` fails):** Dropdown still renders `"My Own Account (Default)"` so import is never blocked, and displays a non-blocking inline error note (`role="status"` / `text-xs text-error`) below the select (`"Could not load additional account holders. You can still import for your own account."`).
  - **Summary strip:** Removes `· {{ brokerAccountType }}` and displays the selected holder's name (or `"My Own Account"` when unselected).

---

## 2. Removals (One-Line Notes)

- **Settings → Account Holders (`AccountHoldersPanelComponent`):** Remove the **Move Outsourced** row button and its outsourced-move summary/error alerts; all remaining actions (Register, Rename, Merge, Demo isolation) stay unchanged.
- **Admin Console (`/admin`, `AdminConsoleComponent`):** Remove the **P&L Rebuild** tab, leaving the 5 active tabs (`Tax Jobs`, `Gazette Watch`, `Charges Admin`, `DPDP Privacy`, `Holdings & Instruments`) defaulting to `'tax-jobs'` *(confirmed `activeTab` is in-memory signal only — not persisted in query params or storage)*.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial lightweight Phase 3 Design covering the Broker Import `accountHolderId` dropdown and removal notes. |

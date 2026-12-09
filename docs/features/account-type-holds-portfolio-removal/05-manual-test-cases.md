# Phase 5 — Manual Test Checklist: AccountType & holdsPortfolio Removal + Dead Endpoint Cleanup (`account-type-holds-portfolio-removal`)

- **Feature slug:** `account-type-holds-portfolio-removal` (Row `#23`)
- **Branch:** `fix/account-type-holds-portfolio-removal` (base `origin/development` `69d80a5`; local commits `707f5bd`, `eb0455c`, `da36b9e`, `f0a6031` — not pushed)
- **Automated Verification Status (Phase 4, Docker-Free Rule 11):** `npm run verify` ✅ · `npm run test:ci` ✅ (**94/94 files, 428/428 tests, 76.02% line coverage** vs `75.99%` on `origin/development`) · `npm run build` ✅.
- **Manual Execution Status:** **0 / 10 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance.

---

## 1. Broker Tradebook Import & Import Start Date (`POST /transactions/broker-imports`, `PUT /broker-import-starts`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + DevTools Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AT-01 | P0 | Broker import with **no holder selected** (own account default) | Signed in on `/investments-tracking` → **Upload Transactions** → **Broker Tradebook** tab; DevTools Network tab open | 1. Leave **Account Holder (optional)** on `"My Own Account (Default)"`.<br>2. Pick a valid Zerodha/Upstox `.xlsx` (or Fyers `.csv` + exchange).<br>3. Verify no `Account Type (SELF/OUTSOURCED)` radio exists.<br>4. Click **Import Tradebook**. | `POST /api/v1/me/portfolio/transactions/broker-imports` multipart FormData has **no `accountHolderId` part**, **no `accountHolder` part**, and **no `accountType` part**. Backend returns `200`; imported trades land under the login's own account holder. | Not Run |
| TC-AT-02 | P0 | Broker import with a **specific holder selected** | Signed in with ≥ 1 secondary account holder registered | 1. Select a specific holder from **Account Holder (optional)** dropdown.<br>2. Pick a valid tradebook file and click **Import Tradebook**.<br>3. Inspect DevTools Network payload. | Multipart FormData includes `accountHolderId=<selected-id>` and **no `accountType`**. Backend returns `200`; imported trades land under the selected account holder. | Not Run |
| TC-AT-03 | P0 | Import Start Date **with and without a holder** | On **Broker Tradebook** tab → expand **Import Start Date** | 1. Leave holder on `"My Own Account (Default)"`, enter a `startsOn` date, click Save.<br>2. Select a specific holder, enter a `startsOn` date, click Save.<br>3. Inspect both `PUT /api/v1/me/portfolio/broker-import-starts` JSON payloads in DevTools. | 1. Unselected sends `{ "brokerName": "...", "accountHolderId": null, "startsOn": "yyyy-MM-dd" }` (never `""`).<br>2. Selected sends `{ "brokerName": "...", "accountHolderId": "<selected-id>", "startsOn": "yyyy-MM-dd" }`.<br>3. Neither sends `accountHolder` or `accountType`. | Not Run |
| TC-AT-04 | P1 | Account-holders API failure (`GET /api/v1/me/portfolio/account-holders` fails) | Block or return `500` on `GET /api/v1/me/portfolio/account-holders` in DevTools | 1. Open `/investments-tracking` → **Broker Tradebook** tab.<br>2. Inspect the Account Holder dropdown and inline error.<br>3. Pick a tradebook file and submit import. | Non-blocking inline error message renders beneath the dropdown (`"Could not load additional account holders. You can still import for your own account."`); dropdown still shows `"My Own Account (Default)"` and import succeeds cleanly for own account. | Not Run |

---

## 2. Legacy Template / Spreadsheet Compatibility (`ACCOUNT TYPE` Column)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AT-05 | P1 | Legacy Excel/spreadsheet containing retired **`ACCOUNT TYPE`** column | Signed in on `/investments-tracking` → **Upload Transactions** → **Excel Template** tab | 1. Select a legacy `.xlsx` workbook that still has an `ACCOUNT TYPE` column.<br>2. Observe client-side preview validation.<br>3. (Optional) Attempt upload against backend `master`. | Client-side validation immediately flags `"The ACCOUNT TYPE column is no longer read: a row's ACCOUNT HOLDER names whose trade it is; remove the column"`, matching backend `AssetRequestParser` `400 BadRequestException` rejection. | Not Run |

---

## 3. Retired Workflows Removal (Settings & Admin) & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Console + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-AT-06 | P1 | Settings → Account Holders has **no Move Outsourced UI** & existing actions work | Signed in on `/settings` → **Account Holders** panel | 1. Inspect every row in the Account Holders list (primary and non-primary).<br>2. Test Register, Rename, and Merge (cancel confirmation). | Zero **Move Outsourced** buttons or outsourced-move banners appear anywhere in the DOM; zero `/outsourced-from-own` calls exist; Register, Rename, and Merge continue working cleanly. | Not Run |
| TC-AT-07 | P1 | `/admin` shows **5 active tabs**, opens on **Tax Jobs**, zero console errors | Signed in as non-Demo `SUPER_USER` | 1. Navigate to `/admin` and hard-refresh.<br>2. Inspect tab bar, initial active panel, and browser console.<br>3. Switch across all 5 tabs. | Exactly 5 tabs render (`Tax Jobs`, `Gazette Watch`, `Charges Admin`, `DPDP Privacy`, `Holdings & Instruments`); **P&L Rebuild** tab is gone; `/admin` opens on **Tax Jobs** with zero console errors and zero `/profit-and-loss/by-holder` requests. | Not Run |
| TC-AT-08 | P0 | Taxpayer Profile CRUD regression (`holdsPortfolio` never sent) | Signed in on `/tax-filing` → Taxpayer Profile form | 1. Create or update a taxpayer profile linked to an `accountHolderId`.<br>2. Inspect `POST`/`PUT` request JSON in DevTools. | Request JSON contains `accountHolderId` and **never** includes `holdsPortfolio`; backend accepts with `200`/`201` (no `400`). | Not Run |
| TC-AT-09 | P1 | Demo mode isolation on Broker Import & Account Holders | Sign in as Demo user | 1. Visit `/investments-tracking` → **Broker Tradebook** and `/settings` → **Account Holders**. | Account holders dropdown populates from Demo fixtures; all write actions (import tradebook, save start date, register/rename/merge holder) remain blocked with zero backend mutation calls. | Not Run |
| TC-AT-10 | P1 | Accessibility & responsive layout on Broker Import dropdown | On `/investments-tracking` → **Broker Tradebook** at `1440px`, `768px`, `375px` | 1. Tab through Broker radios, Account Holder `<select>`, Exchange radios (Fyers), and file picker.<br>2. Verify `<label for="broker-account-holder">` association and mobile layout. | Keyboard navigation & focus rings work cleanly; `<select>` fits container cleanly at all breakpoints without horizontal overflow. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 4 (`TC-AT-01`, `02`, `03`, `08`) | 0 | 4 |
| **P1 (High)** | 6 (`TC-AT-04`, `05`, `06`, `07`, `09`, `10`) | 0 | 6 |
| **Total** | **10** | **0** | **10** |

**Riskiest areas to test first:**
1. **`TC-AT-01`, `TC-AT-02`, `TC-AT-03`:** Live DevTools Network inspection of `POST /transactions/broker-imports` (multipart omit vs include `accountHolderId`) and `PUT /broker-import-starts` (JSON `null` vs selected ID) — confirming zero `400` errors on backend `master`.
2. **`TC-AT-05`:** Legacy `.xlsx` with `ACCOUNT TYPE` column rejected upfront in preview matching backend `AssetRequestParser`.
3. **`TC-AT-06` & `TC-AT-07`:** Confirming retired Move Outsourced and P&L Rebuild UIs are completely gone with zero console errors or regressions.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-09 | Initial Phase 5 Manual Test Checklist (`TC-AT-01`–`TC-AT-10`, all `Not Run`) for `account-type-holds-portfolio-removal`. |

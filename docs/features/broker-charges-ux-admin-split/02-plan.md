# Phase 2 — Planning: Broker Charges User Workflow, Admin Separation & Backend Alignment

- **Feature slug:** `broker-charges-ux-admin-split`
- **Track:** Feature (Backlog `#38`, folds `#27` `broker-charges-signal-fix`)
- **Backend baseline:** `this-is-thiru/wealthlens` `master` @ `072c1b52`

---

## 1. User Journeys (End to End)

### 1.1 Investor Journeys (`/broker-charges` — strictly `@MeApi`, identical for standard users and `SUPER_USER`)
1. **Simulate a trade before placing it:** Choose BUY/SELL, Broker, Asset Class (`EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`), Segment (auto-synced to `NA` for non-equity), Exchange, Symbol, Date, Quantity, Price (+ optional Holding Days for MF SELL, or optional Advanced `accountHolderId` / `planCode` / `lotSize`). Debounced `POST /api/v1/me/charges/simulate` renders KPIs, category split, resolution notice (if non-`RESOLVED`), schedule + statutory schedule codes, and itemized lines.
2. **Audit Charges Ledger & Coverage Gaps:** Filter by Asset Class (`All`, `Equity`, `Mutual Funds`, `Bonds`, `SGB / Gold Bonds`), search by Symbol/Transaction ID, pick a closed date range (`This FY`, `Last 90d`, custom From/To, `Clear`), or toggle **Gaps Only** to inspect `GET /api/v1/me/charges/user-charges/gaps`. Click **View Note** on any row to inspect `GET /api/v1/me/charges/user-charges/transaction/{txId}`.
3. **Audit My Charge Reconciliation:** Expand **My Charge Reconciliation**, load `GET /api/v1/me/charges/user-charges/reconciliation`, review KPIs (Computed, Entered, Total Delta, Comparable, Unresolved, Missing Computation), filter by `All` / `Discrepancies` / `Unresolved`, and click any row to open its Contract Note.
4. **Manage Linked Demat Accounts:** View linked Demat accounts (`GET /api/v1/me/charges/charge-accounts`) with billing history, or click **Link Demat Account** to register a new account (`POST /api/v1/me/charges/charge-accounts`) with BOID, Broker, Account Holder, optional Plan Code, Opening Date, and AMC Frequency. (Blocked in Demo mode; create-and-view only per backend.)
5. **Inspect Broker Rate Cards & Fee Catalogue (Read-Only):** Switch Broker (`ZERODHA`, `UPSTOX`, `FYERS`) to view active schedules (`GET /api/v1/me/charges/charge-schedules?broker=`), inspect a schedule's rules in a modal, or switch to the **Fee Catalogue** tab (`GET /api/v1/me/charges/charge-catalogue`).

### 1.2 Admin Journeys (`/admin/charges` — `SUPER_USER` only via `superUserGuard`)
1. **Rate Cards & Reference Seeding:** Run `POST /api/v1/admin/charges/seed` and inspect full `ChargeSeedReport`; browse schedules by broker (`@MeApi` read), inspect rules, publish a new schedule (`POST /api/v1/admin/charges/charge-schedules`), retire an active schedule (`PATCH /api/v1/admin/charges/charge-schedules/{code}/close?endDate=`) with date picker & confirmation, view unverified schedules (`GET /api/v1/me/charges/charge-schedules/unverified`), and view the active catalogue.
2. **Drift Governance:** Inspect shipped vs DB **Schedule Drift** (`GET /api/v1/admin/charges/charge-schedules/drift`) and **Instrument Profile Drift** (`GET /api/v1/admin/charges/instrument-profiles/drift`), and apply shipped definitions (`PUT .../shipped`) with danger confirmation dialogs.
3. **AMC Periodic Billing:** Choose `QUARTERLY` or `ANNUALLY` + `billedThrough` date, **Preview Due** (`GET /api/v1/admin/charges/charge-accounts/due`), then **Impose AMC Charges** (`POST /api/v1/admin/charges/amc/impose`) with a danger confirmation dialog showing the count/parameters, and inspect the billed accounts result table.
4. **User Charges Inspector:** Enter target user email (+ optional Transaction ID) to load Reconciliation (`GET .../users/{email}/reconciliation` — KPIs + filterable rows table + click-through to Contract Note), Gaps (`GET .../users/{email}/gaps` + click-through to Contract Note), or Contract Note (`GET .../users/{email}/transaction/{txId}`).

---

## 2. Screen & Route Inventory

| Screen | Route | Guard | Purpose | Endpoints Used |
|---|---|---|---|---|
| Broker Charges (Investor) | `/broker-charges` | `authGuard` | Strictly user-facing simulator, ledger, gaps, reconciliation, demat accounts, read-only rate cards & catalogue | All 10 user `@MeApi` endpoints (no `@AdminApi`) |
| Admin Charges Panel | `/admin/charges` | `authGuard` + `superUserGuard` (parent `/admin`) | Standalone super-user Charges Operations console | All 12 `@AdminApi` charges endpoints + 3 `@MeApi` read endpoints for schedules/unverified/catalogue |

---

## 3. Component Reuse vs. New

- **Reuse:** `<app-expansion-panel>`, `<ui-card>`, `<ui-tabs>`, `<ui-button>`, `<ui-badge>`, `<ui-select>`, `<ui-date-picker>`, `<ui-empty-state>`, `ConfirmDialogService`, `LucideIconsModule`, `FooterComponent`, `extractErrorMessage`, `summarizeChargeBreakdown`, `summarizeLedgerByCategory`.
- **Refactor:**
  - `src/app/features/broker-charges/models/broker-charges.model.ts` — align enums & DTOs to backend `072c1b52`.
  - `src/app/features/broker-charges/services/broker-charges.service.ts` — align `publishSchedule` payload & mock data.
  - `src/app/features/broker-charges/pages/broker-charges/broker-charges.component.{ts,html}` — pure user experience, signal binding fix (`#27`), debounce, gaps filter, My Reconciliation, Read-only Rate Cards & Catalogue.
  - `src/app/features/admin/admin.routes.ts` — route `/admin/charges` directly to `AdminChargesPanelComponent`.
  - `src/app/features/admin/pages/admin-console/admin-console.component.{ts,html}` — remove `charges-admin` tab code & dead `/broker-charges` link.
- **New:**
  - `src/app/features/admin/components/admin-charges-panel/admin-charges-panel.component.{ts,html,spec.ts}` — dedicated standalone Admin Charges component (modeled on `AdminPrivacyPanelComponent` & `AdminInstrumentsPanelComponent`).

---

## 4. State, Validation, Security & Accessibility

- **Signal hygiene:** Never use split `[ngModel]="sig"` + `(ngModelChange)="sig = $event"` on writable signals. Always use `[ngModel]="sig()"` + `(ngModelChange)="sig.set($event)"` or plain properties where appropriate.
- **Validation:**
  - Half-open date range (`from` without `to` or vice versa) blocked with clear inline alert before calling `GET /user-charges`.
  - `from > to` blocked with inline alert.
  - Simulator quantity ≥ 1, price ≥ 0, non-empty symbol for BUY/SELL.
  - Demat registration requires non-empty BOID and `accountHolderId`; blocked in Demo mode.
  - Admin Retire Schedule requires valid `endDate` (`yyyy-MM-dd`) + `ConfirmDialogService`.
  - Admin Publish Schedule validates JSON/fields (`scheduleCode`, `brokerName`, `startDate`, non-empty `rules`).
  - Admin Impose AMC requires `ConfirmDialogService` danger confirmation.
- **Security:**
  - `/broker-charges` has ZERO `isSuperUser()` checks and ZERO `@AdminApi` calls.
  - `/admin/charges` is protected by `superUserGuard` on `/admin` and backend `@PreAuthorize("hasRole('SUPER_USER')")`.
  - No raw `/api/v1/...` paths shown in UI copy (per `#32` `upload-progress-and-api-sanitization`).
- **Accessibility:** Semantic labels (`for`/`id`), `role="dialog"` + `aria-modal="true"` + Escape key handler on modals, `role="alert"` on errors, `role="status"` + `aria-live="polite"` on async feedback, responsive tables with `overflow-x-auto`.

---

## 5. Out of Scope / Backend Limitations

- Editing or deleting a linked Demat account (backend `ChargeAccountController` has `GET` and `POST` only).
- Admin viewing another user's paginated charge history (backend `UserChargesAdminController` exposes `/reconciliation`, `/gaps`, and `/transaction/{txId}` only — no `/history`).
- Backend changes of any kind.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created Phase 2 architectural plan for `broker-charges-ux-admin-split`. |

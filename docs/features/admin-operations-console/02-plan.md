# Phase 2 — Planning: Admin Operations Console — Milestone 1 (`admin-operations-console`)

- **Feature slug:** `admin-operations-console` (Milestone 1 of 3 sequential `@AdminApi` milestones per `Q1` Option A)
- **Approved decisions:** `Q0` GRANTED (Rule 7 Vitest waiver), `Q1` Option A (3 sequential milestones covering all 14 controllers), `Q2` YES (include both existing admin URL bug fixes in Milestone 1)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Three-Milestone Roadmap & Dependencies

| Milestone | Slug | Controllers & Endpoints | Dependency |
|---|---|---|---|
| **Milestone 1 (This Feature)** | `admin-operations-console` | Core `/admin` shell + `superUserGuard` + `ProfitAndLossRebuildController` (1) + `TaxJobController` (1) + `GazetteWatchController` (2) + `ChargeSchedulePublishingController.applyShipped` (1) + `UserChargesAdminController` (`gaps`, `contractNote` + fix `reconciliation` URL) + `CorporateActionAdminController` (fix `/{id}/perform` URL) | — (establishes `/admin` shell, `AdminOperationsService`, and `SUPER_USER` nav/guard) |
| **Milestone 2 (Next)** | `admin-dpdp-privacy` | `GrievanceQueueController` (2) + `AccountErasureAdminController` (2) + `BreachNoticeController` (6) — 10 endpoints | Adds **DPDP Privacy** tab to Milestone 1's `/admin` console |
| **Milestone 3 (Final)** | `admin-instruments-holdings` | `HoldingsAdminController` (2) + `InstrumentAliasAdminController` (2) + `InstrumentBondFactsAdminController` (2) + `InstrumentFundSharesAdminController` (2) — 8 endpoints | Adds **Holdings & Instruments** tab to Milestone 1's `/admin` console |

---

## 2. Architecture, Routing & Strict `SUPER_USER` Protection

- **Lazy Route (`src/app/app.routes.ts`):**
  ```ts
  {
    path: 'admin',
    loadChildren: () =>
      import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
    canActivate: [authGuard, blockDemoGuard, superUserGuard],
  }
  ```
- **Guard Stack & Access Matrix:**
  | Session Type | Header `Admin` Link | Direct `/admin` Navigation | `/api/v1/admin/*` Calls |
  |---|---|---|---|
  | `Guest` (unauthenticated) | Not rendered in DOM | Redirected to Sign-In modal with `returnUrl` (`authGuard`) | `0` |
  | `Demo` (`demo@wealthlens.com`) | Not rendered in DOM | Blocked & redirected to `/portfolio-analytics` (`blockDemoGuard`) | `0` |
  | `USER` (authenticated non-admin) | Not rendered in DOM | Blocked (`Access Restricted` toast) & redirected to `/portfolio-analytics` (`superUserGuard`) | `0` |
  | `SUPER_USER` (authenticated non-demo) | Rendered in desktop & mobile nav (`Shield` icon) | Allowed | Authorized via Bearer JWT; zero mock fallback |
- **Header Navigation (`HeaderComponent`):**
  - Append `{ id: 'admin', label: 'Admin', route: 'admin' }` inside `visibleNavItems` computed signal **only when `this.authService.isSuperUser() && !this.authService.isDemo()`**.
  - Map `'admin'` → `'Shield'` in `getNavItemIcon()`.
  - Because both desktop and mobile nav iterate `visibleNavItems()`, zero admin markup is emitted for non-`SUPER_USER` sessions.

---

## 3. Screen Inventory & Component Architecture (`src/app/features/admin/`)

| Screen / Panel | Route / Tab | Purpose | Endpoints |
|---|---|---|---|
| `AdminConsoleComponent` (shell) | `/admin` | `SUPER_USER` header strip + `ui-tabs` (`underline`) hosting 4 Milestone 1 panels (extensible for Milestones 2 & 3) | Shell only |
| **Tab 1: P&L Rebuild** | `pnl-rebuild` | Dry-run-first per-holder P&L rebuild for a target user email | `POST /api/v1/admin/portfolio/users/{email}/profit-and-loss/by-holder?dryRun=true\|false` |
| **Tab 2: Tax Jobs** | `tax-jobs` | Trigger any of the 7 verified backend `TaxJob`s on demand with lease-held receipt feedback | `POST /api/v1/admin/tax/jobs/{name}/run` |
| **Tab 3: Gazette Watch** | `gazette-watch` | Paginated Gazette leads table + seed/update Gazette cursor (`year`, `lastNumber`) | `GET /api/v1/admin/tax/gazette-leads`, `PUT /api/v1/admin/tax/gazette-cursor` |
| **Tab 4: Charges Admin** | `charges-admin` | Inspect drift & apply shipped rate card (`PUT .../shipped`), inspect any user's charge gaps, reconciliation, and transaction contract note (reusing `BrokerChargesService` + deep link to `/broker-charges` Admin mode for schedule publishing & AMC cycles) | `GET .../charge-schedules/drift`, `PUT .../charge-schedules/{code}/shipped`, `GET .../user-charges/users/{email}/gaps`, `GET .../user-charges/users/{email}/reconciliation`, `GET .../user-charges/users/{email}/transaction/{transactionId}` |

---

## 4. Exact Models, Services & Contract Bug Fixes

### 4.1 New `AdminOperationsService` (`src/app/features/admin/services/admin-operations.service.ts`)
- Models (`src/app/features/admin/models/admin-operations.model.ts`):
  - `ProfitAndLossRebuildResponse`: `{ written: boolean; legacyRows: number; rebuiltRows: number; differences: string[] }`
  - `KNOWN_TAX_JOBS`: `'account-erasure' | 'auto-archive' | 'gazette-watch' | 'log-retention' | 'parse-documents' | 'retention-purge' | 'staleness-sweep'`
  - `JobRunReceipt`: `{ job: string; ran: boolean }`
  - `GazetteLeadResponse`: `{ id: string; url: string; year: number; number: number; page: number; matchedTerms: string[]; possiblyAffected: string[]; note: string | null; foundAt: string }`
  - `GazetteCursorRequest`: `{ year: number; lastNumber: number }`
  - `GazetteCursorResponse`: `{ id: string; year: number; lastNumber: number; updatedAt: string; updatedBy: string }`
  - `PagedAdminResponse<T>`: `{ content: T[]; page: { size: number; number: number; totalElements: number; totalPages: number } }`
- Methods (zero Demo fallback — strictly real HTTP calls):
  - `rebuildProfitAndLoss(email: string, dryRun: boolean): Observable<ProfitAndLossRebuildResponse>`
  - `runTaxJob(name: string): Observable<JobRunReceipt>`
  - `getGazetteLeads(page: number, size: number): Observable<PagedAdminResponse<GazetteLeadResponse>>`
  - `seedGazetteCursor(request: GazetteCursorRequest): Observable<GazetteCursorResponse>`

### 4.2 Existing Service Reuse & 2 Contract Bug Fixes (`Q2` YES)
1. **`BrokerChargesService` (`src/app/features/broker-charges/services/broker-charges.service.ts`):**
   - **Bug Fix #1:** Fix `getAdminUserChargeReconciliation(email)` URL from `/api/v1/admin/charges/user-charges/${encodeURIComponent(email)}/reconciliation` → `/api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/reconciliation`.
   - **New Methods (reusing existing models, zero duplication):**
     - `applyShippedSchedule(scheduleCode: string): Observable<ChargeScheduleDrift>` → `PUT /api/v1/admin/charges/charge-schedules/${encodeURIComponent(scheduleCode)}/shipped`
     - `getAdminUserChargeGaps(email: string): Observable<UserChargeResponse[]>` → `GET /api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/gaps`
     - `getAdminUserChargeContractNote(email: string, transactionId: string): Observable<ChargeBreakdownResponse>` → `GET /api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/transaction/${encodeURIComponent(transactionId)}`
2. **`CorporateActionService` (`src/app/features/investments-tracking/services/corporate-action.service.ts`):**
   - **Bug Fix #2:** Fix `performSingleCorporateAction(idOrAction: string | CorporateActionDto)` URL from `PUT /api/v1/admin/corporate-actions/perform` → `PUT /api/v1/admin/corporate-actions/${encodeURIComponent(id)}/perform` with `null` body and `{ responseType: 'text' }` (preserving backwards compatibility with `CorporateActionListComponent`).

---

## 5. Destructive Safeguards & UI States

| Workflow | Safeguard | States Handled |
|---|---|---|
| **P&L Rebuild** | **Dry Run (`dryRun=true`)** is primary button; **Live Write (`dryRun=false`)** is Danger button gated by `ConfirmDialogService` (`tone: 'danger'`). Renders `written` badge, `legacyRows`, `rebuiltRows`, and `differences[]` list. | Loading, empty, dry-run/live result (`role="status"`), validation & RFC 9457 error (`role="alert"`) |
| **Tax Jobs** | Confirmation dialog (`ConfirmDialogService`) naming the selected job before `POST .../jobs/{name}/run`. Clearly distinguishes `ran: true` (Executed) vs `ran: false` (Skipped — lease held by another run). | Loading, empty, receipt (`role="status"`), validation & RFC 9457 error (`role="alert"`) |
| **Gazette Watch** | Paginated table (`Previous` / `Next`) with Retry button on error; external Gazette PDF URLs open with `target="_blank" rel="noopener noreferrer"`; cursor seed validates `year >= 2000` & `lastNumber >= 0`. | Loading, empty, paginated list, error + Retry, cursor receipt (`role="status"`) |
| **Charges Admin** | `Apply Shipped` (`PUT .../shipped`) gated by Danger `ConfirmDialogService` modal; User Charges inspector requires valid email (and transaction ID for contract note); deep-link button to `/broker-charges` for schedule publishing & AMC cycles. | Loading, empty, drift/gaps/reconciliation/contract-note views, error + Retry |

---

## 6. Out of Scope for Milestone 1
- Domain 6 DPDP Privacy Admin (10 endpoints) → queued in **Milestone 2 (`admin-dpdp-privacy`)**.
- Domain 5 Holdings & Instruments Admin (8 endpoints) → queued in **Milestone 3 (`admin-instruments-holdings`)**.
- Any backend modifications.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan for Milestone 1 (`admin-operations-console`), preserving 3-milestone roadmap and including both approved admin URL bug fixes (`Q1` Option A, `Q2` YES). |

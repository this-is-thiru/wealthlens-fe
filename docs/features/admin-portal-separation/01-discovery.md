# Discovery — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

| Field | Value |
|---|---|
| Slug | `admin-portal-separation` |
| Track | Feature (UI Architecture & Admin Portal Separation) |
| Base Commit | `origin/development` (`fbf6e7a`, includes PR #57 `w540-master-alignment`) |
| Date | 2026-12-14 |

---

## 1. Plain-Language Overview
WealthLens currently embeds its Admin Operations Console (`/admin`) inside the regular consumer app navigation (`HeaderComponent`) as a single 1,121-line tabbed page (`AdminConsoleComponent`), while admin-only Corporate Actions controls (`Add Action`, `Edit Priority`, `Apply Now`, `Delete`) are mixed directly into the user's **Transactions & Corporate Actions** screen (`/investments-tracking`).

This feature moves the **entire Admin experience** into a **standalone Admin Portal (`/admin/*`)** within the same Angular repository:
- **Admin users (`SUPER_USER`, non-demo):** Open `/admin/*` in a **new browser tab** when clicking `"Admin"` in the user header or `"Manage Corporate Actions in Admin Portal ↗"` on `/investments-tracking`. The Admin Portal renders its own dedicated sidebar + top bar layout (outside the consumer `HeaderComponent`), with clean child routes for all 7 admin domains.
- **Regular users (and admins viewing their own portfolio):** `/investments-tracking` → **Transactions & Corporate Actions** becomes 100% personal (`@MeApi` only) — Pending Trades, Corporate Actions catalog + Apply to My Holdings, My Trade Amendments, and Holding Corrections — with zero admin mutation controls cluttering the screen.
- **Zero feature loss:** Every existing admin feature in `AdminConsoleComponent` and every admin corporate-action feature in `investments-tracking` is preserved in `/admin/*`, plus the already-wired `HoldingRebuildService.amendUserTrade()` endpoint gets an Admin UI under `/admin/holding-rebuild`.

---

## 2. Current-State Architecture & Route Audit

### 2.1 Routing & Layout (`src/app/app.routes.ts`, `src/app/app.component.ts`, `src/app/features/admin/admin.routes.ts`)
- `AppComponent` mounts `<router-outlet>`, `<app-page-quick-actions>`, `<app-toast-container>`, and `<ui-confirm-dialog>` at the root.
  - **Key finding:** Moving `{ path: 'admin', ... }` out of the `HeaderComponent` parent route to a **top-level sibling route** automatically keeps toasts, confirm dialogs, and floating page quick-actions working inside the standalone Admin Portal.
- Currently, `{ path: 'admin', loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES), canActivate: [authGuard, blockDemoGuard, superUserGuard] }` is a child of `HeaderComponent` (`app.routes.ts:77-82`).
- `ADMIN_ROUTES` (`admin.routes.ts`) currently has only one route (`path: ''` → `AdminConsoleComponent`).

### 2.2 Existing Admin Console Inventory (`AdminConsoleComponent` — 630 lines TS / 1,121 lines HTML)
All 6 existing tabs must be preserved in `/admin/*`:

| Existing Tab | Implementation | Child Component / Inline | Endpoints Used (`@AdminApi`) |
|---|---|---|---|
| `tax-jobs` | Inline (`L38–293`) | Inline in `AdminConsoleComponent` | `POST /api/v1/admin/tax/jobs/{name}/run`, `GET/POST /api/v1/admin/tax/job-failures` (Retry, Dismiss) |
| `gazette-watch` | Inline (`L294–543`) | Inline in `AdminConsoleComponent` | `GET/PUT /api/v1/admin/tax/gazette-cursor`, `GET/PATCH /api/v1/admin/tax/gazette-leads` |
| `charges-admin` | Inline (`L544–885`) | Inline in `AdminConsoleComponent` | `BrokerChargesService` admin methods (`/api/v1/admin/charges/*`) |
| `dpdp-privacy` | Child (`L886–890`) | `<app-admin-privacy-panel>` | `AdminPrivacyService` (`/api/v1/admin/privacy/*`) |
| `holdings-instruments` | Child (`L891–895`) | `<app-admin-instruments-panel>` | `AdminInstrumentsService` (`/api/v1/admin/portfolio/*` — Holdings, Aliases, ISIN Validity, Stock Code Fold, Bond Facts, Fund Shares) |
| `holding-rebuild` | Inline (`L896–1121`) | Inline in `AdminConsoleComponent` | `HoldingRebuildService.getDifferences()`, `rebuild()` (`/api/v1/admin/portfolio/users/{email}/holding-rebuild*`) |

**Unwired Admin Method Ready for UI:**
- `HoldingRebuildService.amendUserTrade(email, transactionId, request)` → `POST /api/v1/admin/portfolio/users/{email}/transactions/{id}/amendments` (already wired & unit-tested in PR #57 `w540-master-alignment`, lines 45–52).

### 2.3 API Ownership Audit in `/investments-tracking` (`Transactions & Corporate Actions`)

| Component | Current Controls / Methods | Zone | Target Ownership |
|---|---|---|---|
| `PendingTradesTableComponent` | List & resolve (`SKIP`, `CANCEL`, `TENDER`) | `@MeApi` | Stays in `/investments-tracking` |
| `CorporateActionPerformFormComponent` | Apply batch corporate actions to own holdings (`PUT /api/v1/me/corporate-actions/perform`) | `@MeApi` | Stays in `/investments-tracking` |
| `HoldingCorrectionsListComponent` | View own holding rebuild correction receipts | `@MeApi` | Stays in `/investments-tracking` |
| `TradeAmendmentsPanelComponent` | Void/Amend own trades (`POST /api/v1/me/portfolio/transactions/{id}/amendments`) + Audit History | `@MeApi` | Stays in `/investments-tracking` |
| `TempCorporateTabsComponent` | `Add Action` tab (`isSuperUser` only) | `@AdminApi` | **Remove from `/investments-tracking`**; replace with `SUPER_USER`-only new-tab link to `/admin/corporate-actions` |
| `AddCorporateActionComponent` | `POST /api/v1/admin/corporate-actions` | `@AdminApi` | **Move to `/admin/corporate-actions`** |
| `CorporateActionListComponent` | `GET /api/v1/me/corporate-actions` (read) **MIXED WITH** 6 `isSuperUserRole()` blocks: `Add action` button (`L46`, `L468`), execution-order admin hint (`L100`), inline `Edit priority` (`PATCH /api/v1/admin/corporate-actions/{id}`, `L383`), row `Delete` (`DELETE /api/v1/admin/corporate-actions/{id}`, `L420`), detail modal `Apply now` (`PUT /api/v1/admin/corporate-actions/{id}/perform`, `L693`), detail modal `Delete` (`L814`) | Mixed (`@MeApi` + `@AdminApi`) | Add `@Input() adminMode = false`: **read-only catalog** (`adminMode = false`) on `/investments-tracking`; **full admin management** (`adminMode = true`) on `/admin/corporate-actions` |

---

## 3. Cross-Tab Authentication & Deep-Link Audit

### 3.1 Verified Behavior (`AuthService`, `StorageService`, `authGuard`, `superUserGuard`, `SignInComponent`)
1. **Opening `/admin/...` in a new browser tab (`target="_blank" rel="noopener noreferrer"`):**
   - `JWT_TOKEN` and `USER_EMAIL` are stored in `localStorage` (`StorageService`), which is shared across all tabs on the same origin.
   - `AuthService` initializes `isLoggedIn`, `userEmail`, and `userRoles` from `localStorage` `JWT_TOKEN`, so the new Admin Portal tab opens **immediately authenticated as `SUPER_USER`** without prompting to sign in again.
2. **Cross-tab token refresh & sign-out synchronization (`auth.service.ts:115-144`):**
   - `AuthService` listens to `window.addEventListener('storage', ...)` on `StorageKey.JWT_TOKEN`.
   - When the original user tab proactively refreshes the 15-minute access token, `localStorage` updates and the Admin Portal tab automatically receives the new token and resets its auto-logout timer.
   - When the user signs out from **either** tab, `clearLocalSession()` removes `JWT_TOKEN` from `localStorage`, and the other tab immediately logs out and redirects to `/home`.
3. **Cold deep-link / expired access token in a standalone Admin tab:**
   - `refresh_token` is stored in `sessionStorage` (tab-scoped, `StorageService.getSessionItem`).
   - If the user closes the original user tab and leaves the Admin Portal tab open past the 15-minute access token expiry (or opens `/admin/corporate-actions` while signed out), `authGuard` redirects to `/home(modal:sign-in)?returnUrl=/admin/corporate-actions`.
   - `SignInComponent.getReturnUrl()` (`sign-in.component.ts:204-208`) validates relative paths (`startsWith('/') && !startsWith('//')`) and navigates straight back to `/admin/corporate-actions` after sign-in.
   - Non-`SUPER_USER` accounts hitting any `/admin/*` URL are blocked by `superUserGuard` and redirected to `/portfolio-analytics` with an `"Access Restricted"` notification.
   - Demo accounts are blocked by `blockDemoGuard`.

### 3.2 Header Navigation (`HeaderComponent`)
- `header.component.ts:84-86` adds `{ id: 'admin', label: 'Admin', route: 'admin' }` to `visibleNavItems` strictly when `isSuperUser() && !isDemo()`.
- Currently both desktop (`header.component.html:29-38`) and mobile (`header.component.html:116-125`) render `<a [routerLink]="['/', item.route]">` in the **same tab**.
- **Required change:** For the `admin` item, render with `target="_blank" rel="noopener noreferrer"` (with an external-link indicator icon `ExternalLink` or `ArrowUpRight`) so clicking **Admin** opens the standalone Admin Portal in a new tab.

---

## 4. Target Admin Portal Route Map

| Route | Component / View | Source |
|---|---|---|
| `/admin` | Redirect → `/admin/tax-jobs` | `ADMIN_ROUTES` |
| `/admin/tax-jobs` | Tax Jobs & Job Failures | Moved from `AdminConsoleComponent` (`tax-jobs`) |
| `/admin/corporate-actions` | `AdminCorporateActionsComponent` (`AddCorporateActionComponent` + `CorporateActionListComponent [adminMode]="true"`) | Moved from `/investments-tracking` |
| `/admin/holdings-instruments` | `AdminInstrumentsPanelComponent` | Existing child component |
| `/admin/holding-rebuild` | Holding Rebuild + **Admin Trade Amendments (`amendUserTrade`)** | Moved from `AdminConsoleComponent` (`holding-rebuild`) + new Admin Amend/Void card |
| `/admin/charges` | Charges Admin | Moved from `AdminConsoleComponent` (`charges-admin`) |
| `/admin/gazette-watch` | Gazette Watch | Moved from `AdminConsoleComponent` (`gazette-watch`) |
| `/admin/dpdp-privacy` | `AdminPrivacyPanelComponent` | Existing child component |
| `/admin/**` | Redirect → `/admin/tax-jobs` | Safe fallback |

---

## 5. Risks, Gaps & Recommendations

1. **Risk — Refactoring `AdminConsoleComponent` (630 lines TS / 1,121 lines HTML) without regressions:**
   - **Recommendation:** Mount a new lightweight `AdminPortalShellComponent` at `/admin` (sidebar + topbar + `<router-outlet>`). Route `/admin/dpdp-privacy`, `/admin/holdings-instruments`, and `/admin/corporate-actions` directly to their dedicated standalone components. Route `/admin/tax-jobs`, `/admin/gazette-watch`, `/admin/charges`, and `/admin/holding-rebuild` to `AdminConsoleComponent` driven by route `data: { section }` (with its legacy header/tabs hidden in portal mode) OR extract `holding-rebuild` cleanly to host Admin Trade Amendments alongside it. This preserves all existing tested behavior and specs while giving true per-section routes and URLs.
2. **Risk — `CorporateActionListComponent` dual-mode regressions:**
   - **Recommendation:** Gate all 6 admin-only UI blocks and TS mutation methods (`startEditPriority`, `deleteAction`, `executeAction`) behind `canManageActions = this.adminMode && this.authService.isSuperUserRole()`. Default `adminMode = false` so `/investments-tracking` is guaranteed read-only even for `SUPER_USER`s, while `/admin/corporate-actions` passes `[adminMode]="true"`.
3. **Limitation — Tab-scoped `refresh_token` in `sessionStorage`:**
   - Because `refresh_token` lives in `sessionStorage`, a newly opened Admin Portal tab relies on the shared `localStorage` `JWT_TOKEN` (15m TTL) and receives live token refreshes via the `storage` event whenever the user tab is open. If the user tab is closed and the 15m token expires, the Admin tab prompts re-login and returns to the exact `/admin/...` route via `returnUrl`. No security compromise (keeping `refresh_token` out of `localStorage` is intentional).
4. **Cross-link UX:**
   - On `/investments-tracking` → **Corporate Actions**, show a subtle `SUPER_USER`-only action link `"Manage in Admin Portal ↗"` (`href="/admin/corporate-actions" target="_blank" rel="noopener noreferrer"`).
   - Inside `AdminPortalShellComponent` sidebar/topbar, include `"← Back to WealthLens"` (`routerLink="/investments-tracking"` or `/portfolio-analytics`) so admins can also jump back easily.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Completed Phase 1 read-only discovery audit of routing, guards, `AdminConsoleComponent`, `HeaderComponent`, `investments-tracking` admin controls, `HoldingRebuildService.amendUserTrade()`, and cross-tab auth. |

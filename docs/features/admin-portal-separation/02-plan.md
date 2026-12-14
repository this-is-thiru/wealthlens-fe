# Plan — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

| Field | Value |
|---|---|
| Slug | `admin-portal-separation` |
| Track | Feature (UI Architecture & Admin Portal Separation) |
| Base Commit | `origin/development` (`fbf6e7a`) |
| Date | 2026-12-14 |

---

## 1. Architecture Overview

1. **Top-Level Standalone Admin Portal (`/admin/*`):**
   - Move `{ path: 'admin', loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES), canActivate: [authGuard, blockDemoGuard, superUserGuard] }` in `src/app/app.routes.ts` **out** of the `HeaderComponent` children array so `/admin/*` renders as a completely separate top-level portal outside the consumer header/footer.
   - `AppComponent` continues to provide root `<app-toast-container>`, `<ui-confirm-dialog>`, and `<app-page-quick-actions>`.
2. **New `AdminPortalShellComponent` (`src/app/features/admin/components/admin-portal-shell/`):**
   - Hosts dedicated Admin Portal navigation (desktop left sidebar + responsive mobile drawer) and Admin top bar (`WealthLens Admin Portal`, `SUPER_USER` badge, signed-in user email, `"← Back to WealthLens"` link to `/portfolio-analytics`, and Sign Out button).
   - Renders `<router-outlet>` in the main content area for 7 dedicated child routes:
     - `/admin` → redirect to `/admin/tax-jobs`
     - `/admin/tax-jobs` → `AdminConsoleComponent` (`data: { section: 'tax-jobs', portalMode: true }`)
     - `/admin/corporate-actions` → `AdminCorporateActionsComponent` (new standalone page)
     - `/admin/holdings-instruments` → `AdminInstrumentsPanelComponent` (existing standalone component)
     - `/admin/holding-rebuild` → `AdminConsoleComponent` (`data: { section: 'holding-rebuild', portalMode: true }`) — includes the new **Admin Void / Amend User Trade** section wired to `HoldingRebuildService.amendUserTrade()`
     - `/admin/charges` → `AdminConsoleComponent` (`data: { section: 'charges-admin', portalMode: true }`)
     - `/admin/gazette-watch` → `AdminConsoleComponent` (`data: { section: 'gazette-watch', portalMode: true }`)
     - `/admin/dpdp-privacy` → `AdminPrivacyPanelComponent` (existing standalone component)
     - `/admin/**` → redirect to `/admin/tax-jobs`
3. **Zero-Regression `AdminConsoleComponent` Portal Mode:**
   - When mounted inside `AdminPortalShellComponent`, `AdminConsoleComponent` reads `ActivatedRoute.snapshot.data['section']` (and subscribes to `route.data` if reused) to activate the exact section (`tax-jobs`, `gazette-watch`, `charges-admin`, `holding-rebuild`) and hides its legacy header strip, `<ui-tabs>`, and `<app-footer>` when `portalMode === true`.
   - All existing inline features (Tax Jobs + Job Failures, Gazette Watch, Charges Admin, Holding Rebuild) remain intact with zero behavior loss.
4. **Admin Trade Amendments (`amendUserTrade`) in `/admin/holding-rebuild`:**
   - Inside the `holding-rebuild` section of `AdminConsoleComponent`, add an **Admin Void / Amend User Trade** card that shares/pre-fills `rebuildEmail` (or accepts any target user email), accepts `transactionId`, `kind` (`'VOID' | 'AMEND'`), `reason`, optional `price` / `quantity` / `tradeTime` / `notes`, enforces Danger `ConfirmDialogService` confirmation before calling `HoldingRebuildService.amendUserTrade(email, transactionId, req)`, and displays the returned `TradeAmendmentResponse` receipt or RFC 9457 error.
5. **Move Corporate Actions Admin out of `/investments-tracking`:**
   - **`CorporateActionListComponent`:** Add `@Input() adminMode = false`. Gate all 6 admin-only UI blocks and mutation methods behind `get canManageActions(): boolean { return this.adminMode && this.authService.isSuperUserRole(); }`.
   - **`AdminCorporateActionsComponent` (`src/app/features/admin/pages/admin-corporate-actions/`):** New standalone Admin Portal page with two clean views/tabs (`Registered Actions` using `<app-corporate-action-list [adminMode]="true">` and `Add Corporate Action` using `<app-add-corporate-action>`). Adding an action switches back to the list and refreshes it.
   - **`TempCorporateTabsComponent` (`/investments-tracking`):**
     - Remove `'add-action'` from `Tab` union, `buildTabs()`, `onTabChange()`, and template.
     - Keep 4 user-only `@MeApi` tabs: `Pending Trades` (badge), `Corporate Actions` (`<app-corporate-action-list [adminMode]="false">` + `<app-corporate-action-perform-form>`), `Corrections`, `Amendments`.
     - For `SUPER_USER`s only, show a subtle `"Manage in Admin Portal ↗"` cross-link (`href="/admin/corporate-actions" target="_blank" rel="noopener noreferrer"`).
6. **New-Tab Admin Link in Consumer `HeaderComponent`:**
   - Update `HeaderComponent` desktop & mobile nav rendering so the `admin` nav item (`SUPER_USER` & non-demo only) opens `/admin` in a **new browser tab** (`target="_blank" rel="noopener noreferrer"`) with an external-link icon (`external-link`).

---

## 2. Screen & Route Inventory

| Screen / Component | Route | Purpose | Entry Points | Endpoints |
|---|---|---|---|---|
| `AdminPortalShellComponent` | `/admin` (layout) | Standalone Admin Portal sidebar + topbar + `<router-outlet>` | Header `"Admin ↗"` (new tab), `/investments-tracking` cross-link (new tab), direct URL | None (uses `AuthService`) |
| Tax Jobs | `/admin/tax-jobs` | Run tax jobs + Job Failures queue | Sidebar, `/admin` default redirect | `AdminOperationsService` |
| `AdminCorporateActionsComponent` | `/admin/corporate-actions` | Manage corporate actions (Create, Edit Priority, Global Perform, Delete) | Sidebar, `/investments-tracking` cross-link (new tab) | `CorporateActionService` (`@MeApi` read + `@AdminApi` mutations) |
| `AdminInstrumentsPanelComponent` | `/admin/holdings-instruments` | Holdings, Aliases, ISIN Validity, Stock Code Fold, Bond Facts, Fund Shares | Sidebar | `AdminInstrumentsService` |
| Holding Rebuild + Admin Trade Amendments | `/admin/holding-rebuild` | Dry-run differences, Rebuild holding key, Void/Amend user trade | Sidebar | `HoldingRebuildService` (`getDifferences`, `rebuild`, `amendUserTrade`) |
| Charges Admin | `/admin/charges` | Drift monitor, user overrides, breakdown, reconciliation | Sidebar | `BrokerChargesService` (admin endpoints) |
| Gazette Watch | `/admin/gazette-watch` | Gazette cursor & leads | Sidebar | `AdminOperationsService` |
| `AdminPrivacyPanelComponent` | `/admin/dpdp-privacy` | DPDP grievances, erasure requests, breach notices | Sidebar | `AdminPrivacyService` |
| `TempCorporateTabsComponent` | `/investments-tracking` | User-only Transactions & Corporate Actions (`@MeApi`) + `SUPER_USER` new-tab cross-link | Main nav `Investment Tracking` | `@MeApi` only |

---

## 3. States, Security, Accessibility & Responsiveness

- **Authorization:** `/admin` protected by `[authGuard, blockDemoGuard, superUserGuard]`. Non-`SUPER_USER` redirected to `/portfolio-analytics`; demo blocked; unauthenticated redirected to sign-in modal with `returnUrl`.
- **New-Tab Security:** All `target="_blank"` links include `rel="noopener noreferrer"`.
- **Confirmation Dialogs:** Admin `amendUserTrade()` requires Danger `ConfirmDialogService` confirmation before firing `POST`.
- **States:** Loading spinners, empty states, RFC 9457 error banners, and success receipts handled in every new/updated view.
- **Accessibility:** Proper `<nav aria-label="Admin portal navigation">`, `aria-current="page"` via `routerLinkActive`, mobile drawer toggle with `aria-expanded` / `aria-label`, `<label for="...">` on every form input (SonarCloud reliability compliance).
- **Responsiveness:** Fixed/sticky left sidebar on `lg+` viewports; collapsible top bar + slide-over drawer on mobile/tablet (`< lg`).

---

## 4. Out of Scope
- Splitting into a separate Angular multi-project workspace (`projects/admin-portal`) or separate Docker/CI builds.
- Changing backend APIs or moving `refresh_token` out of `sessionStorage`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created Phase 2 implementation plan for `admin-portal-separation`. |

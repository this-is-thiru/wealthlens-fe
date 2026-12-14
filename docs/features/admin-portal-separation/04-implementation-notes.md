# Implementation Notes — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

| Field | Value |
|---|---|
| Slug | `admin-portal-separation` |
| Branch | `feature/admin-portal-separation` (branched from `origin/development` `fbf6e7a`; uncommitted per Phase 1–5 stop instructions) |
| Date | 2026-12-14 |

---

## 1. What Was Built

### WI-1 — Standalone Admin Portal Shell & Child Routes (`/admin/*`)
- **Created `AdminPortalShellComponent` (`src/app/features/admin/components/admin-portal-shell/`):**
  - Dedicated standalone Admin Portal layout (sticky top bar with `SUPER_USER` badge, user email, `"WealthLens App"` return link, Sign Out button + collapsible mobile drawer & persistent desktop sidebar with all 7 Admin Portal routes).
  - Accessibility: semantic `<nav aria-label="Admin portal navigation">`, mobile drawer toggle with `aria-expanded` & `aria-controls`, accessible `<button>` backdrop.
- **Moved `/admin` out of `HeaderComponent` in `src/app/app.routes.ts`:**
  - Mounted `{ path: 'admin', loadChildren: ..., canActivate: [authGuard, blockDemoGuard, superUserGuard] }` as a top-level sibling route so `/admin/*` never renders the consumer `HeaderComponent` or consumer footer while keeping root `<app-toast-container>`, `<ui-confirm-dialog>`, and `<app-page-quick-actions>`.
- **Expanded `src/app/features/admin/admin.routes.ts` to 7 lazy-loaded child routes:**
  - `/admin` → redirect to `/admin/tax-jobs`
  - `/admin/tax-jobs` → `AdminConsoleComponent` (`data: { section: 'tax-jobs', portalMode: true }`)
  - `/admin/corporate-actions` → `AdminCorporateActionsComponent`
  - `/admin/holdings-instruments` → `AdminInstrumentsPanelComponent`
  - `/admin/holding-rebuild` → `AdminConsoleComponent` (`data: { section: 'holding-rebuild', portalMode: true }`)
  - `/admin/charges` → `AdminConsoleComponent` (`data: { section: 'charges-admin', portalMode: true }`)
  - `/admin/gazette-watch` → `AdminConsoleComponent` (`data: { section: 'gazette-watch', portalMode: true }`)
  - `/admin/dpdp-privacy` → `AdminPrivacyPanelComponent`
  - `/admin/**` → redirect to `/admin/tax-jobs`
- **Updated `AdminConsoleComponent`:**
  - Reads optional `ActivatedRoute.snapshot.data` (`portalMode`, `section`) to hide legacy header/tabs/footer inside the Admin Portal and avoid firing unnecessary `loadJobFailures(0)` when mounted on non-`tax-jobs` routes.

### WI-2 — Move Corporate Actions Admin to `/admin/corporate-actions` & Clean `/investments-tracking`
- **Created `AdminCorporateActionsComponent` (`src/app/features/admin/pages/admin-corporate-actions/`):**
  - Two tabs: `Registered Actions` (`<app-corporate-action-list [adminMode]="true">`) and `Add Corporate Action` (`<app-add-corporate-action>`). Adding an action switches back to `Registered Actions` and refreshes the list.
- **Updated `CorporateActionListComponent`:**
  - Added `@Input() adminMode = false` and `get canManageActions(): boolean { return this.adminMode && this.authService.isSuperUserRole(); }`.
  - Gated all 6 admin template blocks (`Add action` header/empty CTA, `Edit priority`, row `Delete`, modal `Apply now`, modal `Delete`, admin execution hint) and mutation methods behind `canManageActions`.
- **Updated `TempCorporateTabsComponent` (`/investments-tracking`):**
  - Removed `'add-action'` tab and `AddCorporateActionComponent` import (reduced `investments-component` lazy chunk from `221.74 kB` to `145.00 kB`).
  - Retained 4 purely `@MeApi` tabs: `Pending Trades`, `Corporate Actions` (`[adminMode]="false"` + `CorporateActionPerformFormComponent`), `Corrections`, `Amendments`, with **no** admin cross-links inside the main application pages (only the Header `Admin` nav link opens `/admin` in a new tab).

### WI-3 — Admin Trade Amendments (`amendUserTrade`) & New-Tab Header Admin Link
- **Added Admin Void / Amend User Trade card in `AdminConsoleComponent` (`/admin/holding-rebuild`):**
  - Supports target `email`, `transactionId`, `kind` (`'VOID' | 'AMEND'` via `<ui-select>`), `reason`, and conditional `quantity`, `price`, `transactionDate` (`yyyy-MM-dd`) for `AMEND`.
  - Validates required inputs (including requiring at least one updated field for `AMEND`), enforces Danger `ConfirmDialogService` confirmation before calling `HoldingRebuildService.amendUserTrade(email, txId, req)`, and displays either the `TradeAmendmentResponse` receipt or RFC 9457 error alert.
- **Updated `HeaderComponent` (`src/app/shared/components/header/header.component.html`):**
  - Desktop & mobile `Admin` nav link (`SUPER_USER` & non-demo only) now opens `/admin` in a **new browser tab** (`target="_blank" rel="noopener noreferrer"`).

---

## 2. Files Created & Modified
- **Created (6 files):**
  - `src/app/features/admin/components/admin-portal-shell/admin-portal-shell.component.{ts,html,spec.ts}`
  - `src/app/features/admin/pages/admin-corporate-actions/admin-corporate-actions.component.{ts,html,spec.ts}`
- **Modified (10 files):**
  - `src/app/app.routes.ts`
  - `src/app/features/admin/admin.routes.ts`
  - `src/app/features/admin/pages/admin-console/admin-console.component.{ts,html,spec.ts}`
  - `src/app/features/investments-tracking/components/corporate-action-list/corporate-action-list.component.{ts,html,spec.ts}`
  - `src/app/features/investments-tracking/components/temp-corporate-tabs/temp-corporate-tabs.component.{ts,html,spec.ts}`
  - `src/app/shared/components/header/header.component.html`

---

## 3. Automated Verification Results (Docker-Free, Rule 11)
Executed after the final edit (`task-5460`):
- `npm run format:changed` → **PASS** (24 changed files formatted)
- `npm run verify` (`eslint src`, `check-format.mjs`, `ngc` + `tsc`) → **PASS** (0 errors, 0 warnings)
- `npm run test:ci` → **PASS** (`109 passed (109)` test files, `505 passed (505)` tests; Statements `76.53%`, Branches `66.98%`, Functions `72.52%`, Lines `77.29%`)
- `npm run build` → **PASS** (production bundle built cleanly; `investments-component` lazy chunk `145.00 kB`, `admin-console-component` `52.75 kB`, `admin-corporate-actions-component` `38.28 kB`)

---

## 4. Known Limitations & Risks
- **Tab-scoped `refresh_token` (`sessionStorage`):** A new Admin Portal tab stays authenticated via shared `localStorage` `JWT_TOKEN` and automatically receives token refreshes from an open user tab via the `storage` event. If the user tab is closed and the 15m access token expires, the Admin Portal prompts re-login and returns to the exact `/admin/...` route via `returnUrl`.
- **Manual browser verification pending:** All 16 manual test cases in `05-manual-test-cases.md` remain **Not Run** pending live backend/browser execution.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Documented WI-1..WI-3 implementation, changed files, and final Docker-free verification results. |
| 1.1 | 2026-12-14 | Removed `/investments-tracking` admin cross-link banner per review feedback; only the Header `Admin` nav link opens the Admin Portal. |

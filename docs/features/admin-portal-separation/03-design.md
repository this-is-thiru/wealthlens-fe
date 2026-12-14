# Design — Standalone Admin Portal & Transactions/Corporate Actions Separation (`admin-portal-separation`)

| Field | Value |
|---|---|
| Slug | `admin-portal-separation` |
| Design System | `docs/design-system.md` (existing tokens & shared `<ui-*>` components only) |
| Date | 2026-12-14 |

---

## 1. Screen-Flow Diagram (Cross-Tab User App ↔ Admin Portal)

```mermaid
flowchart LR
  subgraph UserTab["User Browser Tab (HeaderComponent)"]
    HDR["Header Nav: Admin ↗ (SUPER_USER only)"]
    INV["/investments-tracking\nTransactions & Corporate Actions\n(100% @MeApi)"]
    INV_LINK["SUPER_USER Link:\nManage in Admin Portal ↗"]
    INV --> INV_LINK
  end

  subgraph AdminTab["New Browser Tab (AdminPortalShellComponent)"]
    SHELL["/admin/* Standalone Shell\nSidebar + Topbar (No User Header)"]
    TJ["/admin/tax-jobs"]
    CA["/admin/corporate-actions\n(Registered Actions + Add Action)"]
    HI["/admin/holdings-instruments"]
    HR["/admin/holding-rebuild\n(Rebuild + Admin Void/Amend Trade)"]
    CH["/admin/charges"]
    GW["/admin/gazette-watch"]
    DP["/admin/dpdp-privacy"]

    SHELL --> TJ
    SHELL --> CA
    SHELL --> HI
    SHELL --> HR
    SHELL --> CH
    SHELL --> GW
    SHELL --> DP
  end

  HDR -- "target=_blank" --> SHELL
  INV_LINK -- "target=_blank" --> CA
```

---

## 2. Wireframe 1 — `AdminPortalShellComponent` (`/admin/*`)

Modelled on existing WealthLens dark surface tokens (`bg-background`, `bg-surface`, `border-divider`, `text-text-primary`, `text-accent`).

```text
+---------------------------------------------------------------------------------+
| [≡] [Shield] WealthLens Admin Portal [SUPER_USER]   user@email  [← App] [Out]   | (1)
+-----------------------+---------------------------------------------------------+
| OPERATIONS            |                                                         |
|  > Tax Jobs           |  <router-outlet>                                        | (3)
|  > Corporate Actions  |                                                         |
|  > Holdings & Instr.  |  Active section content (full width, max-w-7xl)         |
|  > Holding Rebuild    |                                                         |
|  > Charges Admin      |                                                         |
|  > Gazette Watch      |                                                         |
|  > DPDP Privacy       |                                                         |
|                       |                                                         |
| --------------------- |                                                         |
|  ← Back to WealthLens |                                                         | (2)
+-----------------------+---------------------------------------------------------+
```

**Callouts:**
1. **Top bar (`sticky top-0 z-30 border-b border-divider bg-surface/95 backdrop-blur`):** Mobile sidebar toggle (`lg:hidden`), Admin Portal title + `SUPER_USER` `<ui-badge tone="accent">`, signed-in email, `"← WealthLens"` link (`/portfolio-analytics`), and Sign Out `<ui-button variant="ghost" size="sm">`.
2. **Left sidebar (`w-64 shrink-0 border-r border-divider bg-surface` on `lg+`; slide-over drawer with backdrop on `< lg`):** `<nav aria-label="Admin portal navigation">` with `routerLink` + `routerLinkActive="bg-accent/15 text-white border-accent/30"` and icons from `LucideIconsModule`.
3. **Main outlet (`flex-1 min-w-0 p-4 sm:p-6 lg:p-8`):** Renders the active admin route component cleanly without duplicate headers or nested navbars.

---

## 3. Wireframe 2 — `AdminCorporateActionsComponent` (`/admin/corporate-actions`)

```text
+-------------------------------------------------------------------------+
| Corporate Actions Administration                                        |
| Create, prioritize, apply, and delete global corporate actions.         |
|                                                                         |
| [ Registered Actions ]  [ + Add Corporate Action ]   (<ui-tabs>)        |
+-------------------------------------------------------------------------+
| Active Tab:                                                             |
|  - Registered Actions -> <app-corporate-action-list [adminMode]="true"> |
|      (shows Add action, Edit priority, Apply now, Delete)               |
|  - Add Corporate Action -> <app-add-corporate-action>                   |
|      (on actionAdded -> switches back to Registered Actions & reloads)  |
+-------------------------------------------------------------------------+
```

---

## 4. Wireframe 3 — `/investments-tracking` (`TempCorporateTabsComponent`, User-Only)

```text
+-------------------------------------------------------------------------+
| [Database] Transactions & Corporate Actions                             |
|   [ Pending Trades (N) ] [ Corporate Actions ] [ Corrections ] [ Amend ]|
|                                                                         |
|   (When tab === 'list-actions' & isSuperUser):                          |
|   +-------------------------------------------------------------------+ |
|   | [Shield] Need to register, edit, or delete corporate actions?     | |
|   |                             [ Manage in Admin Portal ↗ ]          | |
|   +-------------------------------------------------------------------+ |
|                                                                         |
|   <app-corporate-action-list [adminMode]="false" />  (read-only)        |
|   <app-corporate-action-perform-form />              (apply to my own)  |
+-------------------------------------------------------------------------+
```

---

## 5. Wireframe 4 — Admin Void / Amend User Trade (inside `/admin/holding-rebuild`)

```text
+-------------------------------------------------------------------------+
| Admin Void / Amend User Trade                            [SUPER_USER]   |
| Void or correct a recorded trade on behalf of any user.                 |
+-------------------------------------------------------------------------+
| Target User Email *              | Transaction ID *                     |
| [ user@example.com             ] | [ uuid-of-recorded-trade           ] |
|                                                                         |
| Action Kind *                    | Reason *                             |
| [ VOID / AMEND (<ui-select>)   ] | [ Broker duplicate / price fix     ] |
|                                                                         |
| (Shown when Action Kind === 'AMEND'):                                   |
| Price (optional) | Quantity (optional) | Trade Time ISO (optional)      |
| Notes (optional)                                                        |
|                                                                         |
| [RFC 9457 Error Alert if failed]           [ Void / Amend Trade (Red) ] |
|                                                                         |
| (On success -> Receipt card: Amendment ID, Kind, Transaction ID, At)    |
+-------------------------------------------------------------------------+
```

- Clicking **Void / Amend Trade** opens Danger `ConfirmDialogService` (`confirmText: 'Confirm Void'` or `'Confirm Amend'`, `variant: 'danger'`).
- All form inputs have explicit `id` + matching `<label for="...">` for WCAG & SonarCloud compliance.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-14 | Created Phase 3 design wireframes and cross-tab flow for `admin-portal-separation`. |

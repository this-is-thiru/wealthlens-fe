# Phase 3 — Design: Account Holders Management UI (`account-holders-management`)

- **Feature Slug:** `account-holders-management`
- **Track:** Feature
- **Status:** AWAITING APPROVAL
- **Design System Reference:** `docs/design-system.md` (modelled on `SettingsComponent` sibling panels `PrivacyRightsPanelComponent` and `AccountErasurePanelComponent`)

---

## 1. Component Architecture & API Data Flow

```mermaid
flowchart LR
  Settings["SettingsComponent (/settings)\nTab 1: Account & Preferences (3-tab layout preserved)"]
  Panel["AccountHoldersPanelComponent\n(standalone, app-account-holders-panel)"]
  Svc["AccountHolderService\n(core/services/account-holder.service.ts)"]
  Confirm["ConfirmDialogService\n(global ui-confirm-dialog, tone='danger')"]
  Notify["NotificationService\n(toast feedback)"]
  Auth["AuthService\n(isDemo)"]

  Settings --> Panel
  Panel --> Svc
  Panel --> Confirm
  Panel --> Notify
  Panel --> Auth

  Svc -- "GET /api/v1/me/portfolio/account-holders" --> BE["AccountHolderController (@MeApi)"]
  Svc -- "POST /api/v1/me/portfolio/account-holders" --> BE
  Svc -- "PUT /api/v1/me/portfolio/account-holders/{id}" --> BE
  Svc -- "POST /api/v1/me/portfolio/account-holders/{id}/merge" --> BE
```

- **Placement (`Q1` — Option A):** `<app-account-holders-panel />` is mounted inside `SettingsComponent` → **Tab 1 (`Account & Preferences`)**, directly below the **Account** `app-expansion-panel` and above **Business Time Zone**. The 3-tab structure (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`) is preserved unchanged.
- **No `DELETE` capability:** Matching backend `master`, holders cannot be deleted directly — only registered, renamed, or merged.

---

## 2. Low-Fidelity Wireframes

### 2.1 Default / Populated State (Desktop & Mobile Stack)
```text
+-[v] Account Holders ------------------------------------------------------------+
|     Manage family members or entities used across trades, Demat & tax profiles  |
|---------------------------------------------------------------------------------|
| (If isDemo(): [i] Demo mode is read-only. Sign in to add, rename, or merge.)    |
|                                                                                 |
| + Register Account Holder ----------------------------------------------------+ |
| | Holder Name [ e.g. Priya (Spouse), HUF ...           ] [ + Add Holder ]     | |
| | (Inline validation error if blank or case/space duplicate)                  | |
| +-----------------------------------------------------------------------------+ |
|                                                                                 |
| Registered Holders (2)                                            [ Refresh ]   |
| +-----------------------------------------------------------------------------+ |
| | [User] Self  [Primary]                                         [ Rename ]   | |
| |        Primary account holder (cannot be merged into another)               | |
| +-----------------------------------------------------------------------------+ |
| | [User] Priya (Spouse)                            [ Rename ]  [ Merge... ]   | |
| |        Secondary account holder                                             | |
| +-----------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------+
```
- **`own: true` row:** Shows `Primary` badge (`ui-badge tone="accent"`), **Rename** button enabled, **Merge** button **omitted** (never eligible as a merge source; available as a merge target in other rows' dropdowns).
- **`own: false` row:** Shows **Rename** button and **Merge** button (shown only when `holders().length >= 2`).

### 2.2 Loading, Empty & Error States
```text
[Loading State]
  (spinner) Loading account holders...

[Error State (role="alert")]
  [!] Could not load account holders: <RFC 9457 detail>              [ Retry ]

[Empty State (defensive — backend auto-creates "Self" on GET)]
  No account holders registered yet. Add your first holder above.
```

### 2.3 Inline Rename State (Any Holder, Including `own: true`)
```text
+---------------------------------------------------------------------------------+
| Holder Name: [ Priya Sharma_____________ ]    [ Save ]  [ Cancel ]              |
| (Inline role="alert" if blank or duplicate folded name; Enter=Save, Esc=Cancel) |
+---------------------------------------------------------------------------------+
```

### 2.4 Inline Merge Target Selection (Non-Primary Holders Only)
```text
+---------------------------------------------------------------------------------+
| Merge "Priya (Spouse)" into another holder                                      |
| Target Holder * [ Self (Primary)                                      v ]       |
| (Dropdown excludes "Priya (Spouse)" to prevent self-merge; includes own: true)  |
| Warning: All trades, holdings, Demat accounts, charges & import starts will     |
|          move to the target holder and "Priya (Spouse)" will be removed.        |
| (If merge API fails, inline role="alert" displays verbatim RFC 9457 detail)     |
|                                               [ Cancel ]  [ Merge Holder ]      |
+---------------------------------------------------------------------------------+
```

### 2.5 Danger Confirmation Dialog (`ConfirmDialogService`, `tone: 'danger'`)
```text
+-------------------------------------------------------------------+
| [!] Merge account holder?                                         |
|                                                                   |
| Permanently merge "Priya (Spouse)" into "Self"?                   |
|                                                                   |
| All portfolio holdings, transactions, trade outcomes, held        |
| trades, broker import starts, linked Demat accounts, and recorded |
| charges will move to "Self", and "Priya (Spouse)" will be         |
| permanently removed. This action cannot be undone.                |
|                                                                   |
|                            [ Cancel ]   [ Merge permanently ]     |
+-------------------------------------------------------------------+
```

---

## 3. Merge Confirmation State Flow

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> SelectingTarget: Click "Merge" on non-own holder (holders >= 2)
  SelectingTarget --> Idle: Click "Cancel" or press Escape
  SelectingTarget --> Confirming: Click "Merge Holder" -> ConfirmDialogService(tone='danger')
  Confirming --> SelectingTarget: User clicks "Cancel" (0 HTTP calls)
  Confirming --> Submitting: User clicks "Merge permanently" -> POST /{id}/merge { intoId }
  Submitting --> Merged: 200 OK -> Remove source row, close merge panel, show success toast
  Submitting --> ConflictError: 400 RFC 9457 (e.g. broker import start conflict) -> Rollback preserved; list untouched; show verbatim detail in role="alert"
  ConflictError --> SelectingTarget: User picks another target or cancels
```

---

## 4. Design-System Tokens & Verified Lucide Icons

### 4.1 `@theme` Token Mapping (`docs/design-system.md`)
| UI Element | `@theme` Token Classes |
|---|---|
| Panel wrapper & icon badge | `app-expansion-panel`, `bg-gradient-to-br from-accent to-accent-hover p-2 rounded-lg text-white` |
| Add form & holder rows | `bg-surface-alt border border-border rounded-xl` |
| Text inputs & target `<select>` | `bg-surface border border-border rounded-lg text-white focus:outline-none focus:border-accent` |
| Primary badge (`own: true`) | `<ui-badge tone="accent" styleVariant="soft">Primary</ui-badge>` |
| Demo read-only banner | `bg-warning/10 border border-warning/30 text-warning rounded-lg` |
| Merge warning / Danger error banner | `bg-danger/10 border border-danger/30 text-danger rounded-lg` |
| Secondary text & captions | `text-text-secondary`, `text-text-muted` |

### 4.2 Verified Lucide Icons (`src/app/core/icons/lucide-icons.ts`)
Only icons verified present in `LUCIDE_ICONS` are used:
- `Users` (panel header icon)
- `User` (individual holder row icon)
- `Plus` (Add Holder button)
- `Edit` (Rename button)
- `GitBranch` / `ArrowRight` (Merge button & target arrow)
- `Check` (Save rename), `X` (Cancel)
- `RotateCw` (Refresh / Retry)
- `AlertTriangle` (Error / Merge warning)
- `Info` (Demo mode read-only banner)

---

## 5. Accessibility & Responsive Behavior
- **Labels:** Every `<input>` and `<select>` has an explicit `id` paired with `<label for="...">` (`add-holder-name`, `rename-holder-<id>`, `merge-target-<id>`).
- **Buttons:** Explicit `type="button"` on all non-submit buttons (`Rename`, `Merge`, `Cancel`, `Refresh`, `Retry`); Add form uses `<form (ngSubmit)="registerHolder()">` with submit button.
- **Keyboard & Focus:** `Enter` submits register/rename forms; `Escape` cancels active inline rename or merge panel; `<ui-confirm-dialog>` provides accessible modal dialog semantics (`role="dialog"`, `aria-modal="true"`, Escape to cancel).
- **Live Announcements:** Error and validation messages render inside `role="alert"` containers; Demo notice renders with `role="status"`.
- **Responsive Layout:** Mobile (`< 640px`) stacks the Add Holder input + button and holder row actions vertically (`flex-col sm:flex-row`); desktop aligns them inline without horizontal overflow.

---

## 6. RFC 9457 Error Mapping (Actionable User Messages)
All HTTP errors are extracted via `extractErrorMessage(err, fallback)` (which reads RFC 9457 `detail` → `title` → `message` without exposing stack traces or internal class names):
- Duplicate name (`400`): caught upfront via `foldHolderName()` AND surfaced verbatim from backend `detail`.
- Own-holder merge / self-merge (`400`): prevented by UI controls AND surfaced verbatim if ever returned.
- Broker import-start conflict (`400`): surfaced verbatim in the inline merge `role="alert"` banner so the user knows which broker's import start conflicted, while keeping the holder list intact.
- `401`/`403`/`500`/network error: surfaced cleanly with a **Retry** action on list load and actionable fallback copy on mutations.

---

## 7. Design Assumptions
- None blocking; `<ui-confirm-dialog>` is already mounted globally in `AppComponent`, so `ConfirmDialogService.confirm(...)` works immediately from `AccountHoldersPanelComponent`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design with architecture diagram, ASCII wireframes for all states, merge confirmation state machine, verified `@theme` tokens & Lucide icons, accessibility spec, and RFC 9457 error mapping. |

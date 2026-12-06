# Phase 3 — Design: ITR Filing Workspace (`itr-workspace`, Milestone 1)

- **Feature slug:** `itr-workspace`
- **Design system reference:** `docs/design-system.md` (existing `@theme` tokens, `ui-*` primitives, and `TaxFilingComponent` / `AccountErasurePanelComponent` patterns — zero new colors, fonts, or UI libraries)
- **Modelled on existing pages:**
  - `/tax-filing` (`TaxFilingComponent` `ui-tabs`, `TaxProfilesPanelComponent`, `HeldAssetsPanelComponent`)
  - `/settings` → `AccountErasurePanelComponent` (Danger Zone confirmation + `202 Accepted` receipt + Copy Receipt)

---

## 1. Component Architecture & API Data Flow

```mermaid
flowchart LR
    subgraph TaxFilingPage["/tax-filing (TaxFilingComponent)"]
        Tabs["ui-tabs: Summary | Profiles | Held Assets | ITR Workspace (Tab 4)"]
        Tabs -->|"activeTab === 'workspace'"| IWP["ItrWorkspacePanelComponent"]
        IWP -->|"selectedDraft, activeProfileId, taxYear"| ICP["ItrComputationPanelComponent"]
        IWP -->|"selectedProfile, onJumpToReports()"| IEP["ItrProfileErasurePanelComponent"]
    end

    subgraph Services["Feature & Shared Services"]
        IWS["ItrWorkspaceService (/api/v1/me/tax/*)"]
        TFS["TaxFilingService (existing profiles[])"]
        CDS["ConfirmDialogService (Danger)"]
        NS["NotificationService"]
        AS["AuthService (isDemo)"]
    end

    IWP --> IWS
    ICP --> IWS
    IEP --> IWS
    IEP --> CDS
    IWP --> NS
    ICP --> NS
    IEP --> NS
    IWS --> AS
    TaxFilingPage --> TFS
```

---

## 2. Low-Fidelity Wireframes (Layout & Flow Only)

### 2.1 Tab 4 Shell & Workspace / Draft Management (`ItrWorkspacePanelComponent`)

```text
+----------------------------------------------------------------------------------+
| [1] ui-tabs: [ Capital Gains & Tax Summary ] [ Taxpayer Profiles ]               |
|              [ Held Assets by Term ] [ *ITR Workspace* ]                         |
+----------------------------------------------------------------------------------+
| [2] (Demo mode only) ui-sample-data-notice: "Showing sample ITR workspace..."    |
+----------------------------------------------------------------------------------+
| [3] CONTEXT BAR (bg-surface border-divider rounded-xl p-4)                       |
|   Taxpayer Profile: [ Thiru (XXXXX1234F) v ]   FY: [ FY 2025-26 (2025) v ]       |
|   Workspace ID: ws-123  |  Primary Draft: Original FY 2025-26    [ Refresh ]     |
+----------------------------------------------------------------------------------+
| [4] DRAFTS COLUMN (lg:col-span-4)       | [5] ACTIVE DRAFT EDITOR (lg:col-span-8)|
|   Header: "Filing Drafts (2)"  [+ New]  |   Header: "Original FY 2025-26"        |
|   +-----------------------------------+ |   Badges: [DRAFT] [rev-3] [Primary]    |
|   | Create Draft (collapsible inline) | |   Actions: [Mark Ready] [Archive]      |
|   | Label: [________________] [Create]| |            [Set as Primary]            |
|   +-----------------------------------+ |   ------------------------------------ |
|   * Original FY 2025-26                 |   [6] 409 CONFLICT BANNER (conditional)|
|     [Primary] [DRAFT] rev-3             |   [!] Draft modified at rev-4          |
|   o With 80D & HRA                      |       Conflicting paths: /salary/basic |
|     [READY] rev-1                       |       [Reload Latest (rev-4)][Dismiss] |
|   ------------------------------------- |   ------------------------------------ |
|   [7] REVISION HISTORY                  |   [8] DRAFT INPUTS JSON EDITOR         |
|   rev-3 · you@mail.com        [View]    |   (Read-only lock banner if ACTED_ON / |
|   rev-2 · you@mail.com [Reop] [View]    |    ARCHIVED)                           |
|   rev-1 · you@mail.com        [View]    |   <textarea id="draft-inputs-json">    |
|   [Prev] Page 1 of 1 [Next]             |   { "salary": { ... } }                |
|   (Snapshot drawer/card when Viewing)   |   </textarea>                          |
|                                         |   [Format JSON] [Reset] [Save rev-3]   |
+----------------------------------------------------------------------------------+
```

**Callouts:**
1. **`ui-tabs` Tab 4 (`value: 'workspace'`):** Reuses existing underline tabs; zero profile duplication (0 profiles shows `ui-empty-state` with button switching to Tab 2 `Taxpayer Profiles`).
2. **Demo Notice:** Shown only when `authService.isDemo()`; all write controls show Demo tooltip/guard and never emit HTTP writes.
3. **Context Bar:** Reuses `taxProfiles` passed from `TaxFilingComponent`; changing profile or FY reloads workspace, drafts, and computation history.
4. **Drafts List & Inline Create:** Highlights active draft with `border-accent bg-accent/5`; `[+ New]` toggles inline label input (`1–120` chars).
5. **Draft Header & Lifecycle Controls:** Only valid `DraftStatus` transitions render as buttons; `READY → ACTED_ON` prompts for optional/explicit `regimeCode`.
6. **`409 Conflict` Banner (`role="alert"`):** Never overwrites `<textarea>` content automatically; lists `conflict.message` and `conflict.conflictingPaths[]`; **Reload Latest** adopts `conflict.current` and updates cached `ETag`.
7. **Revision History:** Paginated `GET /drafts/{id}/revisions` with `reopened` badge and **View** snapshot (`GET /drafts/{id}/revisions/{number}`).
8. **Draft Inputs Editor:** Client-side JSON parse check before `PATCH /drafts/{id}` with `If-Match: "rev-N"`. Disabled with lock notice when `status` is `ACTED_ON` or `ARCHIVED`.

---

### 2.2 Computation, Regimes, ITR Form, Readiness & PDF Reports (`ItrComputationPanelComponent`)

```text
+----------------------------------------------------------------------------------+
| [1] COMPUTATION & READINESS SUB-TABS (pill variant or button bar)                |
|   [ Compute ] [ Regimes ] [ ITR Form ] [ Completeness ] [ Checklist ] [ History ]|
+----------------------------------------------------------------------------------+
| [2] COMPUTE VIEW                          | [3] REGIME COMPARISON VIEW           |
|   Regime: [ Default / NEW / OLD v ]       |   [ Compare Regimes ]                |
|   [ Compute Tax ]                         |   Chosen: NEW (DEFAULT)              |
|   Summary Cards: Total Tax | Net Payable  |   Coarse warning banner (if coarse)  |
|   Badges: Capital Gains Included / Band   |   Table: Regime | Total Tax | Notes  |
|   Not Included disclosures list           |                                      |
+-------------------------------------------+--------------------------------------+
| [4] ITR FORM VIEW                         | [5] COMPLETENESS & CHECKLIST VIEWS   |
|   Regime: [ NEW v ] Return: [ ORIGINAL v ]|   Completeness: Top Worth (Rs.) +    |
|   [ Determine ITR Form ]                  |   Ranked items table (rule, dir,     |
|   Chosen: SAHAJ (ITR-1) · Furnishing: ... |   counted, room, worth)              |
|   Verdicts table (standing, reasons,      |   Checklist: Claims grouped with     |
|   unanswered) + Schedule Cells table      |   HELD / NOT_HELD / NOT_ASKED /      |
|                                           |   NOT_RECORDED badges + askFor/says  |
+-------------------------------------------+--------------------------------------+
| [6] COMPUTATION HISTORY & PDF REPORTS (scroll target #itr-computation-history)   |
|   Table (overflow-x-auto):                                                       |
|   Receipt | FY | Draft Label | Rev | Regime | Computed At | Actions              |
|   rcpt-01 | 2025-26 | Original | 3 | NEW    | 2026-03-10  | [View] [Download PDF]|
|   [Prev] Page 1 of 1 [Next]                                                      |
+----------------------------------------------------------------------------------+
```

---

### 2.3 Profile Erasure Danger Zone (`ItrProfileErasurePanelComponent`)

```text
+----------------------------------------------------------------------------------+
| DANGER ZONE — TAXPAYER PROFILE ERASURE (border-danger/40 bg-danger/5 rounded-xl) |
|                                                                                  |
| [1] PRE-ERASURE PDF REMINDER (border-warning/40 bg-warning/10 rounded-lg p-3)    |
|   [!] Once erasure is requested, this profile and all its computations become    |
|       unreadable immediately. Download your PDF computation reports first.       |
|       [ Go to Computation History & Download PDFs ]                              |
|                                                                                  |
| [2] TYPED CONFIRMATION (hidden once 202 ErasureReceipt is displayed)             |
|   Type profile name "Thiru" to enable erasure:                                   |
|   [ ______________________________ ]                                             |
|   [ Request Profile Erasure ]  (Danger button; disabled until exact match or     |
|                                 in-flight or Demo mode)                          |
|                                                                                  |
| [3] 202 ACCEPTED ERASURE RECEIPT (role="status" aria-live="polite")              |
|   Status: Erasure Request Accepted (Scheduled — not yet purged)   [Copy Receipt] |
|   Profile ID: prof-123  |  Requested (UTC): 2026-12-06T14:20:00Z                 |
|   Scheduled Erase On (UTC): 2027-12-06T14:20:00Z                                 |
|   Scope to be erased:                                                            |
|     - the profile                                                                |
|     - its family members, employers, landlords, lenders and bank accounts        |
|     - every draft of every year, filed or not, with its revisions & computations |
|   DPDP Rules 2025 r.8(3) Retention Notice: <receipt.heldUntilThen>               |
|   Grievance Contact: <receipt.contact>                                           |
+----------------------------------------------------------------------------------+
```

---

## 3. State Diagrams

### 3.1 Draft Lifecycle & Optimistic Concurrency (`If-Match` / `409 Conflict`)

```mermaid
stateDiagram-v2
    [*] --> CleanLoaded : GET /drafts/{id} (cache ETag "rev-N")
    CleanLoaded --> DirtyEditing : User edits JSON (only if DRAFT or READY)
    CleanLoaded --> ReadOnlyLocked : status is ACTED_ON or ARCHIVED
    ReadOnlyLocked --> CleanLoaded : POST /status { DRAFT } (from ARCHIVED)
    DirtyEditing --> Saving : PATCH /drafts/{id} + If-Match "rev-N"
    Saving --> CleanLoaded : 200 OK (update draft & ETag "rev-(N+1)")
    Saving --> ConflictDetected : 409 Conflict (DraftConflict + ETag "rev-M")
    Saving --> DirtyEditing : 400 / 422 / 500 (show RFC 9457 error, keep user text)
    ConflictDetected --> CleanLoaded : User clicks "Reload Latest (rev-M)"
    ConflictDetected --> DirtyEditing : User clicks "Dismiss" (keeps local text)
```

### 3.2 Profile Erasure Safeguard State Machine (`Q3`)

```mermaid
stateDiagram-v2
    [*] --> Idle : Profile selected (show PDF download reminder)
    Idle --> DemoBlocked : authService.isDemo() === true (0 HTTP calls)
    Idle --> MatchReady : Typed input === selectedProfile.name
    MatchReady --> ConfirmDialogOpen : Click "Request Profile Erasure"
    ConfirmDialogOpen --> MatchReady : User cancels Danger ConfirmDialog
    ConfirmDialogOpen --> Submitting : User confirms Danger ConfirmDialog (lock button, 0 retry)
    Submitting --> ReceiptDisplayed : 202 Accepted (render ErasureReceipt + Copy Receipt + emit profileErased)
    Submitting --> MatchReady : RFC 9457 Error (inline role="alert", preserve state)
```

---

## 4. Visual Consistency: `@theme` Token & Verified Lucide Icon Audit

### 4.1 `@theme` Tokens (Zero Hard-Coded Colors)
- **Surfaces & Borders:** `bg-background`, `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`
- **Typography:** `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-white` (page header only, matching `TaxFilingComponent`)
- **Semantic Accents:** `text-accent`, `bg-accent/10`, `border-accent`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `border-warning/40`, `text-danger`, `bg-danger/10`, `border-danger/40`

### 4.2 Verified Lucide Icons (`src/app/core/icons/lucide-icons.ts`)
All icons below are already registered in `LUCIDE_ICONS` (PascalCase only — no new icon registrations required):
`FileText`, `Layers`, `GitBranch`, `Calculator`, `CheckCircle2`, `AlertTriangle`, `AlertCircle`, `Download`, `RotateCw`, `Trash2`, `Shield`, `Clock`, `Plus`, `Check`, `X`, `Info`, `Lock`, `Receipt`, `Sliders`, `Table`, `Eye`.

---

## 5. States, Demo Isolation, Accessibility & Responsiveness

- **Loading / Empty / Validation / Error States:**
  - Loading: `aria-busy="true"`, inline spinner/skeleton, buttons disabled while in-flight.
  - Empty: `ui-empty-state` for 0 Taxpayer Profiles (CTA to Tab 2), 0 Drafts (CTA to Create Draft), and 0 Computation Receipts.
  - Validation: Trimmed draft label (`1–120` chars), valid JSON object check before `PATCH`, exact profile-name match before erasure.
  - Error: `extractErrorMessage(err, fallback)` inside `role="alert"` banners; `409 Conflict` uses dedicated `DraftConflict` recovery banner.
- **Demo vs. Authenticated Isolation:**
  - Demo mode renders realistic read-only workspace/draft/computation/checklist/history fixtures with `ui-sample-data-notice` and blocks every write (`POST`/`PATCH`/PDF/erasure) client-side before `HttpClient`.
  - Authenticated users hit live `/api/v1/me/tax/*` endpoints exclusively with zero silent fallback to mock data.
- **Accessibility & Keyboard Navigation:**
  - All `<th>` have `scope="col"`; all `<input>`, `<select>`, `<textarea>` have paired `id` + `<label for>`; all non-submit `<button>` have `type="button"`.
  - Conflict/error banners use `role="alert"`; `ErasureReceipt` uses `role="status" aria-live="polite"`; `ConfirmDialogService` handles modal focus trap & Escape close.
  - Full keyboard tab order across `ui-tabs`, sub-panel buttons, form controls, and tables.
- **Responsiveness:**
  - Mobile (`< 1024px`): Single-column stacked layout (`grid-cols-1`) with `overflow-x-auto` tables and wrapped action button groups (`flex-wrap gap-2`).
  - Desktop (`>= 1024px`): 12-column workspace split (`lg:grid-cols-12`: 4-col drafts/revisions + 8-col editor), full-width computation sub-panel, and clearly separated Danger Zone card.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design for `itr-workspace` Milestone 1 (architecture, 3 wireframes, concurrency & erasure state machines, token/icon audit, a11y & responsive specs). |

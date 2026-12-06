# Phase 2 — Planning: ITR Filing Workspace (`itr-workspace`, Milestone 1)

- **Feature slug:** `itr-workspace`
- **Track:** Feature (Milestone 1 — approved under `Q1` Option A, `Q2` Option A, `Q3` Approved)
- **Route:** `/tax-filing` → 4th tab **`ITR Workspace`** (`value: 'workspace'`) inside existing `TaxFilingComponent` `ui-tabs`
- **Backend contract:** Strictly read-only against `this-is-thiru/wealthlens` (`master`), `@MeApi` `/api/v1/me/tax/*` (18 Milestone 1 endpoints)
- **Unit-test waiver:** `Q0` GRANTED — Vitest `*.spec.ts` files run via `npm run test:ci`

---

## 1. Milestone 1 Scope & Explicit Boundaries

### In Scope (18 Verified Endpoints)
1. **Workspaces & Drafts (`DraftController` — 9 endpoints):**
   - `GET /profiles/{profileId}/workspaces/{taxYear}`
   - `GET /profiles/{profileId}/workspaces/{taxYear}/drafts`
   - `POST /profiles/{profileId}/workspaces/{taxYear}/drafts`
   - `GET /drafts/{draftId}`
   - `PATCH /drafts/{draftId}` (with `If-Match: "rev-N"` + `409 Conflict` `DraftConflict` recovery)
   - `POST /drafts/{draftId}/status`
   - `POST /drafts/{draftId}/primary`
   - `GET /drafts/{draftId}/revisions`
   - `GET /drafts/{draftId}/revisions/{number}`
2. **Computation, Regime Comparison, ITR Form, Readiness & PDF Reports (`DraftComputationController` — 8 endpoints):**
   - `POST /drafts/{draftId}/compute`
   - `POST /drafts/{draftId}/compare-regimes`
   - `POST /drafts/{draftId}/itr-form`
   - `GET /drafts/{draftId}/completeness`
   - `GET /drafts/{draftId}/document-checklist`
   - `GET /profiles/{profileId}/computations`
   - `GET /computations/{receipt}`
   - `GET /computations/{receipt}/report` (`application/pdf` blob download)
3. **Profile Erasure Safeguard (`ErasureController` — 1 endpoint):**
   - `POST /profiles/{profileId}/erasure` (`202 Accepted` → `ErasureReceipt`)

### Out of Scope (Deferred to Milestone 2: `itr-workspace-imports-refs`)
- `TaxProfileReferenceController` (family members, employers, landlords, lenders, bank accounts)
- `SalaryImportController` (workbook preview/apply)
- `DocumentController` (Form-16/130/122/123/168/TRACES upload/parse/confirm)
- `GET /declarations/{taxYear}` and extra diagnostic endpoints (`first-figure`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`)
- `@AdminApi` endpoints and any backend modifications

---

## 2. Component Architecture & API Data Flow

```mermaid
flowchart TD
    TFC["TaxFilingComponent (/tax-filing, ui-tabs)"]
    TFC -->|"Tab 4: 'workspace' + shared profiles[]"| IWP["ItrWorkspacePanelComponent"]
    IWP -->|"Selected draft + revision + ETag"| ICP["ItrComputationPanelComponent"]
    IWP -->|"Selected profile + PDF jump callback"| IEP["ItrProfileErasurePanelComponent"]

    IWP --> IWS["ItrWorkspaceService (/api/v1/me/tax/*)"]
    ICP --> IWS
    IEP --> IWS
    IEP --> CDS["ConfirmDialogService (Danger)"]
    IWP --> NS["NotificationService"]
    ICP --> NS
    IEP --> NS
    TFC --> TFS["TaxFilingService (existing profiles[])"]
```

### Files to Create vs. Modify
| File | Action | Purpose |
|---|---|---|
| `src/app/features/tax-filing/models/itr-workspace.model.ts` | Create | Typed DTOs, enums, `DraftStatus` transition helpers, strict `"rev-N"` ETag helpers, `DraftConflict` type guard |
| `src/app/features/tax-filing/services/itr-workspace.service.ts` | Create | All 18 Milestone 1 HTTP calls, `If-Match` / `ETag` extraction, `409` passthrough, PDF blob download, Demo-mode read fixtures & mutation guards |
| `src/app/features/tax-filing/services/itr-workspace.service.spec.ts` | Create | Unit tests for all 18 endpoints, ETag header vs fallback, `409` payload, Demo guards, PDF blob |
| `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}` | Create | Main 4th-tab orchestrator: Profile + FY selector, drafts list, create draft, set primary, status transitions, draft inputs editor (`PATCH` + `If-Match`), `409 Conflict` recovery banner, revision history & snapshot viewer |
| `src/app/features/tax-filing/components/itr-computation-panel/itr-computation-panel.component.{ts,html,spec.ts}` | Create | Compute tax, compare regimes, ITR form selector/verdicts/cells, completeness, document checklist, computation history & PDF report download |
| `src/app/features/tax-filing/components/itr-profile-erasure-panel/itr-profile-erasure-panel.component.{ts,html,spec.ts}` | Create | Destructive profile erasure workflow with all 4 approved safeguards + `202 Accepted` `ErasureReceipt` + Copy Receipt |
| `src/app/features/tax-filing/pages/tax-filing/tax-filing.component.{ts,html,spec.ts}` | Modify | Add 4th tab `'workspace'` (`ITR Workspace`) to `ui-tabs`, pass `profiles` and handle `(profileErased)` refresh event |

### Reuse Inventory (Zero Duplication)
- **Taxpayer Profiles:** Reuses `TaxFilingComponent`'s loaded `taxProfiles` (from `TaxFilingService.getProfiles()`); never duplicates profile creation/editing forms (links to Tab 2 `Taxpayer Profiles` if user has 0 profiles).
- **UI Primitives:** `ui-tabs`, `ui-card`, `ui-button`, `ui-badge`, `ui-empty-state`, `ui-sample-data-notice`, `ConfirmDialogService` (`@shared/ui/confirm-dialog/confirm-dialog.service`), `NotificationService` (`addNotification`), `extractErrorMessage` (`@core/utils/http-error.util`), and registered PascalCase Lucide icons only (`FileText`, `Layers`, `GitBranch`, `Calculator`, `CheckCircle2`, `AlertTriangle`, `Download`, `RotateCw`, `Trash2`, `Shield`, `Clock`, `Plus`, `Check`, `X`, `Info`, `Lock`).

---

## 3. User Journeys & Screen Contract

### Screen: `/tax-filing` → Tab 4: `ITR Workspace`
- **Entry points:** Clicking **ITR Workspace** tab in `/tax-filing` `ui-tabs`.
- **Top Context Bar:** Taxpayer Profile dropdown (`profiles[]`), Financial Year selector (`2025` → FY 2025–26, `2024` → FY 2024–25, `2026` → FY 2026–27), Refresh button.
- **Section A — Workspace & Drafts (`ItrWorkspacePanelComponent`):**
  1. Lists drafts for `(profileId, taxYear)` with label, `Primary` badge, `DraftStatus` badge, and current revision (`rev-N`).
  2. **Create Draft:** Label input (required, trimmed, 1–120 chars) → `POST .../drafts` → selects new draft and caches its `ETag`.
  3. **Set Primary:** Button on non-primary drafts → `POST /drafts/{draftId}/primary` → updates `workspace.primaryDraftId`.
  4. **Status Transitions:** Only valid next transitions per `DraftStatus` state machine are enabled:
     - `DRAFT` → `READY`, `ARCHIVED`
     - `READY` → `DRAFT`, `ACTED_ON` (requires optional/explicit `regimeCode`), `ARCHIVED`
     - `ACTED_ON` → `ARCHIVED`
     - `ARCHIVED` → `DRAFT` (reopens draft)
  5. **Draft Inputs Editor (`PATCH /drafts/{draftId}`):**
     - Editable **only** when `status === 'DRAFT' || status === 'READY'`. When `ACTED_ON` or `ARCHIVED`, editor is read-only with a lock badge explaining why.
     - Displays formatted JSON editor (with client-side JSON syntax validation before submit) so users can inspect and patch any valid backend `inputs` structure without inventing undocumented fields.
     - Sends `If-Match: "rev-N"` strictly formatted as `^"rev-(\d{1,9})"$`.
  6. **Revision History:** Paginated list (`GET /drafts/{draftId}/revisions`) showing `revisionNumber`, `changedBy`, `reopened` badge, and **View Snapshot** (`GET /drafts/{draftId}/revisions/{number}`).
- **Section B — Computation, Regimes, ITR Form, Readiness & Reports (`ItrComputationPanelComponent`):**
  - Sub-tabs or stacked collapsible cards for:
    1. **Tax Computation (`POST /drafts/{id}/compute`):** Optional regime selector; displays computed tax summary, `capitalGainsIncluded`, `coarse` + `band`, and `notIncluded[]` disclosures.
    2. **Regime Comparison (`POST /drafts/{id}/compare-regimes`):** Displays `chosen`, `mode`, `priced[]` table, and `coarse`/`says` banner.
    3. **ITR Form & Schedule Cells (`POST /drafts/{id}/itr-form`):** Inputs for `regime` and `returnKind`; displays chosen `form`, `furnishing[]`, per-form `verdicts[]` (`ELIGIBLE` / `INELIGIBLE` / `EXCLUDED` / `UNDETERMINED` + `reasons` + `unanswered`), and filled `cells[]` table.
    4. **Completeness (`GET /drafts/{id}/completeness`):** Displays `topWorth` and ranked `top[]` / `others[]` items (`rule`, `direction`, `counted`, `room`, `worth`) + `notIncluded[]`.
    5. **Document Checklist (`GET /drafts/{id}/document-checklist`):** Claims grouped with per-document status badge (`HELD`, `NOT_HELD`, `NOT_ASKED`, `NOT_RECORDED`), `from`, `askFor`, `outstanding`, and `says`.
    6. **Computation History & PDF Export (`GET /profiles/{id}/computations`, `GET /computations/{receipt}`, `GET /computations/{receipt}/report`):** Paginated table of receipts with **View** and **Download PDF** (`<receipt>.pdf`).
- **Section C — Profile Erasure Danger Zone (`ItrProfileErasurePanelComponent`):**
  - Collapsible / clearly separated Danger Zone card for the currently selected Taxpayer Profile (see Section 5).

---

## 4. State, Error, Concurrency & Demo-Mode Matrices

### 4.1 Optimistic Concurrency (`If-Match` / `409 Conflict`) Matrix
| Scenario | Header Sent | Backend Response | UI Behavior |
|---|---|---|---|
| Normal save on `DRAFT` or `READY` | `If-Match: "rev-N"` (from exposed `ETag` header, else `"rev-${draft.revision}"`) | `200 OK` + `DraftView` + `ETag: "rev-(N+1)"` | Updates active draft, cached ETag, clears dirty flag, shows success toast |
| Missing/malformed ETag guard (client) | Blocked client-side if revision `< 1` or invalid | N/A (`400` if ever reached) | Inline validation alert; prompts user to reload draft |
| Concurrent edit (`409 Conflict`) | `If-Match: "rev-N"` | `409` + `ETag: "rev-M"` + `DraftConflict { message, current, conflictingPaths }` | **Never silently overwrites.** Preserves user's unsaved draft text, displays conflict banner listing `message` and `conflictingPaths[]`, offers **Reload Latest (rev M)** (adopts `conflict.current` & clears banner) and **Dismiss** |
| Read-only draft (`ACTED_ON` / `ARCHIVED`) | Save button disabled | N/A | Editor locked with informational badge; user must reopen `ARCHIVED → DRAFT` to edit |

### 4.2 HTTP Error & State Matrix
| State / Error | Behavior |
|---|---|
| Loading | Inline skeleton / spinner with `aria-busy="true"`; mutation buttons disabled while in-flight |
| Empty (0 Taxpayer Profiles) | `ui-empty-state` directing user to **Taxpayer Profiles** tab (no fabricated profile) |
| Empty (0 Drafts in FY) | Clear empty state with primary **Create First Draft** CTA |
| `400 Bad Request` / `422` | RFC 9457 `extractErrorMessage()` inline alert (`role="alert"`) + field-level hint |
| `401 Unauthorized` | Handled by existing `AuthInterceptor` refresh/redirect |
| `403 Forbidden` / `404 Not Found` | Inline `role="alert"` message (e.g., erased or inaccessible profile/draft) |
| `500` / Network error | Inline `role="alert"` with **Retry** button (never auto-retries destructive erasure) |

### 4.3 Demo-Mode vs. Authenticated-User Matrix
| Action | Demo Mode (`authService.isDemo() === true`) | Authenticated User |
|---|---|---|
| Read workspace, drafts, revisions, completeness, checklist, computation history | Static in-memory demo fixtures + `ui-sample-data-notice` banner; **0 HTTP calls** | Live `/api/v1/me/tax/*` calls; **0 silent mock fallbacks** |
| Create draft, PATCH draft, change status, set primary, compute, compare regimes, ITR form, download PDF | **Blocked client-side** before HTTP; shows clear Demo-mode info toast/banner | Live HTTP request with CSRF/JWT & `If-Match` where required |
| Profile Erasure (`POST /profiles/{id}/erasure`) | **Disabled & blocked client-side** (`0` HTTP calls); explicit Demo-mode notice | Full 4-safeguard flow → `202 Accepted` → `ErasureReceipt` |

---

## 5. Profile Erasure Safety & Receipt Lifecycle Specification (`Q3`)

1. **Pre-Erasure PDF Reminder:** Prominent warning alert inside the Danger Zone reminding the user that once erasure is requested, the profile and all computations become unreadable immediately — includes a direct **"Go to Computation History & Download PDFs"** button scrolling/switching to the Computation History section.
2. **Typed Profile-Name Confirmation:** Input `<input id="erasure-confirm-name">` requiring an exact case-sensitive match to `selectedProfile.name` before the **Request Profile Erasure** button enables.
3. **Danger `ConfirmDialogService`:** Clicking **Request Profile Erasure** opens `ConfirmDialogService.confirm({ variant: 'danger', ... })` summarizing what will be permanently erased and confirming the user has downloaded their PDF reports.
4. **Duplicate-Submission & Retry Safety:**
   - Dedicated `erasing` signal locks the button and ignores duplicate clicks while the request is in flight.
   - **Zero automatic retries** (`retry` operator is strictly forbidden on erasure).
   - If the server returns an RFC 9457 error, state is preserved and the error is shown inline (`role="alert"`).
5. **`202 Accepted` `ErasureReceipt` Lifecycle:**
   - Clearly labels the status as **Erasure Request Accepted (Scheduled)** — explicitly distinguishing acceptance (`requestedAt` UTC) from final erasure (`eraseOn` UTC).
   - Displays every field of `ErasureReceipt`: `profileId`, `requestedAt` (UTC), `eraseOn` (UTC), bulleted `erased[]` list, `heldUntilThen` (DPDP Rules 2025 r.8(3) 1-year retention notice), and `contact`.
   - Provides a **Copy Receipt** button (`navigator.clipboard.writeText(...)` with toast confirmation and fallback) and preserves the receipt in component state even after emitting `(profileErased)` so the user can copy/save it before navigating away.

---

## 6. Accessibility, Responsiveness & Verification Strategy

- **Accessibility & SonarCloud compliance:**
  - Every `<th>` has `scope="col"`; every `<input>`/`<select>`/`<textarea>` has explicit `id` + `<label for>`; every non-submit `<button>` has `type="button"`.
  - Conflict alerts, error banners, and erasure receipts use `role="alert"` or `aria-live="polite"`.
  - All RxJS subscriptions use `takeUntilDestroyed(this.destroyRef)`.
  - Zero hard-coded hex/rgb colors (strictly `@theme` tokens from `docs/design-system.md`); only registered PascalCase Lucide icons.
- **Responsiveness:** Mobile-first stacked layout (`grid-cols-1`) expanding to 2-column / 12-column desktop layouts (`lg:grid-cols-12`) with horizontal scroll wrappers (`overflow-x-auto`) on data tables.
- **Verification (Rule 11 — Docker-free local dev):**
  - Vitest unit tests (`*.spec.ts`) for `ItrWorkspaceService`, all 3 new panel components, and updated `TaxFilingComponent`.
  - Local gates: `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`.
  - Regression check: existing 3 tabs of `/tax-filing` (`Capital Gains & Tax Summary`, `Taxpayer Profiles`, `Held Assets by Term`) and all existing 72 test files (333 tests) remain green.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan for `itr-workspace` Milestone 1 (approved `Q1` Option A, `Q2` Option A, `Q3` 4-safeguard erasure). |

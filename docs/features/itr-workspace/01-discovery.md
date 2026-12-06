# Phase 1 — Discovery: ITR Filing Workspace (`itr-workspace`)

- **Feature slug:** `itr-workspace`
- **Track:** Feature
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch), package `com.thiru.wealthlens.taxplanning.*`
- **Base API zone:** `@MeApi` (`/api/v1/me/tax/*`, authenticated user session via `JwtAuthFilter` + `X-XSRF-TOKEN` on mutations)
- **Out of scope:** `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`), backend modifications, and already-delivered core `/api/v1/me/tax/profiles`, `capital-gains`, and `held-assets` endpoints (delivered in PR #42 `tax-filing-alignment`).

---

## 1. Plain-Language Feature Overview

The **ITR Filing Workspace** lets an authenticated Indian taxpayer prepare, iterate on, compare, and export their Income Tax Return (ITR) for a given financial year (`taxYear`, e.g. `2025` for FY 2025–26) using a linked **Taxpayer Profile** (already managed in `/tax-filing` → Taxpayer Profiles).

### What a user can do
1. **Manage a Filing Workspace & Multi-Revision Drafts (`DraftController`):**
   - Open a workspace for a `(profileId, taxYear)` pair and view or create named drafts (e.g., `"Original FY 2025-26"`, `"With 80D & HRA"`).
   - Edit structured draft inputs (`PATCH /drafts/{draftId}`) with optimistic concurrency (`If-Match: "rev-N"`), preventing accidental overwrites across tabs or sessions.
   - Transition a draft through its lifecycle (`DRAFT` ↔ `READY` → `ACTED_ON` → `ARCHIVED`, or `ARCHIVED` → `DRAFT`), mark a draft as the workspace's **Primary** draft, and inspect the immutable revision history (`GET /drafts/{draftId}/revisions` and snapshot replay).
2. **Compute Tax, Compare Regimes, Select ITR Form & Review Readiness (`DraftComputationController`):**
   - Run an authoritative server-side tax computation (`POST /drafts/{draftId}/compute`) returning total tax, trace, whether portfolio capital gains were included, coarseness/band, and explicit `notIncluded` disclosures.
   - Compare all available tax regimes (`POST /drafts/{draftId}/compare-regimes`) and elections (`POST /drafts/{draftId}/compare-elections`).
   - Determine the eligible ITR form (`POST /drafts/{draftId}/itr-form` → `SAHAJ (ITR-1)`, `ITR-2`, etc.) with per-form legal verdicts and pre-filled schedule cells.
   - Inspect **Completeness** (`GET /drafts/{draftId}/completeness` — missing deductions ranked in rupees) and **Document Checklist** (`GET /drafts/{draftId}/document-checklist` — evidence held vs. missing).
   - Browse persisted **Computation History** (`GET /profiles/{profileId}/computations`), re-open any receipt (`GET /computations/{receipt}`), and download the official **PDF Computation Report** (`GET /computations/{receipt}/report`).
   - *(Advanced diagnostics also available on the same controller: `first-figure`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`.)*
3. **Manage Taxpayer Profile Reference Entities (`TaxProfileReferenceController`):**
   - CRUD reference records attached to a Taxpayer Profile: **Family Members**, **Employers**, **Landlords**, **Lenders**, and **Bank Accounts** (15 endpoints: `GET`/`POST`/`PUT /{id}` × 5).
4. **Import Salary Workbooks & Parse Tax Documents (`SalaryImportController`, `DocumentController`):**
   - Upload a salary workbook for dry-run preview (`POST /drafts/{draftId}/salary-import`) and apply selected mappings with `If-Match: "rev-N"` (`POST /drafts/{draftId}/salary-import/apply`).
   - Upload Form 16, Form 130, Form 122, Form 123, Form 168 (PDFs) or `TRACES_STATEMENT` (plain UTF-8 `^`-delimited text), inspect parsed fields (`GET /documents/{documentId}/parse`), and confirm extracted values (`POST /documents/{documentId}/confirm`).
5. **Request Destructive Tax Profile Erasure (`ErasureController`):**
   - Exercise DPDP Rules 2025 r.8(3) / r.9 right to erase a Taxpayer Profile (`POST /profiles/{profileId}/erasure` → `202 Accepted`), immediately blocking future reads of that profile and its drafts/computations, and returning a dated `ErasureReceipt` (UTC timestamps, scope of erasure, 1-year statutory retention notice, and grievance contact).
   - **Critical user safeguard:** Backend Javadoc explicitly warns that once erasure is requested, computations can no longer be read — users must be prompted to download PDF computation reports (`GET /computations/{receipt}/report`) **before** confirming erasure.

### Who can use it
- **Authenticated users (`@MeApi`):** Full access scoped strictly to their own Taxpayer Profiles. Zero silent fallback to mock/demo data.
- **Demo users:** Read-only demo preview with static sample workspace/draft/computation data; **all mutations** (create draft, patch draft, change status, set primary, compute/persist, upload/import, and profile erasure) are blocked client-side before any HTTP call with a clear Demo-mode banner/toast.

---

## 2. Complete Endpoint Inventory (6 Controllers, 51 Endpoints)

All paths below are relative to **`/api/v1/me/tax`**. All require an authenticated session (`@MeApi`).

### 2.1 `DraftController` (10 endpoints)
| Method | Path | Purpose | Headers / Query | Response |
|---|---|---|---|---|
| `GET` | `/profiles/{profileId}/workspaces/{taxYear}` | Get or initialize workspace for profile + FY | — | `200` `WorkspaceResponse` |
| `GET` | `/profiles/{profileId}/workspaces/{taxYear}/drafts` | List drafts in workspace | — | `200` `DraftView[]` |
| `POST` | `/profiles/{profileId}/workspaces/{taxYear}/drafts` | Create a new draft | — | `201` `DraftView` + `ETag: "rev-N"` |
| `GET` | `/declarations/{taxYear}` | List declaration questions for FY | — | `200` `DeclarationQuestion[]` |
| `GET` | `/drafts/{draftId}` | Read a draft + current revision | — | `200` `DraftView` + `ETag: "rev-N"` |
| `PATCH` | `/drafts/{draftId}` | Merge/patch draft `inputs` | **Required:** `If-Match: "rev-N"` | `200` `DraftView` + new `ETag`, or `409` `DraftConflict` + current `ETag` |
| `POST` | `/drafts/{draftId}/status` | Transition draft status (and optional regime election) | — | `200` `DraftView` + `ETag` |
| `POST` | `/drafts/{draftId}/primary` | Set draft as primary for its workspace | — | `200` `WorkspaceResponse` |
| `GET` | `/drafts/{draftId}/revisions` | Paginated revision log | `page`, `size`, `sort` | `200` `PagedModel<RevisionResponse>` |
| `GET` | `/drafts/{draftId}/revisions/{number}` | Replay `inputs` JSON snapshot at revision `number` | — | `200` `JsonNode` |

### 2.2 `DraftComputationController` (20 endpoints)
| Method | Path | Purpose | Request / Query | Response |
|---|---|---|---|---|
| `POST` | `/drafts/{draftId}/compute` | Compute tax for draft (persists receipt) | `DraftComputeRequest { regime }` | `200` `DraftComputationView` |
| `POST` | `/profiles/{profileId}/workspaces/{taxYear}/first-figure` | Quick coarse first-figure estimate | `DraftFirstFigureRequest` | `200` `DraftFirstFigure` |
| `POST` | `/drafts/{draftId}/compare-regimes` | Price every regime on draft | — | `200` `DraftRegimeComparison` |
| `POST` | `/drafts/{draftId}/compare-elections` | Compare regime election combinations | — | `200` `DraftElectionComparison` |
| `POST` | `/drafts/{draftId}/itr-form` | Determine eligible ITR form, verdicts & schedule cells | `ItrFormRequest { regime, returnKind }` | `200` `ItrFormChoice` |
| `POST` | `/drafts/{draftId}/optimise` | Run tax optimisation suggestions | `DraftOptimisationRequest` | `200` `DraftOptimisation` |
| `GET` | `/drafts/{draftId}/completeness` | Missing tax-saving items ranked in rupees | — | `200` `DraftCompleteness` |
| `GET` | `/drafts/{draftId}/document-checklist` | Evidence required per claim (`HELD` / `NOT_HELD` / `NOT_ASKED` / `NOT_RECORDED`) | — | `200` `DraftDocumentChecklist` |
| `GET` | `/drafts/{draftId}/forecast` | Full-year tax forecast | — | `200` forecast view |
| `GET` | `/drafts/{draftId}/employer-estimate` | Employer TDS estimate | — | `200` estimate view |
| `GET` | `/drafts/{draftId}/tds-projection` | Monthly TDS projection | — | `200` projection view |
| `GET` | `/drafts/{draftId}/reconciliation` | AIS / 26AS / draft reconciliation | — | `200` reconciliation view |
| `GET` | `/drafts/{draftId}/department-figures` | Department-reported figures view | — | `200` figures view |
| `GET` | `/drafts/{draftId}/calendar` | Advance tax & filing compliance calendar | — | `200` calendar view |
| `GET` | `/drafts/{draftId}/onboarding` | Onboarding question progress | — | `200` onboarding view |
| `GET` | `/drafts/{draftId}/claims` | Active deduction/exemption claims | — | `200` claims view |
| `GET` | `/drafts/{draftId}/claim-integrity` | Claim consistency & integrity checks | — | `200` integrity view |
| `GET` | `/profiles/{profileId}/computations` | Paginated computation receipt history | `page`, `size`, `sort` | `200` `PagedModel<ComputationListing>` |
| `GET` | `/computations/{receipt}` | Retrieve a stored computation by receipt ID | — | `200` `DraftComputationView` |
| `GET` | `/computations/{receipt}/report` | Download official PDF computation report | — | `200` `application/pdf` (`<receipt>.pdf`) |

### 2.3 `TaxProfileReferenceController` (15 endpoints)
Base: `/api/v1/me/tax/profiles/{profileId}`
| Resource | Endpoints | Notes |
|---|---|---|
| Family Members | `GET /family-members`, `POST /family-members`, `PUT /family-members/{id}` | Dependents / senior parents for 80D/80DD/80DDB |
| Employers | `GET /employers`, `POST /employers`, `PUT /employers/{id}` | TAN, name, employer category |
| Landlords | `GET /landlords`, `POST /landlords`, `PUT /landlords/{id}` | Name, PAN, address for HRA |
| Lenders | `GET /lenders`, `POST /lenders`, `PUT /lenders/{id}` | Home/education loan lender details |
| Bank Accounts | `GET /bank-accounts`, `POST /bank-accounts`, `PUT /bank-accounts/{id}` | IFSC, masked account number, refund flag |

### 2.4 `SalaryImportController` (2 endpoints)
Base: `/api/v1/me/tax/drafts/{draftId}/salary-import`
| Method | Path | Purpose | Request | Response |
|---|---|---|---|---|
| `POST` | `` | Dry-run preview of salary workbook | `multipart/form-data` (`file`) | `200` `SalaryImportPreview` |
| `POST` | `/apply` | Apply workbook mappings to draft | `multipart/form-data` (`file`, `decisions: SalaryImportDecisions`) + **`If-Match: "rev-N"`** | `200` `DraftView` + `ETag`, or `409` `DraftConflict` |

### 2.5 `DocumentController` (3 endpoints)
Base: `/api/v1/me/tax/documents`
| Method | Path | Purpose | Request | Response |
|---|---|---|---|---|
| `POST` | `` | Upload tax document | `multipart/form-data` (`file`, `profileId`, `taxYear`, `documentType: DocumentType`) | `201` `DocumentView` |
| `GET` | `/{documentId}/parse` | Inspect parsed fields & confidence | — | `200` `ParseView` |
| `POST` | `/{documentId}/confirm` | Confirm or edit parsed values | `ConfirmationRequest` | `200` `ParseView` |

Verified `DocumentType` enum: `FORM_16 | FORM_130 | FORM_122 | FORM_123 | FORM_168 | TRACES_STATEMENT` (`TRACES_STATEMENT` is plain UTF-8 `^`-delimited text; all others are PDFs).

### 2.6 `ErasureController` (1 endpoint)
| Method | Path | Purpose | Request | Response |
|---|---|---|---|---|
| `POST` | `/profiles/{profileId}/erasure` | Initiate irreversible DPDP profile erasure | Empty body | **`202 Accepted`** `ErasureReceipt` |

---

## 3. Core DTOs, Enums & Optimistic Concurrency Contract

### 3.1 `If-Match` ETag & `409 Conflict` Contract (Verified)
- **Header format:** `If-Match: "rev-<N>"` where `<N>` matches `^"rev-(\d{1,9})"$` (double quotes are mandatory).
- **Source of revision:** Every `GET /drafts/{draftId}`, `POST .../drafts`, `PATCH /drafts/{draftId}`, `POST /drafts/{draftId}/status`, and `POST .../salary-import/apply` returns both `DraftView.revision` (`number`) and response header `ETag: "rev-<N>"`.
- **Missing or malformed `If-Match`:** Returns `400 Bad Request` (RFC 9457 `ProblemDetail`).
- **Stale revision (`409 Conflict`):** Returns `409 Conflict`, updated `ETag: "rev-<latest>"`, and JSON body `DraftConflict`:
  ```json
  {
    "message": "Draft was modified at revision 4",
    "current": { "id": "...", "revision": 4, "status": "DRAFT", "inputs": { ... } },
    "conflictingPaths": ["/salary/basic"]
  }
  ```
- **Frontend requirement:** Must never silently overwrite on `409`. Display `message` + `conflictingPaths`, offer **Reload Latest (rev N)** (adopting `conflict.current`), and preserve the user's unsaved values until they choose to discard or re-apply.

### 3.2 Key Verified DTOs (Milestone 1 Core)
- **`WorkspaceResponse`:** `{ id: string, profileId: string, taxYearStart: number, primaryDraftId: string | null }`
- **`DraftView`:** `{ id: string, workspaceId: string, label: string, status: DraftStatus, revision: number, regimeElection: string | null, inputs: Record<string, unknown>, staleness?: DraftStaleness | null }`
- **`NewDraftRequest`:** `{ label: string }`
- **`DraftStatusRequest`:** `{ status: DraftStatus, regimeCode?: string | null }`
- **`RevisionResponse`:** `{ revisionNumber: number, changedBy: string, reopened: boolean, importedFrom?: WorkbookImport | null }`
- **`DraftComputeRequest`:** `{ regime?: string | null }`
- **`DraftComputationView`:** `{ tax: ComputedTax, draftId: string, revision: number, capitalGainsIncluded: boolean, coarse?: boolean | null, band?: { low: Money, high: Money } | null, notIncluded: string[] }`
- **`DraftRegimeComparison`:** `{ chosen: string, mode: string, priced: RegimePriced[], coarse: boolean, says?: string | null }`
- **`ItrFormRequest`:** `{ regime?: string | null, returnKind?: string | null }`
- **`ItrFormChoice`:** `{ taxYear: string, regime: string, returnKind: string, form?: string | null, furnishing: string[], verdicts: Verdict[], message?: string | null, cells: Cell[] }`
  - `Verdict`: `{ form, displayName, standing: 'ELIGIBLE' | 'INELIGIBLE' | 'EXCLUDED' | 'UNDETERMINED', reasons: string[], excludedBy?: string | null, unanswered: string[] }`
  - `Cell`: `{ schedule, path, cell, label, amount?: Money | null, unavailableBecause?: string | null }`
- **`DraftCompleteness`:** `{ asOf: string, regime: string, revision: number, top: Item[], others: Item[], topWorth: Money, notIncluded: string[] }`
  - `Item`: `{ rule, direction: 'REDUCES' | 'RAISES', counted: Money, room: Money, rentNeeded?: Money | null, location?: string | null, worth: Money }`
- **`DraftDocumentChecklist`:** `{ asOf: string, regime: string, revision: number, claims: Claim[], notIncluded: string[] }`
  - `Document.state`: `'HELD' | 'NOT_HELD' | 'NOT_ASKED' | 'NOT_RECORDED'`
- **`ComputationListing`:** `{ receipt: string, taxYear: string, draftLabel: string, revision: number, regime: string, computedAt?: string | null }`
- **`ErasureReceipt`:** `{ profileId: string, requestedAt: string, eraseOn: string, erased: string[], heldUntilThen: string, contact: string }` (UTC timestamps)

### 3.3 Error Shapes
- Standard errors use RFC 9457 `ProblemDetail` (`status`, `title`, `detail`, optional `errors` field map), handled via existing `getErrorMessage()` / `HttpErrorResponse` helpers.
- `409 Conflict` on `PATCH /drafts/{draftId}` and `POST .../salary-import/apply` returns `DraftConflict` (custom body with `current` and `conflictingPaths`).
- `401` triggers token refresh via existing `AuthInterceptor`; `403` / `404` / `422` / `500` surface inline error alerts with retry where safe.

---

## 4. Data Relationships & `DraftStatus` State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT : POST /drafts (rev-1)
    DRAFT --> READY : POST /status { READY }
    DRAFT --> ARCHIVED : POST /status { ARCHIVED }
    READY --> DRAFT : POST /status { DRAFT }
    READY --> ACTED_ON : POST /status { ACTED_ON, regimeCode }
    READY --> ARCHIVED : POST /status { ARCHIVED }
    ACTED_ON --> ARCHIVED : POST /status { ARCHIVED }
    ARCHIVED --> DRAFT : POST /status { DRAFT } (reopened = true)
```

- **Editability rule:** `PATCH /drafts/{draftId}` is permitted **only** when `status` is `DRAFT` or `READY`. `ACTED_ON` and `ARCHIVED` drafts are read-only in the UI (patch controls disabled with clear badge).
- **Hierarchy:** `TaxpayerProfile (1)` → `Workspace (1 per taxYear)` → `FilingDraft (N, 1 optional primaryDraftId)` → `DraftRevision (N)` & `ComputationReceipt (N)`.

---

## 5. Existing Frontend Assets to Reuse

- **`TaxFilingService`** (`src/app/features/tax-filing/services/tax-filing.service.ts`): Already provides `getProfiles()` with Demo-mode isolation; `TaxProfilesPanelComponent` already lets users create/edit Taxpayer Profiles.
- **`TaxFilingComponent`** (`src/app/features/tax-filing/tax-filing.component.ts`): Uses `ui-tabs` with 3 tabs today (`Capital Gains & Tax Summary`, `Taxpayer Profiles`, `Held Assets by Term`).
- **`ConfirmDialogService`:** Already used for Danger confirmations (e.g., `AccountErasurePanelComponent`, `AccountHoldersPanelComponent`).
- **`AccountErasurePanelComponent`** (`src/app/features/settings/components/account-erasure-panel/`): Proven UX reference for typed confirmation + `202 Accepted` receipt + **Copy Receipt** action.
- **`NotificationService`:** `addNotification(title, message, 'success' | 'error' | 'info')`.
- **Design System (`docs/design-system.md`) & Lucide Icons (`src/app/core/icons/lucide-icons.ts`):** Reuse existing `@theme` tokens, `ui-tabs`, `ui-badge`, `ui-button`, `ui-card`, and registered PascalCase Lucide icons only.

---

## 6. Gaps, Risks & Incremental Scoping Recommendations

### Backend Gaps
- **None.** All 6 controllers, DTOs, `If-Match` ETag handling, `409 Conflict` payloads, PDF report streaming, and `202 Accepted` `ErasureReceipt` are complete and verified on backend `master`.

### Key Risks & Proposed Mitigation
1. **Scope size (51 endpoints across 6 controllers):** Implementing all 51 endpoints, 5 reference CRUD forms, multipart workbook/document upload & parse review UIs, and 11 diagnostic panels in one PR would create an oversized, hard-to-review PR with high regression risk.
   - **Recommendation (`Q1` — Option A):** Split cleanly into two milestones:
     - **Milestone 1 (`itr-workspace` — this feature):**
       1. Workspace & Draft Management (`GET workspace`, `GET/POST drafts`, `GET draft`, `PATCH draft` with `If-Match: "rev-N"` + `409 Conflict` recovery, `POST status`, `POST primary`, `GET revisions` + snapshot view).
       2. Compute, Regime Comparison, ITR Form & Readiness (`POST compute`, `POST compare-regimes`, `POST itr-form`, `GET completeness`, `GET document-checklist`).
       3. Computation History & PDF Report Download (`GET /profiles/{profileId}/computations`, `GET /computations/{receipt}`, `GET /computations/{receipt}/report` blob download).
       4. Profile Erasure Safeguard (`POST /profiles/{profileId}/erasure` → `202 Accepted` + pre-erasure PDF download reminder + `ErasureReceipt` display & Copy Receipt).
     - **Milestone 2 (`itr-workspace-imports-refs` — follow-up feature):**
       - `TaxProfileReferenceController` (5 CRUD panels: family members, employers, landlords, lenders, bank accounts)
       - `SalaryImportController` (multipart workbook preview + `If-Match` apply)
       - `DocumentController` (Form 16 / 130 / 122 / 123 / 168 / TRACES upload, parse & confirm)
       - Remaining diagnostic views (`first-figure`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`).
2. **Optimistic locking & CORS `ETag` visibility:** In browsers, `HttpResponse.headers.get('ETag')` requires `Access-Control-Expose-Headers: ETag`; even if stripped by a proxy, `DraftView.revision` always provides the exact integer `N` to construct `"rev-${draft.revision}"`. Our service will prefer the response `ETag` header when present and fall back deterministically to `"rev-${draft.revision}"`.
3. **Destructive Profile Erasure:** Must mirror `AccountErasurePanelComponent` — pre-erasure reminder to download PDF reports, typed profile-name confirmation, Danger `ConfirmDialogService`, and persistent `ErasureReceipt` view with **Copy Receipt** button.

### Open Questions for Thiru
- **`Q1` — Milestone Scope:** Approve **Option A (Recommended)** (Milestone 1: Workspaces/Drafts + `If-Match`/`409`, Compute/Regime Comparison/ITR Form/Completeness/Document Checklist, Computation History + PDF Report, and Profile Erasure safeguard; deferring Reference CRUD, Salary Import, Document Upload/Parse, and extra diagnostics to Milestone 2 `itr-workspace-imports-refs`), OR **Option B** (attempt all 51 endpoints in one PR)?
- **`Q2` — Navigation Placement:** Approve **Option A (Recommended)** (add a 4th tab **`ITR Workspace`** inside `/tax-filing` `ui-tabs`, sharing the existing profile context and lazy route), OR **Option B** (separate lazy route `/itr-workspace` linked from `/tax-filing` and sidebar)?
- **`Q3` — Profile Erasure Confirmation UX:** Confirm requiring a pre-erasure PDF export prompt + typed profile-name confirmation + Danger `ConfirmDialogService` + `202 Accepted` `ErasureReceipt` panel with Copy Receipt button (**Recommended**)?

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery covering all 6 backend `taxplanning` ITR Workspace controllers, DTOs, `If-Match` ETag / `409 Conflict` contract, `DraftStatus` state machine, `ErasureReceipt` safeguards, and Milestone 1/2 scoping options. |

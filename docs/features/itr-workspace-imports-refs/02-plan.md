# Phase 2 — Planning: ITR Workspace Milestone 2 (`itr-workspace-imports-refs`)

- **Feature slug:** `itr-workspace-imports-refs`
- **Track:** Feature (Milestone 2 — approved under `Q0` GRANTED, `Q1` post-merge `origin/development`, `Q2` Option A, `Q3` Option A)
- **Route & Placement:** `/tax-filing` → Tab 4 **`ITR Workspace`** (`ItrWorkspacePanelComponent`) organized into **4 section sub-tabs**:
  1. `Drafts & Compute` (Milestone 1)
  2. `Profile References` (`TaxProfileReferenceController` — 15 endpoints)
  3. `Salary Import` (`SalaryImportController` — 2 endpoints)
  4. `Documents` (`DocumentController` — 3 endpoints)
- **Backend contract:** Strictly read-only against `this-is-thiru/wealthlens` (`master`), `@MeApi` `/api/v1/me/tax/*` (**20 approved Milestone 2 endpoints**).

---

## 1. Milestone 2 Scope & Explicit Boundaries

### In Scope (20 Verified Endpoints)
1. **`TaxProfileReferenceController` (15 endpoints — `/profiles/{profileId}`):**
   - `GET` / `POST` / `PUT /{id}` for `/family-members`, `/employers`, `/landlords`, `/lenders`, `/bank-accounts` (Create & Edit only — no `DELETE` exists on backend).
2. **`SalaryImportController` (2 endpoints — `/drafts/{draftId}/salary-import`):**
   - `POST` (`multipart/form-data`, `file`) → `SalaryImportPreview`
   - `POST /apply` (`multipart/form-data`, `If-Match: "rev-N"`, `file` + `application/json` `decisions`) → `DraftView` + `ETag` or `409 Conflict` `DraftConflict`
3. **`DocumentController` (3 endpoints — `/documents`):**
   - `POST` (`multipart/form-data`, `file`, `profileId`, `taxYear`, `documentType`) → `DocumentView`
   - `GET /{documentId}/parse` → `ParseView`
   - `POST /{documentId}/confirm` (`ConfirmationRequest`) → `ParseView`

### Out of Scope
- 13 declaration & diagnostic endpoints (`declarations`, `first-figure`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`) — deferred to **Milestone 3 (`itr-workspace-diagnostics`)**.
- `@AdminApi` (`SUPER_USER`) controllers and any backend modifications.

---

## 2. Component Architecture & API Data Flow

```mermaid
flowchart TD
    IWP["ItrWorkspacePanelComponent (Tab 4 — 4 Section Sub-Tabs)"]
    IWP -->|"Sub-tab 1: Drafts & Compute"| M1["Milestone 1: Drafts + ItrComputationPanel + ItrProfileErasurePanel"]
    IWP -->|"Sub-tab 2: Profile References (profileId)"| REF["ItrProfileReferencesPanelComponent"]
    IWP -->|"Sub-tab 3: Salary Import (draft, etag, onDraftUpdated)"| SAL["ItrSalaryImportPanelComponent"]
    IWP -->|"Sub-tab 4: Documents (profileId, taxYear)"| DOC["ItrDocumentsPanelComponent"]

    REF --> M2S["ItrWorkspaceM2Service (/api/v1/me/tax/*)"]
    SAL --> M2S
    DOC --> M2S
    M2S --> AS["AuthService (isDemo)"]
    REF --> NS["NotificationService"]
    SAL --> NS
    DOC --> NS
```

### Files to Create vs. Modify
| File | Action | Purpose |
|---|---|---|
| `src/app/features/tax-filing/models/itr-workspace-m2.model.ts` | Create | Typed Milestone 2 DTOs, enums (`FamilyRelationship`, `EmployerType`, `LenderKind`, `AccountKind`, `DocumentType`, `ParseState`, `PanCheck`), and `BANK_MASKED_NUMBER_PATTERN` (`^[Xx*]{4,}[0-9]{0,4}$`) |
| `src/app/features/tax-filing/services/itr-workspace-m2.service.ts` | Create | All 20 Milestone 2 endpoints, multipart `FormData` builders (`decisions` as JSON `Blob`), `If-Match: "rev-N"` validation, `ETag` extraction with `DraftView.revision` fallback, Demo read fixtures & strict Demo write/upload guards |
| `src/app/features/tax-filing/services/itr-workspace-m2.service.spec.ts` | Create | Unit tests covering all 20 endpoints, multipart payloads, `If-Match`/`409`, Demo mutation/upload blocking |
| `src/app/features/tax-filing/components/itr-profile-references-panel/itr-profile-references-panel.component.{ts,html,spec.ts}` | Create | 5-entity reference CRUD panel (Family Members, Employers, Landlords, Lenders, Bank Accounts) |
| `src/app/features/tax-filing/components/itr-salary-import-panel/itr-salary-import-panel.component.{ts,html,spec.ts}` | Create | Salary workbook upload preview, returned-row mapping/exclusion, employment JSON, `If-Match: "rev-N"` apply, non-destructive `409 Conflict` recovery |
| `src/app/features/tax-filing/components/itr-documents-panel/itr-documents-panel.component.{ts,html,spec.ts}` | Create | Tax document upload (`PDF` vs `TRACES_STATEMENT` `.txt`), session list + `documentId` lookup (`BE-DOC-01`), parse viewer (`WAITING`/`READ`, `employeePan` badge), Accept/Correct/Reject confirmation |
| `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}` | Modify | Add 4 section sub-tabs (`Drafts & Compute` \| `Profile References` \| `Salary Import` \| `Documents`) and handle `(draftApplied)` to sync updated draft/ETag/revisions |

---

## 3. Multipart, Concurrency, Validation & Error Matrices

### 3.1 Multipart Upload & Validation Matrix
| Workflow | Accepted File Types | Multipart Parts / Headers | Client Validation Before HTTP |
|---|---|---|---|
| **Salary Import Preview** (`POST /drafts/{id}/salary-import`) | `.xlsx`, `.xls`, `.csv` (max 10 MB) | `file` | Non-empty file, allowed extension, size `<= 10 MB`; draft selected; not Demo |
| **Salary Import Apply** (`POST /drafts/{id}/salary-import/apply`) | Same file from Preview | Header `If-Match: "rev-N"`, part `file`, part `decisions` (`Blob` `application/json`) | Editable draft (`DRAFT` \| `READY`), valid `"rev-N"`, valid `employment` JSON object, every returned row mapped or left out |
| **Document Upload** (`POST /documents`) | `TRACES_STATEMENT` → `.txt` (UTF-8); `FORM_16`/`130`/`122`/`123`/`168` → `.pdf` (unencrypted, max 15 MB) | `file`, `profileId`, `taxYear`, `documentType` | Extension matches selected `documentType` (`isPlainText()` check), size `<= 15 MB`, not Demo |

### 3.2 `If-Match` & `409 Conflict` Matrix (Salary Import Apply)
| Scenario | UI Behavior |
|---|---|
| `200 OK` + `DraftView` + `ETag` | Emits `(draftApplied)` to `ItrWorkspacePanelComponent` to update active draft, cached ETag, and Revision History; clears preview state with success toast |
| `409 Conflict` + `DraftConflict` | Preserves user's preview, mappings, leftOut, and employment JSON; displays `role="alert"` conflict banner (`message` + `conflictingPaths[]`) with **Reload Latest (rev M)** button that syncs parent draft ETag so the user can re-apply safely |
| `ACTED_ON` / `ARCHIVED` draft | **Apply** button disabled with lock badge explaining draft is read-only |

### 3.3 Reference Entity Validation Matrix
| Entity | Required Fields | Format / Special Validation |
|---|---|---|
| Family Member | `name`, `relationship`, `dateOfBirth` | Optional `pan` uppercase 10-char PAN regex; `dateOfDeath >= dateOfBirth` if both set |
| Employer | `name`, `tan`, `type` | `tan` trimmed non-blank; optional `pan` uppercase PAN regex |
| Landlord | `name` | Optional `pan` uppercase PAN regex |
| Lender | `name`, `kind` | Optional `pan` uppercase PAN regex |
| Bank Account | `bankName`, `kind` | Optional `maskedNumber` **must match `^[Xx*]{4,}[0-9]{0,4}$`** (e.g. `XXXX1234` — rejects unmasked account numbers client-side with clear helper text) |

### 3.4 Demo-Mode vs. Authenticated-User Matrix
| Action | Demo Mode (`isDemo() === true`) | Authenticated User |
|---|---|---|
| Read 5 reference lists (`GET`) | Static in-memory demo fixtures; **0 HTTP calls** | Live `/api/v1/me/tax/profiles/{id}/*`; **0 silent fallbacks** |
| Create/Edit reference entities (`POST`/`PUT`) | **Blocked client-side** (`0` HTTP calls) | Live HTTP with RFC 9457 error handling |
| Salary Import Preview & Apply | **Blocked client-side** (`0` HTTP calls) | Live multipart HTTP with `If-Match: "rev-N"` |
| Document Upload, Parse & Confirm | Upload & Confirm **blocked client-side** (`0` HTTP calls); demo preview shows read-only notice | Live multipart upload, `GET /parse` polling/refresh, `POST /confirm` |

---

## 4. Accessibility, Responsiveness & Verification Strategy

- **Accessibility & SonarCloud:** `scope="col"` on all `<th>`, explicit `id` + `<label for>` on all form controls, `type="button"` on non-submit buttons, `role="alert"` on errors/conflicts, `role="tablist"` / `role="tab"` with `aria-selected` on sub-tabs, `takeUntilDestroyed` on all subscriptions, zero hard-coded colors (`@theme` tokens only), registered PascalCase Lucide icons only (`Users`, `Briefcase`, `Home`, `Landmark`, `CreditCard`, `Upload`, `FileSpreadsheet`, `FileText`, `CheckCircle2`, `AlertTriangle`, `RotateCw`, `Plus`, `Edit`, `Check`, `X`, `Lock`, `Search`, `Info`).
- **Base Branch Gate (`Q1`):** Do **not** create `feature/itr-workspace-imports-refs` until the Milestone 1 `itr-workspace` PR is merged into `origin/development`.
- **Docker-Free Verification (Rule 11):** Vitest unit tests (`*.spec.ts`, `Q0` waiver) + `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan for `itr-workspace-imports-refs` (20 approved Milestone 2 endpoints, 4 section sub-tabs inside Tab 4, multipart/`If-Match`/Demo matrices). |

# Phase 1 — Discovery: ITR Workspace Milestone 2 (`itr-workspace-imports-refs`)

- **Feature slug:** `itr-workspace-imports-refs`
- **Track:** Feature (Milestone 2 of ITR Filing Workspace)
- **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch), package `com.thiru.wealthlens.taxplanning.*`
- **Base API zone:** `@MeApi` (`/api/v1/me/tax/*`, authenticated session via `JwtAuthFilter` + `X-XSRF-TOKEN` on mutations)
- **Out of scope:** `@AdminApi` (`SUPER_USER`) controllers (`TaxJobController`, `GazetteWatchController`), backend modifications, and Milestone 1 endpoints already delivered in `itr-workspace`.

---

## 1. Plain-Language Feature Overview

Milestone 2 extends the **ITR Workspace** (Tab 4 of `/tax-filing`) with the remaining user-facing workflows that feed structured data into a taxpayer's ITR drafts:

1. **Taxpayer Profile Reference Entities (`TaxProfileReferenceController` — 15 endpoints):**
   - Manage the reusable people, institutions, and accounts linked to a Taxpayer Profile:
     - **Family Members** (spouse, child, parent, sibling, dependant — used for 80D/80DD/LTC rules; PAN masked on read).
     - **Employers** (name, TAN required & masked on read, optional PAN, `GOVT`/`PSU`/`PRIVATE`, address).
     - **Landlords** (name, address, optional PAN masked on read, relationship to taxpayer — used for HRA).
     - **Lenders** (name, address, optional PAN masked on read, `BANK`/`HOUSING_FINANCE_COMPANY`/`EMPLOYER`/`OTHER` — used for housing loan deductions).
     - **Bank Accounts** (bank name, IFSC, masked account number matching `XXXX1234`, `SAVINGS`/`TIME_DEPOSIT`/`CURRENT`/`POST_OFFICE`, refund nomination flag).
2. **Salary Workbook Import (`SalaryImportController` — 2 endpoints):**
   - Upload a salary workbook for dry-run **Preview** (`POST /drafts/{draftId}/salary-import`): shows automatically matched pay lines (`matched[]`, `matchedTotal`), unmapped/ambiguous rows (`returned[]` with `why`), and the year's available `PayLineComponent` catalog (`components[]`). Nothing is saved during preview.
   - Map or exclude returned rows, provide employment metadata (`employment`), and **Apply** (`POST /drafts/{draftId}/salary-import/apply`) with strict **`If-Match: "rev-N"`** optimistic concurrency — returning the updated `DraftView` + new `ETag`, or `409 Conflict` (`DraftConflict`) if stale.
3. **Tax Document Upload, Parse & Confirmation (`DocumentController` — 3 endpoints):**
   - Upload a tax certificate (`POST /documents` multipart): `FORM_16`, `FORM_130`, `FORM_122`, `FORM_123`, `FORM_168` (unencrypted PDFs) or `TRACES_STATEMENT` (plain UTF-8 `^`-delimited text). Returns `DocumentView` including `newlyStored` (deduplicated by byte hash under the profile).
   - Inspect parsed fields (`GET /documents/{documentId}/parse`): shows `state` (`WAITING` vs `READ`), `employeePan` check (`MATCHES` / `DIFFERS` / `NOT_READ` — never exposes raw PAN), `confirmed` flag, and per-field extracted text, value, confidence, page, `unmappedText`, and `notes`.
   - Submit user review (`POST /documents/{documentId}/confirm`): `ConfirmationRequest { attemptId, accepted[], corrected{}, rejected[] }`.
4. **Declarations & Advanced Diagnostics (`DraftController` + `DraftComputationController` — 13 endpoints):**
   - `GET /declarations/{taxYear}` plus 12 diagnostic/planning endpoints (`first-figure`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`).

---

## 2. Exact Verified Endpoints & Contracts (Base: `/api/v1/me/tax`)

### 2.1 `TaxProfileReferenceController` (`/profiles/{profileId}` — 15 endpoints)

| Resource | Endpoints | Request Fields & Verified Validation | Response Fields (Masked Identifiers) |
|---|---|---|---|
| **Family Members** | `GET /family-members`<br>`POST /family-members`<br>`PUT /family-members/{id}` | `name` (req), `relationship` (req: `SPOUSE \| CHILD \| PARENT \| SIBLING \| DEPENDANT_OTHER`), `dateOfBirth` (req `YYYY-MM-DD`), `dependant?` (`boolean`), `disability?` (`DISABILITY \| SEVERE_DISABILITY`), `dateOfDeath?` (`YYYY-MM-DD`), `multipleBirthAfterFirstChild?` (`boolean`), `residentInIndia?` (`boolean`), `pan?` (valid PAN if given) | `id`, `name`, `relationship`, `dateOfBirth`, `dependant`, `disability`, `dateOfDeath`, `multipleBirthAfterFirstChild`, `residentInIndia`, **`maskedPan`** |
| **Employers** | `GET /employers`<br>`POST /employers`<br>`PUT /employers/{id}` | `name` (req), `tan` (req non-blank), `pan?` (valid PAN if given), `type` (req: `GOVT \| PSU \| PRIVATE`), `address?` | `id`, `name`, **`maskedTan`**, **`maskedPan`**, `type`, `address` |
| **Landlords** | `GET /landlords`<br>`POST /landlords`<br>`PUT /landlords/{id}` | `name` (req), `address?`, `pan?` (valid PAN if given), `relationshipToTaxpayer?` (`Relationship`) | `id`, `name`, `address`, **`maskedPan`**, `relationshipToTaxpayer` |
| **Lenders** | `GET /lenders`<br>`POST /lenders`<br>`PUT /lenders/{id}` | `name` (req), `address?`, `pan?` (valid PAN if given), `kind` (req: `BANK \| HOUSING_FINANCE_COMPANY \| EMPLOYER \| OTHER`) | `id`, `name`, `address`, **`maskedPan`**, `kind` |
| **Bank Accounts** | `GET /bank-accounts`<br>`POST /bank-accounts`<br>`PUT /bank-accounts/{id}` | `bankName` (req), `ifsc?`, `maskedNumber?` (**regex `^[Xx*]{4,}[0-9]{0,4}$`**, e.g. `XXXX1234` — server rejects unmasked numbers), `kind` (req: `SAVINGS \| TIME_DEPOSIT \| CURRENT \| POST_OFFICE`), `nominatedForRefund?` (`boolean`) | `id`, `bankName`, `ifsc`, `maskedNumber`, `kind`, `nominatedForRefund` |

- **Note:** There are **no `DELETE` endpoints** on `TaxProfileReferenceController` — entities are created (`POST`) and replaced (`PUT /{id}`) only.

### 2.2 `SalaryImportController` (`/drafts/{draftId}/salary-import` — 2 endpoints)

| Method | Path | Content-Type & Parts / Headers | Response |
|---|---|---|---|
| `POST` | `/drafts/{draftId}/salary-import` | `multipart/form-data`: `@RequestParam("file") MultipartFile` | `200` `SalaryImportPreview` (`draftId`, `taxYear`, `matched[]`, `returned[]`, `matchedTotal`, `components[]`) |
| `POST` | `/drafts/{draftId}/salary-import/apply` | `multipart/form-data`: header **`If-Match: "rev-N"`** (required), `@RequestPart("file") MultipartFile`, `@RequestPart("decisions")` (`application/json` `Blob` of `SalaryImportDecisions { mappings: { row, code }[], leftOut: number[], employment: ObjectNode }`) | `200` `DraftView` + `ETag: "rev-(N+1)"`, OR `409 Conflict` `DraftConflict` + current `ETag` |

- **Important:** `apply` requires re-sending the same `file` alongside the JSON `decisions` part (sent as `new Blob([JSON.stringify(decisions)], { type: 'application/json' })` in `FormData`) plus the exact quoted `If-Match: "rev-N"` header.

### 2.3 `DocumentController` (`/documents` — 3 endpoints)

| Method | Path | Request / Parts | Response |
|---|---|---|---|
| `POST` | `/documents` | `multipart/form-data`: `file` (`MultipartFile`), `profileId` (string), `taxYear` (int), `documentType` (`FORM_16 \| FORM_130 \| FORM_122 \| FORM_123 \| FORM_168 \| TRACES_STATEMENT`) | `200` `DocumentView { documentId, profileId, taxYear, documentType, pages, uploadedAt, newlyStored }` |
| `GET` | `/documents/{documentId}/parse` | — | `200` `ParseView { documentId, state: 'WAITING' \| 'READ', reading?: Reading, employeePan: 'MATCHES' \| 'DIFFERS' \| 'NOT_READ', confirmed: boolean }` |
| `POST` | `/documents/{documentId}/confirm` | JSON `ConfirmationRequest { attemptId, accepted: string[], corrected: Record<string, string>, rejected: string[] }` | `200` `ParseView` |

- **File format rules:** `TRACES_STATEMENT` is plain UTF-8 `^`-delimited text (`.txt`); `FORM_16`, `FORM_130`, `FORM_122`, `FORM_123`, and `FORM_168` are unencrypted PDFs (`.pdf`).

### 2.4 Remaining Declarations & Diagnostics (13 endpoints)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/declarations/{taxYear}` | Tax-year declaration questions |
| `POST` | `/profiles/{profileId}/workspaces/{taxYear}/first-figure` | Quick coarse first-figure estimate |
| `POST` | `/drafts/{draftId}/compare-elections` | Compare regime election combinations |
| `POST` | `/drafts/{draftId}/optimise` | Tax optimisation suggestions (`DraftOptimisationRequest`) |
| `GET` | `/drafts/{draftId}/forecast` | Full-year tax forecast |
| `GET` | `/drafts/{draftId}/employer-estimate` | Employer TDS estimate |
| `GET` | `/drafts/{draftId}/tds-projection` | Monthly TDS projection |
| `GET` | `/drafts/{draftId}/reconciliation` | AIS / 26AS / draft reconciliation |
| `GET` | `/drafts/{draftId}/department-figures` | Department-reported figures |
| `GET` | `/drafts/{draftId}/calendar` | Advance tax & filing calendar |
| `GET` | `/drafts/{draftId}/onboarding` | Onboarding progress |
| `GET` | `/drafts/{draftId}/claims` | Active deduction/exemption claims |
| `GET` | `/drafts/{draftId}/claim-integrity` | Claim integrity checks |

---

## 3. Workflows & State Transitions

```mermaid
flowchart LR
    subgraph SalaryImport["Salary Workbook Import"]
      F1["Select Workbook File"] -->|"POST /salary-import"| P1["SalaryImportPreview (matched + returned)"]
      P1 -->|"Map/Leave Out returned rows + employment JSON"| A1["POST /salary-import/apply + If-Match rev-N"]
      A1 -->|"200 OK"| D1["Updated DraftView + ETag rev-(N+1)"]
      A1 -->|"409 Conflict"| C1["DraftConflict Banner (Reload Latest)"]
    end

    subgraph DocIngest["Tax Document Upload & Confirm"]
      U1["Select PDF or TRACES .txt + DocumentType"] -->|"POST /documents"| V1["DocumentView (documentId, newlyStored)"]
      V1 -->|"GET /documents/{id}/parse"| W1["ParseView (WAITING -> READ)"]
      W1 -->|"Accept / Correct / Reject fields"| CF1["POST /documents/{id}/confirm"]
      CF1 -->|"200 OK"| DONE1["ParseView (confirmed = true)"]
    end
```

---

## 4. Gaps, Risks & Scoping Recommendations

### Informational Backend Notes (Non-Blocking)
- **`BE-DOC-01` (No document list endpoint):** `DocumentController` exposes `POST /documents`, `GET /documents/{id}/parse`, and `POST /documents/{id}/confirm`, with no `GET /profiles/{profileId}/documents` listing endpoint. The UI should keep a session list of uploaded `DocumentView` records and also provide a **Look up by Document ID** input so users can resume parsing/confirming an existing document without backend changes.
- **`BE-REF-01` (No `DELETE` on reference entities):** `TaxProfileReferenceController` supports `GET`, `POST`, and `PUT /{id}` only (no `DELETE`). The UI will expose Create and Edit only, never inventing delete buttons.
- **Masked bank account rule:** `BankAccountRequest.maskedNumber` enforces `^[Xx*]{4,}[0-9]{0,4}$` server-side — client-side validation + helper text (`e.g. XXXX1234`) must prevent accidental entry of full bank account numbers.
- **Demo-mode safety:** All 15 reference writes (`POST`/`PUT`), both salary import multipart endpoints, and all 3 document upload/confirm endpoints must be blocked client-side in Demo mode with 0 HTTP calls; read endpoints return static demo fixtures.

### Open Questions for Thiru
- **`Q2` — Milestone 2 Scope Split:**
  - **Option A (Recommended):** Deliver the **20 core interactive endpoints** in this PR (`TaxProfileReferenceController` 15 CRUD endpoints + `SalaryImportController` 2 multipart preview/`If-Match` apply endpoints + `DocumentController` 3 upload/parse/confirm endpoints) inside Tab 4 `ITR Workspace`, and defer the **13 declaration & diagnostic endpoints** (`declarations`, `first-figure`, `compare-elections`, `forecast`, `employer-estimate`, `tds-projection`, `reconciliation`, `department-figures`, `calendar`, `onboarding`, `claims`, `claim-integrity`, `optimise`) to **Milestone 3 (`itr-workspace-diagnostics`)** to keep PR size focused and reviewable.
  - **Option B:** Deliver all 33 endpoints (Reference CRUD + Salary Import + Document Upload/Parse/Confirm + all 13 diagnostics) in a single PR.
- **`Q3` — UI Placement inside Tab 4 (`ITR Workspace`):**
  - **Option A (Recommended):** Organize Tab 4 (`ItrWorkspacePanelComponent`) with clean section sub-tabs: **Drafts & Compute** (Milestone 1) | **Profile References** (Family, Employers, Landlords, Lenders, Bank Accounts) | **Salary Import** | **Documents (Form 16 / AIS / TRACES)** — keeping `/tax-filing` at 4 top-level tabs without cluttering `TaxFilingComponent`.
  - **Option B:** Add separate top-level tabs to `/tax-filing` `ui-tabs`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery for `itr-workspace-imports-refs` auditing `TaxProfileReferenceController` (15), `SalaryImportController` (2), `DocumentController` (3), and 13 remaining diagnostic endpoints against backend `master`. |

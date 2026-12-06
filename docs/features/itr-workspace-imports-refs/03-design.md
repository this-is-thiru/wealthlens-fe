# Phase 3 — Design: ITR Workspace Milestone 2 (`itr-workspace-imports-refs`)

- **Feature slug:** `itr-workspace-imports-refs`
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts` — zero new colors, fonts, or UI libraries)
- **Modelled on existing pages:** `/tax-filing` Tab 4 (`ItrWorkspacePanelComponent`) and Tab 2 (`TaxProfilesPanelComponent`)

---

## 1. Tab 4 Section Sub-Tab Shell (`ItrWorkspacePanelComponent`)

```text
+----------------------------------------------------------------------------------+
| [1] CONTEXT BAR (shared across all 4 section sub-tabs)                           |
|   Taxpayer Profile: [ Thiru (XXXXX1234F) v ]   FY: [ FY 2025-26 (2025) v ]       |
|   Active Draft: Original FY 2025-26 (rev-3)                        [ Refresh ]   |
+----------------------------------------------------------------------------------+
| [2] SECTION SUB-TABS (role="tablist", aria-label="ITR workspace sections")        |
|   [ *Drafts & Compute* ]  [ Profile References ]  [ Salary Import ]  [ Documents]|
+----------------------------------------------------------------------------------+
| [3] ACTIVE SECTION CONTENT                                                       |
|   - Drafts & Compute    -> Milestone 1 (Drafts, Computation, Erasure)            |
|   - Profile References  -> <app-itr-profile-references-panel [profileId] />      |
|   - Salary Import       -> <app-itr-salary-import-panel [draft] [etag]           |
|                             (draftApplied)="onDraftSynced($event)" />            |
|   - Documents           -> <app-itr-documents-panel [profileId] [taxYear] />     |
+----------------------------------------------------------------------------------+
```

---

## 2. Low-Fidelity Wireframes for the Three New Standalone Panels

### 2.1 Profile References CRUD Panel (`ItrProfileReferencesPanelComponent`)

```text
+----------------------------------------------------------------------------------+
| PROFILE REFERENCES (Taxpayer Profile: Thiru)                                     |
| [1] ENTITY SWITCHER (role="tablist")                                             |
|   [ *Family Members* ] [ Employers ] [ Landlords ] [ Lenders ] [ Bank Accounts ] |
+----------------------------------------------------------------------------------+
| [2] HEADER & ACTION BAR                                                          |
|   "Family Members (2)"                                         [ + Add Member ]  |
+----------------------------------------------------------------------------------+
| [3] INLINE CREATE / EDIT FORM (collapsible; no Delete buttons — BE-REF-01)       |
|   * Family: Name*, Relationship* (SPOUSE|CHILD|PARENT|SIBLING|DEPENDANT_OTHER),  |
|     DOB*, PAN (optional), Disability, Date of Death, Checkboxes (Dependant,      |
|     Resident in India, Multiple Birth After First Child)                         |
|   * Employer: Name*, TAN* (required), Type* (GOVT|PSU|PRIVATE), PAN, Address     |
|   * Landlord: Name*, Relationship to Taxpayer, PAN, Address                      |
|   * Lender: Name*, Kind* (BANK|HOUSING_FINANCE_COMPANY|EMPLOYER|OTHER), PAN, Addr|
|   * Bank Account: Bank Name*, Kind* (SAVINGS|TIME_DEPOSIT|CURRENT|POST_OFFICE),  |
|     IFSC, Masked Number (pattern ^[Xx*]{4,}[0-9]{0,4}$ e.g. XXXX1234),           |
|     [x] Nominated for Refund                                                     |
|   Validation alert (role="alert")                 [ Cancel ]  [ Save / Update ]  |
+----------------------------------------------------------------------------------+
| [4] ENTITY TABLE (overflow-x-auto; scope="col" on all <th>)                      |
|   Name / Bank | Key Enum / Type | Masked Identifier (PAN/TAN/Acct) | Actions     |
|   Anita       | SPOUSE          | XXXXX5678K                       | [ Edit ]    |
+----------------------------------------------------------------------------------+
```

---

### 2.2 Salary Workbook Import Panel (`ItrSalaryImportPanelComponent`)

```text
+----------------------------------------------------------------------------------+
| SALARY WORKBOOK IMPORT (Active Draft: Original FY 2025-26 · rev-3)               |
| [1] READ-ONLY LOCK BANNER (shown if draft.status is ACTED_ON or ARCHIVED)        |
|   [Lock] Draft is ACTED_ON and read-only. Reopen/select a DRAFT to apply imports.|
+----------------------------------------------------------------------------------+
| [2] STEP 1 — SELECT WORKBOOK & PREVIEW (POST /drafts/{id}/salary-import)         |
|   File (.xlsx, .xls, .csv, max 10 MB): [ Choose file... ]   [ Preview Import ]   |
|   (Demo mode: disabled with Demo notice, 0 HTTP calls)                           |
+----------------------------------------------------------------------------------+
| [3] 409 CONFLICT BANNER (non-destructive; preserves mappings & employment JSON)  |
|   [!] Revision conflict (409): Draft modified at rev-4 · paths: /employments     |
|       [ Reload Latest (rev-4) ]   [ Dismiss & Keep Mappings ]                    |
+----------------------------------------------------------------------------------+
| [4] STEP 2 — REVIEW PREVIEW RESULTS                                              |
|   Matched Lines (5) · Matched Total: ₹14,50,000                                  |
|   Table: Row | Label | Component | Annual Amount | Source (Annual / Monthly×12)  |
|   ------------------------------------------------------------------------------ |
|   Returned Rows Requiring Decision (2):                                          |
|   Row 12 · "Special Allowance" · ₹1,20,000 · Why: No exact code match            |
|     Decision: [ Map to component v ] [ SPECIAL_ALLOWANCE v ]  OR  [ Leave Out ]  |
+----------------------------------------------------------------------------------+
| [5] STEP 3 — EMPLOYMENT METADATA & APPLY (POST .../apply + If-Match: "rev-3")    |
|   <textarea id="salary-import-employment-json"> { "employerName": "..." }        |
|   [ Apply to Draft (If-Match: "rev-3") ]   [ Reset Preview ]                     |
+----------------------------------------------------------------------------------+
```

---

### 2.3 Tax Documents Upload, Parse & Confirm Panel (`ItrDocumentsPanelComponent`)

```text
+----------------------------------------------------------------------------------+
| TAX DOCUMENTS — UPLOAD, PARSE & CONFIRM (FY 2025-26)                             |
| [1] UPLOAD CARD (POST /api/v1/me/tax/documents)                                  |
|   Document Type: [ FORM_16 (PDF) | FORM_130 (PDF) | FORM_122 (PDF) |             |
|                    FORM_123 (PDF) | FORM_168 (PDF) | TRACES_STATEMENT (.txt) v ] |
|   File (accept=".pdf" or ".txt" based on type, max 15 MB): [ Choose file... ]    |
|   Helper: "Upload unencrypted PDF" OR "Upload plain UTF-8 ^-delimited .txt"      |
|                                                             [ Upload Document ]  |
+----------------------------------------------------------------------------------+
| [2] SESSION DOCUMENTS & MANUAL LOOKUP (BE-DOC-01 — no backend list endpoint)     |
|   Lookup existing Document ID: [ ________________________ ]  [ Load Parse ]      |
|   Session uploads:                                                               |
|   * doc-981 · FORM_16 · 4 pages · [Newly Stored]             [ Inspect Parse ]   |
+----------------------------------------------------------------------------------+
| [3] PARSE INSPECTION & CONFIRMATION (GET /{id}/parse & POST /{id}/confirm)       |
|   Badges: [ State: READ ] [ Employee PAN: MATCHES | DIFFERS | NOT_READ ]         |
|           [ Confirmed / Pending Confirmation ]               [ Refresh Parse ]   |
|   (If State === WAITING: "Document is queued for parsing. Click Refresh Parse.") |
|   Extracted Fields Table (overflow-x-auto):                                      |
|   Path | Raw Text | Parsed Value | Confidence | Page | Decision                  |
|   salary.gross | 14,50,000 | 1450000 | 98% | p.1 | (o)Accept ( )Correct ( )Rej   |
|   (If Correct selected: inline input prefilled with Field.value)                 |
|   Unmapped Text & Parser Notes (collapsible list)                                |
|                                                [ Confirm Reviewed Fields ]       |
+----------------------------------------------------------------------------------+
```

---

## 3. State Diagrams

### 3.1 Salary Import Optimistic Concurrency Flow (`If-Match` / `409 Conflict`)

```mermaid
stateDiagram-v2
    [*] --> Idle : Editable draft selected (cached ETag "rev-N")
    Idle --> Previewing : POST /salary-import (multipart file)
    Previewing --> PreviewReady : 200 OK (SalaryImportPreview)
    Previewing --> Idle : 400 / 422 / 500 (RFC 9457 role="alert")
    PreviewReady --> Applying : POST /salary-import/apply + If-Match "rev-N"
    Applying --> Applied : 200 OK (emit draftApplied -> parent updates draft & ETag)
    Applying --> Conflict409 : 409 Conflict (keep preview, mappings & employment JSON)
    Conflict409 --> PreviewReady : Click "Reload Latest" (updates ETag to rev-M)
    Conflict409 --> PreviewReady : Click "Dismiss"
```

### 3.2 Document Upload, Parse & Confirm State Machine

```mermaid
stateDiagram-v2
    [*] --> Ready : Select DocumentType + matching file (.pdf or .txt)
    Ready --> Uploading : POST /documents (multipart)
    Uploading --> Uploaded : 200 OK (DocumentView added to session list)
    Uploaded --> ParsingWaiting : GET /{id}/parse -> state = WAITING
    ParsingWaiting --> ParsingWaiting : User clicks "Refresh Parse"
    ParsingWaiting --> ParseRead : GET /{id}/parse -> state = READ (show PAN check)
    ParseRead --> Confirming : POST /{id}/confirm (accepted, corrected, rejected)
    Confirming --> Confirmed : 200 OK (ParseView.confirmed = true)
```

---

## 4. Visual Consistency: `@theme` Token & Verified Lucide Icon Audit

- **Allowed `@theme` Tokens (zero hard-coded hex/rgb):** `bg-background`, `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent`, `bg-accent/10`, `border-accent`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `border-warning/40`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`src/app/core/icons/lucide-icons.ts`):** `Users`, `Briefcase`, `Home`, `Landmark`, `CreditCard`, `Upload`, `FileSpreadsheet`, `FileText`, `CheckCircle2`, `AlertTriangle`, `AlertCircle`, `RotateCw`, `Plus`, `Edit`, `Check`, `X`, `Lock`, `Search`, `Info`, `Eye`. (All 20 icons verified present in `LUCIDE_ICONS`.)

---

## 5. States, Accessibility, Responsiveness & Demo Isolation

- **Loading / Empty / Validation / Error / Retry:** `aria-busy="true"` during loads; `ui-empty-state` for empty reference tables or zero selected drafts; inline `role="alert"` for RFC 9457 `extractErrorMessage()` errors and file/regex/JSON validation; Retry buttons on read failures.
- **Accessibility & Keyboard:** `scope="col"` on every `<th>`; paired `id` + `<label for>` on every `<input>`, `<select>`, `<textarea>`; `type="button"` on all non-submit buttons; `role="tablist"` / `role="tab"` + `aria-selected` on section & entity switchers; `role="alert"` on conflicts/errors and `role="status"` on upload/confirmation results.
- **Responsiveness:** Mobile-first `grid-cols-1` expanding to `sm:grid-cols-2` / `lg:grid-cols-3` form grids with `overflow-x-auto` tables and wrapped pill/tab bars (`flex-wrap gap-2`).
- **Demo vs. Authenticated Isolation:** Demo mode blocks every `POST`/`PUT`/multipart upload/apply/confirm client-side with 0 HTTP calls and displays Demo-mode notice; authenticated users hit live `/api/v1/me/tax/*` exclusively with zero silent fallback.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design for `itr-workspace-imports-refs` (4 section sub-tab shell, 3 panel wireframes, Salary Import & Document state machines, token/icon audit, a11y & responsive specs). |

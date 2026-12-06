# Phase 5 — Manual Test Checklist: ITR Workspace Milestone 2 (`itr-workspace-imports-refs`)

- **Feature slug:** `itr-workspace-imports-refs`
- **Branch:** `feature/itr-workspace-imports-refs`
- **Route:** `/tax-filing` → Tab 4 **`ITR Workspace`** → 4 Section Sub-Tabs (`Drafts & Compute` | `Profile References` | `Salary Import` | `Documents`)
- **Execution Status:** **All 20 test cases (`TC-M2-01`–`TC-M2-20`) are currently `Not Run`.** Do not mark any case `Pass` until manually executed with browser DevTools Network evidence.

---

## Global Prerequisites
1. Frontend running locally (`npm start` at `http://localhost:4200`) pointed at a live WealthLens backend (`master` `/api/v1/me/tax/*`).
2. One authenticated user account with a Taxpayer Profile and an editable `DRAFT` for FY 2025–26, plus one Demo-mode session.
3. Sample test files: a valid `.xlsx` salary workbook (with matched and unmapped rows), an unencrypted Form 16 `.pdf`, and a plain UTF-8 `^`-delimited TRACES `.txt` file.
4. DevTools open to **Network** and **Console** tabs.

---

## 1. Profile References CRUD (`TaxProfileReferenceController` — 15 Endpoints)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M2-01` | P0 | Family Members — List, Create & Edit | Authenticated user on Tab 4 → **Profile References** → **Family Members** | 1. Inspect initial list (`GET .../family-members`).<br>2. Click **Add New**, fill Name, `SPOUSE`, DOB `1993-08-14`, PAN `ABCDE1234F`, check Resident in India, click **Save**.<br>3. Click **Edit** on the created row, update Name, click **Update**. | `POST .../family-members` and `PUT .../family-members/{id}` return `200`; table displays `maskedPan` (`XXXXX1234F`), never full PAN; no Delete button shown (`BE-REF-01`). | **Not Run** | — |
| `TC-M2-02` | P0 | Employers — List, Create & Edit (Required TAN & Type) | **Profile References** → **Employers** | 1. Submit form with blank TAN (verify client validation).<br>2. Fill Name, TAN `BLRA12345B`, Type `PRIVATE`, click **Save**.<br>3. Click **Edit**, change Type to `PSU`, re-enter TAN, click **Update**. | Blank TAN blocked client-side (0 HTTP). `POST` and `PUT .../employers` succeed; table renders `maskedTan` (`BLRXXXXXXX`) and `maskedPan`. | **Not Run** | — |
| `TC-M2-03` | P1 | Landlords & Lenders — List, Create & Edit | **Profile References** → **Landlords** & **Lenders** | 1. Create and edit a Landlord (Name, Address, optional PAN, optional Relationship).<br>2. Switch to **Lenders**, create and edit a Lender (`HOUSING_FINANCE_COMPANY`). | `GET`/`POST`/`PUT` for `/landlords` and `/lenders` return `200`; masked PAN displayed cleanly. | **Not Run** | — |
| `TC-M2-04` | P0 | Bank Accounts — Masked Number Regex (`^[Xx*]{4,}\d{0,4}$`) & Refund Flag | **Profile References** → **Bank Accounts** | 1. Enter unmasked account number `123456789012` and click **Save**.<br>2. Change to `XXXX1234`, Kind `SAVINGS`, IFSC `HDFC0000123`, check **Nominated for Refund**, click **Save**.<br>3. Edit the record and verify `PUT .../bank-accounts/{id}`. | Unmasked number rejected client-side (`role="alert"`, 0 HTTP). Valid `XXXX1234` saves via `POST` and updates via `PUT`; **Nominated** badge displays. | **Not Run** | — |

---

## 2. Salary Workbook Import (`SalaryImportController` — 2 Endpoints)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M2-05` | P0 | Workbook File Validation & Preview | Editable `DRAFT` at `rev-2`; Tab 4 → **Salary Import** | 1. Select a `.pdf` file (invalid extension).<br>2. Select a valid `.xlsx` salary workbook and click **Preview Import**. | `.pdf` rejected client-side (0 HTTP). `POST /drafts/{id}/salary-import` sends `FormData` with `file`; renders `matched[]` table, `matchedTotal`, and `returned[]` rows with `why`. | **Not Run** | — |
| `TC-M2-06` | P0 | Returned-Row Decision Validation & Apply (`If-Match: "rev-N"`) | Preview loaded with ≥ 1 returned row | 1. Click **Apply to Draft** without selecting a decision for a returned row.<br>2. Map returned row to a component (or choose **Leave Out**), enter valid JSON `{ "employerName": "Acme" }` in Employment Metadata, click **Apply to Draft**. | Unmapped row blocked client-side. `POST /drafts/{id}/salary-import/apply` sends header `If-Match: "rev-2"` + multipart `file` + `decisions` (`application/json`). `200 OK` updates parent draft to `rev-3`, updates cached ETag, and refreshes Revision History. | **Not Run** | — |
| `TC-M2-07` | P0 | Non-Destructive `409 Conflict` Recovery on Salary Apply | Same draft open in 2 tabs (Tab A advances to `rev-3`; Tab B has preview at `rev-2`) | 1. In Tab B, map returned rows and click **Apply to Draft (If-Match: "rev-2")**.<br>2. Verify preview & row mappings are still intact.<br>3. Click **Reload Latest (rev-3)** and re-click **Apply**. | `409 Conflict` displays warning banner (`role="alert"`) with `conflict.message` & `conflictingPaths[]` without wiping mappings/employment JSON. Clicking **Reload Latest** syncs ETag to `"rev-3"` so re-apply succeeds (`200`). | **Not Run** | — |
| `TC-M2-08` | P1 | Read-Only Lock for `ACTED_ON` / `ARCHIVED` Drafts | Draft in `ACTED_ON` or `ARCHIVED` status | 1. Switch to **Salary Import** sub-tab. | Lock banner shown; **Apply to Draft** button disabled. | **Not Run** | — |

---

## 3. Tax Documents Upload, Parse & Confirm (`DocumentController` — 3 Endpoints)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M2-09` | P0 | Document Type File Validation (`.pdf` vs `TRACES_STATEMENT` `.txt`) | Tab 4 → **Documents** | 1. Select `FORM_16`, choose a `.txt` file.<br>2. Select `TRACES_STATEMENT`, choose a `.pdf` file.<br>3. Choose matching `.txt` for `TRACES_STATEMENT` (and `.pdf` for `FORM_16`). | Mismatched extensions rejected client-side (`role="alert"`, 0 HTTP); helper text updates dynamically for `TRACES_STATEMENT` vs PDF forms. | **Not Run** | — |
| `TC-M2-10` | P0 | Upload Document & Deduplication (`newlyStored`) | Valid Form 16 `.pdf` | 1. Upload `form16.pdf` as `FORM_16`.<br>2. Re-upload the exact same file. | `POST /api/v1/me/tax/documents` sends `file`, `profileId`, `taxYear`, `documentType`. First upload shows **Newly Stored** badge; duplicate byte upload shows **Already Stored** badge and adds/updates session list. | **Not Run** | — |
| `TC-M2-11` | P0 | Parse Inspection (`WAITING` → `READ`), `employeePan` Badge & Manual Lookup (`BE-DOC-01`) | Uploaded `documentId` | 1. Inspect parse status immediately after upload.<br>2. If `WAITING`, click **Refresh Parse** until `READ`.<br>3. Refresh page, paste `documentId` into **Inspect Existing Document by ID**, click **Load Parse**. | `GET /documents/{id}/parse` displays `State: WAITING` or `READ`, `Employee PAN: MATCHES / DIFFERS / NOT_READ` (never raw PAN), and extracted fields table with confidence %. Manual lookup loads parse cleanly. | **Not Run** | — |
| `TC-M2-12` | P0 | Confirm Extracted Fields (`accepted`, `corrected`, `rejected`) | Parsed document with `state: READ` and ≥ 2 fields | 1. Leave field 1 as **Accept**, set field 2 to **Correct** and edit value, set field 3 (if present) to **Reject**.<br>2. Click **Confirm Reviewed Fields**. | `POST /documents/{id}/confirm` sends `{ attemptId, accepted, corrected, rejected }`; returns `200` with `confirmed: true` and displays **Confirmed** badge. | **Not Run** | — |

---

## 4. Demo Isolation, Authenticated Integrity, Errors, Security, A11y & Regression

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-M2-13` | P0 | Demo Mode — Read Fixtures & Strict Mutation/Upload Blocking | Active Demo session (`isDemo() === true`) | 1. Open Tab 4 → **Profile References** (inspect all 5 entity tabs).<br>2. Open **Salary Import** and **Documents**.<br>3. Attempt to add/edit a reference, preview/apply salary, upload/lookup/confirm a document. | Reference lists show demo fixtures with **0 HTTP calls**; all write/upload/confirm actions are disabled or blocked client-side with Demo-mode notice and **0 mutation HTTP calls**. | **Not Run** | — |
| `TC-M2-14` | P0 | Authenticated User — Zero Silent Mock Fallback | Authenticated user; simulate `500` on `GET .../family-members` | 1. Open **Profile References** → **Family Members** while API returns `500`. | Inline `role="alert"` error with **Retry** button; never falls back to Demo family members. | **Not Run** | — |
| `TC-M2-15` | P1 | RFC 9457 Error Handling (`400` / `401` / `403` / `404` / `500`) | Authenticated user | 1. Trigger `400`/`404`/`500` on reference, salary import, and document endpoints.<br>2. Trigger `401` (expired token). | Clean `ProblemDetail.detail` shown in `role="alert"` (zero raw stack traces); `401` handled by `AuthInterceptor`. | **Not Run** | — |
| `TC-M2-16` | P1 | Client Validation (PAN Format, Date Order, Invalid Employment JSON, Blank Correction) | Authenticated user | 1. Enter invalid PAN `1234` in Family Member.<br>2. Enter `dateOfDeath < dateOfBirth`.<br>3. Enter `[1,2]` in Salary Import Employment JSON.<br>4. Select **Correct** on a parsed field with blank value. | Each invalid input displays inline `role="alert"` and sends **0 HTTP requests**. | **Not Run** | — |
| `TC-M2-17` | P1 | Security & Identifier Hygiene | Authenticated user | 1. Save Family/Employer/Bank records and inspect DOM, URL, `localStorage`, and Console. | Only `maskedPan`, `maskedTan`, `maskedNumber`, and `PanCheck` (`MATCHES`/`DIFFERS`/`NOT_READ`) appear in UI/state; zero secrets or raw PANs in URL/console/`localStorage`. | **Not Run** | — |
| `TC-M2-18` | P1 | Accessibility & Keyboard Navigation | Desktop browser | 1. Navigate all 4 section sub-tabs, 5 reference entity tabs, forms, file inputs, and tables via keyboard only. | Full Tab focus order, visible focus outlines, `role="tablist"`/`role="tab"` with `aria-selected`, `scope="col"` on all `<th>`, paired `<label for>` + `id`. | **Not Run** | — |
| `TC-M2-19` | P2 | Responsive Layout (`375px` Mobile & `1440px` Desktop) | DevTools device emulation | 1. Inspect **Profile References**, **Salary Import**, and **Documents** at `375px` and `1440px`. | No page-level horizontal overflow; tables scroll inside `overflow-x-auto`; forms stack cleanly on mobile; strictly `@theme` tokens. | **Not Run** | — |
| `TC-M2-20` | P0 | Regression — Milestone 1 & Existing `/tax-filing` Tabs 1–3 | Authenticated user & Demo user | 1. Test Tab 4 → **Drafts & Compute** (draft edit/save, compute, PDF download, Profile Erasure PDF jump).<br>2. Test Tabs 1–3 (**Capital Gains**, **Taxpayer Profiles**, **Held Assets**). | All Milestone 1 features and Tabs 1–3 operate identically with zero regressions; jumping from Erasure Danger Zone to Computation History switches back to `Drafts & Compute` cleanly. | **Not Run** | — |

---

## Summary & Priority Risk Order

| Priority | Case Count | Status |
|---|---|---|
| **P0 (Critical)** | 12 (`TC-M2-01`, `02`, `04`–`07`, `09`–`14`, `20`) | 12 Not Run |
| **P1 (High)** | 7 (`TC-M2-03`, `08`, `15`–`18`) | 7 Not Run |
| **P2 (Medium)** | 1 (`TC-M2-19`) | 1 Not Run |
| **Total** | **20** | **20 Not Run (0 Pass, 0 Fail)** |

### Riskiest Areas to Test First
1. **Salary Import Multipart & `409 Conflict` (`TC-M2-05`, `TC-M2-06`, `TC-M2-07`):** Verifies `decisions` JSON `Blob` + `If-Match: "rev-N"` and non-destructive reload.
2. **Document Upload, Parse & Confirm (`TC-M2-09`–`TC-M2-12`):** Verifies `.pdf`/`.txt` enforcement, `BE-DOC-01` lookup, `employeePan` privacy badge, and confirmation payload.
3. **Bank Account Masking & Demo Isolation (`TC-M2-04`, `TC-M2-13`, `TC-M2-14`):** Verifies unmasked numbers are rejected and Demo mode sends zero writes/uploads.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 20 manual test cases (`TC-M2-01`–`TC-M2-20`) for `itr-workspace-imports-refs` Milestone 2; all marked `Not Run`. |

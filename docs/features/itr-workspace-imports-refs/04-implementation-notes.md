# Phase 4 — Implementation Notes: ITR Workspace Milestone 2 (`itr-workspace-imports-refs`)

- **Branch:** `feature/itr-workspace-imports-refs` (branched from verified `origin/development` at `ff509f5`, post-PR #43 merge)
- **Scope delivered:** Milestone 2 (`Q0` GRANTED, `Q1` post-merge `origin/development`, `Q2` Option A, `Q3` Option A) — all **20 approved `@MeApi` `/api/v1/me/tax/*` endpoints** across `TaxProfileReferenceController` (15), `SalaryImportController` (2), and `DocumentController` (3).

---

## 1. What Was Built

1. **Models & Service (`WI-1.1`, `WI-1.2`):**
   - Created `src/app/features/tax-filing/models/itr-workspace-m2.model.ts` with typed DTOs and enums (`FamilyRelationship`, `EmployerType`, `LenderKind`, `AccountKind`, `DocumentType`, `ParseState`, `PanCheck`), `BANK_MASKED_NUMBER_PATTERN` (`^[Xx*]{4,}\d{0,4}$`), and `isPlainTextDocumentType()`.
   - Created `src/app/features/tax-filing/services/itr-workspace-m2.service.ts` + `itr-workspace-m2.service.spec.ts` covering all 20 endpoints, multipart `FormData` builders (`decisions` as `application/json` `Blob`), strict quoted `If-Match: "rev-N"` validation, `ETag` resolution with `DraftView.revision` fallback, Demo read fixtures for reference lists, and strict Demo-mode mutation/upload blocking (0 HTTP write calls).
2. **Profile References Panel (`WI-2.1`):**
   - Created `src/app/features/tax-filing/components/itr-profile-references-panel/` (`.ts`, `.html`, `.spec.ts`): 5-entity switcher (`Family Members`, `Employers`, `Landlords`, `Lenders`, `Bank Accounts`), Create & Edit forms (no fabricated Delete), masked identifier display (`maskedPan`, `maskedTan`, `maskedNumber`), `^[Xx*]{4,}\d{0,4}$` bank account validation, and Demo guards.
3. **Salary Workbook Import Panel (`WI-3.1`):**
   - Created `src/app/features/tax-filing/components/itr-salary-import-panel/` (`.ts`, `.html`, `.spec.ts`): Workbook file validation (`.xlsx`/`.xls`/`.csv`, max 10 MB), **Preview** (`POST /salary-import`), matched/returned rows review, per-row mapping/leave-out decisions, `employment` JSON object editor, **Apply** (`POST /salary-import/apply` with `If-Match: "rev-N"`), non-destructive `409 Conflict` recovery (**Reload Latest** / **Dismiss & Keep Mappings**), read-only lock for `ACTED_ON`/`ARCHIVED` drafts, and Demo guards.
4. **Tax Documents Panel (`WI-4.1`):**
   - Created `src/app/features/tax-filing/components/itr-documents-panel/` (`.ts`, `.html`, `.spec.ts`): `DocumentType` selector (`FORM_16`/`130`/`122`/`123`/`168` `.pdf` vs `TRACES_STATEMENT` `.txt`, max 15 MB), upload (`POST /documents`), session uploaded list + manual `documentId` lookup (`BE-DOC-01`), parse viewer (`WAITING`/`READ`, `employeePan` `MATCHES`/`DIFFERS`/`NOT_READ`), per-field Accept/Correct/Reject confirmation (`POST /documents/{id}/confirm`), and Demo guards.
5. **Tab 4 Section Sub-Tabs Integration (`WI-5.1`):**
   - Updated `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}` to organize Tab 4 into **4 section sub-tabs** (`Drafts & Compute` | `Profile References` | `Salary Import` | `Documents`) and sync `(draftApplied)` updates back into active draft, cached ETag, and Revision History.

---

## 2. Files Created / Modified

### Created (12 source & test files)
- `src/app/features/tax-filing/models/itr-workspace-m2.model.ts`
- `src/app/features/tax-filing/services/itr-workspace-m2.service.ts`
- `src/app/features/tax-filing/services/itr-workspace-m2.service.spec.ts`
- `src/app/features/tax-filing/components/itr-profile-references-panel/itr-profile-references-panel.component.{ts,html,spec.ts}`
- `src/app/features/tax-filing/components/itr-salary-import-panel/itr-salary-import-panel.component.{ts,html,spec.ts}`
- `src/app/features/tax-filing/components/itr-documents-panel/itr-documents-panel.component.{ts,html,spec.ts}`

### Modified (3 application files)
- `src/app/features/tax-filing/components/itr-workspace-panel/itr-workspace-panel.component.{ts,html,spec.ts}`

---

## 3. Deviations, Mismatches & Limitations
- **Deviations from Plan:** None.
- **Backend–UI Mismatches:** None (`BE-DOC-01` handled via session document list + manual Document ID lookup; `BE-REF-01` handled by exposing Create/Edit only).
- **Deferred Scope:** 13 declaration & diagnostic endpoints remain deferred to Milestone 3 (`itr-workspace-diagnostics`).

---

## 4. Verification Results (Docker-Free Local Gates)

| Check | Command | Result |
|---|---|---|
| Format | `npm run format:changed` | **PASS** (21 changed files formatted) |
| Lint & Suppressions | `npx eslint src --prune-suppressions` | **PASS** (0 errors, 0 warnings) |
| Full Verify | `npm run verify` (`lint` + `format:check` + `typecheck`) | **PASS** |
| Unit Tests (Vitest) | `npm run test:ci` | **PASS** — **80/80 test files, 364/364 tests** (+4 new test files, +13 new tests), 76.27% overall line coverage |
| Production Build | `npm run build` | **PASS** (0 warnings; `tax-filing-routes` lazy chunk 216.54 kB raw / 39.99 kB transfer) |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed Phase 4 Development (`WI-1.1`–`WI-5.1`) and recorded all local verification results. |

# Work Items — ITR Workspace Milestone 2 (`itr-workspace-imports-refs`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.
**Prerequisite (`Q1`):** Branch `feature/itr-workspace-imports-refs` from latest `origin/development` only **after** the Milestone 1 `itr-workspace` PR is merged.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Milestone 2 Models & `ItrWorkspaceM2Service`** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/tax-filing/models/itr-workspace-m2.model.ts` (all 5 reference entity DTOs/enums, `BANK_MASKED_NUMBER_PATTERN`, `SalaryImportPreview` / `SalaryImportDecisions`, `DocumentType`, `DocumentView`, `ParseView`, `ConfirmationRequest`) | — | IN_REVIEW |
| WI-1.2 | Create `src/app/features/tax-filing/services/itr-workspace-m2.service.ts` + `itr-workspace-m2.service.spec.ts` (all 20 Milestone 2 endpoints, multipart `FormData` builders, `If-Match: "rev-N"` validation & `ETag` fallback, `409` passthrough, Demo read fixtures & mutation/upload guards) | WI-1.1 | IN_REVIEW |
| **WI-2** | **Profile References CRUD Panel (`TaxProfileReferenceController`)** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `src/app/features/tax-filing/components/itr-profile-references-panel/` (`.ts`, `.html`, `.spec.ts`): 5-entity switcher (Family Members, Employers, Landlords, Lenders, Bank Accounts), Create/Edit forms (no fabricated Delete), masked PAN/TAN/account display & regex validation, Demo guards | WI-1.2 | IN_REVIEW |
| **WI-3** | **Salary Workbook Import Panel (`SalaryImportController`)** | WI-1 | IN_REVIEW |
| WI-3.1 | Create `src/app/features/tax-filing/components/itr-salary-import-panel/` (`.ts`, `.html`, `.spec.ts`): Workbook picker, Preview table (matched + returned rows), mapping/leave-out controls, employment JSON editor, `If-Match: "rev-N"` Apply, non-destructive `409 Conflict` recovery, read-only lock, Demo guards | WI-1.2 | IN_REVIEW |
| **WI-4** | **Tax Documents Upload, Parse & Confirm Panel (`DocumentController`)** | WI-1 | IN_REVIEW |
| WI-4.1 | Create `src/app/features/tax-filing/components/itr-documents-panel/` (`.ts`, `.html`, `.spec.ts`): `DocumentType` selector (PDF vs `TRACES_STATEMENT` `.txt` validation), upload, session list + `documentId` lookup (`BE-DOC-01`), parse viewer (`WAITING`/`READ`, `employeePan` badge), per-field Accept/Correct/Reject confirmation, Demo guards | WI-1.2 | IN_REVIEW |
| **WI-5** | **Tab 4 Section Sub-Tabs Integration & Full Verification** | WI-2, WI-3, WI-4 | IN_REVIEW |
| WI-5.1 | Add 4 section sub-tabs (`Drafts & Compute` \| `Profile References` \| `Salary Import` \| `Documents`) into `ItrWorkspacePanelComponent`, wire `(draftApplied)` revision sync, update `itr-workspace-panel.component.spec.ts`, and verify `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` | WI-2.1, WI-3.1, WI-4.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 6 granular Milestone 2 work items (`WI-1.1`–`WI-5.1`) in strict dependency order for Phase 2 Planning. |

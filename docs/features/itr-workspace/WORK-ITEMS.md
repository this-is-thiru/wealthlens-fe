# Work Items — ITR Filing Workspace (`itr-workspace`, Milestone 1)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Models, ETag Utilities & `ItrWorkspaceService`** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/tax-filing/models/itr-workspace.model.ts` (all Milestone 1 DTOs, `DraftStatus` state-machine helpers, strict `"rev-N"` ETag formatter/parser, `DraftConflict` parser/type guard) | — | IN_REVIEW |
| WI-1.2 | Create `src/app/features/tax-filing/services/itr-workspace.service.ts` + `itr-workspace.service.spec.ts` (all 18 Milestone 1 endpoints, `If-Match` / `ETag` extraction with `DraftView.revision` fallback, `409` passthrough, PDF blob download, strict Demo-mode isolation & mutation guards) | WI-1.1 | IN_REVIEW |
| **WI-2** | **Workspace & Draft Management Panel (`If-Match` & `409 Conflict`)** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `src/app/features/tax-filing/components/itr-workspace-panel/` (`.ts`, `.html`, `.spec.ts`): Profile & FY selector, drafts list, create draft, set primary, `DraftStatus` transitions & editable-state lock, JSON draft inputs editor with `If-Match: "rev-N"` patch, `409 Conflict` recovery banner, revision history & snapshot viewer | WI-1.2 | IN_REVIEW |
| **WI-3** | **Computation, Regime Comparison, ITR Form, Readiness & PDF Reports** | WI-2 | IN_REVIEW |
| WI-3.1 | Create `src/app/features/tax-filing/components/itr-computation-panel/` (`.ts`, `.html`, `.spec.ts`): Compute tax, compare regimes, ITR form verdicts & schedule cells, completeness, document checklist, computation history & PDF report download | WI-2.1 | IN_REVIEW |
| **WI-4** | **Destructive Profile Erasure Safeguard (`202 Accepted` Receipt)** | WI-1 | IN_REVIEW |
| WI-4.1 | Create `src/app/features/tax-filing/components/itr-profile-erasure-panel/` (`.ts`, `.html`, `.spec.ts`): Pre-erasure PDF reminder + jump CTA, typed profile-name confirmation, Danger `ConfirmDialogService`, duplicate-submit lock, zero auto-retry, `202 Accepted` `ErasureReceipt` display (UTC timestamps, DPDP r.8(3) notice) + Copy Receipt, Demo guard | WI-1.2 | IN_REVIEW |
| **WI-5** | **`TaxFilingComponent` 4th Tab Integration & Full Verification** | WI-2, WI-3, WI-4 | IN_REVIEW |
| WI-5.1 | Wire 4th tab **`ITR Workspace`** (`value: 'workspace'`) into `TaxFilingComponent` (`ui-tabs`), share `taxProfiles` & `(profileErased)` refresh hook, update `tax-filing.component.spec.ts`, and verify `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` | WI-2.1, WI-3.1, WI-4.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 6 granular Milestone 1 work items (`WI-1.1`–`WI-5.1`) in strict dependency order for Phase 2 Planning. |

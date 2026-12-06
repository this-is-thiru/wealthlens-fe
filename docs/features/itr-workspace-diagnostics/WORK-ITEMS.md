# Work Items — ITR Workspace Milestone 3 (`itr-workspace-diagnostics`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Milestone 3 Models & `ItrDiagnosticsService`** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/tax-filing/models/itr-workspace-m3.model.ts` (all 13 Milestone 3 DTOs, request/query interfaces, `isValidRupeeAmountString` validator) | — | IN_REVIEW |
| WI-1.2 | Create `src/app/features/tax-filing/services/itr-diagnostics.service.ts` + `itr-diagnostics.service.spec.ts` (all 13 endpoints, `employment` & optional `asOf` params, Demo `GET` fixtures & strict Demo `POST` blocking) | WI-1.1 | IN_REVIEW |
| **WI-2** | **Standalone `ItrDiagnosticsPanelComponent`** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `src/app/features/tax-filing/components/itr-diagnostics-panel/` (`.ts`, `.html`, `.spec.ts`): 4 grouped tool tabs (**Planning & Optimiser** \| **Forecast & TDS** \| **Reconciliation & Dept Figures** \| **Calendar, Onboarding & Claims**), 0-based `employment` & `asOf` controls, `DraftOptimisationRequest` & `DraftFirstFigureRequest` validation, RFC 9457 error handling & retry, Demo guards | WI-1.2 | IN_REVIEW |
| **WI-3** | **Tab 4 5th Section Sub-Tab Integration & Verification** | WI-2 | IN_REVIEW |
| WI-3.1 | Add 5th section sub-tab **`Diagnostics & Planning`** (`id: 'diagnostics'`) into `ItrWorkspacePanelComponent`, wire `(firstFigureCreated)` draft refresh, update `itr-workspace-panel.component.spec.ts`, and verify `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` | WI-2.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 4 granular Milestone 3 work items (`WI-1.1`–`WI-3.1`) in strict dependency order for Phase 2 Planning. |

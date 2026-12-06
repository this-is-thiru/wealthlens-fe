# Work Items — Admin Operations Console — Milestone 3 (`admin-instruments-holdings`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Holdings & Instruments Models, Validators & `AdminInstrumentsService`** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/admin/models/admin-instruments.model.ts` (`AdminHoldingAsset`, `InstrumentAliasKind`, `InstrumentAliasRequest`, `InstrumentAliasResponse`, `InstrumentBondFactsRequest`, `InstrumentBondFactsResponse`, `InstrumentFundSharesRequest`, `InstrumentFundSharesResponse`, `RegistrationReport`, `isValidFinancialYear`, `isValidBasisPoints`) and `src/app/features/admin/services/admin-instruments.service.ts` + `.spec.ts` covering all 8 `/api/v1/admin/portfolio/*` endpoints | — | IN_REVIEW |
| **WI-2** | **`AdminInstrumentsPanelComponent` (4 Sub-Views & Atomic Registration Safeguards)** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `src/app/features/admin/components/admin-instruments-panel/admin-instruments-panel.component.{ts,html,spec.ts}` with 4 segmented sub-tabs: User Holdings (`stocks` & `mutual-funds`), Aliases (`ISIN` vs broker conditional `brokerName`), Bond Facts (`listed`, `marketLinked`), and Fund Shares (`YYYY-YYYY` `taxYear` + 5 integer basis-point fields `0`–`10000`), paginated registries, confirmation dialogs, and `{ created, skipped }` receipts | WI-1.1 | IN_REVIEW |
| **WI-3** | **Integrate 6th `Holdings & Instruments` Tab into `AdminConsoleComponent`** | WI-2 | IN_REVIEW |
| WI-3.1 | Add `{ label: 'Holdings & Instruments', value: 'holdings-instruments', icon: 'Layers' }` tab to `AdminConsoleComponent` (preserving all 5 Milestone 1–2 tabs & `[authGuard, blockDemoGuard, superUserGuard]`) + update `admin-console.component.spec.ts` | WI-2.1 | IN_REVIEW |
| **WI-4** | **Full Verification & Implementation Notes** | WI-3 | IN_REVIEW |
| WI-4.1 | Run `npm run format:changed` (×2), `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` (Rule 11 Docker-free), and write `04-implementation-notes.md` | WI-3.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake (Milestone 3). |
| 1.1 | 2026-12-07 | Populated 4 granular work items (`WI-1.1`–`WI-4.1`) in strict dependency order for Phase 2 Planning (Milestone 3, tracing all 8 Holdings & Instruments endpoints). |
| 1.2 | 2026-12-07 | Phase 2 approved; Phase 3 Design (`03-design.md`) completed for Milestone 3 (`WI-1.1`–`WI-4.1` remain `TODO` until Phase 4 approval). |
| 1.3 | 2026-12-07 | Phase 4 approved; all 4 sub-items remain `IN_REVIEW` through Phase 5 Manual Test Checklist (`05-manual-test-cases.md`) until Phase 6 completion. |
| 1.4 | 2026-12-07 | Phase 5 approved; Phase 6 Commit & Push Preparation complete (read-only Git audit + 3-commit manifest); awaiting explicit approval to commit & push. |

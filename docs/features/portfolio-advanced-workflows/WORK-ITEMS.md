# Work Items — Portfolio Advanced Workflows (`portfolio-advanced-workflows`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Models & Service Layer (6 `@MeApi` Endpoints)** | — | IN_REVIEW |
| WI-1.1 | Create `src/app/features/investments-tracking/models/portfolio-workflows.model.ts` (all DTOs, `BrokerName`, `AcquisitionMode`, `PropertyKind`, `PropertyExpense`, `PropertySaleRequest`, `PropertySaleResponse`, `OutsourcedTradeMoveResponse`) | — | IN_REVIEW |
| WI-1.2 | Create `PortfolioWorkflowsService` + `.spec.ts` (5 endpoints with `responseType: 'text'` where required, Demo `GET` fixture, Demo write/upload guards) and add `moveOutsourcedFromOwn()` to `AccountHolderService` + `.spec.ts` | WI-1.1 | IN_REVIEW |
| **WI-2** | **Broker Tradebook Import & Start Date Panel (`/upload-transactions`)** | WI-1 | IN_REVIEW |
| WI-2.1 | Create `BrokerImportPanelComponent` (`.ts`, `.html`, `.spec.ts`) and mount inside `UploadTransactionsComponent` without altering existing template upload logic | WI-1.2 | IN_REVIEW |
| **WI-3** | **Outsourced Trade Move (`AccountHoldersPanelComponent`)** | WI-1 | IN_REVIEW |
| WI-3.1 | Extend `AccountHoldersPanelComponent` (`.ts`, `.html`, `.spec.ts`) with Danger-confirmed **Move Outsourced Trades** action on non-own holders, impact summary (`lots`, `transactions`, `tradeOutcomes`), and Demo guard | WI-1.2 | IN_REVIEW |
| **WI-4** | **Property Sales Panel (`/investments`) & Full Verification** | WI-1 | IN_REVIEW |
| WI-4.1 | Create `PropertySalesPanelComponent` (`.ts`, `.html`, `.spec.ts`) with paginated list, Create form (conditional `previousOwner` for `GIFT`/`WILL`/`INHERITANCE`, expense map), Danger delete, mount in `InvestmentsComponent`, and verify `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build` | WI-2.1, WI-3.1 | IN_REVIEW |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 5 granular work items (`WI-1.1`–`WI-4.1`) in strict dependency order for Phase 2 Planning. |

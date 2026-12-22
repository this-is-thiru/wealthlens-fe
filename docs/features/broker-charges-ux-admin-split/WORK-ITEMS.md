# Work Items — Broker Charges User Workflow Improvement, Admin Separation & Backend Alignment

**Progress:** 10 / 10 done
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| WI-1 | Align models, enums & `BrokerChargesService` with backend `master` (`072c1b52`) | DONE | — | 2026-12-22 | All sub-items complete |
| WI-1.1 | Align `broker-charges.model.ts` (enums, DTOs, resolution helpers) | DONE | — | 2026-12-22 | Fixed `AssetType`, added `AmountBasis`, `CHARGE_RESOLUTION_DESCRIPTIONS`, `ChargeRule`/`ChargeScheduleRequest` fields |
| WI-1.2 | Align `broker-charges.service.ts` payloads & demo mocks | DONE | WI-1.1 | 2026-12-22 | Updated `publishSchedule` (`status`, `requiresInstrumentProfile`) & `seedCharges` mock |
| WI-2 | Refactor `/broker-charges` into strictly user-only experience | DONE | WI-1 | 2026-12-22 | All sub-items complete |
| WI-2.1 | Remove Admin mode/panels, fix 4 `<ui-select>` signal bindings (`#27`), enhance Simulator | DONE | WI-1.2 | 2026-12-22 | Zero `isSuperUser` / `@AdminApi`, 300ms debounce, auto-sync segment, Advanced options, resolution banner |
| WI-2.2 | Upgrade Charges Ledger (search, date presets, Gaps Only, Contract Note details) & Demat Accounts (`planCode`, empty state) | DONE | WI-2.1 | 2026-12-22 | Added search, FY/90d presets, reversed-date validation, Gaps Only toggle, `planCode` input |
| WI-2.3 | Add My Charge Reconciliation & Read-Only Broker Rate Cards / Fee Catalogue panels | DONE | WI-2.2 | 2026-12-22 | Lazy-loaded `@MeApi` panels with filters, broker selector, View Rules modal |
| WI-3 | Extract `AdminChargesPanelComponent` & complete `/admin/charges` | DONE | WI-1 | 2026-12-22 | All sub-items complete |
| WI-3.1 | Create standalone `AdminChargesPanelComponent` (Rate Cards/Seed/Publish/Retire/Unverified/Catalogue, Drift, AMC Billing, User Inspector) | DONE | WI-1.2 | 2026-12-22 | Covers all 12 `@AdminApi` + 3 `@MeApi` read endpoints with confirmations |
| WI-3.2 | Route `/admin/charges` to `AdminChargesPanelComponent` & clean up `AdminConsoleComponent` | DONE | WI-3.1 | 2026-12-22 | Routed directly in `admin.routes.ts`; removed ~680 lines of duplicate code & dead link |
| WI-4 | Automated tests & quality gate verification | DONE | WI-2, WI-3 | 2026-12-22 | All sub-items complete |
| WI-4.1 | Update existing specs & add `admin-charges-panel.component.spec.ts` | DONE | WI-2.3, WI-3.2 | 2026-12-22 | 118/118 test files, 550/550 tests passing |
| WI-4.2 | Run `typecheck`, `lint`, `format:check`, `test:ci`, and `build` | DONE | WI-4.1 | 2026-12-22 | All 5 local checks passed cleanly |
| WI-5 | Phase 4 Implementation Notes & Phase 5 Manual Test Checklist | DONE | WI-4 | 2026-12-22 | All sub-items complete |
| WI-5.1 | Write `04-implementation-notes.md`, `05-manual-test-cases.md` (`Not Run`), update `STATUS.md` & `BACKLOG.md` | DONE | WI-4.2 | 2026-12-22 | 34 manual test cases documented (`Not Run`) |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-22 | Initialized template in Phase 0 — Intake |
| 1.0 | 2026-12-22 | Populated WI-1 through WI-5 in Phase 2 — Planning |
| 2.0 | 2026-12-22 | Completed WI-1 through WI-5 (10/10 done) across Phases 4 & 5 |

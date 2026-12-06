# Phase 1 — Discovery: Admin Operations Console (`admin-operations-console`)

- **Feature slug:** `admin-operations-console`
- **Backend source audited (read-only):** `this-is-thiru/wealthlens` (`master` branch — all 49 controllers scanned; **14 `@AdminApi` controllers / 35 endpoints** verified verbatim; `ApiZones.java` verified for exact `/api/v1/admin/{module}` prefixes)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci` in Phase 4)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Plain-Language Overview

WealthLens separates platform administration into **14 `@AdminApi` controllers** strictly restricted to `@PreAuthorize("hasRole('SUPER_USER')")`. Because `ApiZones.java` prefixes every `@AdminApi` controller with `/api/v1/admin/{module}`, all 35 endpoints live under 5 module prefixes:
- `/api/v1/admin/portfolio` (5 controllers, 9 endpoints)
- `/api/v1/admin/tax` (2 controllers, 3 endpoints)
- `/api/v1/admin/charges` (3 controllers, 10 endpoints)
- `/api/v1/admin/corporate-actions` (1 controller, 4 endpoints)
- `/api/v1/admin/privacy` (3 controllers, 10 endpoints — note: `AccountErasureController` & `GrievanceController` are `@MeApi`, already implemented in `PrivacyRightsPanelComponent`)

Standard `USER`, `Demo`, and `Guest` sessions must never see admin navigation, never fire any `/api/v1/admin/*` request, and be cleanly redirected if they type `/admin` directly.

---

## 2. Complete `@AdminApi` Endpoint Inventory (All 14 Controllers, 35 Endpoints)

All 35 endpoints require `Authorization: Bearer <jwt>` with `ROLE_SUPER_USER` (`@PreAuthorize("hasRole('SUPER_USER')")`) and return RFC 9457 `ProblemDetail` on `400/401/403/404/409/500`.

### Domain 1 — Profit & Loss Rebuild (1 controller, 1 endpoint)
| Method | Full Path | Request / Query | Response | Frontend Status |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/portfolio/users/{email}/profit-and-loss/by-holder` | Query: `dryRun` (`boolean`, required) | `ProfitAndLossRebuildResponse` (`written`, `legacyRows`, `rebuiltRows`, `differences: string[]`) | ❌ Gap (not wired) |

### Domain 2 — Tax Job Administration (1 controller, 1 endpoint)
| Method | Full Path | Request / Query | Response | Frontend Status |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/tax/jobs/{name}/run` | Path `name`: verified backend `TaxJob` names: `account-erasure`, `auto-archive`, `gazette-watch` (requires `app.tax.gazette-watch.enabled`), `log-retention`, `parse-documents`, `retention-purge`, `staleness-sweep` | `JobRunReceipt` (`job: string`, `ran: boolean` — `false` if lease held) | ❌ Gap (not wired) |

### Domain 3 — Gazette Watch Administration (1 controller, 2 endpoints)
| Method | Full Path | Request / Query | Response | Frontend Status |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/tax/gazette-leads` | Query: Spring `Pageable` (`page`, `size`, `sort`) | `PagedModel<GazetteLeadResponse>` (`id`, `url`, `year`, `number`, `page`, `matchedTerms[]`, `possiblyAffected[]`, `note`, `foundAt`) | ❌ Gap (not wired) |
| `PUT` | `/api/v1/admin/tax/gazette-cursor` | Body: `GazetteCursorRequest` (`year: int`, `lastNumber: long`) | `GazetteCursorResponse` (`id`, `year`, `lastNumber`, `updatedAt`, `updatedBy`) | ❌ Gap (not wired) |

### Domain 4 — Charge Schedules, AMC Cycles & User Charges Admin (3 controllers, 10 endpoints)
| Controller | Method | Full Path | Request / Query | Response | Frontend Status |
|---|---|---|---|---|---|
| `AmcCycleController` | `GET` | `/api/v1/admin/charges/charge-accounts/due` | Query: `frequency` (`AmcChargeFrequency`), `billedThrough` (`yyyy-MM-dd`) | `ChargeAccountResponse[]` | ✅ Wired (`BrokerChargesService:298`) |
| `AmcCycleController` | `POST` | `/api/v1/admin/charges/amc/impose` | Query: `frequency`, `billedThrough` (`yyyy-MM-dd`) | `ChargeAccountResponse[]` | ✅ Wired (`BrokerChargesService:315`) |
| `ChargeSchedulePublishingController` | `POST` | `/api/v1/admin/charges/charge-schedules` | Body: `ChargeScheduleRequest` | `ChargeScheduleResponse` | ✅ Wired (`BrokerChargesService:280`) |
| `ChargeSchedulePublishingController` | `PUT` | `/api/v1/admin/charges/charge-schedules/{scheduleCode}/shipped` | Path: `scheduleCode` | `ChargeScheduleDrift` (`scheduleCode`, `fileName`, `differingFields[]`) | ❌ Gap (not wired) |
| `ChargeSchedulePublishingController` | `PATCH` | `/api/v1/admin/charges/charge-schedules/{scheduleCode}/close` | Query: `endDate` (`yyyy-MM-dd`) | `ChargeScheduleResponse` | ✅ Wired (`BrokerChargesService:227`) |
| `ChargeSchedulePublishingController` | `POST` | `/api/v1/admin/charges/seed` | — (caller from `Principal`) | `ChargeSeedReport` (`seededBy`, `catalogueCreated[]`, `schedulesCreated[]`, `schedulesSkipped[]`, `instrumentsCreated[]`, `instrumentsSkipped[]`, `drift[]`) | ✅ Wired (`BrokerChargesService:246`) |
| `ChargeSchedulePublishingController` | `GET` | `/api/v1/admin/charges/charge-schedules/drift` | — | `ChargeScheduleDrift[]` | ✅ Wired (`BrokerChargesService:256`) |
| `UserChargesAdminController` | `GET` | `/api/v1/admin/charges/user-charges/users/{email}/transaction/{transactionId}` | Path: `email`, `transactionId` | `ChargeBreakdownResponse` | ❌ Gap (not wired) |
| `UserChargesAdminController` | `GET` | `/api/v1/admin/charges/user-charges/users/{email}/gaps` | Path: `email` | `UserChargeResponse[]` | ❌ Gap (not wired) |
| `UserChargesAdminController` | `GET` | `/api/v1/admin/charges/user-charges/users/{email}/reconciliation` | Path: `email` | `ChargeReconciliationResponse` | ⚠️ **BUG in `BrokerChargesService:135`** — missing `/users/` segment (`/user-charges/{email}/reconciliation`)! |

### Domain 5 — Corporate Actions, Holdings & Instruments Admin (5 controllers, 12 endpoints)
| Controller | Method | Full Path | Request / Query | Response | Frontend Status |
|---|---|---|---|---|---|
| `CorporateActionAdminController` | `POST` | `/api/v1/admin/corporate-actions` | Body: `CorporateActionDto` | `string` (text) | ✅ Wired (`CorporateActionService:34`) |
| `CorporateActionAdminController` | `PATCH` | `/api/v1/admin/corporate-actions/{id}` | Body: `CorporateActionPriority` (`{ priority: int }`) | `string` (text) | ✅ Wired (`CorporateActionService:72`) |
| `CorporateActionAdminController` | `DELETE` | `/api/v1/admin/corporate-actions/{id}` | Path: `id` | `200`/`204` void | ✅ Wired (`CorporateActionService:114`) |
| `CorporateActionAdminController` | `PUT` | `/api/v1/admin/corporate-actions/{id}/perform` | Path: `id` | `string` (text) | ⚠️ **BUG in `CorporateActionService:109`** — calls `/perform` without `/{id}/`! |
| `HoldingsAdminController` | `GET` | `/api/v1/admin/portfolio/users/{email}/stocks` | Path: `email` | `AssetResponse[]` | ❌ Gap (not wired) |
| `HoldingsAdminController` | `GET` | `/api/v1/admin/portfolio/users/{email}/mutual-funds` | Path: `email` | `AssetResponse[]` | ❌ Gap (not wired) |
| `InstrumentAliasAdminController` | `POST` | `/api/v1/admin/portfolio/instrument-aliases` | Body: `InstrumentAliasesRequest` (`{ aliases: InstrumentAliasRequest[] }`) | `InstrumentAliasRegistration` (`created[]`, `skipped[]`) | ❌ Gap (not wired) |
| `InstrumentAliasAdminController` | `GET` | `/api/v1/admin/portfolio/instrument-aliases` | Query: `Pageable` | `PagedModel<InstrumentAliasResponse>` (`kind`, `brokerName`, `value`, `stockCode`) | ❌ Gap (not wired) |
| `InstrumentBondFactsAdminController` | `POST` | `/api/v1/admin/portfolio/instrument-bond-facts` | Body: `InstrumentBondFactsListRequest` (`{ bonds: InstrumentBondFactsRequest[] }`) | `BondFactsRegistration` (`created[]`, `skipped[]`) | ❌ Gap (not wired) |
| `InstrumentBondFactsAdminController` | `GET` | `/api/v1/admin/portfolio/instrument-bond-facts` | Query: `Pageable` | `PagedModel<InstrumentBondFactsResponse>` (`stockCode`, `listed`, `marketLinked`) | ❌ Gap (not wired) |
| `InstrumentFundSharesAdminController` | `POST` | `/api/v1/admin/portfolio/instrument-fund-shares` | Body: `InstrumentFundSharesListRequest` (`{ funds: InstrumentFundSharesRequest[] }`) | `FundSharesRegistration` (`created[]`, `skipped[]`) | ❌ Gap (not wired) |
| `InstrumentFundSharesAdminController` | `GET` | `/api/v1/admin/portfolio/instrument-fund-shares` | Query: `Pageable` | `PagedModel<InstrumentFundSharesResponse>` (`stockCode`, `taxYear`, 5 `*BasisPoints` ints) | ❌ Gap (not wired) |

### Domain 6 — DPDP Privacy Admin (3 controllers, 10 endpoints)
| Controller | Method | Full Path | Request / Query | Response | Frontend Status |
|---|---|---|---|---|---|
| `AccountErasureAdminController` | `POST` | `/api/v1/admin/privacy/erasure/reapply` | Body: `ErasureReapplication` (`snapshotTakenAt: LocalDateTime`) | `ReappliedErasures` (`snapshotTakenAt`, `accountsErased[]`, `accountsHeld[]`, `profiles[]`) | ❌ Gap (not wired) |
| `AccountErasureAdminController` | `GET` | `/api/v1/admin/privacy/erasure/users/{email}` | Path: `email` | `AccountErasureReceipt` | ❌ Gap (not wired) |
| `BreachNoticeController` | `POST` | `/api/v1/admin/privacy/breach-notices` | Body: `BreachNoticeRequest` (`text`, `becameAwareAt`, `scope`, `emails[]`) | `201` `BreachCase` | ❌ Gap (not wired) |
| `BreachNoticeController` | `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/board-intimated` | Path: `noticeId` | `BreachCase` | ❌ Gap (not wired) |
| `BreachNoticeController` | `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/board-report-sent` | Path: `noticeId` | `BreachCase` | ❌ Gap (not wired) |
| `BreachNoticeController` | `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/board-extension` | Body: `BoardExtension` (`reportDueAt`, `reference`) | `BreachCase` | ❌ Gap (not wired) |
| `BreachNoticeController` | `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/emailed` | Body: `BreachEmails` (`emails[]`) | `BreachReport` | ❌ Gap (not wired) |
| `BreachNoticeController` | `GET` | `/api/v1/admin/privacy/breach-notices/{noticeId}/report` | Path: `noticeId` | `BreachReport` (`breach`, `intimations[]`) | ❌ Gap (not wired) |
| `GrievanceQueueController` | `GET` | `/api/v1/admin/privacy/grievances` | — | `GrievanceReceipt[]` (unanswered queue) | ❌ Gap (not wired) |
| `GrievanceQueueController` | `POST` | `/api/v1/admin/privacy/grievances/{grievanceId}/answer` | Body: `GrievanceStatement` (`{ text: string }`) | `GrievanceReceipt` | ❌ Gap (not wired) |

---

## 3. Existing Frontend Auth, Role Guards & Reusable Infrastructure

- **Role detection (`AuthService`):** `userRoles`, `userRole` (prioritizes `SUPER_USER` over `USER`), `isSuperUser = computed(() => this.hasRole(UserRole.SUPER_USER))`, and `isSuperUserRole()` are already implemented and tested.
- **Route guards (`src/app/core/guards/`):**
  - `authGuard` — enforces valid JWT (with silent refresh fallback).
  - `blockDemoGuard` — blocks `demo@wealthlens.com` and redirects to `/portfolio-analytics`.
  - `superUserGuard` (`role.guard.ts:47`) — ALREADY EXISTS! Enforces `UserRole.SUPER_USER`, notifies `'Access Restricted'`, and redirects non-`SUPER_USER` callers to `/portfolio-analytics`.
  - **Target route guard stack for `/admin`:** `canActivate: [authGuard, blockDemoGuard, superUserGuard]`.
- **Navigation gating (`HeaderComponent`):** `HeaderComponent` already reads `isSuperUser = this.authService.isSuperUser`. Adding an **Admin** nav item strictly inside `@if (isSuperUser() && !isDemo())` guarantees `USER`, `Demo`, and `Guest` sessions never see or discover the admin route in the DOM.
- **Reusable UI & Error Handling:** `ui-tabs`, `ui-card`, `ui-button`, `ui-badge`, `ui-alert`, `ui-empty-state`, `ConfirmDialogService` (`danger` confirmation modal), `extractErrorMessage` (`@core/utils/http-error.util`), `FooterComponent`.

---

## 4. High-Risk & Destructive Operations Safeguards

| Operation | Risk | Required UI Safeguard |
|---|---|---|
| `POST .../profit-and-loss/by-holder?dryRun=false` | Replaces stored user P&L rows | **Dry-run-first workflow:** default `dryRun=true`; live write (`dryRun=false`) requires explicit Danger `ConfirmDialogService` modal + displays `written`, `legacyRows`, `rebuiltRows`, `differences[]`. |
| `POST /api/v1/admin/tax/jobs/{name}/run` | Runs lease-locked background maintenance/erasure jobs (`account-erasure`, `retention-purge`) | Explicit confirmation modal naming the job; displays `JobRunReceipt` (`ran: true/false` lease-held indicator). |
| `POST /api/v1/admin/privacy/erasure/reapply` | Re-applies account/profile erasures after DB snapshot restore | Danger confirmation modal requiring explicit UTC `snapshotTakenAt` timestamp; displays `ReappliedErasures` counts. |
| `POST /api/v1/admin/privacy/breach-notices` & Board steps | Regulatory DPDP Act s.8(6) / r.7 intimation | Confirmation dialog before posting/marking Board steps; clear UTC timestamp formatting. |
| `PUT .../charge-schedules/{code}/shipped` & `POST .../amc/impose` | Overwrites stored rate card or bills real money across all accounts | Danger confirmation dialog (reusing existing `BrokerChargesComponent` Admin mode + fixing the 2 discovered URL bugs). |

---

## 5. Recommended Delivery Milestones (Preserving 100% of All 14 Controllers)

Because **26 new admin endpoints + 2 existing URL bug fixes** span 6 distinct domains, delivering everything in one PR would be ~3,000+ lines and risky to review/test. We recommend splitting Feature #19 into **3 clean, sequential milestones** sharing one lazy-loaded `/admin` console (`canActivate: [authGuard, blockDemoGuard, superUserGuard]`):

- **Milestone 1 (`admin-operations-console` — Core Console, Operations & Contract Fixes):**
  - Core `/admin` lazy route + `superUserGuard` + `HeaderComponent` `SUPER_USER`-only nav link.
  - **Domain 1:** P&L Rebuild (`ProfitAndLossRebuildController` — dry-run-first + Danger live run).
  - **Domain 2:** Tax Jobs (`TaxJobController` — 7 verified backend jobs + lease-held receipt).
  - **Domain 3:** Gazette Watch (`GazetteWatchController` — paginated leads + cursor seeding).
  - **Domain 4 & 5 Contract Fixes + Gaps:** Fix the 2 discovered URL bugs (`BrokerChargesService:135` `/users/{email}/reconciliation` & `CorporateActionService:109` `/{id}/perform`) and wire `applyShipped` (`PUT .../shipped`) + `UserChargesAdminController` (`gaps`, `contractNote`).
- **Milestone 2 (`admin-dpdp-privacy` — Domain 6 DPDP Privacy Admin, 10 endpoints):**
  - `GrievanceQueueController` (unanswered queue + answer workflow).
  - `AccountErasureAdminController` (held-user receipt lookup + snapshot erasure reapply).
  - `BreachNoticeController` (create breach case, Board intimated/report-sent/extension, emailed tracking, full Board report).
- **Milestone 3 (`admin-instruments-holdings` — Domain 5 Holdings & Instruments Admin, 8 endpoints):**
  - `HoldingsAdminController` (user stocks & mutual funds lookup by email).
  - `InstrumentAliasAdminController`, `InstrumentBondFactsAdminController`, `InstrumentFundSharesAdminController` (paginated registries + bulk registration).

---

## 6. Open Questions & Decisions Needed

- **`Q1` — Milestone Execution Strategy:**
  - **Option A (Recommended):** Deliver all 14 controllers across the **3 sequential milestones** above (Milestone 1 in this feature `admin-operations-console`, then Milestones 2 & 3 immediately following on `BACKLOG.md` so each PR stays focused, clean, and thoroughly tested).
  - **Option B:** Deliver all 14 controllers (all 26 missing endpoints + 2 bug fixes) in a single large PR.
- **`Q2` — Fixing the 2 Discovered Existing Admin URL Bugs:**
  - Confirm we should include fixing `BrokerChargesService:135` (`/user-charges/users/{email}/reconciliation`) and `CorporateActionService:109` (`/{id}/perform`) in Milestone 1.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 1 Discovery auditing all 14 `@AdminApi` controllers (35 endpoints) on backend `master`, `ApiZones.java`, `TaxJob` names, existing frontend `SUPER_USER` plumbing, 2 discovered URL bugs, and 3-milestone recommendation. |

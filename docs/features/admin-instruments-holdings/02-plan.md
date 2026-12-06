# Phase 2 — Planning: Admin Operations Console — Milestone 3: Holdings & Instruments Admin (`admin-instruments-holdings`)

- **Feature slug:** `admin-instruments-holdings` (Milestone 3 of 3 — final `@AdminApi` `SUPER_USER` Console milestone)
- **Approved decisions:** `Q0` GRANTED (Rule 7 Vitest waiver), Phase 1 Discovery approved
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Architecture, Security & UI Integration

- **Security Boundary (Reused, Zero Weakening):**
  - Mounted strictly inside existing `/admin` lazy route (`canActivate: [authGuard, blockDemoGuard, superUserGuard]`) and `HeaderComponent` (`isSuperUser() && !isDemo()`).
  - Zero Demo/mock fallback in `AdminInstrumentsService`; zero `/api/v1/admin/portfolio/*` calls for `Guest`, `Demo`, or `USER`.
- **Component Structure (`src/app/features/admin/`):**
  - Preserve all 5 Milestone 1–2 tabs in `AdminConsoleComponent` untouched (`pnl-rebuild`, `tax-jobs`, `gazette-watch`, `charges-admin`, `dpdp-privacy`).
  - Add 6th tab `{ label: 'Holdings & Instruments', value: 'holdings-instruments', icon: 'Layers' }` rendering standalone `<app-admin-instruments-panel>`.
  - `AdminInstrumentsPanelComponent` uses `ui-tabs variant="segmented"` with 4 sub-views:
    1. **User Holdings** (`holdings` — stocks & mutual funds lookup by email)
    2. **Aliases** (`aliases` — paginated registry + atomic registration form)
    3. **Bond Facts** (`bonds` — paginated registry + atomic registration form)
    4. **Fund Shares** (`funds` — paginated registry + atomic registration form)
- **Reuse:** Reuses `PagedAdminResponse<T>` from `admin-operations.model.ts`, `ALLOWED_BROKERS` / `BrokerName` from `@models/asset-request.model`, `ConfirmDialogService`, `extractErrorMessage`, `ui-tabs`, `ui-card`, `ui-button`, `ui-badge`, `ui-empty-state`, and verified Lucide icons (`Layers`, `Briefcase`, `FileText`, `Database`, `RotateCw`, `AlertTriangle`, `CheckCircle2`, `Search`).

---

## 2. Exact Service, Models & Endpoint Traceability (All 8 Endpoints)

`AdminInstrumentsService` (`src/app/features/admin/services/admin-instruments.service.ts`), base `${baseurl.getBaseUrl()}/api/v1/admin/portfolio`:

| # | Sub-view | Method | Path | Request / Validation | Response | Safeguard |
|---|---|---|---|---|---|---|
| 1 | User Holdings | `GET` | `/users/{email}/stocks` | Valid email path param | `AdminHoldingAsset[]` | Read-only + inline Retry |
| 2 | User Holdings | `GET` | `/users/{email}/mutual-funds` | Valid email path param | `AdminHoldingAsset[]` | Read-only + inline Retry |
| 3 | Aliases | `GET` | `/instrument-aliases` | `page`, `size` (`Pageable`) | `PagedAdminResponse<InstrumentAliasResponse>` | Paginated + inline Retry |
| 4 | Aliases | `POST` | `/instrument-aliases` | `{ aliases: InstrumentAliasRequest[] }` (`kind`: `ISIN \| SCRIP_CODE \| BROKER_SYMBOL`; `brokerName: null` for `ISIN`, required `BrokerName` for `SCRIP_CODE`/`BROKER_SYMBOL`; `value`, `stockCode` `@NotBlank`) | `RegistrationReport` (`{ created: string[], skipped: string[] }`) | Confirmation dialog + in-flight lock + refreshes list |
| 5 | Bond Facts | `GET` | `/instrument-bond-facts` | `page`, `size` (`Pageable`) | `PagedAdminResponse<InstrumentBondFactsResponse>` | Paginated + inline Retry |
| 6 | Bond Facts | `POST` | `/instrument-bond-facts` | `{ bonds: InstrumentBondFactsRequest[] }` (`stockCode` `@NotBlank`, `listed: boolean`, `marketLinked: boolean`) | `RegistrationReport` (`{ created: string[], skipped: string[] }`) | Confirmation dialog + in-flight lock + refreshes list |
| 7 | Fund Shares | `GET` | `/instrument-fund-shares` | `page`, `size` (`Pageable`) | `PagedAdminResponse<InstrumentFundSharesResponse>` | Paginated + inline Retry |
| 8 | Fund Shares | `POST` | `/instrument-fund-shares` | `{ funds: InstrumentFundSharesRequest[] }` (`stockCode` `@NotBlank`, `taxYear` consecutive `YYYY-YYYY`, 5 integer `*BasisPoints` each `0`–`10000`, `0` never omitted) | `RegistrationReport` (`{ created: string[], skipped: string[] }`) | Confirmation dialog + in-flight lock + refreshes list |

- **Validation Helpers (`admin-instruments.model.ts`):**
  - `isValidFinancialYear(taxYear: string): boolean` — matches `/^(\d{4})-(\d{4})$/` AND `Number(end) === Number(start) + 1` (e.g., `2025-2026` valid; `2025-2027` or `FY26` rejected).
  - `isValidBasisPoints(value: number): boolean` — `Number.isInteger(value) && value >= 0 && value <= 10000`.
- **Error Handling & Retry Policy:** RFC 9457 `ProblemDetail` surfaced via `extractErrorMessage` inside `role="alert"`. Read-only `GET` queries expose inline **Retry**; mutating `POST` registrations never auto-retry and lock buttons via `[loading]`/`[disabled]` while in-flight.

---

## 3. Testing & Acceptance Criteria (`Q0` Waiver)

- `admin-instruments.service.spec.ts`: Verifies all 8 endpoints (HTTP methods, URL encoding, query params, exact request payloads including `brokerName: null` for `ISIN`, and response types — 100% coverage).
- `admin-instruments-panel.component.spec.ts`:
  - Holdings lookup for both `stocks` and `mutual-funds` + email validation.
  - Alias registration: enforces `brokerName: null` for `ISIN` and requires `brokerName` for `SCRIP_CODE`/`BROKER_SYMBOL`, confirmation cancel/confirm, and `{ created, skipped }` display.
  - Bond facts registration: validates `stockCode`, submits `listed` & `marketLinked` booleans, displays `{ created, skipped }`.
  - Fund shares registration: validates consecutive `YYYY-YYYY` `taxYear` (`2025-2026` ok, `2025-2027` rejected) and `0`–`10000` integer basis points across all 5 fields, submits with `0` for unused shares, displays `{ created, skipped }`.
- `admin-console.component.spec.ts`: Verifies 6th tab (`holdings-instruments`) mounts `<app-admin-instruments-panel>` without regressing any of the 5 Milestone 1–2 tabs.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 2 Plan for Milestone 3 (`admin-instruments-holdings`): all 8 Holdings & Instruments endpoints, exact `ISIN`/broker & `taxYear`/basis-point validations, 6th `/admin` tab architecture, and Vitest test plan. |

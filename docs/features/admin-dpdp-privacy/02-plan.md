# Phase 2 — Planning: Admin Operations Console — Milestone 2: DPDP Privacy Admin (`admin-dpdp-privacy`)

- **Feature slug:** `admin-dpdp-privacy` (Milestone 2 of 3; Milestone 3 `admin-instruments-holdings` remains queued separately on `docs/BACKLOG.md`)
- **Approved decisions:** `Q0` GRANTED (Rule 7 Vitest waiver), Phase 1 v1.1 UTC timestamp contract approved
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Architecture, Security & UI Integration

- **Security Boundary (Reused, Zero Weakening):**
  - Mounted strictly inside existing `/admin` lazy route (`canActivate: [authGuard, blockDemoGuard, superUserGuard]`) and `HeaderComponent` (`isSuperUser() && !isDemo()`).
  - Zero Demo/mock fallback in `AdminPrivacyService`; zero `/api/v1/admin/privacy/*` requests for `Guest`, `Demo`, or `USER`.
- **Component Structure (`src/app/features/admin/`):**
  - Preserve all 4 Milestone 1 tabs in `AdminConsoleComponent` (`pnl-rebuild`, `tax-jobs`, `gazette-watch`, `charges-admin`).
  - Add 5th tab `{ label: 'DPDP Privacy', value: 'dpdp-privacy', icon: 'Lock' }` rendering standalone `<app-admin-privacy-panel>`.
  - `AdminPrivacyPanelComponent` uses `ui-tabs variant="segmented"` with 3 sub-views:
    1. **Grievance Queue** (`grievances`)
    2. **Account Erasure** (`erasure`)
    3. **Breach Notices** (`breaches`)
- **Reused Primitives & Utilities:** `ui-tabs`, `ui-card`, `ui-button`, `ui-badge`, `ui-empty-state`, `ConfirmDialogService`, `extractErrorMessage` (`@core/utils/http-error.util`), verified Lucide icons (`Lock`, `Mail`, `Shield`, `AlertTriangle`, `CheckCircle2`, `RotateCw`, `Search`, `Clock`, `FileText`).

---

## 2. Shared UTC Timestamp Utility (`src/app/features/admin/utils/admin-datetime.util.ts`)

- **Contract:** Backend `@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss")` represents UTC with no trailing `Z` and mandatory seconds.
- **Functions:**
  - `formatDateAsBackendUtc(date: Date): string` — formats using `getUTCFullYear()`..`getUTCSeconds()` as `YYYY-MM-DDTHH:mm:ss`.
  - `localDateTimeInputToBackendUtc(localValue: string): { utc: string } | { error: string }` — parses `YYYY-MM-DDTHH:mm[:ss]`, constructs `new Date(y, m - 1, d, hh, mm, ss, 0)` (browser-local timezone), verifies round-trip wall-clock components (`getFullYear() === y && getMonth() === m - 1 && getDate() === d && getHours() === hh && getMinutes() === mm`) to detect **non-existent DST spring-forward local times** (rejecting with a clear validation message rather than silently shifting), and returns `formatDateAsBackendUtc(localDate)`.
  - `formatUtcDisplay(utcIso: string | null | undefined): string` — displays returned backend UTC timestamps explicitly labelled with `UTC` (e.g., `2026-12-06 20:00:00 UTC`) or `—` when null/absent.
- **UI Semantics:**
  - Every datetime input uses `<input type="datetime-local" step="1">` labelled **Local time (converted to UTC)**.
  - Displays a live `UTC payload: YYYY-MM-DDTHH:mm:ss` preview beneath the input AND includes the exact UTC payload string inside every Danger confirmation dialog.
  - Note on DST fall-back ambiguous times: browser `Date` resolves repeated fall-back wall-clock times deterministically to the OS/ICU standard rule, and the live UTC preview lets the `SUPER_USER` verify the exact UTC instant before confirming.

---

## 3. Exact Service & Endpoint Traceability (All 10 Endpoints)

`AdminPrivacyService` (`src/app/features/admin/services/admin-privacy.service.ts`), base `${baseurl.getBaseUrl()}/api/v1/admin/privacy`:

| # | Sub-section | Method | Path | Request / Validation | Response | Safeguard |
|---|---|---|---|---|---|---|
| 1 | Grievance Queue | `GET` | `/grievances` | — | `AdminGrievanceReceipt[]` | Safe inline Retry on error |
| 2 | Grievance Queue | `POST` | `/grievances/{grievanceId}/answer` | `{ text }` (`@NotBlank`) | `AdminGrievanceReceipt` | Inline answer form + confirm / disabled while in-flight; removes answered item from queue |
| 3 | Account Erasure | `GET` | `/erasure/users/{email}` | Valid email path param | `AccountErasureReceipt` | Safe read-only lookup |
| 4 | Account Erasure | `POST` | `/erasure/reapply` | `{ snapshotTakenAt }` (UTC `yyyy-MM-dd'T'HH:mm:ss`) | `ReappliedErasures` | **Danger `ConfirmDialogService`** showing exact UTC `snapshotTakenAt` |
| 5 | Breach Notices | `POST` | `/breach-notices` | `BreachNoticeRequest` (4 `@NotBlank` text fields, UTC `becameAwareAt`, `scope`, `emails[]` required iff `LISTED`) | `201` `BreachCase` | **Danger `ConfirmDialogService`** showing scope + UTC `becameAwareAt`; auto-captures `BreachCase.id` and loads report |
| 6 | Breach Notices | `GET` | `/breach-notices/{noticeId}/report` | Non-blank `noticeId` | `BreachReport` | Safe read-only lookup + Retry |
| 7 | Breach Notices | `POST` | `/breach-notices/{noticeId}/board-intimated` | Path `noticeId` | `BreachCase` | **Danger `ConfirmDialogService`** naming `noticeId`; refreshes report |
| 8 | Breach Notices | `POST` | `/breach-notices/{noticeId}/board-report-sent` | Path `noticeId` | `BreachCase` | **Danger `ConfirmDialogService`** naming `noticeId`; refreshes report |
| 9 | Breach Notices | `POST` | `/breach-notices/{noticeId}/board-extension` | `{ reportDueAt (UTC), reference (@NotBlank) }` | `BreachCase` | **Danger `ConfirmDialogService`** showing UTC `reportDueAt` & reference; refreshes report |
| 10 | Breach Notices | `POST` | `/breach-notices/{noticeId}/emailed` | `{ emails: string[] (@NotEmpty) }` (comma/newline parsed) | `BreachReport` | Confirmation dialog showing recipient count; updates report in place |

- **Error Handling & Retry Policy:** All 10 calls surface RFC 9457 `ProblemDetail` via `extractErrorMessage` inside `role="alert"`. Read-only queries (`GET /grievances`, `GET /breach-notices/{id}/report`) expose inline **Retry**; mutating `POST` operations **never** auto-retry and lock buttons via `[loading]`/`[disabled]` while in-flight.

---

## 4. Testing & Acceptance Criteria (`Q0` Waiver)

- `admin-datetime.util.spec.ts`:
  - Positive non-UTC offset crossing date boundary backwards (`+05:30`: `2026-12-07T01:30:15` → `2026-12-06T20:00:15`).
  - Negative non-UTC offset crossing date boundary forwards (`-05:00`: `2026-12-06T21:30:00` → `2026-12-07T02:30:00`).
  - Explicit seconds preserved (`:45`) vs omitted seconds defaulted to `:00` after UTC conversion.
  - Month/year boundary crossing (`2027-01-01T00:30` at `+05:30` → `2026-12-31T19:00:00`).
  - Malformed input & DST spring-forward skipped-hour validation rejection.
  - `formatUtcDisplay` explicit `UTC` labeling and null handling.
- `admin-privacy.service.spec.ts`: Exact HTTP method, URL encoding, request payload, and response typing for all 10 endpoints (100% coverage).
- `admin-privacy-panel.component.spec.ts` & `admin-console.component.spec.ts`:
  - 5th tab (`dpdp-privacy`) renders `AdminPrivacyPanelComponent` without regressing the 4 Milestone 1 tabs.
  - Grievance queue load, validation, answer submission, and queue removal.
  - Erasure lookup + Danger-confirmed reapply (cancel fires 0 HTTP calls; confirm sends converted UTC `snapshotTakenAt`).
  - Breach creation (`LISTED` email validation vs `EVERY_REGISTERED_USER`), `BreachCase.id` capture, all 4 Board/emailed milestone actions with confirmation, and report lookup by `noticeId`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 2 Plan for Milestone 2 (`admin-dpdp-privacy`): all 10 DPDP Privacy endpoints, shared local-to-UTC utility with DST & date-boundary validation, 5th `/admin` tab architecture, Danger confirmations, and unit-test plan. |

# Phase 1 — Discovery: Admin Operations Console — Milestone 2: DPDP Privacy Admin (`admin-dpdp-privacy`)

- **Feature slug:** `admin-dpdp-privacy` (Milestone 2 of 3 in `@AdminApi` `SUPER_USER` Console roadmap)
- **Backend source audited (read-only):** `this-is-thiru/wealthlens` (`master` branch — `GrievanceQueueController`, `AccountErasureAdminController`, `BreachNoticeController`, all nested DPDP DTOs/enums, and `TCollectionUtil.DATE_TIME_FORMAT`)
- **Rule 7 Waiver (`Q0`):** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci` in Phase 4)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Plain-Language Overview

Under India's **Digital Personal Data Protection Act, 2023 (DPDP Act)** and Rules 2025, the platform owner (`SUPER_USER`) has three statutory compliance workflows under `/api/v1/admin/privacy/*`:
1. **Grievance Redressal Queue (`s.13`, `r.14(3)`):** View all unanswered user grievances with their SLA `respondBy` deadlines and record formal answers.
2. **Account Erasure Administration (`s.12(3)`, `r.8(3)`):** Look up a held/erased user's erasure receipt (their own JWT stops working upon request) and re-apply erasures/holds after a database snapshot restore (`snapshotTakenAt`).
3. **Personal Data Breach Intimation (`s.8(6)`, `r.7`):** Post a breach notice (`LISTED` emails or `EVERY_REGISTERED_USER`), track Board intimation milestones (`board-intimated`, `board-report-sent`, `board-extension`), record which affected users were emailed, and view the full Board intimation report (`BreachReport`).

---

## 2. Complete Endpoint & DTO Contracts (All 3 Controllers, 10 Endpoints)

All 10 endpoints are `@AdminApi` under `/api/v1/admin/privacy`, require `@PreAuthorize("hasRole('SUPER_USER')")`, and return RFC 9457 `ProblemDetail` on `400/401/403/404/409/500`.

> **Critical Wire-Format & Timezone Semantics (Verified in `AccountErasureService.java`, `BreachNoticeService.java`, and `TCollectionUtil.java`):**
> 1. **Backend behavior:** Every stored timestamp is generated via `LocalDateTime.now(clock.withZone(ZoneOffset.UTC))`. Incoming `snapshotTakenAt`, `becameAwareAt`, and `reportDueAt` are deserialized into naive Java `LocalDateTime` via `@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss")` (no trailing `Z`, seconds mandatory) and compared directly against UTC-stored `LocalDateTime` values **without** server-side timezone conversion.
> 2. **Why naive `:00` appending is wrong:** `<input type="datetime-local">` emits a browser-local wall-clock value (`YYYY-MM-DDTHH:mm[:ss]`). Simply appending `:00` would send local time as if it were UTC (e.g., shifting IST `+05:30` by 5.5 hours and breaking DPDP 72-hour Board clocks and snapshot-restore cutoffs).
> 3. **Chosen UI & Conversion Rule:**
>    - Inputs use `<input type="datetime-local" step="1">` clearly labelled as **Local time (converted to UTC before submission)**.
>    - Before submission, a pure helper `localDateTimeInputToBackendUtc(localValue: string)` parses the components via `new Date(year, monthIndex, day, hours, minutes, seconds)` (browser-local) and formats using `getUTCFullYear()`..`getUTCSeconds()` into exact `yyyy-MM-dd'T'HH:mm:ss` (UTC, no `Z`).
>    - Each input displays a **live UTC wire-value preview** (e.g., `UTC payload: 2026-12-06T20:00:00`) directly beneath the field and inside the Danger confirmation modal so the `SUPER_USER` verifies the exact UTC instant prior to submission.
>    - Response timestamps (`requestedAt`, `erasedFrom`, `erasedAt`, `receivedAt`, `respondBy`, `becameAwareAt`, `postedAt`, `reportDueAt`, `firstIntimatedAt`, `reportSentAt`, `readAt`, `emailedAt`) are explicitly labelled `UTC` (or formatted via the existing `formatUtcInZone` utility from `PrivacySettingsService`).
> 4. **Mandatory Regression Scenarios (Phase 4 Unit Tests & Phase 5 Manual Tests):**
>    - Non-UTC positive offset crossing a date boundary backwards (e.g., `+05:30`: `2026-12-07T01:30:15` local → `2026-12-06T20:00:15` UTC).
>    - Non-UTC negative offset crossing a date boundary forwards (e.g., `-05:00`: `2026-12-06T21:30:00` local → `2026-12-07T02:30:00` UTC).
>    - Explicit seconds preserved (`:45`) vs. omitted seconds defaulted cleanly to `:00` **after** UTC conversion.
>    - Month/year boundary crossing (e.g., `2027-01-01T00:30` at `+05:30` → `2026-12-31T19:00:00` UTC).

### 2.1 `GrievanceQueueController` (`/api/v1/admin/privacy/grievances`)
| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/privacy/grievances` | — | `GrievanceReceipt[]` | Unanswered queue (`id`, `email`, `text`, `receivedAt`, `respondBy`, `answer`, `contact`) |
| `POST` | `/api/v1/admin/privacy/grievances/{grievanceId}/answer` | Body: `{ text: string }` (`@NotBlank`) | `GrievanceReceipt` | Records answer and removes item from unanswered queue |

### 2.2 `AccountErasureAdminController` (`/api/v1/admin/privacy/erasure`)
| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/privacy/erasure/users/{email}` | Path: `email` | `AccountErasureReceipt` (`email`, `requestedAt`, `erasedFrom`, `erasedAt: string \| null`, `contact`) | Reads held/erased user's receipt |
| `POST` | `/api/v1/admin/privacy/erasure/reapply` | Body: `{ snapshotTakenAt: "yyyy-MM-dd'T'HH:mm:ss" }` (`@NotNull`, UTC) | `ReappliedErasures` (`snapshotTakenAt`, `accountsErased[]`, `accountsHeld[]`, `profiles[]`) | High-impact post-restore operation; requires Danger confirmation |

### 2.3 `BreachNoticeController` (`/api/v1/admin/privacy/breach-notices`)
| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/privacy/breach-notices` | Body: `BreachNoticeRequest` (`text: { description, consequences, mitigation, safetyMeasures }` all `@NotBlank`; `becameAwareAt` UTC; `scope: 'LISTED' \| 'EVERY_REGISTERED_USER'`; `emails: string[]`) | `201` `BreachCase` (`id`, `text`, `becameAwareAt`, `scope`, `affected[]`, `postedAt`, `board: BoardSteps`) | `emails` required when `scope === 'LISTED'`; empty when `EVERY_REGISTERED_USER`; requires Danger confirmation |
| `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/board-intimated` | Path: `noticeId` | `BreachCase` | Marks Board first-intimated (`r.7(2)(a)`) |
| `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/board-report-sent` | Path: `noticeId` | `BreachCase` | Marks detailed Board report sent (`r.7(2)(b)`) |
| `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/board-extension` | Body: `BoardExtension` (`reportDueAt` UTC, `reference: string` `@NotBlank`) | `BreachCase` | Records Board-granted deadline extension |
| `POST` | `/api/v1/admin/privacy/breach-notices/{noticeId}/emailed` | Body: `BreachEmails` (`emails: string[]` `@NotEmpty`) | `BreachReport` | Records affected users emailed |
| `GET` | `/api/v1/admin/privacy/breach-notices/{noticeId}/report` | Path: `noticeId` | `BreachReport` (`breach: BreachCase`, `intimations: BreachIntimationLine[]` [`email`, `postedAt`, `readAt`, `emailedAt`]) | Note: no `GET /breach-notices` list endpoint exists on backend; admin looks up by `noticeId` (or uses the `id` returned immediately after posting) |

---

## 3. Existing Frontend Audit & Gaps

- **Already delivered (Milestone 1, PR #48):**
  - `/admin` lazy route with `canActivate: [authGuard, blockDemoGuard, superUserGuard]`.
  - `HeaderComponent` `SUPER_USER`-only `Admin` nav item (`isSuperUser() && !isDemo()`).
  - `AdminConsoleComponent` with 4 `ui-tabs` (`P&L Rebuild`, `Tax Jobs`, `Gazette Watch`, `Charges Admin`).
- **Existing `@MeApi` privacy models (`src/app/shared/components/settings/models/privacy-settings.models.ts`):** Already defines `GrievanceReceipt` — can be reused or mirrored cleanly without modifying Settings.
- **Milestone 2 Gaps:**
  - Zero frontend service methods exist for `/api/v1/admin/privacy/*`.
  - No **DPDP Privacy** tab exists in `AdminConsoleComponent` yet.
  - Because `BreachNoticeController` has no list-all endpoint, the Breach Notices workspace should both capture the newly created `BreachCase.id` automatically AND allow loading any existing breach by `noticeId` (`GET /breach-notices/{noticeId}/report`).

---

## 4. Open Questions & Decisions Needed

- **None.** Scope (all 10 DPDP Privacy Admin endpoints), placement (5th tab **DPDP Privacy** inside Milestone 1's `/admin` console with 3 sub-sections: Grievance Queue, Account Erasure Admin, Breach Notices), and `Q0` (Rule 7 Vitest waiver) are already approved.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 1 Discovery for Milestone 2 (`admin-dpdp-privacy`): all 10 DPDP Privacy `@AdminApi` endpoints, nested DTOs, `BreachScope` enum, and `TCollectionUtil.DATE_TIME_FORMAT` (`yyyy-MM-dd'T'HH:mm:ss`) verified verbatim from backend `master`. |
| 1.1 | 2026-12-07 | Revised UTC timestamp semantics: verified `AccountErasureService` & `BreachNoticeService` compare naive UTC `LocalDateTime` without server conversion; replaced naive `:00` append with true local-to-UTC conversion (`localDateTimeInputToBackendUtc`), live UTC preview, explicit UTC display rules, and timezone/date-boundary regression scenarios. |

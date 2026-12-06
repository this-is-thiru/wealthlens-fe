# Phase 5 — Manual Test Checklist: Admin Operations Console — Milestone 2: DPDP Privacy Admin (`admin-dpdp-privacy`)

- **Feature slug:** `admin-dpdp-privacy` (Milestone 2 of 3; Milestone 3 `admin-instruments-holdings` out of scope)
- **Branch:** `feature/admin-dpdp-privacy` (base `origin/development` `a072c90`)
- **Automated Verification Status (Phase 4, Docker-Free Rule 11):** `npm run verify` ✅ · `npm run test:ci` ✅ (**92/92 files, 418/418 tests, 75.85% line coverage**; `admin-privacy.service.ts`: 100%, `admin-datetime.util.ts`: 96.66%) · `npm run build` ✅ (`admin-console-component` lazy chunk 68.44 kB raw / 13.37 kB transfer).
- **Manual Execution Status:** **0 / 16 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance.

---

## 1. Authorization & 5th-Tab Integration

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-DP-01 | P0 | `SUPER_USER` access to 5th **DPDP Privacy** tab & Milestone 1 preservation | Signed in as non-Demo `SUPER_USER` | 1. Navigate to `/admin` and reload directly.<br>2. Inspect all 5 tabs (`P&L Rebuild`, `Tax Jobs`, `Gazette Watch`, `Charges Admin`, `DPDP Privacy`).<br>3. Click **DPDP Privacy**. | All 4 Milestone 1 tabs remain functional; 5th tab mounts `<app-admin-privacy-panel>` with 3 segmented sub-tabs and fires `GET /api/v1/admin/privacy/grievances`. | Not Run |
| TC-DP-02 | P0 | Guest, Demo, and ordinary `USER` denied access | Test as Guest, Demo, and `USER` | 1. Inspect header nav.<br>2. Navigate directly to `/admin`.<br>3. Inspect Network tab. | Zero Admin nav markup in DOM; guards redirect cleanly; zero `/api/v1/admin/privacy/*` requests fired. | Not Run |

---

## 2. UTC Datetime Behavior & Timezone Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-DP-03 | P0 | Positive offset (`+05:30`) backward date & year boundary crossing | Browser timezone set to `Asia/Kolkata` (`+05:30`); on Account Erasure or Breach Notices | 1. Enter `2026-12-07T01:30:15` in `datetime-local` (`step="1"`).<br>2. Enter `2027-01-01T00:30:45`.<br>3. Inspect live UTC preview and Danger confirmation dialog text. | Live preview & confirmation dialog show `2026-12-06T20:00:15` and `2026-12-31T19:00:45` (no trailing `Z`); submitted JSON matches preview verbatim. | Not Run |
| TC-DP-04 | P0 | Negative offset (`-05:00`) forward date crossing & omitted seconds | Browser timezone set to `America/New_York` (`-05:00`, standard time) | Enter `2026-12-06T21:30` (omitting seconds) and inspect live preview & submitted payload. | Live preview & payload show `2026-12-07T02:30:00` (date rolled forward to Dec 7, seconds defaulted to `:00` after UTC conversion). | Not Run |
| TC-DP-05 | P1 | DST spring-forward rejection & fall-back transparency | Browser timezone set to a DST zone (e.g., `America/New_York`) | 1. Enter non-existent spring-forward time (`2026-03-08T02:30:00`).<br>2. Enter fall-back time (`2026-11-01T01:30:00`). | 1. Spring-forward time displays `role="alert"` validation error and blocks submission.<br>2. Fall-back time displays the exact resolved `UTC payload: ...` transparently before confirmation. | Not Run |
| TC-DP-06 | P1 | Returned backend timestamps explicitly labelled `UTC` | View Grievance Queue, Erasure Receipt, and Breach Report | Inspect all rendered timestamps (`receivedAt`, `respondBy`, `requestedAt`, `erasedFrom`, `erasedAt`, `becameAwareAt`, `reportDueAt`, `postedAt`, `readAt`, `emailedAt`). | Every displayed backend timestamp ends with explicit `UTC` suffix (or `—` / `Pending` when null). | Not Run |

---

## 3. Grievance Queue (`GrievanceQueueController`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-DP-07 | P0 | Load grievance queue, validate blank answer & submit formal answer | On **DPDP Privacy → Grievance Queue** with ≥1 open grievance | 1. Click **Submit Answer** with blank textarea.<br>2. Enter formal answer and click **Submit Answer**. | 1. Blank answer blocked client-side inside `role="alert"`.<br>2. Valid submit sends `POST /api/v1/admin/privacy/grievances/{id}/answer` `{ text }`, removes item from queue, and shows `role="status"` confirmation. | Not Run |
| TC-DP-08 | P1 | Empty state & read-only Retry on queue failure | Simulate empty `[]` response and `500` error on `GET /grievances` | 1. Verify empty state renders cleanly.<br>2. Trigger `500`, inspect `role="alert"`, click **Retry**. | Empty state shows "No unanswered grievances"; error renders RFC 9457 detail + inline **Retry** re-fetches cleanly. | Not Run |

---

## 4. Account Erasure (`AccountErasureAdminController`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-DP-09 | P0 | Lookup held-user erasure receipt by email | On **DPDP Privacy → Account Erasure** | 1. Enter invalid email → click **Lookup Receipt**.<br>2. Enter valid held-user email → click **Lookup Receipt**. | 1. Invalid email blocked client-side.<br>2. `GET /api/v1/admin/privacy/erasure/users/{email}` renders account, `requestedAt`, `erasedFrom`, `erasedAt` (or `Pending hold`), and `contact` with `UTC` labels. | Not Run |
| TC-DP-10 | P0 | Danger-confirmed erasure reapply & cancel safety | On **Account Erasure** with valid local `snapshotTakenAt` | 1. Click **Reapply Erasures** → click **Cancel** in Danger dialog.<br>2. Click **Reapply Erasures** → verify UTC timestamp in dialog → confirm. | 1. Cancel fires **zero** HTTP requests.<br>2. Confirm sends `POST /api/v1/admin/privacy/erasure/reapply` `{ snapshotTakenAt: "<UTC>" }` and renders `accountsErased`, `accountsHeld`, and `profiles` counts inside `role="status"`. | Not Run |

---

## 5. Breach Notices (`BreachNoticeController` — 6 Endpoints)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-DP-11 | P0 | Post breach notice (`LISTED` vs `EVERY_REGISTERED_USER`), Danger confirm & `BreachCase.id` capture | On **DPDP Privacy → Breach Notices** | 1. Leave any of 4 text fields blank → submit.<br>2. Select `LISTED` with empty emails → submit.<br>3. Fill all 4 fields + local `becameAwareAt` + emails → click **Post Breach Notice** → Cancel → Confirm.<br>4. Switch scope to `EVERY_REGISTERED_USER` and verify emails textarea hides. | Validation blocks incomplete forms; Cancel fires 0 requests; Confirm sends `POST /api/v1/admin/privacy/breach-notices` with UTC `becameAwareAt`, captures returned `BreachCase.id` into lookup field, and auto-loads `GET /{noticeId}/report`. | Not Run |
| TC-DP-12 | P0 | Report lookup by `noticeId` & read-only Retry | On **Breach Notices** | 1. Enter existing `noticeId` → click **Load Report**.<br>2. Simulate `404`/`500` and click **Retry**. | `GET /api/v1/admin/privacy/breach-notices/{noticeId}/report` displays Board summary cards + intimations table; error shows RFC 9457 detail + inline **Retry**. | Not Run |
| TC-DP-13 | P0 | Board milestones (`board-intimated`, `board-report-sent`, `board-extension`) & Danger cancel safety | Breach report loaded on **Breach Notices** | 1. Click **Mark Board Intimated** → Cancel → Confirm.<br>2. Click **Mark Board Report Sent** → Confirm.<br>3. Enter extended local due date + Board reference → click **Record Extension** → verify UTC payload in dialog → Confirm. | Each action requires Danger confirmation; Cancel fires 0 requests; Confirm sends exact `POST` to `/board-intimated`, `/board-report-sent`, and `/board-extension` (`{ reportDueAt: "<UTC>", reference }`) and refreshes report. | Not Run |
| TC-DP-14 | P0 | Record affected users emailed (`POST /{noticeId}/emailed`) | Breach report loaded | 1. Submit empty emailed list.<br>2. Enter affected user email(s) → click **Record Emailed** → Confirm. | Empty list blocked client-side; Confirm sends `POST /api/v1/admin/privacy/breach-notices/{noticeId}/emailed` `{ emails }` and updates intimations table with UTC `emailedAt`. | Not Run |

---

## 6. API Safeguards, Accessibility, Responsiveness & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-DP-15 | P1 | RFC 9457 errors, no auto-retry on mutations & duplicate-submit lock | On **DPDP Privacy** with throttled network (`Slow 3G`) | Submit a mutating action and attempt a second click while in-flight; simulate `400`/`403`/`500`. | Button displays spinner and `[disabled]` while in-flight (zero duplicate POSTs); failed mutations never auto-retry and surface RFC 9457 `detail` in `role="alert"`. | Not Run |
| TC-DP-16 | P1 | Keyboard navigation, ARIA, responsiveness & Milestone 1 regression | On `/admin` across `1440px`, `768px`, and `375px` | 1. Tab through main tabs, segmented sub-tabs, all inputs/textareas, and Danger dialogs.<br>2. Switch back to Milestone 1 tabs (`P&L Rebuild`, `Tax Jobs`, `Gazette Watch`, `Charges Admin`). | Paired `<label for>`, `scope="col"` on intimations `<th>`, `role="alert"` / `role="status"`, clean mobile stacking with `overflow-x-auto`, and zero regressions in Milestone 1 tabs. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 11 (`TC-DP-01`, `02`, `03`, `04`, `07`, `09`, `10`, `11`, `12`, `13`, `14`) | 0 | 11 |
| **P1 (High)** | 5 (`TC-DP-05`, `06`, `08`, `15`, `16`) | 0 | 5 |
| **Total** | **16** | **0** | **16** |

**Riskiest areas to test first:**
1. **`TC-DP-03`–`TC-DP-05` (UTC conversion & DST):** Verify browser-local datetime converts accurately to UTC `yyyy-MM-dd'T'HH:mm:ss` across date/year boundaries and rejects DST spring-forward gaps.
2. **`TC-DP-10`, `TC-DP-11`, `TC-DP-13` (Danger confirmations):** Verify cancelling fires zero HTTP writes and confirming shows the exact UTC payload before submission.
3. **`TC-DP-01` & `TC-DP-02` (`SUPER_USER` boundary):** Verify Guest, Demo, and `USER` cannot reach `/admin` or trigger any `/api/v1/admin/privacy/*` request.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 5 Manual Test Checklist (`TC-DP-01`–`TC-DP-16`, all `Not Run`) for Milestone 2 (`admin-dpdp-privacy`). |

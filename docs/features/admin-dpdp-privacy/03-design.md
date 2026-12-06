# Phase 3 — Design: Admin Operations Console — Milestone 2: DPDP Privacy Admin (`admin-dpdp-privacy`)

- **Feature slug:** `admin-dpdp-privacy` (Milestone 2 of 3; Milestone 3 `admin-instruments-holdings` remains future work)
- **Design system reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-*` primitives, `ConfirmDialogService`, and verified PascalCase Lucide icons from `src/app/core/icons/lucide-icons.ts`)
- **Modelled on existing page:** Milestone 1 `/admin` (`AdminConsoleComponent`) + Settings `PrivacyRightsPanelComponent`

---

## 1. Admin Console Integration (5th Tab — `DPDP Privacy`)

```text
+----------------------------------------------------------------------------------+
| /admin (canActivate: [authGuard, blockDemoGuard, superUserGuard])                |
| ui-tabs (variant="underline", ariaLabel="Admin operations sections")             |
|  [ P&L Rebuild ] [ Tax Jobs ] [ Gazette Watch ] [ Charges Admin ] [*DPDP Privacy*]|
+----------------------------------------------------------------------------------+
| <app-admin-privacy-panel>                                                        |
|   ui-tabs (variant="segmented", ariaLabel="DPDP privacy admin sections")         |
|   [ *Grievance Queue* ]   [ Account Erasure ]   [ Breach Notices ]               |
+----------------------------------------------------------------------------------+
```

All 4 Milestone 1 tabs remain completely unchanged; the 5th tab lazily initializes Grievance Queue on first activation.

---

## 2. Low-Fidelity Wireframes (All 3 DPDP Privacy Sub-Views)

### 2.1 Sub-View 1 — Grievance Queue (`GET /grievances`, `POST /grievances/{id}/answer`)
```text
+----------------------------------------------------------------------------------+
| UNANSWERED GRIEVANCE QUEUE (ui-card)                               [ Refresh ]   |
| (Loading / Empty: "All grievances answered" / role="alert" + inline Retry)       |
| +------------------------------------------------------------------------------+ |
| | ID: grv-42   User: investor@example.com       [ Respond By: 2026-12-20 UTC ] | |
| | Received: 2026-12-06 07:00:00 UTC                                            | |
| | "Correction needed on tax residency status"                                  | |
| | Answer*: [ textarea id="grv-answer-grv-42" ]  [ Submit Answer ]              | |
| +------------------------------------------------------------------------------+ |
| role="status": "Grievance grv-42 answered and removed from queue."               |
+----------------------------------------------------------------------------------+
```

### 2.2 Sub-View 2 — Account Erasure Admin (`GET /erasure/users/{email}`, `POST /erasure/reapply`)
```text
+--------------------------------------+  +--------------------------------------+
| ERASURE RECEIPT LOOKUP (lg:col-6)    |  | REAPPLY AFTER SNAPSHOT (lg:col-6)    |
| User Email*: [ user@example.com    ] |  | Snapshot Taken At (Local -> UTC)*:   |
| [ Lookup Erasure Receipt ]           |  |   [ datetime-local step="1"        ] |
| role="status":                       |  |   Live: "UTC payload: 2026-12-06..." |
|   Email:        user@example.com     |  |   (or role="alert" if DST-skipped)   |
|   Requested At: 2026-12-01 ... UTC   |  | [ Reapply Erasures ! ] (Danger)      |
|   Erased From:  2027-12-01 ... UTC   |  | -> ConfirmDialog showing exact UTC   |
|   Erased At:    Pending / ... UTC    |  |    snapshotTakenAt before POST       |
|   Contact:      privacy@wealthlens   |  | role="status": counts of             |
|                                      |  |   accountsErased / accountsHeld /    |
|                                      |  |   profiles reapplied                 |
+--------------------------------------+  +--------------------------------------+
```

### 2.3 Sub-View 3 — Breach Notices (All 6 `BreachNoticeController` Endpoints)
```text
+----------------------------------------------------------------------------------+
| POST NEW BREACH NOTICE (ui-card)                                                 |
|   Description*  [ textarea ]   Consequences*   [ textarea ]                      |
|   Mitigation*   [ textarea ]   Safety Measures*[ textarea ]                      |
|   Became Aware At (Local -> UTC)*: [ datetime-local step="1" ]                   |
|     Live: "UTC payload: YYYY-MM-DDTHH:mm:ss"                                     |
|   Scope*: [ LISTED | EVERY_REGISTERED_USER v ]                                   |
|   Affected Emails (shown/required when LISTED): [ comma/newline separated ]      |
|   [ Post Breach Notice ! ] (Danger ConfirmDialog showing scope + UTC timestamp)  |
|   -> Auto-captures BreachCase.id into Report Lookup & loads BreachReport         |
+----------------------------------------------------------------------------------+
| BREACH CASE & BOARD MILESTONES (ui-card)                                         |
|   Notice ID*: [ notice-id ]   [ Load Report ] (inline Retry on error)            |
|   Case Summary (role="status"):                                                  |
|     Posted: ... UTC | Aware: ... UTC | Board Due: ... UTC | Scope: LISTED        |
|     First Intimated: Pending / ... UTC  | Report Sent: Pending / ... UTC         |
|     Extension Ref: — / REF-123                                                   |
|   Board Milestone Actions (each gated by Danger ConfirmDialog):                  |
|     [ Mark Board Intimated ]   [ Mark Board Report Sent ]                        |
|   Board Extension Form:                                                          |
|     New Report Due (Local -> UTC)*: [ datetime-local step="1" ] (Live UTC prev)  |
|     Board Reference*: [ REF-2026-01 ]   [ Record Extension ! ]                   |
|   Record Emailed Users Form:                                                     |
|     Emailed Addresses*: [ a@x.com, b@x.com ]   [ Record Emailed ]                |
|   Intimations Table (overflow-x-auto):                                           |
|     Email | Posted (UTC) | Read (UTC) | Emailed (UTC)                            |
+----------------------------------------------------------------------------------+
```

---

## 3. UTC Datetime UX & Danger Confirmation Rules

- **Local Input → UTC Wire Value (`admin-datetime.util.ts`):**
  - Every `<input type="datetime-local" step="1">` explicitly states `(Local time — converted to UTC)`.
  - Live preview directly beneath each input displays `UTC payload: YYYY-MM-DDTHH:mm:ss` (computed via `localDateTimeInputToBackendUtc`) or an inline validation warning if the local wall-clock time is malformed or falls in a non-existent DST spring-forward gap.
  - All returned backend timestamps render via `formatUtcDisplay(...)` with an explicit `UTC` suffix (`YYYY-MM-DD HH:mm:ss UTC`).
- **Danger Confirmations (`ConfirmDialogService`, `tone: 'danger'`):**
  - **Reapply Erasures:** Displays exact UTC `snapshotTakenAt` before `POST /erasure/reapply`.
  - **Post Breach Notice:** Displays `scope`, recipient count (if `LISTED`), and exact UTC `becameAwareAt` before `POST /breach-notices`.
  - **Board Milestones (`board-intimated`, `board-report-sent`, `board-extension`):** Displays `noticeId` (and exact UTC `reportDueAt` + `reference` for extension) before `POST`.
  - **Record Emailed:** Displays `noticeId` and recipient count before `POST /{noticeId}/emailed`.
  - Cancelling any dialog fires **zero** HTTP requests; all action buttons bind `[loading]`/`[disabled]` while in-flight to prevent duplicate submissions.

---

## 4. Design-System Audit, Accessibility & Error Behavior

- **Allowed `@theme` Tokens (zero hard-coded colors):** `bg-surface`, `bg-surface-alt`, `border-divider`, `border-border`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-accent`, `text-success`, `bg-success/10`, `border-success/40`, `text-warning`, `text-danger`, `bg-danger/10`, `border-danger/40`.
- **Verified PascalCase Lucide Icons (`lucide-icons.ts`):** `Lock`, `Shield`, `Mail`, `AlertTriangle`, `CheckCircle2`, `RotateCw`, `Search`, `Clock`, `FileText` (zero new icons needed).
- **Accessibility & Responsiveness:**
  - Every `<input>`, `<textarea>`, and `<select>` has an explicit `id` + paired `<label for>`; every `<th>` has `scope="col"`; every non-submit button has `type="button"`.
  - Validation & RFC 9457 `ProblemDetail` errors render inside `role="alert"`; receipts and reports render inside `role="status" aria-live="polite"`.
  - Responsive 12-col desktop split stacks cleanly on mobile (`< 768px`); intimations table wraps in `overflow-x-auto`.
- **API Error & Retry Policy:** Read-only queries (`GET /grievances`, `GET /breach-notices/{id}/report`) expose inline **Retry**; mutating `POST` calls never auto-retry.

---

## 5. Endpoint & UTC Regression Traceability

- All **10** `/api/v1/admin/privacy/*` endpoints map 1:1 to `AdminPrivacyService` methods and `AdminPrivacyPanelComponent` controls.
- Unit tests (`admin-datetime.util.spec.ts`, `admin-privacy.service.spec.ts`, `admin-privacy-panel.component.spec.ts`, `admin-console.component.spec.ts`) trace positive/negative timezone offsets, date/month/year boundary crossings, explicit vs omitted seconds, DST spring-forward rejection, Danger confirmation cancel/confirm paths, and 5th-tab integration without regressing Milestone 1's 4 tabs.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-07 | Initial Phase 3 Design for Milestone 2 (`admin-dpdp-privacy`): 5th `/admin` tab integration, 3 DPDP sub-view wireframes, UTC preview & Danger confirmation UX, token/icon audit, a11y/responsive specs, and traceability. |

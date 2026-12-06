# Phase 5 — Manual Test Checklist: ITR Filing Workspace (`itr-workspace`, Milestone 1)

- **Feature slug:** `itr-workspace`
- **Branch:** `feature/itr-workspace`
- **Route:** `/tax-filing` → Tab 4 **`ITR Workspace`**
- **Execution Status:** **All 24 test cases (`TC-IW-01`–`TC-IW-24`) are currently `Not Run`.** Do not mark any case `Pass` until manually executed against a running frontend + backend environment with DevTools Network evidence.

---

## Global Prerequisites
1. Frontend running locally (`npm start` at `http://localhost:4200`) pointed at a live WealthLens backend (`master` `/api/v1/me/tax/*`).
2. One authenticated user account with at least two Taxpayer Profiles (one active profile for normal workflow tests, one disposable test profile for `TC-IW-14`–`TC-IW-16` erasure tests) and one Demo-mode session.
3. Browser DevTools open to the **Network** and **Console** tabs to verify HTTP paths, `If-Match` / `ETag` headers, status codes, and zero uncaught console errors.

---

## 1. Functional Journeys — Workspace, Drafts & Revisions

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-IW-01` | P0 | Open Tab 4 & Load Workspace + Drafts | Authenticated user with ≥ 1 Taxpayer Profile | 1. Navigate to `/tax-filing`.<br>2. Click Tab 4 **ITR Workspace**.<br>3. Switch Taxpayer Profile and Financial Year (`2025` → `2024`). | `GET /api/v1/me/tax/profiles/{profileId}/workspaces/{taxYear}` and `GET .../drafts` return `200`; workspace ID, drafts list, and active draft render; switching profile/FY reloads workspace & computation history cleanly. | **Not Run** | — |
| `TC-IW-02` | P0 | Empty Profile State Redirect | Authenticated user with 0 Taxpayer Profiles | 1. Open `/tax-filing` → **ITR Workspace**.<br>2. Click **Go to Taxpayer Profiles**. | `ui-empty-state` displays without fabricating any profile; clicking CTA switches `ui-tabs` to Tab 2 **Taxpayer Profiles**. | **Not Run** | — |
| `TC-IW-03` | P0 | Create Draft & Set Primary | Authenticated user on FY 2025–26 | 1. Click **New Draft**, enter `"  Original FY 2025-26  "`, click **Create**.<br>2. Create a second draft `"With 80D"` and click **Set as Primary**. | `POST .../drafts` sends trimmed `{ "label": "Original FY 2025-26" }`, returns `201` + `ETag: "rev-1"` (or fallback `"rev-1"`). `POST /drafts/{id}/primary` returns `200` `WorkspaceResponse`; **Primary** badge moves to `"With 80D"`. | **Not Run** | — |
| `TC-IW-04` | P1 | Revision History & Snapshot Replay | Draft with ≥ 2 saved revisions | 1. Inspect **Revision History** card.<br>2. Click **View** on `rev-1`.<br>3. Click **Close**. | `GET /drafts/{id}/revisions?page=0&size=10` lists revisions with `changedBy` and `reopened` badge; `GET /drafts/{id}/revisions/1` renders formatted JSON snapshot; pagination works when > 10 revisions. | **Not Run** | — |

---

## 2. Optimistic Concurrency (`If-Match: "rev-N"`) & `DraftStatus` State Machine

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-IW-05` | P0 | Save Draft with Exact Quoted `If-Match: "rev-N"` | Editable `DRAFT` at `rev-1` | 1. Edit valid JSON in **Draft Inputs**.<br>2. Click **Format JSON**, then **Save Draft (rev-1)**. | `PATCH /api/v1/me/tax/drafts/{id}` sends header `If-Match: "rev-1"` (strictly quoted). Response `200` increments revision badge to `"rev-2"`, clears **Unsaved changes** badge, and refreshes Revision History. | **Not Run** | — |
| `TC-IW-06` | P0 | ETag Header Fallback to `DraftView.revision` | Backend/proxy omits `Access-Control-Expose-Headers: ETag` | 1. Load a draft where `ETag` is not exposed to JS.<br>2. Edit inputs and click **Save Draft**. | UI deterministically constructs `If-Match: "rev-<draft.revision>"` and succeeds (`200`) without sending malformed or empty `If-Match`. | **Not Run** | — |
| `TC-IW-07` | P0 | Non-Destructive `409 Conflict` & Reload Latest | Same draft open in 2 browser tabs (Tab A & Tab B at `rev-2`) | 1. Save a change in Tab A (advances server to `rev-3`).<br>2. In Tab B (still at `rev-2`), enter distinct JSON edits and click **Save Draft (rev-2)**.<br>3. Verify Tab B textarea still holds Tab B's unsaved text.<br>4. Click **Reload Latest (rev-3)**. | Tab B receives `409 Conflict`; warning banner (`role="alert"`) displays `conflict.message` and `conflictingPaths[]`; Tab B's unsaved JSON is **not** overwritten. Clicking **Reload Latest (rev-3)** adopts `conflict.current`, updates ETag to `"rev-3"`, and clears banner. | **Not Run** | — |
| `TC-IW-08` | P0 | `DraftStatus` Transitions & Read-Only Lock (`ACTED_ON` / `ARCHIVED`) | Draft in `DRAFT` status | 1. Click **Mark Ready** (`DRAFT → READY`).<br>2. Select `Regime: NEW` and click **Mark Acted On** (`READY → ACTED_ON`).<br>3. Verify editor is locked.<br>4. Click **Archive** (`ACTED_ON → ARCHIVED`), verify editor still locked.<br>5. Click **Reopen Draft** (`ARCHIVED → DRAFT`). | `POST /drafts/{id}/status` executes each transition; `ACTED_ON` and `ARCHIVED` disable `<textarea>` and **Save Draft** with lock banner; only valid next transitions appear at each state; reopening sets `reopened: true` in Revision History. | **Not Run** | — |

---

## 3. Computation, Regimes, ITR Form, Readiness & PDF Reports

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-IW-09` | P0 | Compute Tax & View Disclosures | Active draft with sample income inputs | 1. Open **Compute Tax** sub-view.<br>2. Choose optional regime (`NEW` or Draft Default) and click **Compute Tax**. | `POST /drafts/{id}/compute` returns `200` `DraftComputationView`; renders Gross/Taxable/Total Tax cards, `capitalGainsIncluded` badge, `coarse` badge (if true), and `notIncluded[]` disclosures; auto-refreshes Computation History. | **Not Run** | — |
| `TC-IW-10` | P1 | Compare Regimes | Active draft | 1. Switch to **Compare Regimes**.<br>2. Click **Compare Regimes**. | `POST /drafts/{id}/compare-regimes` returns `200`; displays `chosen`, `mode`, `coarse`/`says` notice, and `priced[]` table. | **Not Run** | — |
| `TC-IW-11` | P1 | Determine ITR Form, Verdicts & Schedule Cells | Active draft | 1. Switch to **ITR Form**.<br>2. Select `NEW` + `ORIGINAL` and click **Determine ITR Form**. | `POST /drafts/{id}/itr-form` returns `200`; shows chosen form (or `message` if undetermined), `furnishing[]`, `verdicts[]` table with standings/reasons/unanswered, and filled `cells[]` table. | **Not Run** | — |
| `TC-IW-12` | P1 | Completeness & Document Checklist | Active draft | 1. Switch to **Completeness**.<br>2. Switch to **Document Checklist**. | `GET /drafts/{id}/completeness` displays `topWorth` and ranked items (`REDUCES`/`RAISES`); `GET /drafts/{id}/document-checklist` groups claims with `HELD`/`NOT_HELD`/`NOT_ASKED`/`NOT_RECORDED` badges, `from`, `askFor`, and `says`. | **Not Run** | — |
| `TC-IW-13` | P0 | Computation History, Receipt View & PDF Download | Profile with ≥ 1 saved computation receipt | 1. Switch to **Computation History & PDF**.<br>2. Click **View** on a receipt.<br>3. Return to History and click **PDF**. | `GET /profiles/{id}/computations` lists receipts; **View** calls `GET /computations/{receipt}` and loads it in Compute view with Receipt badge; **PDF** calls `GET /computations/{receipt}/report` (`blob`) and downloads `<receipt>.pdf`. | **Not Run** | — |

---

## 4. Profile Erasure Safeguards (`202 Accepted` Receipt Lifecycle)

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-IW-14` | P0 | Pre-Erasure PDF Reminder & Exact Typed-Name Guard | Disposable test Taxpayer Profile `"Erase Test"` | 1. Scroll to **Danger Zone — Taxpayer Profile Erasure**.<br>2. Click **Go to Computation History & PDFs**.<br>3. Return to Danger Zone, type `"erase test"` (wrong case).<br>4. Type `"Erase Test"` (exact match).<br>5. Click **Request Profile Erasure**, then click **Cancel** in Danger dialog. | Step 2 opens Computation History & PDF sub-view and scrolls to it. Step 3 keeps button disabled. Step 4 enables button. Step 5 cancels without sending `POST /profiles/{id}/erasure`. | **Not Run** | — |
| `TC-IW-15` | P0 | Confirmed `202 Accepted` Erasure, Receipt Persistence & Copy Receipt | Disposable test Taxpayer Profile `"Erase Test"` | 1. Type `"Erase Test"`, click **Request Profile Erasure**, confirm in Danger `ConfirmDialogService`.<br>2. Rapidly double-click during request (verify single POST).<br>3. Inspect rendered `ErasureReceipt` and click **Copy Receipt**. | Exactly **1** `POST /api/v1/me/tax/profiles/{id}/erasure` sent (zero duplicates, zero auto-retry); returns `202 Accepted`; receipt stays visible even after profiles reload; clearly labels **202 Accepted — Scheduled (Not Yet Purged)** with UTC `requestedAt`, UTC `eraseOn`, `erased[]`, DPDP Rules 2025 r.8(3) notice, and `contact`; **Copy Receipt** copies full text to clipboard. | **Not Run** | — |
| `TC-IW-16` | P1 | Erasure Error Preserves Form State | Simulate `403` / `500` on `POST .../erasure` | 1. Confirm erasure while endpoint returns `500` RFC 9457 error. | Inline `role="alert"` shows RFC 9457 detail; zero automatic retry occurs; form unlocks so user can investigate without losing context. | **Not Run** | — |

---

## 5. Demo-Mode Isolation, Authenticated Integrity & Error Handling

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-IW-17` | P0 | Demo Mode Read Fixtures & Strict Mutation Blocking | Active Demo session (`isDemo() === true`) | 1. Open `/tax-filing` → **ITR Workspace**.<br>2. Inspect workspace, drafts, revisions, completeness, checklist, and computation history.<br>3. Attempt to create draft, save draft, change status, compute, compare regimes, determine ITR form, download PDF, or erase profile. | `ui-sample-data-notice` shown; read views render demo fixtures with **0 HTTP requests** in Network tab; all write buttons are disabled or blocked client-side with Demo-mode notice and **0 mutation HTTP calls**. | **Not Run** | — |
| `TC-IW-18` | P0 | Authenticated User — Zero Silent Mock Fallback | Authenticated user; simulate `500` or network offline on `GET .../workspaces/2025` | 1. Open **ITR Workspace** while backend returns `500` / offline. | Displays inline `role="alert"` error with **Retry** button; never falls back to Demo workspace or demo drafts. | **Not Run** | — |
| `TC-IW-19` | P1 | Client Validation (Draft Label & Invalid JSON) | Authenticated user with editable draft | 1. Submit empty/whitespace draft label.<br>2. Enter `{ bad json` or `[1,2,3]` in Draft Inputs and click **Save Draft**. | Inline validation error shown (`role="alert"`); **0 HTTP requests** sent. | **Not Run** | — |
| `TC-IW-20` | P1 | RFC 9457 Error Handling (`400` / `401` / `403` / `404` / `500`) | Authenticated user; trigger/mock each status code | 1. Trigger `400`/`403`/`404`/`500` on draft/compute endpoints.<br>2. Trigger `401` (expired access token). | `400`/`403`/`404`/`500` render clean RFC 9457 `ProblemDetail.detail` (no raw stack traces or Angular `Http failure response`); `401` triggers `AuthInterceptor` refresh/redirect. | **Not Run** | — |

---

## 6. Security, Accessibility, Responsiveness & Regression

| ID | Priority | Title | Prerequisites & Test Data | Steps | Expected Result (incl. Network Verification) | Status | Actual Result / Evidence |
|---|---|---|---|---|---|---|---|
| `TC-IW-21` | P1 | Security & Sensitive Data Hygiene | Authenticated user | 1. Run full workspace + compute + erasure flows.<br>2. Inspect URL bar, `localStorage`, and browser Console. | No full PAN, JWT secrets, or raw sensitive tax payloads leaked in URLs, `localStorage`, or Console; Angular template escaping prevents XSS in draft labels/notes. | **Not Run** | — |
| `TC-IW-22` | P1 | Accessibility & Keyboard Navigation | Desktop browser | 1. Tab through `ui-tabs`, Profile/FY selects, Draft list, JSON editor, Computation sub-tabs, and Danger Zone.<br>2. Inspect DOM for `<label for>`, `scope="col"`, `type="button"`, `role="alert"`, `role="status"`. | Full keyboard reachability; focus ring visible; Danger confirm dialog traps focus and closes on `Escape`; every input/table header has proper semantic labels. | **Not Run** | — |
| `TC-IW-23` | P2 | Responsive Layout (`375px` Mobile & `1440px` Desktop) | DevTools device emulation | 1. View **ITR Workspace** at `375px` width and `1440px` width. | Single-column stack on mobile with horizontal scroll (`overflow-x-auto`) on tables and no page-level overflow; 12-column split on desktop; strictly `@theme` tokens. | **Not Run** | — |
| `TC-IW-24` | P0 | Regression — Existing 3 `/tax-filing` Tabs | Authenticated user & Demo user | 1. Test Tab 1 (**Capital Gains & Tax Summary**), Tab 2 (**Taxpayer Profiles**), and Tab 3 (**Held Assets by Term** + `.xlsx` export). | All existing functionality, live-price TLH notice, PAN masking, and `.xlsx` export work identically with zero regressions. | **Not Run** | — |

---

## Summary & Priority Risk Order

| Priority | Case Count | Status |
|---|---|---|
| **P0 (Critical)** | 13 (`TC-IW-01`–`03`, `05`–`09`, `13`–`15`, `17`–`18`, `24`) | 13 Not Run |
| **P1 (High)** | 10 (`TC-IW-04`, `10`–`12`, `16`, `19`–`22`) | 10 Not Run |
| **P2 (Medium)** | 1 (`TC-IW-23`) | 1 Not Run |
| **Total** | **24** | **24 Not Run (0 Pass, 0 Fail)** |

### Riskiest Areas to Test First
1. **Optimistic Concurrency (`TC-IW-05`, `TC-IW-06`, `TC-IW-07`):** Exact quoted `If-Match: "rev-N"` header, CORS `ETag` fallback, and non-destructive `409 Conflict` recovery.
2. **Destructive Profile Erasure (`TC-IW-14`, `TC-IW-15`, `TC-IW-16`):** Pre-erasure PDF jump, exact typed name, Danger confirmation, single-shot POST (no duplicate/auto-retry), and persistent `202 Accepted` `ErasureReceipt` + Copy Receipt.
3. **Demo vs. Authenticated Isolation (`TC-IW-17`, `TC-IW-18`):** Zero mutation HTTP calls in Demo mode and zero silent mock fallback for real users.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 24 manual test cases (`TC-IW-01`–`TC-IW-24`) for `itr-workspace` Milestone 1; all marked `Not Run`. |

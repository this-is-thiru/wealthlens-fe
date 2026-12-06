# Phase 5 — Manual Test Checklist: Privacy & Settings Alignment

> **Branch:** `feature/privacy-settings-alignment`  
> **Status Legend:** `Not Run` | `Pass` | `Fail` | `Blocked`  
> **Environment Column:** Distinguishes **Manual Browser (UI)** checks from **Live Backend / API** checks (requiring a real authenticated account or DevTools Network fault injection).

---

## 1. Account & Preferences + Business TimeZone

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-AP-01` | P1 | Live Backend / API | 3-tab navigation & Business TimeZone display | Signed in as real user; Network tab open. | 1. Open `/settings`.<br>2. Verify `GET /api/v1/public/settings/time-zone` fires.<br>3. Switch between **Account & Preferences**, **Privacy & DPDP Rights**, and **Danger Zone**. | Default tab is **Account & Preferences**. Business Time Zone displays server IANA zone (e.g., `Asia/Kolkata`) with `Read-only` badge. Tab switching is instant with zero console errors. | Not Run |
| `TC-AP-02` | P2 | Live Backend / API | TimeZone fallback on API failure | Block `GET /api/v1/public/settings/time-zone` (500) in DevTools. | 1. Reload `/settings`. | Displays `Asia/Kolkata` with `Default fallback` badge; rest of `/settings` remains fully usable. | Not Run |
| `TC-AP-03` | P1 | Live Backend / API | UTC-to-business-timezone formatting on receipts | Signed in with >= 1 grievance or breach notice. | 1. Compare raw UTC `receivedAt`/`postedAt` in Network JSON with displayed timestamps on Tab 2. | Timestamps render in `en-IN` format converted to the server's business timezone (e.g., `IST`), never `Invalid Date` or `NaN`. | Not Run |

---

## 2. Privacy Notice & `/privacy` Navigation

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-PN-01` | P1 | Live Backend / API | Privacy Notice summary & external `/privacy` link | Open `/settings` → **Privacy & DPDP Rights**. | 1. Verify Data Protection Contact, Grievance SLA days, Version badge, and DPDP rights cards.<br>2. Click **Open full Privacy Notice**. | Notice loads from `GET /api/v1/public/privacy/rights`. Link opens `/privacy` in a new tab (`rel="noopener noreferrer"`). | Not Run |
| `TC-PN-02` | P2 | Live Backend / API | Privacy Notice error & Retry | Block `GET /api/v1/public/privacy/rights` (500). | 1. Open **Privacy & DPDP Rights**.<br>2. Unblock and click **Retry**. | Inline `role="alert"` error appears; clicking **Retry** loads the notice cleanly. | Not Run |

---

## 3. DPDP Personal Data Breach Notices (`GET /api/v1/me/privacy/breach-notices`)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-BN-01` | P0 | Live Backend / API | Empty state when no breaches affect account | Signed in as user with 0 breach notices. | 1. Open **Privacy & DPDP Rights** and inspect **Personal Data Breach Notices**. | Calls `GET /api/v1/me/privacy/breach-notices` and renders `ui-empty-state` (`"No personal data breach notices"`). | Not Run |
| `TC-BN-02` | P0 | Live Backend / API | Populated breach notice displays all statutory DPDP fields | Signed in as user with >= 1 breach notice (or mocked `200` response in DevTools). | 1. Open **Privacy & DPDP Rights** and inspect breach notice card. | Renders `DPDP Breach Notice` badge, formatted `postedAt`, `description`, `consequences`, `mitigation`, `safetyMeasures`, and `contact`. | Not Run |
| `TC-BN-03` | P1 | Live Backend / API | Loading, error & Retry on Breach Notices | Throttle or block `GET /api/v1/me/privacy/breach-notices` (500). | 1. Open **Privacy & DPDP Rights**.<br>2. Verify loading indicator, then RFC 9457 error + **Retry**.<br>3. Unblock and click **Retry**. | Loading status appears during fetch; error displays in `role="alert"` with **Retry**; retry recovers cleanly. | Not Run |

---

## 4. Grievance Redressal (`GET` & `POST /api/v1/me/privacy/grievances`)

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-GR-01` | P0 | Live Backend / API | Submit new grievance & prepend `201` receipt | Signed in on **Privacy & DPDP Rights**. | 1. Type a grievance in `Describe your privacy grievance` and click **Submit Grievance**.<br>2. Reload `/settings` → **Privacy & DPDP Rights**. | `POST /api/v1/me/privacy/grievances` returns `201 Created`; new receipt prepends immediately with `Pending response` badge, `Ref` ID, `receivedAt`, `respondBy`, `contact`, and success toast; textarea clears; persists across reload. | Not Run |
| `TC-GR-02` | P1 | Manual Browser (UI) | Blank / whitespace grievance validation (`@NotBlank`) | Open **Privacy & DPDP Rights**. | 1. Leave textarea empty (or enter spaces only) and click **Submit Grievance**. | Inline `role="alert"` validation error appears (`"Please enter your grievance details before submitting."`); zero HTTP calls fired. | Not Run |
| `TC-GR-03` | P1 | Live Backend / API | Answered grievance display & API failure handling | Account with an answered grievance; also test blocked `POST` (500/400). | 1. Inspect answered grievance card.<br>2. Block `POST .../grievances` and submit. | Answered card displays `Answered` badge and **Official Response** box (`answer.text` + `answer.answeredAt`). Failed submit shows RFC 9457 error in `role="alert"` and keeps user's draft text intact. | Not Run |

---

## 5. Destructive Account Erasure Safeguards (`POST /api/v1/me/privacy/erasure`)

> **WARNING:** Execute `TC-AE-02` only against a disposable test account — `POST /api/v1/me/privacy/erasure` immediately locks the account on the backend!

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-AE-01` | P0 | Manual Browser (UI) | Two-step confirmation gate (exact email + Danger dialog cancel) | Signed in on **Danger Zone** tab. | 1. Verify **Request Account Erasure** is disabled initially.<br>2. Type a mismatched email → still disabled.<br>3. Type exact signed-in email (verify case-insensitive trim works) → enabled.<br>4. Click **Request Account Erasure**, then click **Cancel** in Danger dialog. | Button stays disabled until exact email matches. Clicking **Cancel** closes dialog with **zero** `POST /api/v1/me/privacy/erasure` calls and session intact. Warning text never implies cancellation is possible after submission. | Not Run |
| `TC-AE-02` | P0 | Live Backend / API | `202 Accepted` full receipt display, Copy Receipt & explicit sign-out | **Disposable test account** signed in on **Danger Zone** tab. | 1. Type exact email, click **Request Account Erasure**, and confirm in Danger dialog.<br>2. Verify Network returns `202 Accepted` and **do NOT click Sign out yet**.<br>3. Verify local session/JWT is still present while receipt is displayed.<br>4. Click **Copy Receipt** and paste into a scratchpad.<br>5. Click **I have saved my receipt — Sign out**. | Complete `AccountErasureReceipt` displays (`email`, `requestedAt`, `erasedFrom`, `contact`). App does **NOT** redirect before user clicks Sign out. **Copy Receipt** copies all fields and updates label to `Receipt Copied`. Clicking **I have saved my receipt — Sign out** clears local session/notifications and navigates to `/home`. | Not Run |
| `TC-AE-03` | P0 | Live Backend / API | API failure preserves active session & shows RFC 9457 error | Signed in on **Danger Zone**; block `POST /api/v1/me/privacy/erasure` (500/429) in DevTools. | 1. Type exact email, confirm in Danger dialog.<br>2. Observe UI and `localStorage` auth token. | Inline `role="alert"` displays RFC 9457 error detail. No receipt is shown, local session/JWT remains **100% intact**, and user is **not** signed out. | Not Run |

---

## 6. Demo-Mode Isolation & Route Guards

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-DM-01` | P0 | Manual Browser (UI) | Demo user blocked from `/settings` (`blockDemoGuard`) | Signed in via **Explore Demo Dashboard** (`demo@wealthlens.com`). | 1. Attempt to navigate directly to `/settings`.<br>2. Check DevTools Network tab. | `blockDemoGuard` prevents Demo user from entering `/settings`; zero calls to `/api/v1/me/privacy/*` or `DELETE /api/v1/me/portfolio`. | Not Run |

---

## 7. Accessibility & Responsive Layout

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-A11Y-01` | P1 | Manual Browser (UI) | Keyboard navigation, labels, focus & screen-reader live regions | Open `/settings` across all 3 tabs; inspect Accessibility tree. | 1. Tab through `ui-tabs`, password fields, live-price URL, grievance textarea, and erasure email input.<br>2. Verify every `<input>`/`<textarea>` has associated `<label for>`, errors use `role="alert"`, loading/receipt uses `role="status"`. | Full keyboard reachability with visible focus rings; zero unlabeled controls; proper ARIA live announcements. | Not Run |
| `TC-A11Y-02` | P2 | Manual Browser (UI) | Responsive layout (`375px`, `768px`, `1440px`) & `@theme` tokens | DevTools Device Toolbar. | 1. Inspect all 3 tabs at `375px`, `768px`, and `1440px`.<br>2. Verify header gradient uses `from-surface-alt via-background` (no `#0F0F0F`/`#121212`). | Clean stacking on mobile, zero horizontal overflow, full design-system alignment. | Not Run |

---

## 8. Existing Settings Regression

| ID | Priority | Environment | Title | Preconditions | Execution Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-RG-01` | P0 | Live Backend / API | Change Password, Live Prices URL, Sign Out & Reset Portfolio Data | Signed in as real user on `/settings`. | 1. Save a Live Price Google Sheet CSV URL and verify toast.<br>2. Test **Reset data** cancel (no DELETE) and error case (block `DELETE /api/v1/me/portfolio` → RFC 9457 error toast).<br>3. Verify Change Password & Sign Out still work cleanly. | All pre-existing Settings flows work without regression; `resetPortfolio` now surfaces RFC 9457 error details on failure. | Not Run |

---

## Summary & Risk-Based Test Order

### Case Count by Priority & Environment
| Priority | Count | IDs |
|---|---|---|
| **P0 (Critical)** | 8 | `TC-BN-01`, `TC-BN-02`, `TC-GR-01`, `TC-AE-01`, `TC-AE-02`, `TC-AE-03`, `TC-DM-01`, `TC-RG-01` |
| **P1 (High)** | 7 | `TC-AP-01`, `TC-AP-03`, `TC-PN-01`, `TC-BN-03`, `TC-GR-02`, `TC-GR-03`, `TC-A11Y-01` |
| **P2 (Medium)** | 3 | `TC-AP-02`, `TC-PN-02`, `TC-A11Y-02` |
| **Total** | **18** | **13 Live Backend / API · 5 Manual Browser (UI)** — all currently **`Not Run`** |

### Riskiest Areas to Test First
1. **Account Erasure Safety & Receipt Capture (`TC-AE-01`, `TC-AE-02`, `TC-AE-03`):** Highest-impact destructive flow — verify two-step confirmation, receipt retention prior to sign-out, Copy Receipt, explicit sign-out cleanup, and session preservation on error.
2. **DPDP Breach Notices & Grievances (`TC-BN-01`, `TC-BN-02`, `TC-GR-01`):** Verify exact `@MeApi` contracts, UTC-to-IST formatting, and empty/error states.
3. **Demo Isolation & Settings Regression (`TC-DM-01`, `TC-RG-01`):** Verify Demo users cannot reach `/settings` or trigger mutations, and existing Change Password / Live Prices / Reset Portfolio flows remain intact.

### Final Execution Summary
- **Executed:** 0 / 18 (`Not Run` — awaiting manual browser execution)
- **Automated Unit Suite (Phase 4):** 67/67 test files, 292/292 tests passing (`74.20%` line coverage)
- **Blockers / Deviations:** None.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 5 manual test checklist (18 cases across 8 areas, all `Not Run`) |

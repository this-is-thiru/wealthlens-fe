# Phase 5 — Manual Test Checklist: Account Holders Management UI (`account-holders-management`)

- **Feature Slug:** `account-holders-management`
- **Branch:** `feature/account-holders-management`
- **Status:** AWAITING APPROVAL (all 20 cases initially `Not Run`)

---

## Test-Data Prerequisites
- **Standalone Browser / Demo:** Active Demo session (no live backend required; deterministic demo holders `Thiru (Primary)` and `Priya (Spouse)`).
- **Live Backend / API (Standard):** Signed-in real user account with default primary (`own: true`) holder `"Self"` and ability to register secondary holders.
- **Live Backend / API (Conflict Scenario — `TC-AH-13`):** Two holders (e.g., `"Self"` and `"Spouse"`) that both have an existing `BrokerImportStart` for the same broker (e.g., `ZERODHA`) to trigger `AccountHolderRows` `400` conflict rollback.

---

## 1. Settings Placement, Visibility & List States

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-01 | Panel placement inside Settings → Account & Preferences | P0 | Standalone Browser / Demo & Live API | Signed-in or Demo user on `/settings` | Inspect tabs and Tab 1 (**Account & Preferences**). | Exactly 3 tabs remain (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`); **Account Holders** `app-expansion-panel` renders directly below the **Account** panel and above **Business Time Zone**. | Not Run |
| TC-AH-02 | Loading, populated list & `own: true` sorting | P0 | Live Backend / API | Signed-in real user with ≥2 holders (e.g., `Self` (`own: true`), `Priya`, `Family HUF`) | Open `/settings` with Network tab open (optional slow-3G throttle). | Brief loading message displays; `GET /api/v1/me/portfolio/account-holders` returns `200`; `own: true` holder appears first with `Primary` badge, followed by secondary holders alphabetically (`Family HUF`, `Priya`). | Not Run |
| TC-AH-03 | Empty state handling | P2 | Live Backend / API (intercepted `[]`) | Intercept `GET /api/v1/me/portfolio/account-holders` to return `[]` | Open `/settings`. | Panel displays `"No account holders registered yet. Add your first holder above."` cleanly without errors. | Not Run |
| TC-AH-04 | List load error & Retry recovery | P1 | Live Backend / API | Intercept `GET /api/v1/me/portfolio/account-holders` to return `500` with RFC 9457 `detail` | Open `/settings`; observe error alert; restore network and click **Retry**. | `role="alert"` error banner displays RFC 9457 `detail` (no silent demo fallback); clicking **Retry** reloads and renders the holder list. | Not Run |

---

## 2. Register Account Holder (`POST /api/v1/me/portfolio/account-holders`)

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-05 | Register a new unique holder | P0 | Live Backend / API | Signed-in real user on `/settings` | Enter `"  Parents HUF  "` in **Register new account holder**, click **Add Holder**. | Calls `POST /api/v1/me/portfolio/account-holders` with `{ "name": "Parents HUF" }` (`200`); new row appears in alphabetical order, input clears, and success toast appears. | Not Run |
| TC-AH-06 | Blank name validation | P1 | Standalone Browser / Demo & Live API | Signed-in real user | Leave input empty or enter `"   "`, click **Add Holder**. | Inline `role="alert"` displays `"Please enter an account holder name."`; zero HTTP requests sent. | Not Run |
| TC-AH-07 | Duplicate name validation (case & whitespace variations) | P0 | Live Backend / API | Holder `"Priya (Spouse)"` already exists | Enter `"  priya   (spouse)  "`, click **Add Holder**. | Inline `role="alert"` rejects duplicate before hitting API (zero HTTP calls); if forced against backend, `400` RFC 9457 `detail` displays cleanly. | Not Run |

---

## 3. Rename Account Holder (`PUT /api/v1/me/portfolio/account-holders/{id}`)

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-08 | Rename primary (`own: true`) holder | P0 | Live Backend / API | Signed-in real user | Click **Rename** on the `Primary` (`own: true`) row, change name to `"Thiru Primary"`, click **Save**. | Calls `PUT /api/v1/me/portfolio/account-holders/{id}` with `{ "name": "Thiru Primary" }` (`200`); row updates in place, retains `Primary` badge, and success toast appears. | Not Run |
| TC-AH-09 | Rename non-primary holder & duplicate/blank guards | P1 | Live Backend / API | Signed-in real user with ≥2 holders | Click **Rename** on a secondary holder; try empty name; try another holder's name with different casing; then enter a valid new name and click **Save**. | Blank and duplicate names show inline `role="alert"` with zero HTTP calls; valid rename calls `PUT /{id}` (`200`), updates & re-sorts list, and closes edit mode. | Not Run |

---

## 4. Merge Account Holder (`POST /api/v1/me/portfolio/account-holders/{id}/merge`)

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-10 | Primary-holder restriction & self-merge prevention | P0 | Standalone Browser / Demo & Live API | User with ≥2 holders (one `own: true`, one `own: false`) | Inspect buttons on `own: true` row; click **Merge** on an `own: false` row and inspect **Target account holder** dropdown. | `own: true` row has **no Merge button**; secondary row's target `<select>` excludes the source holder itself and **includes** the `own: true` primary holder (`(Primary)`). | Not Run |
| TC-AH-11 | Danger confirmation dialog content & Cancellation (0 API calls) | P0 | Live Backend / API | Signed-in real user with ≥2 holders; DevTools Network tab cleared | Click **Merge** on secondary holder `"Priya"`, select `"Self (Primary)"`, click **Merge Holder**; verify dialog copy; click **Cancel**. | Danger dialog (`tone: 'danger'`) clearly names source (`"Priya"`), target (`"Self"`), irreversibility (`"cannot be undone"`), and cross-module impact; clicking **Cancel** closes dialog with **zero** `POST .../merge` HTTP requests and list unchanged. | Not Run |
| TC-AH-12 | Confirmed merge execution | P0 | Live Backend / API | Signed-in real user with disposable secondary holder (no broker import conflict) | Click **Merge**, pick target holder, click **Merge Holder** → **Merge permanently**. | Calls `POST /api/v1/me/portfolio/account-holders/{sourceId}/merge` with `{ "intoId": "<targetId>" }` (`200`); source holder is removed from list, merge panel closes, and success toast confirms merge. | Not Run |
| TC-AH-13 | Broker-import conflict (`400`) rollback preserves list | P0 | Live Backend / API *(requires conflict test data)* | Source and target holders both have a `BrokerImportStart` for `ZERODHA` | Click **Merge**, choose conflicting target, confirm **Merge permanently**. | Backend returns `400` RFC 9457 (`"Both holders have an import start for [ZERODHA]..."`); inline `role="alert"` displays verbatim `detail`, and **both holders remain untouched** in the list. | Not Run |

---

## 5. Demo-Mode Isolation

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-14 | Demo mode read-only banner & blocked mutations | P0 | Standalone Browser / Demo | Active Demo session on `/settings`; DevTools Network tab cleared | Inspect Account Holders panel; verify Add Holder input/button, Rename buttons, and Merge buttons. | `role="status"` Demo read-only banner displays; deterministic demo holders render with **zero** HTTP calls; all Add/Rename/Merge controls are disabled and cannot trigger HTTP mutations. | Not Run |

---

## 6. Accessibility, Keyboard Navigation & Responsive Layout

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-15 | Keyboard navigation & `Escape` cancellation | P1 | Standalone Browser / Demo & Live API | Real user on `/settings` | Tab through Add form, Rename, and Merge controls; open Rename and press `Escape`; open Merge panel and press `Escape`; press `Enter` inside Add/Rename inputs. | Full keyboard operability; `Enter` submits register/rename forms; `Escape` cancels active inline rename or merge panel cleanly. | Not Run |
| TC-AH-16 | Form labels, ARIA live regions & dialog semantics | P1 | Standalone Browser / Demo & Live API | Inspect DOM via DevTools | Verify `<label for>` associations, `role="alert"` on errors, `role="status"` on Demo banner, and `<ui-confirm-dialog>` attributes when confirming merge. | Every input/select (`add-holder-name`, `rename-holder-*`, `merge-target-*`) has a matching `<label for>`; errors announce via `role="alert"`; confirmation dialog exposes accessible dialog semantics. | Not Run |
| TC-AH-17 | Responsive layout (375px, 768px, 1440px) & design tokens | P2 | Standalone Browser / Demo | DevTools responsive mode | Test Add form, holder rows, inline rename, and inline merge at 375px, 768px, and 1440px. | Controls stack vertically on mobile without horizontal overflow or clipped buttons; all surfaces/borders/badges match `docs/design-system.md` dark theme tokens. | Not Run |

---

## 7. Settings Regression Checklist

| ID | Scenario | Priority | Environment | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|---|
| TC-AH-18 | Existing Settings Tab 1 panels (Account, TimeZone, Password, Live Prices, Reset) | P1 | Standalone Browser / Demo & Live API | On `/settings` → **Account & Preferences** | Verify email display, Sign out button, Business Time Zone display, Change Password form, and Live Price Source settings. | All existing Tab 1 controls render and function without visual or behavioral regressions. | Not Run |
| TC-AH-19 | Existing Settings Tab 2 (**Privacy & DPDP Rights**) & Tab 3 (**Danger Zone**) | P1 | Standalone Browser / Demo & Live API | On `/settings` | Switch between all 3 tabs (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`) and back to Tab 1. | Tab switching works cleanly; Privacy Notice, Breach Notices, Grievances, and Account Erasure panels are unaffected. | Not Run |
| TC-AH-20 | Cross-feature propagation to Broker Charges Link Demat modal | P1 | Live Backend / API | Signed-in real user | Register or rename a holder in `/settings`, then navigate to `/broker-charges` → **Link Demat Account**. | Account Holder `<select>` in Broker Charges immediately reflects the newly registered or renamed holder. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | IDs |
|---|---|---|
| **P0 (Critical)** | 10 | `TC-AH-01`, `TC-AH-02`, `TC-AH-05`, `TC-AH-07`, `TC-AH-08`, `TC-AH-10`–`TC-AH-14` |
| **P1 (High)** | 8 | `TC-AH-04`, `TC-AH-06`, `TC-AH-09`, `TC-AH-15`, `TC-AH-16`, `TC-AH-18`–`TC-AH-20` |
| **P2 (Medium)** | 2 | `TC-AH-03`, `TC-AH-17` |
| **Total** | **20** | All initially `Not Run` |

### Riskiest Areas to Test First
1. **Irreversible Merge & Broker-Import Conflict Rollback (`TC-AH-10`–`TC-AH-13`):** Confirms Danger confirmation dialog, zero API calls on cancel, `own: true` source exclusion, and list preservation on `400` conflict.
2. **Duplicate Folding & Primary Rename (`TC-AH-07`, `TC-AH-08`):** Verifies case-/whitespace-insensitive uniqueness and primary-holder rename propagation (`TC-AH-20`).
3. **Demo-Mode Read-Only Isolation (`TC-AH-14`):** Confirms zero HTTP calls and disabled mutations in Demo mode.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Created 20 manual test cases (`TC-AH-01`–`TC-AH-20`) covering all Account Holders workflows, merge safeguards, Demo isolation, a11y, and Settings regression. |

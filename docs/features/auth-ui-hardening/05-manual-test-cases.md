# Manual Test Cases — Auth UI Production Hardening (`auth-ui-hardening`)

**Environment:** local (`http://localhost:4200` against `this-is-thiru/wealthlens` `master` on `http://localhost:8080`) · **Branch:** `feature/auth-ui-hardening` · **Tested by:** Thiru · **Date:** Pending live execution
**Status values:** `PASS` · `FAIL` · `BLOCKED` · `SKIPPED` · `NOT TESTED`

---

## Automated vs. Manual Test Coverage

| Layer | Scope | Result | Notes |
|---|---|---|---|
| **Automated Unit Tests (`npm run test:ci`)** | 58 spec files / 243 tests (Vitest) covering cross-tab `storage` sync, `ui-input` `autocomplete`, `parseRetryAfterSeconds` `ProblemDetail.detail` fallback, live `429` fake-timer countdowns, and stacked `ModalComponent` ARIA / Tab trapping / focus restoration | **PASS** (243/243) | Executed locally in Phase 4 (`npm run verify` + `npm run build` also PASS) |
| **Manual Browser Tests (this checklist)** | 24 manual cases across 5 areas below | **NOT TESTED** (0/24) | Pending live execution by Thiru |

---

## Summary (Manual Cases)

| Priority | Cases | Pass | Fail | Not Tested |
|---|---:|---:|---:|---:|
| **P1** (Critical — cross-tab logout/no-duplicate-call, 429 lockout/unlock, stacked modal focus trap & restoration) | 10 | 0 | 0 | 10 |
| **P2** (Important — autocomplete attributes, 429 timer cleanup, ARIA attributes, regression) | 11 | 0 | 0 | 11 |
| **P3** (Regression & polish) | 3 | 0 | 0 | 3 |
| **Total** | **24** | **0** | **0** | **24** |

**Test these first (highest risk):**
1. **`TC-XT-01`** — Logout in Tab A immediately signs out Tab B without firing a duplicate `/logout` request from Tab B.
2. **`TC-RL-01` / `TC-RL-02`** — Live `429` countdown on Sign-In & Sign-Up parses seconds from `ProblemDetail.detail` (even without exposed `Retry-After`), locks Submit, ticks down every second, and auto-unlocks at `0s`.
3. **`TC-MD-02` / `TC-MD-04`** — Stacked `PrivacyNoticeModalComponent` over `SignUpComponent` traps `Tab`/`Shift+Tab` inside the top modal only and restores focus to `"Privacy Notice"` on close.

---

## 1. Cross-Tab Session Synchronization (`TC-XT`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-XT-01` | **Logout in Tab A syncs to Tab B with zero duplicate `/logout` call.** Preconditions: Signed in as real user; open `/portfolio-analytics` in Tab A and `/settings` in Tab B (DevTools Network tab open in both). | 1. Click **Sign Out** in Tab A. 2. Observe Tab B UI & Network tab. | Tab A sends 1 `POST /api/v1/public/auth/logout` (`204`). Tab B immediately clears its local session (`isLoggedIn` → false), redirects to `/home`, and fires **0** `/logout` requests. | Pending | P1 | NOT TESTED | |
| `TC-XT-02` | **Password change in Tab A signs out Tab B.** Preconditions: Signed in in Tab A (`/home(modal:change-password)`) and Tab B (`/broker-charges`). | 1. Complete password change in Tab A. 2. Observe Tab B. | Tab A clears session and opens Sign-In modal; Tab B immediately clears local session and redirects to `/home` with 0 `/logout` requests. | Pending | P1 | NOT TESTED | |
| `TC-XT-03` | **Login in Tab A syncs to Tab B.** Preconditions: Unauthenticated; open `/home` in Tab A and Tab B. | 1. Sign in via Tab A. 2. Switch to Tab B without refreshing. | Tab B header immediately updates to signed-in state with user email and role badge (`User` / `Super User`). | Pending | P1 | NOT TESTED | |
| `TC-XT-04` | **Token refresh in Tab A updates Tab B.** Preconditions: Signed in in Tab A & Tab B. | 1. Trigger a token rotation in Tab A (e.g. expire JWT and reload Tab A). 2. Check Tab B. | Tab B stays signed in with updated roles/auto-logout timer from the refreshed JWT. | Pending | P2 | NOT TESTED | |
| `TC-XT-05` | **`localStorage.clear()` in DevTools clears sibling tab.** Preconditions: Signed in in Tab A & Tab B. | 1. Run `localStorage.clear()` in Tab A Console. 2. Observe Tab B. | Tab B immediately clears local session and navigates to `/home`. | Pending | P1 | NOT TESTED | |

---

## 2. Browser Autofill & `autocomplete` (`TC-AC`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-AC-01` | **Sign-In `autocomplete` attributes.** Preconditions: Open `(modal:sign-in)`. | 1. Inspect `#login-email` and `#login-password` native `<input>` elements in DevTools. | `#login-email` has `autocomplete="email"`; `#login-password` has `autocomplete="current-password"`; browser/password manager offers saved credentials. | Pending | P2 | NOT TESTED | |
| `TC-AC-02` | **Sign-Up `autocomplete` attributes.** Preconditions: Open `(modal:sign-up)`. | 1. Inspect `#register-email`, `#register-password`, `#register-confirm-password`. | `#register-email` has `autocomplete="email"`; both password inputs have `autocomplete="new-password"`. | Pending | P2 | NOT TESTED | |
| `TC-AC-03` | **Change-Password modal `autocomplete` attributes.** Preconditions: Signed in; open `(modal:change-password)`. | 1. Inspect `#change-old-password`, `#change-new-password`, `#change-confirm-password`. | Current password has `autocomplete="current-password"`; new & confirm password have `autocomplete="new-password"`. | Pending | P2 | NOT TESTED | |
| `TC-AC-04` | **Settings password section `autocomplete` attributes.** Preconditions: Signed in; open `/settings`. | 1. Inspect `#current-password` and `#new-password` inputs. 2. Inspect `#sheet-url` (non-auth `ui-input`). | `#current-password` has `autocomplete="current-password"`, `#new-password` has `autocomplete="new-password"`; `#sheet-url` omits `autocomplete` attribute cleanly. | Pending | P2 | NOT TESTED | |

---

## 3. Live `429` Rate-Limit Countdown & Submit Lockout (`TC-RL`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-RL-01` | **Live countdown on Sign-In `429` (from `ProblemDetail.detail` fallback).** Preconditions: Trigger `429` on `/api/v1/public/auth/login` (5+ failed attempts or DevTools mock without `Retry-After` header, `detail: "Too many attempts; try again in 15 seconds"`). | 1. Submit Sign-In to trigger `429`. 2. Watch alert & Submit button over 15 seconds. | Warning `ui-alert` ticks down every second (`15`, `14`, ..., `1`); Submit button is disabled and shows `"Try again in <N>s"`. | Pending | P1 | NOT TESTED | |
| `TC-RL-02` | **Automatic unlock at `0s` on Sign-In.** Preconditions: Continue from `TC-RL-01`. | 1. Wait until countdown reaches `0`. 2. Click **Sign in** with valid credentials. | Alert clears, button label returns to `"Sign in"`, Submit re-enables, and login succeeds. | Pending | P1 | NOT TESTED | |
| `TC-RL-03` | **Live countdown & lockout on Sign-Up `429`.** Preconditions: Trigger `429` on `/api/v1/public/auth/register`. | 1. Submit Sign-Up to trigger `429`. 2. Observe alert & button until `0s`. | Warning `ui-alert` ticks down live; Submit button disabled (`"Try again in <N>s"`); automatically unlocks at `0s`. | Pending | P1 | NOT TESTED | |
| `TC-RL-04` | **Form fields remain editable during `429` lockout.** Preconditions: Active countdown on Sign-In or Sign-Up. | 1. Edit email and password fields while locked out. 2. Press Enter in password field. | Inputs remain editable; Enter does **not** fire an HTTP request while `rateLimitSecondsRemaining > 0`. | Pending | P2 | NOT TESTED | |
| `TC-RL-05` | **Timer cleanup on modal close.** Preconditions: Active countdown on Sign-In or Sign-Up. | 1. Close modal mid-countdown. 2. Check Console for errors and reopen modal. | No console/timer errors; reopened modal starts fresh with Submit enabled. | Pending | P2 | NOT TESTED | |

---

## 4. Modal Accessibility — ARIA, Focus Trap & Focus Restoration (`TC-MD`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-MD-01` | **ARIA dialog attributes on `ui-modal`.** Preconditions: Open Sign-In, Sign-Up, Change-Password, and Privacy Notice Viewer. | 1. Inspect `.ui-modal__panel` and `.ui-modal__title` in DevTools. | Panel has `role="dialog"`, `aria-modal="true"`, `tabindex="-1"`, and `aria-labelledby` matching the `.ui-modal__title` `id`. | Pending | P2 | NOT TESTED | |
| `TC-MD-02` | **Initial focus & `Tab` / `Shift+Tab` trapping inside single modal.** Preconditions: Open Sign-In modal. | 1. Observe initial focus. 2. Press `Tab` repeatedly past the last control (`Sign up`). 3. Press `Shift+Tab` from the first control (`Close` X). | Focus enters modal on open; `Tab` wraps from last → first control inside modal; `Shift+Tab` wraps from first → last; focus never escapes to background page. | Pending | P1 | NOT TESTED | |
| `TC-MD-03` | **Focus restoration on single modal close (`Escape` & Close button).** Preconditions: On `/home`; focus the **Sign in** header button via keyboard. | 1. Press `Enter` to open Sign-In modal. 2. Press `Escape` to close. | Focus returns directly to the **Sign in** button that opened the modal. | Pending | P1 | NOT TESTED | |
| `TC-MD-04` | **Stacked modal focus trap & focus restoration (`PrivacyNoticeModalComponent` over `SignUpComponent`).** Preconditions: Open Sign-Up modal; Tab to `"Privacy Notice"` button. | 1. Press `Enter` to open Privacy Notice Viewer. 2. Press `Tab` / `Shift+Tab` repeatedly. 3. Press `Escape` (or click Close). | Focus stays trapped strictly inside Privacy Notice Viewer (`Close X` ↔ `Close` button); closing returns focus directly to `"Privacy Notice"` button inside Sign-Up; Sign-Up form data stays intact. | Pending | P1 | NOT TESTED | |
| `TC-MD-05` | **Backdrop click closes topmost modal & restores focus.** Preconditions: Privacy Notice Viewer open over Sign-Up. | 1. Click backdrop scrim outside Privacy Notice panel. | Only Privacy Notice Viewer closes; focus restores to `"Privacy Notice"` button; Sign-Up remains open. | Pending | P2 | NOT TESTED | |
| `TC-MD-06` | **Non-auth `ui-modal` (e.g. ConfirmDialog on Settings Reset Portfolio).** Preconditions: Signed in on `/settings`. | 1. Click **Reset data** to open ConfirmDialog. 2. Test `Tab`, `Shift+Tab`, and `Escape`. | Focus traps inside ConfirmDialog; `Escape` cancels and restores focus to **Reset data** button. | Pending | P2 | NOT TESTED | |

---

## 5. Regression (`TC-REG`)

| ID | Scenario & Preconditions | Steps | Expected result | Actual result | Priority | Status | Evidence / Notes |
|---|---|---|---|---|---|---|---|
| `TC-REG-01` | **End-to-end Sign-Up, Sign-In, Change-Password, Logout.** Preconditions: Live backend `master`. | 1. Register new account with DPDP consent. 2. Sign in. 3. Change password. 4. Sign in with new password. 5. Sign out. | All flows work identically to `auth-backend-alignment` (PR #33) with zero regressions. | Pending | P2 | NOT TESTED | |
| `TC-REG-02` | **Demo mode unaffected by cross-tab listener.** Preconditions: Click **Try Demo** on `/home`. | 1. Browse Portfolio Analytics and Tax Filing. 2. Sign out from Demo. | Demo session works normally; signing out does not fire `/logout`. | Pending | P3 | NOT TESTED | |
| `TC-REG-03` | **Other `ui-input` consumers unaffected.** Preconditions: Signed in. | 1. Visit `/broker-charges`, `/investments-tracking`, and `/settings` (Google Sheet URL). | All existing `<ui-input>` fields render and bind values normally without requiring `autocomplete`. | Pending | P3 | NOT TESTED | |
| `TC-REG-04` | **No console errors or visual regressions.** Preconditions: DevTools Console open at `375px` and `1440px`. | 1. Exercise all 4 auth modals + Settings. | Zero console errors; all modals conform to `docs/design-system.md` dark tokens. | Pending | P3 | NOT TESTED | |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | Created 24 manual test cases across 5 areas in Phase 5 (all `NOT TESTED` pending live execution) |

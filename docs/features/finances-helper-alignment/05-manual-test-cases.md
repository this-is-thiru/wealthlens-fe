# Phase 5 — Manual Test Checklist: Finances & Helper Alignment (`finances-helper-alignment`)

- **Feature slug:** `finances-helper-alignment`
- **Branch:** `feature/finances-helper-alignment` (base `origin/development` `ee05899`)
- **Automated Verification Status (Phase 4):** `npm run verify` ✅, `npm run test:ci` ✅ (**87/87 files, 394/394 tests, 75.83% line coverage**), `npm run build` ✅ (Rule 11 Docker-free).
- **Manual Execution Status:** **0 / 14 executed (`Not Run`)** — all manual cases below require live browser + backend execution against a running WealthLens instance.

---

## 1. Loan / EMI Calculator (`/calculators` → Loan / EMI Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-FH-01 | P0 | Solve for `EMI` & `TOTAL_AMOUNT` | App running locally; open `/calculators` | 1. Verify **Loan / EMI Calculator** tab is active by default.<br>2. Keep `Solve For = Monthly EMI`, Principal `1000000`, Rate `10`, Time `60` (verify EMI input is disabled).<br>3. Click **Calculate**.<br>4. Switch `Solve For = Total / Final Amount` (verify Final Amount input is disabled) and click **Calculate**. | 1. `POST /api/v1/public/finances/calculate` returns `200 OK` with `emiAmount: 0` (for `EMI`) and `finalAmount: 0` (for `TOTAL_AMOUNT`).<br>2. Result card updates inside `role="status"` with formatted INR currency (`₹`), `1.2-2` rate precision, and **Solved** accent badge on the solved row. | Not Run |
| TC-FH-02 | P0 | Solve for `PRINCIPAL_AMOUNT`, `RATE_OF_INTEREST`, `TIME_PERIOD` | On `/calculators` Loan / EMI tab | 1. Select `Principal Amount`, enter Rate `10`, Time `60`, EMI `21247`, click **Calculate**.<br>2. Select `Rate of Interest`, enter Principal `1000000`, Time `60`, EMI `21247`, click **Calculate**.<br>3. Select `Time Period`, enter Principal `1000000`, Rate `10`, EMI `21247`, click **Calculate**. | Each request disables & zeroes the target field in JSON payload, returns `200 OK`, and displays server-computed values cleanly without NaN or rounding artifacts. | Not Run |
| TC-FH-03 | P1 | Loan / EMI client validation, reset & RFC 9457 error handling | On `/calculators` Loan / EMI tab | 1. Enter Principal `0` and click **Calculate**.<br>2. Enter negative Rate `-5` and click **Calculate**.<br>3. Click **Reset**.<br>4. Trigger a backend `400`/`500` or offline network failure (DevTools Offline) and click **Calculate**. | 1. Client validation blocks HTTP request and displays clear message in `role="alert"`.<br>2. **Reset** restores default inputs and clears result/error.<br>3. Network/API failure shows RFC 9457 `detail` (or fallback message) in `role="alert"` and resets loading spinner. | Not Run |

---

## 2. Step-Up SIP Rate Calculator (`/calculators` → Step-Up SIP Tab)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-FH-04 | P0 | Percentage-to-fraction conversion & direct rate display | On `/calculators` | 1. Switch to **Step-Up SIP Rate Calculator** tab.<br>2. Enter Initial SIP `10000`, Step-Up Rate `10%`, Frequency `YEARLY`, Duration `120` months, Target Corpus `3500000`.<br>3. Verify helper text reads `Sent to API as decimal fraction: 0.10`.<br>4. Click **Calculate Return Rate**. | 1. Network payload sends `"stepUpRate": 0.1` (not `10`).<br>2. `POST /api/v1/public/finances/interest-rate` returns `200 OK` `{ monthlyRate, annualRate }`.<br>3. UI displays `annualRate` and `monthlyRate` at `1.2-2` precision with `%` suffix **without** multiplying by 100 (e.g., `12.48%`, not `1248.00%`). | Not Run |
| TC-FH-05 | P1 | All `StepUpFrequency` enum values | On Step-Up SIP tab | Submit valid calculations for `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, and `YEARLY`. | Each request sends exact enum string (`MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `YEARLY`), receives `200 OK`, and updates the result card. | Not Run |
| TC-FH-06 | P1 | Step-Up SIP validation, reset & error handling | On Step-Up SIP tab | 1. Enter Step-Up Rate `150` → click **Calculate Return Rate**.<br>2. Enter Duration `0` or decimal `12.5` → click **Calculate Return Rate**.<br>3. Click **Reset**.<br>4. Simulate `400`/`500` or offline error and submit. | Client validation blocks invalid inputs inside `role="alert"`; Reset clears state; API/network errors display RFC 9457 detail and clear loading state. | Not Run |

---

## 3. Demo, Guest & Authenticated Modes (`Q2` Option A & Security)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-FH-07 | P0 | Guest & Demo access to `/calculators` | Logged out (Guest) and Demo session | 1. As Guest, click **Calculators** in header navbar.<br>2. Run both Loan / EMI and Step-Up SIP calculations.<br>3. Sign into Demo mode, navigate to `/calculators`, and run both calculators. | 1. Header navigates directly to `/calculators` without opening Sign-In modal.<br>2. Both `@PublicApi` POST calls succeed with zero PII in payload/headers and zero DB writes. | Not Run |
| TC-FH-08 | P0 | Demo mutation guards remain intact elsewhere | Signed into Demo mode | Navigate to `/tax-filing` or `/broker-charges` and attempt an authenticated write action (or navigate to `/investments-tracking` / `/settings`). | Existing Demo guards (`blockDemoGuard` and Demo write blocking) remain 100% intact; `Q2` Option A applies strictly to stateless `@PublicApi` endpoints. | Not Run |

---

## 4. Official Template Columns (`HelperController` in `/investments-tracking`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-FH-09 | P0 | Load & render official template columns | Authenticated non-demo user on `/investments-tracking` → Upload Transactions → Excel Template tab | 1. Expand **Upload Transactions** panel.<br>2. Inspect Network tab for `GET /api/v1/public/templates/fields`.<br>3. Inspect **Official Template Columns** strip below **Download Template**. | `GET /api/v1/public/templates/fields` returns `200 OK` JSON string array; all returned column names render as compact `ui-badge` chips wrapped cleanly. | Not Run |
| TC-FH-10 | P1 | Non-blocking error & retry on template fields failure | Authenticated user; block or fail `/api/v1/public/templates/fields` in DevTools | 1. Reload `/investments-tracking` with `/templates/fields` returning `503` or blocked.<br>2. Verify **Download Template** and file dropzone still work.<br>3. Unblock endpoint and click inline **Retry**. | 1. Warning message renders in `role="alert"` with **Retry** button; upload dropzone and **Download Template** (`GET /api/v1/public/templates`) remain fully usable.<br>2. Clicking **Retry** re-fetches and renders chips. | Not Run |

---

## 5. Printable Privacy Notice (`PrivacyPageController` in `/settings`)

| ID | Priority | Scenario | Preconditions | Steps | Expected Result (UI + Network Tab) | Status |
|---|---|---|---|---|---|---|
| TC-FH-11 | P0 | External `/privacy` link new-tab & security attributes | Authenticated non-demo user on `/settings` → Privacy & Rights panel | 1. Inspect **Open Printable Privacy Notice** anchor in DOM.<br>2. Click the link. | 1. Anchor points to `${apiBaseUrl}/privacy`, has `target="_blank"`, `rel="noopener noreferrer"`, and `aria-label` noting `(opens in a new tab)`.<br>2. Clicking opens backend SSR `/privacy` HTML page in a new tab without replacing the SPA tab. | Not Run |

---

## 6. Accessibility, Responsiveness & Regression

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-FH-12 | P1 | Responsive layouts (Desktop, Tablet, Mobile) | Open `/calculators`, `/investments-tracking`, `/settings` | Resize viewport across `1440px` (desktop), `768px` (tablet), and `375px` (mobile). | `/calculators` splits 6+6 columns on `>= 1024px` and stacks cleanly into 1 column on mobile with zero horizontal overflow; template-field chips wrap without clipping. | Not Run |
| TC-FH-13 | P1 | Keyboard navigation, focus & ARIA announcements | On `/calculators` and `/settings` | 1. Tab through navbar → `ui-tabs` (test Left/Right arrow keys) → all form inputs → buttons.<br>2. Trigger validation error and valid calculation with a screen reader / ARIA inspector. | Every input has paired `<label for>`, non-submit buttons have `type="button"`, errors announce via `role="alert"`, results announce via `role="status" aria-live="polite"`, and focus rings are visible. | Not Run |
| TC-FH-14 | P1 | Regression: Upload Transactions, Privacy Rights & Header nav | Authenticated user | 1. Download Excel template & verify Broker Tradebook tab still works.<br>2. Verify Privacy Rights notice, breach notices, and grievance form still work.<br>3. Verify all other header nav links still enforce auth when logged out. | Zero regressions in existing Upload Transactions, Privacy Rights, or protected route navigation. | Not Run |

---

## Summary & Risk Priority

| Priority | Count | Executed | Not Run |
|---|---|---|---|
| **P0 (Critical)** | 7 (`TC-FH-01`, `02`, `04`, `07`, `08`, `09`, `11`) | 0 | 7 |
| **P1 (High)** | 7 (`TC-FH-03`, `05`, `06`, `10`, `12`, `13`, `14`) | 0 | 7 |
| **Total** | **14** | **0** | **14** |

**Riskiest areas to test first:**
1. **`TC-FH-04` (Step-Up SIP rate units):** Verify `stepUpRate` is sent as a decimal fraction (`0.1`) and response `annualRate`/`monthlyRate` display directly as percentages without ×100.
2. **`TC-FH-07` & `TC-FH-08` (Guest/Demo isolation):** Verify `/calculators` works without sign-in while all authenticated Demo mutation guards remain unbroken.
3. **`TC-FH-09` & `TC-FH-10` (Template fields non-blocking behavior):** Verify failure of `/api/v1/public/templates/fields` never blocks template download or Excel upload.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 5 Manual Test Checklist (`TC-FH-01`–`TC-FH-14`, all `Not Run`) for `finances-helper-alignment`. |

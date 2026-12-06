# Phase 2 — Planning: Privacy & Settings Alignment

> **Approved Scope:** Strictly user-facing Settings & DPDP Privacy Rights (`Q1`: `@AdminApi` out of scope; `Q2`: Account Erasure typed email + Danger dialog + receipt capture/copy before session clear; `Q3`: `ui-tabs` with 3 tabs — **Account & Preferences**, **Privacy & DPDP Rights**, **Danger Zone**).  
> **Backend Source (Strictly Read-Only):** `this-is-thiru/wealthlens` (`master`) — zero backend modifications.

---

## 1. Architecture & Codebase Scan Summary

### Existing Conventions Reused
- **Route:** `/settings` lazy-loads `SettingsComponent` (`src/app/shared/components/settings/settings.component.ts`), already protected by `canActivate: [authGuard, blockDemoGuard]`.
- **Existing Services Reused:**
  - `AuthService`: `getUserEmail()`, `isDemo()`, `getPrivacyNotice()`, `getPrivacyNoticeUrl()`, `changePassword()`, `clearSessionAfterPasswordChange()`, `logOut()`.
  - `TransactionService`: `clearAllRecords(email)`.
  - `LivePriceService`: `getGoogleSheetUrl()`, `saveGoogleSheetUrl(url)`.
  - `ConfirmDialogService`, `NotificationService`, `extractErrorMessage()`, `formatRateLimitMessage()`.
- **Existing UI Primitives Reused:** `ui-tabs`, `ui-button`, `ui-input`, `ui-badge`, `ui-empty-state`, `app-expansion-panel`, `app-footer`, `PrivacyNoticeModalComponent` (or inline summary + `/privacy` link).

### New Modular Files (Cohesive & Testable)
1. **Models:** `src/app/shared/components/settings/models/privacy-settings.models.ts`
   - `TimeZoneResponse` (`{ zone: string }`)
   - `BreachText` (`{ description, consequences, mitigation, safetyMeasures }`)
   - `UserBreachNotice` (`{ id, text: BreachText, postedAt: string, contact: string }`)
   - `GrievanceStatement` (`{ text: string }`)
   - `GrievanceAnswer` (`{ text: string, answeredAt: string }`)
   - `GrievanceReceipt` (`{ id, email, text, receivedAt, respondBy, answer: GrievanceAnswer | null, contact }`)
   - `AccountErasureReceipt` (`{ email, requestedAt, erasedFrom, erasedAt: string | null, contact }`)
2. **Service:** `src/app/shared/components/settings/services/privacy-settings.service.ts`
   - `getTimeZone()`: `GET /api/v1/public/settings/time-zone`
   - `getBreachNotices()`: `GET /api/v1/me/privacy/breach-notices`
   - `getGrievances()`: `GET /api/v1/me/privacy/grievances`
   - `raiseGrievance(statement)`: `POST /api/v1/me/privacy/grievances` (`201 Created`)
   - `requestAccountErasure()`: `POST /api/v1/me/privacy/erasure` (`202 Accepted`)
   - `formatUtcInZone(utcIso, zone)`: safe UTC → business timezone (`Asia/Kolkata` fallback) formatter with invalid-date guard (`—`).
3. **Sub-Components:**
   - `PrivacyRightsPanelComponent` (`src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.ts`) — Privacy Notice summary & `/privacy` link, DPDP Breach Notices list, and DPDP Grievances list + Raise Grievance form.
   - `AccountErasurePanelComponent` (`src/app/shared/components/settings/components/account-erasure-panel/account-erasure-panel.component.ts`) — Danger Zone full account erasure with typed email confirmation, Danger `ConfirmDialogService`, `202 Accepted` receipt display + Copy button + explicit sign-out action.

---

## 2. Tab & Feature Specifications (`/settings`)

### Tab 1 — Account & Preferences (`activeTab === 'account'`)
| Panel | Endpoint / Service | Behavior & States |
|---|---|---|
| **Account** | `AuthService.getUserEmail()`, `logOut()` | Displays signed-in email + **Sign out** button. |
| **Business Time Zone** | `GET /api/v1/public/settings/time-zone` | Read-only display of server business timezone (`zone`, e.g., `Asia/Kolkata`) with loading/error fallback (`Asia/Kolkata (default)`). Explains that WealthLens displays trade & DPDP timestamps in this timezone. |
| **Change Password** | `PUT /api/v1/me/auth/password` (`AuthService`) | Existing flow hardened with `takeUntilDestroyed(this.destroyRef)` and defensive `if (this.authService.isDemo()) return;`. |
| **Live Prices** | `LivePriceService` | Existing Google Sheet CSV URL form preserved unchanged. |

### Tab 2 — Privacy & DPDP Rights (`activeTab === 'privacy'`)
| Panel | Endpoint | Behavior & States |
|---|---|---|
| **Privacy Notice & Rights** | `GET /api/v1/public/privacy/rights` + `GET /privacy` | Shows Privacy Notice version, data-protection contact, summary of DPDP rights, and external link to the public `/privacy` HTML notice (`target="_blank" rel="noopener noreferrer"`). Handles loading & error + Retry. |
| **Personal Data Breach Notices** | `GET /api/v1/me/privacy/breach-notices` | Displays all DPDP breach notices for the signed-in user (`description`, `consequences`, `mitigation`, `safetyMeasures`, `postedAt` formatted in business timezone, `contact`). Empty state: `"No personal data breach notices"` (`ui-empty-state`). Error state: inline `role="alert"` + Retry. |
| **Grievance Redressal (DPDP s.13)** | `GET` & `POST /api/v1/me/privacy/grievances` | **Raise Grievance form:** `<textarea>` with `<label for="grievance-text">` (`@NotBlank` client validation, disabled during submit, defensive Demo guard), posts `{ text }`, prepends returned `201` `GrievanceReceipt` to list, shows success toast & RFC 9457 error on failure.<br>**My Grievances list:** Shows each grievance `id`, `text`, `receivedAt`, `respondBy`, status badge (`Answered` vs `Pending response`), `answer.text` + `answer.answeredAt` when present, and `contact`. Empty state & error + Retry. |

### Tab 3 — Danger Zone (`activeTab === 'danger'`)
| Panel | Endpoint | Behavior & States |
|---|---|---|
| **Reset Portfolio Data** | `DELETE /api/v1/me/portfolio` (`TransactionService.clearAllRecords`) | Existing Danger confirmation dialog preserved; hardened with defensive `isDemo()` guard, `takeUntilDestroyed`, and RFC 9457 `extractErrorMessage()` on error. Clarifies *"Deletes transactions and holdings. Your account stays."* |
| **Request Account Erasure (DPDP s.12(3))** | `POST /api/v1/me/privacy/erasure` | **Safeguards (`Q2`):**<br>1. Clear danger warning: immediately locks account (cannot sign in again), 1-year DPDP retention hold (`Rules r.8(3)`), no self-service undo.<br>2. **Typed confirmation input** (`id="erasure-confirm-email"`, `<label for>`): user must type their exact signed-in email (case-insensitive trimmed match) to enable **Request Account Erasure**.<br>3. Clicking opens `ConfirmDialogService` (`tone: 'danger'`, explicit irreversible-lock wording).<br>4. On confirm: `POST /api/v1/me/privacy/erasure` (`202 Accepted`).<br>5. **On success:** Displays full **`AccountErasureReceipt`** card (`email`, `requestedAt`, `erasedFrom`, `contact`) with **Copy Receipt** button (clipboard + feedback) and **"I have saved my receipt — Sign out"** button which calls `authService.clearSessionAfterPasswordChange()` and navigates to `/home`.<br>6. **On failure:** Preserves local session untouched and displays inline `role="alert"` with RFC 9457 `extractErrorMessage()`.<br>7. **Demo guard:** Blocked at route (`blockDemoGuard`) AND guarded with `if (this.authService.isDemo()) return;`. |

---

## 3. Accessibility, Design-System & Regression Requirements
- Replace `from-[#0F0F0F] via-[#121212] to-background` in `settings.component.html` with `from-surface-alt via-background to-background`.
- Every `<input>` / `<textarea>` has explicit `id` and `<label for="...">`; every non-submit `<button>` has `type="button"`; every error/status banner uses `role="alert"` / `role="status"`.
- Full responsive layout (`375px`, `768px`, `1440px`) matching `docs/design-system.md`.
- Zero regressions to existing Account, Change Password, Live Prices, and Reset Portfolio Data flows.

---

## 4. Explicit Exclusions (Out of Scope)
- All `@AdminApi` (`SUPER_USER`) DPDP controllers (`/api/v1/admin/privacy/*`).
- Any backend code or contract modifications.
- Unrelated refactors outside `/settings` and its new privacy/settings components/service.

---

## 5. Phase 4 Verification Commands & Acceptance Criteria
- Local (Docker-free): `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, `npm run build`.
- All new unit specs (`privacy-settings.service.spec.ts`, `privacy-rights-panel.component.spec.ts`, `account-erasure-panel.component.spec.ts`, expanded `settings.component.spec.ts`) executed and passing via `npm run test:ci` (Rule 7 waiver `Q0`).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 plan incorporating confirmed `Q1`–`Q3`, all 6 user-facing endpoints, and Account Erasure safety flow |

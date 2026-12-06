# Phase 4 — Implementation Notes: Privacy & Settings Alignment

> **Branch:** `feature/privacy-settings-alignment` (branched from `origin/development` at `b410006`)  
> **Backend Source (Strictly Read-Only):** `this-is-thiru/wealthlens` (`master`) — zero backend modifications; `@AdminApi` (`SUPER_USER`) kept strictly out of scope.

---

## 1. What Was Built

### WI-1 — Typed DPDP Privacy & Settings Models and API Service
- **`privacy-settings.models.ts`:** Exact TypeScript interfaces matching backend Java DTOs (`TimeZoneResponse`, `BreachText`, `UserBreachNotice`, `GrievanceStatement`, `GrievanceAnswer`, `GrievanceReceipt`, `AccountErasureReceipt`).
- **`PrivacySettingsService`:** Integrates all verified user-facing endpoints (`GET /api/v1/public/settings/time-zone`, `GET /api/v1/me/privacy/breach-notices`, `GET` & `POST /api/v1/me/privacy/grievances`, `POST /api/v1/me/privacy/erasure`) plus `formatUtcInZone(utcIso, zone)` (safely converts UTC `LocalDateTime` into the server's business timezone using `en-IN` locale with `Asia/Kolkata` fallback and `'—'` guard).

### WI-2 — Privacy & DPDP Rights Panel (`PrivacyRightsPanelComponent`)
- **Privacy Notice & Rights:** Loads `AuthService.getPrivacyNotice()`, renders DPDP rights cards, contact, grievance SLA, version badge, and external `/privacy` link (`target="_blank" rel="noopener noreferrer"`), with loading & error/retry states.
- **Personal Data Breach Notices (`GET /api/v1/me/privacy/breach-notices`):** Renders all 4 statutory fields (`description`, `consequences`, `mitigation`, `safetyMeasures`), `postedAt` formatted in business timezone, `contact`, empty state (`ui-empty-state`), and inline `role="alert"` error + Retry.
- **Grievance Redressal (`GET` & `POST /api/v1/me/privacy/grievances`):** Raise Grievance form (`<textarea id="grievance-text">` with `<label for>`, `@NotBlank` validation, defensive `isDemo` guard, RFC 9457 error handling), prepends created `201` `GrievanceReceipt` to list, shows `Answered` / `Pending response` badges and official response details.

### WI-3 — Destructive Account Erasure Panel (`AccountErasurePanelComponent`)
- Enforces all approved safety requirements:
  1. Exact case-insensitive typed email confirmation (`id="erasure-confirm-email"`, `<label for>`) required before enabling **Request Account Erasure**.
  2. Separate Danger `ConfirmDialogService` (`tone: 'danger'`, explicit irreversible-lock wording — never implies cancellation is possible).
  3. Defensive `authService.isDemo()` guard blocks mutation.
  4. `POST /api/v1/me/privacy/erasure` (`202 Accepted`) displays the complete **`AccountErasureReceipt`** (`email`, `requestedAt`, `erasedFrom`, `contact`) **without** clearing the session or redirecting first.
  5. Working **Copy Receipt** button (`navigator.clipboard.writeText` + `"Receipt Copied"` status feedback).
  6. Explicit **"I have saved my receipt — Sign out"** button calls `authService.clearSessionAfterPasswordChange()` and navigates to `/home`.
  7. On API failure, preserves the active session untouched and displays inline `role="alert"` with RFC 9457 `extractErrorMessage()`.

### WI-4 — Settings 3-Tab Refactor, TimeZone & Hardening (`SettingsComponent`)
- Reorganized `/settings` with `ui-tabs` (`Account & Preferences`, `Privacy & DPDP Rights`, `Danger Zone`).
- Integrated read-only Business TimeZone display (`GET /api/v1/public/settings/time-zone` with `Asia/Kolkata` fallback) and passed `[timeZone]` to child panels.
- Added `takeUntilDestroyed(this.destroyRef)` on all subscriptions, defensive `isDemo` guards on `changePassword()` and `resetPortfolio()`, RFC 9457 `extractErrorMessage()` on `resetPortfolio()`, and replaced hard-coded `#0F0F0F`/`#121212` header gradient with `from-surface-alt via-background`.

### WI-5 — Automated Unit Tests & Pipeline Verification (Rule 7 Waiver)
- Added `privacy-settings.service.spec.ts`, `privacy-rights-panel.component.spec.ts`, `account-erasure-panel.component.spec.ts`, and expanded `settings.component.spec.ts`.

---

## 2. Files Created / Modified

| Action | File |
|---|---|
| Created | `src/app/shared/components/settings/models/privacy-settings.models.ts` |
| Created | `src/app/shared/components/settings/services/privacy-settings.service.ts` |
| Created | `src/app/shared/components/settings/services/privacy-settings.service.spec.ts` |
| Created | `src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.ts` |
| Created | `src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.spec.ts` |
| Created | `src/app/shared/components/settings/components/account-erasure-panel/account-erasure-panel.component.ts` |
| Created | `src/app/shared/components/settings/components/account-erasure-panel/account-erasure-panel.component.spec.ts` |
| Modified | `src/app/shared/components/settings/settings.component.ts` |
| Modified | `src/app/shared/components/settings/settings.component.html` |
| Modified | `src/app/shared/components/settings/settings.component.spec.ts` |
| Modified | `eslint-suppressions.json` |
| Created/Modified | `docs/features/privacy-settings-alignment/*`, `docs/BACKLOG.md` |

---

## 3. Deviations & Blockers
- **Deviations:** None.
- **Blockers:** None.

---

## 4. Verification Results (Local, Docker-Free)
- **`npm run format:changed`:** PASS (16 changed files formatted).
- **`npm run verify`** (`eslint src`, `format:check`, `ngc` + `tsc`): **PASS** (0 errors, 0 warnings).
- **`npm run test:ci`**: **PASS** — `67/67` test files, `292/292` tests passed (+11 new tests).
  - Overall coverage: **73.53% Stmts | 64.21% Branch | 66.43% Funcs | 74.20% Lines**.
  - Touched files: `privacy-settings.service.ts` (**96.00%** lines), `account-erasure-panel.component.ts` (**95.93%** lines), `settings.component.ts` (**84.70%** lines), `privacy-rights-panel.component.ts` (**79.91%** lines).
- **`npm run build`**: **PASS** — production bundle `dist/wealthlens` (752.11 kB initial / 175.45 kB estimated transfer).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed WI-1.1 through WI-5.2 and recorded local verification & coverage results |

# Work Items — Privacy & Settings Alignment

> Created in Phase 2 in strict dependency/build order. Only one sub-item `IN_PROGRESS` at a time.
> Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`

## WI-1 — Typed DPDP Privacy & Settings Models and API Service
- **Status:** `DONE`
- **Sub-items:**
  - `WI-1.1` (`DONE`) — Create `src/app/shared/components/settings/models/privacy-settings.models.ts` matching backend `master` DTOs verbatim (`TimeZoneResponse`, `BreachText`, `UserBreachNotice`, `GrievanceStatement`, `GrievanceAnswer`, `GrievanceReceipt`, `AccountErasureReceipt`).
  - `WI-1.2` (`DONE`) — Create `src/app/shared/components/settings/services/privacy-settings.service.ts` integrating `GET /api/v1/public/settings/time-zone`, `GET /api/v1/me/privacy/breach-notices`, `GET`/`POST /api/v1/me/privacy/grievances`, `POST /api/v1/me/privacy/erasure`, and safe UTC-to-business-timezone formatting (`formatUtcInZone`).

## WI-2 — Privacy & DPDP Rights Panel (Notice, Breach Notices & Grievances)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-2.1` (`DONE`) — Create `PrivacyRightsPanelComponent` (`src/app/shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.ts`): integrate Privacy Notice (`AuthService.getPrivacyNotice()` + `/privacy` link), DPDP Breach Notices (`GET /api/v1/me/privacy/breach-notices` with loading/empty/error/retry), and Grievance Redressal (`GET` & `POST /api/v1/me/privacy/grievances` with `@NotBlank` validation, defensive Demo guard, status badges, and RFC 9457 error handling).

## WI-3 — Destructive Account Erasure Panel & Receipt Safeguards
- **Status:** `DONE`
- **Sub-items:**
  - `WI-3.1` (`DONE`) — Create `AccountErasurePanelComponent` (`src/app/shared/components/settings/components/account-erasure-panel/account-erasure-panel.component.ts`): implement typed email confirmation (`id` + `<label for>`), Danger `ConfirmDialogService`, defensive `isDemo()` guard, `POST /api/v1/me/privacy/erasure` (`202 Accepted`), full `AccountErasureReceipt` display + Copy Receipt button + explicit **"I have saved my receipt — Sign out"** action (`clearSessionAfterPasswordChange()` → `/home`), and session-preserving RFC 9457 error handling (`Q2`).

## WI-4 — Settings Page Tabbed Refactor, TimeZone & Hardening
- **Status:** `DONE`
- **Sub-items:**
  - `WI-4.1` (`DONE`) — Refactor `SettingsComponent` (`settings.component.{ts,html}`) with `ui-tabs` (**Account & Preferences**, **Privacy & DPDP Rights**, **Danger Zone**) (`Q3`), integrate read-only Business TimeZone display (`GET /api/v1/public/settings/time-zone`), embed `PrivacyRightsPanelComponent` and `AccountErasurePanelComponent`, add `takeUntilDestroyed(this.destroyRef)` + defensive `isDemo()` guards + RFC 9457 `extractErrorMessage` on `resetPortfolio()`, and migrate header gradient to `from-surface-alt via-background` (`PS-2`, `PS-3`, `PS-4`).

## WI-5 — Automated Unit Tests & Pipeline Verification (Rule 7 Waiver)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-5.1` (`DONE`) — Write unit tests: `privacy-settings.service.spec.ts` (all 5 service routes + timezone formatting), `privacy-rights-panel.component.spec.ts` (notice, breach notices empty/populated/error, grievance validation/submit/list), `account-erasure-panel.component.spec.ts` (typed email gate, Danger dialog cancel/confirm, `202` receipt display & copy, explicit sign-out session clear, error preserves session, Demo guard), and expand `settings.component.spec.ts` (3 tabs, timezone, Demo guards, RFC 9457 reset error).
  - `WI-5.2` (`DONE`) — Run `npm run format:changed`, `npx eslint src --prune-suppressions`, `npm run verify`, `npm run test:ci`, and `npm run build`; write `04-implementation-notes.md`.

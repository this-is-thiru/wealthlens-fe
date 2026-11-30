# Work Items — Auth UI & Backend Alignment

**Progress:** 13 / 13 done
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| **WI-1** | **Core Auth Contracts, Roles & JWT Parsing (Mandatory)** | DONE | — | 2026-11-30 | B1, B2, B4, B5, G4, G5, G8, D4 |
| WI-1.1 | Align auth & privacy models (`RegisterRequest`, `PasswordChangeRequest`, `LoginResponse`, `PrivacyNotice`) to backend `master` | DONE | — | 2026-11-30 | Remove `role` from `RegisterRequest`, remove `email` from `LoginResponse`, add `PasswordChangeRequest`, type `PrivacyRight`/`ConsentNotice`/`PersonalDataItem` |
| WI-1.2 | Strictly align `UserRole` enum to `SUPER_USER` & `USER`; update `roleGuard`, `HeaderComponent`, `AuthService`, and `StorageService` | DONE | WI-1.1 | 2026-11-30 | D4 / G8: pruned `UserRole`, `roleGuard`, `HeaderComponent` |
| WI-1.3 | Fix Base64URL JWT decoding and filter non-role authorities (`FACTOR_PASSWORD`) in `StorageService`; add `storage.service.spec.ts` | DONE | WI-1.2 | 2026-11-30 | B4, B5, Q1 |
| **WI-2** | **Auth Service, Interceptor & Route Guards (Mandatory)** | DONE | WI-1 | 2026-11-30 | B2, B3, D1, G1, G2, G3, G7 |
| WI-2.1 | Update `AuthService` (`changePassword` payload without `email`, `clearSessionAfterPasswordChange`, cold-reload silent refresh, role precedence) & `auth.service.spec.ts` | DONE | WI-1.3 | 2026-11-30 | B2, B3, B5, D1, G1, Q1 |
| WI-2.2 | Harden `AuthInterceptor` (strip `modal` outlet in `returnUrl`, guard public/unauthenticated 401s) & `auth.interceptor.spec.ts` | DONE | WI-2.1 | 2026-11-30 | G2, Q1 |
| WI-2.3 | Add `blockDemoGuard` to `change-password` route, align `HeaderComponent.onNavigate()` with silent refresh, delete dead `auth.routes.ts`, update `role.guard.spec.ts` & `header.component.spec.ts`, add `auth.guard.spec.ts` | DONE | WI-2.2 | 2026-11-30 | G1, G3, G7, D4, Q1 |
| **WI-3** | **In-App Privacy Notice Viewer Modal (Mandatory — D2 / N1 / B6)** | DONE | WI-1 | 2026-11-30 | Clean DPDP notice viewer; never display `version` hash |
| WI-3.1 | Create `PrivacyNoticeModalComponent` reusing `ui-modal` (`size="lg"`), `ui-alert`, `ui-button`, `ui-spinner` displaying full `PrivacyNotice` content without any version hash | DONE | WI-1.1 | 2026-11-30 | D2, N1, B6 |
| WI-3.2 | Add `privacy-notice-modal.component.spec.ts` (loading, error/retry, rendered sections, a11y, strict no-hash-in-DOM check) | DONE | WI-3.1 | 2026-11-30 | D2, Q1 |
| **WI-4** | **Sign-Up Flow Alignment (Mandatory + N2/N4)** | DONE | WI-2, WI-3 | 2026-11-30 | B1, B6, D2, G6, N2, N4 |
| WI-4.1 | Update `SignUpComponent` & template: remove `role` from payload, simple consent checkbox with clickable `"Privacy Notice"` opening viewer modal (zero hash display), validation error messages, unified eye icons, inline 429 alert (N2), stale-version recovery (N4) | DONE | WI-2.1, WI-3.1 | 2026-11-30 | B1, B6, D2, G6, N2, N4 |
| WI-4.2 | Update `sign-up.component.spec.ts` covering strict payload, no-hash-in-DOM, viewer modal, stale-version recovery, 429, and validation | DONE | WI-4.1 | 2026-11-30 | Q1 |
| **WI-5** | **Sign-In & Change-Password Flows (Mandatory + N2/N3)** | DONE | WI-2 | 2026-11-30 | B2, B3, D1, G6, G7, N2, N3 |
| WI-5.1 | Update `SignInComponent` & template: align password validation (`@NotBlank`), remove stale 404/403 branches & unused `hideLogin`, add inline 429 alert (N2), update `sign-in.component.spec.ts` | DONE | WI-2.2 | 2026-11-30 | G6, G7, N2, Q1 |
| WI-5.2 | Update `ChangePasswordComponent` & `SettingsComponent`: remove `email` from call, trigger D1 session cleanup + Sign-In modal on success, add a11y label associations & `maxlength` validation, update both specs | DONE | WI-2.1 | 2026-11-30 | B2, B3, D1, G6, N3, Q1 |
| **WI-6** | **Verification & Implementation Notes (Mandatory)** | DONE | WI-4, WI-5 | 2026-11-30 | Local pipeline checks (Docker-free) |
| WI-6.1 | Run `lint`, `format:check`, `typecheck`, `test:ci`, and dev/prod builds; write `04-implementation-notes.md` | DONE | WI-4.2, WI-5.1, WI-5.2 | 2026-11-30 | All PASS: verify, test:ci (58/58 files, 236/236 tests), prod build |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-30 | Initialized from template in Phase 0 — Intake |
| 1.0 | 2026-11-30 | Populated 6 parent work items / 13 sub-items in build order in Phase 2 — Planning |

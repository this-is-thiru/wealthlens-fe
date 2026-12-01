# Work Items — Auth UI Production Hardening

**Progress:** 9 / 9 done
**Status values:** TODO · IN_PROGRESS · BLOCKED · IN_REVIEW · DONE
Rules: one sub-item IN_PROGRESS at a time · a parent is DONE only when all sub-items are DONE · BLOCKED needs a reason.

| ID | Work item | Status | Depends on | Updated | Notes |
|---|---|---|---|---|---|
| **WI-1** | **Cross-Tab Session Synchronization (`AuthService`)** | DONE | — | 2026-12-01 | Native `storage` event sync without duplicate `/logout` calls |
| WI-1.1 | Add `OnDestroy` + `window` `storage` event listener in `AuthService` for cross-tab logout & login sync | DONE | — | 2026-12-01 | Handles `StorageKey.JWT_TOKEN` and `key === null` (`localStorage.clear()`) |
| WI-1.2 | Add cross-tab sync unit tests to `auth.service.spec.ts` | DONE | WI-1.1 | 2026-12-01 | Verified 0 `/logout` HTTP calls on sibling-tab logout, login sync, and destroy cleanup |
| **WI-2** | **Browser Autofill (`autocomplete`) Support** | DONE | — | 2026-12-01 | Backward-compatible `ui-input` + auth/settings forms |
| WI-2.1 | Add `@Input() autocomplete?: string` to `InputComponent` (`ui-input`) and update `input.component.spec.ts` | DONE | — | 2026-12-01 | Bind `[attr.autocomplete]="autocomplete ?? null"` |
| WI-2.2 | Wire `autocomplete` tokens (`email`, `current-password`, `new-password`) in Sign-In, Sign-Up, Change-Password, and Settings templates | DONE | WI-2.1 | 2026-12-01 | 10 inputs across 4 templates |
| **WI-3** | **Live `429` Rate-Limit Countdown & Submit Lockout** | DONE | — | 2026-12-01 | CORS-safe parsing + live timer |
| WI-3.1 | Enhance `parseRetryAfterSeconds(err)` in `http-error.util.ts` to fall back to `ProblemDetail.detail` seconds; update `http-error.util.spec.ts` | DONE | — | 2026-12-01 | Parses `/\b(\d+)\s+seconds?\b/i` when `Retry-After` header is absent |
| WI-3.2 | Add live `429` countdown timer (`OnDestroy` cleanup) & submit lockout in `SignInComponent` and `SignUpComponent` (+ update both specs) | DONE | WI-3.1 | 2026-12-01 | Re-enables submit automatically at `0s` |
| **WI-4** | **Accessible Modal ARIA, Focus Trap & Focus Restoration** | DONE | — | 2026-12-01 | WCAG 2.1 AA in `ModalComponent` (`ui-modal`) |
| WI-4.1 | Add `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, initial focus, `Tab`/`Shift+Tab` focus trap (`isTopmost()`), and focus restoration to `ModalComponent` | DONE | — | 2026-12-01 | Automatically covers stacked `PrivacyNoticeModalComponent` |
| WI-4.2 | Add unit tests to `modal.component.spec.ts` for ARIA, Tab/Shift+Tab trapping, stacked topmost behavior, and focus restoration | DONE | WI-4.1 | 2026-12-01 | Stacked host test verifies Tab/Shift+Tab wrap & focus restoration |
| **WI-5** | **Verification & Implementation Notes** | DONE | WI-1, WI-2, WI-3, WI-4 | 2026-12-01 | Local Docker-free pipeline checks |
| WI-5.1 | Run `npm run verify`, `npm run test:ci`, and `npm run build`; write `04-implementation-notes.md` | DONE | WI-1.2, WI-2.2, WI-3.2, WI-4.2 | 2026-12-01 | All PASS: verify, test:ci (58/58 files, 243/243 tests), prod build |

## Blocked items
| ID | Reason | Needed from |
|---|---|---|

## Changelog
| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-01 | Initialized from template in Phase 0 — Intake |
| 1.0 | 2026-12-01 | Populated 5 parent work items / 9 sub-items in build order in Phase 2 — Planning |

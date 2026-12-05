# Work Items — Home & Notifications Alignment

> Created in Phase 2 in strict build order. Only one sub-item `IN_PROGRESS` at a time.
> Status values: `TODO` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`

## WI-1 — Account-Isolated Notification Lifecycle & Storage Hygiene
- **Status:** `DONE`
- **Sub-items:**
  - `WI-1.1` (`DONE`) — Harden `src/app/core/services/notification.service.ts`: owned `localStorage` envelope (`{ owner, items }`), `syncForUser(email)` & `clearSessionNotifications()`, 100-item history cap, strict JSON/date/link validation (removing `console.error`), and safe ID generation (`crypto.randomUUID` / counter replacing `Math.random()`) (`N3`).
  - `WI-1.2` (`DONE`) — Wire `src/app/core/services/auth.service.ts` session lifecycle (`constructor`, `applyAuthTokens`, `handleStorageEvent`, `clearLocalSession`) to `NotificationService.syncForUser()` and `clearSessionNotifications()` so notifications persist across refreshes for the same user but clear on logout, token expiry, password change, cross-tab logout, and account switch (`N3`).

## WI-2 — Notification Toast & Notifications Page Alignment
- **Status:** `DONE`
- **Sub-items:**
  - `WI-2.1` (`DONE`) — Refactor `NotificationToastComponent` (`notification-toast.component.ts/.html/.css`): move template & styles to external `.html`/`.css` (`N1`), guard double-close & clear both timers on `ngOnDestroy` (`N2`), add `role="status"|"alert"`, `aria-live`, `type="button"`, `aria-label`, responsive width, reduced-motion CSS, and design-system tokens (`N2`).
  - `WI-2.2` (`DONE`) — Update `NotificationsComponent` (`notifications.component.ts`): replace hard-coded gradient tokens, disable `Mark all as read` when unread count is `0`, validate internal link + `void` navigate in `open()`, and fix `formatTimestamp()` (`en-IN` + invalid `Date` guard) (`N4`).

## WI-3 — Home Feature Cleanup, A11y & Design-System Alignment
- **Status:** `DONE`
- **Sub-items:**
  - `WI-3.1` (`DONE`) — Fix `HomeComponent` (`home.component.ts/.html`): disconnect `IntersectionObserver` & clear `setTimeout` on destroy (`H1`), `void` router navigation promises (`H2`), respect `prefers-reduced-motion`/`pointer: coarse` in spotlight (`H4`), move decorative connector out of `<ol>`, replace hard-coded CTA hex colours, and fix marquee screen-reader duplication (`H3`).
  - `WI-3.2` (`DONE`) — Fix `FeatureStoryComponent` and `ProductRevealComponent`: track and cancel pending `requestAnimationFrame` IDs in `destroyRef.onDestroy(...)` (`H4`).

## WI-4 — Automated Unit Tests & Pipeline Verification (Rule 7 Waiver)
- **Status:** `DONE`
- **Sub-items:**
  - `WI-4.1` (`DONE`) — Add/update unit tests for `NotificationService` (owned storage persistence, account switch wipe, logout cleanup, 100-item cap, corrupt JSON handling, safe links), `AuthService` (logout/expiry/cross-tab/switch notification sync), `NotificationToastComponent` (timer cleanup, double-close guard, ARIA roles, tokens), `NotificationsComponent` (disabled Mark all as read, unsafe link blocked, `NaN` date), and `HomeComponent` / `FeatureStoryComponent` / `ProductRevealComponent` (observer/rAF cleanup).
  - `WI-4.2` (`DONE`) — Run local verification gates (`npm run verify`, `npm run test:ci`, `npm run build`) and write `04-implementation-notes.md`.

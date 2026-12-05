# Phase 4 — Implementation Notes: Home & Notifications Alignment

> **Branch:** `feature/home-notifications-alignment` (branched from `origin/development` at `7abe9d1`)  
> **Scope:** Frontend-only alignment for `NotificationService`, `AuthService` notification lifecycle, `NotificationToastComponent`, `NotificationsComponent`, `HomeComponent`, `FeatureStoryComponent`, and `ProductRevealComponent` (zero backend changes; DPDP Breach Notices deferred per `Q1`).

---

## 1. What Was Built

### WI-1 — Account-Isolated Notification Lifecycle & Storage Hygiene
- **`NotificationService`** (`src/app/core/services/notification.service.ts`):
  - Replaced global unowned array persistence with an owner-scoped `localStorage` envelope (`{ owner, items }`) under `notifications_list`, normalized via `trim().toLowerCase()`.
  - Added `syncForUser(email)` (restores same-user notifications across page reloads; wipes previous user data, legacy unowned arrays, corrupt JSON, and invalid entries without adopting them) and `clearSessionNotifications()` (clears memory, active toasts, and `localStorage`).
  - Enforced `MAX_NOTIFICATIONS = 100` (newest first) on both write and restore.
  - Replaced `Math.random()` ID generation with `crypto.randomUUID()` + monotonic counter fallback.
  - Added exported `isSafeInternalLink(link)` validator (requires leading `/`, rejects `//`, `\`, and control characters); removed `console.error` calls.
  - While signed out (`activeOwner === null`), toasts still display in memory (e.g., "Session Expired") without persisting to `localStorage`.
- **`AuthService`** (`src/app/core/services/auth.service.ts`):
  - Wired `notificationService.syncForUser(email)` into `constructor` (valid token boot), `applyAuthTokens()` (login & token refresh), `loginAsDemo()`, and `handleStorageEvent()` (cross-tab login).
  - Wired `notificationService.clearSessionNotifications()` into `clearLocalSession()` (covering `logOut()`, `clearSessionAfterPasswordChange()`, token expiry auto-logout, failed cold-reload refresh, and cross-tab logout) and signed-out cold boot.

### WI-2 — Notification Toast & Notifications Page Alignment
- **`NotificationToastComponent`** (`src/app/shared/components/notification-toast/notification-toast.component.{ts,html,css}`):
  - Moved real template and styles into the existing external `.html` and `.css` files (`Q2`, `N1`) and removed inline `<style>`.
  - Added `isExiting` double-close guard, tracked both auto-dismiss (`5000ms`) and exit (`300ms`) timers, and cleared both in `ngOnDestroy()`.
  - Added semantic ARIA (`role="status"|"alert"`, `aria-live="polite"|"assertive"`, `aria-atomic="true"`), `<button type="button" aria-label="Dismiss notification">`, responsive width (`w-full max-w-80 sm:w-80`), `@media (prefers-reduced-motion: reduce)` progress-bar pause, and `@theme` tokens (`bg-accent/95`, `bg-danger/95`, `bg-warning/95`, `bg-blue-accent/95`).
- **`NotificationsComponent`** (`src/app/features/notifications/notifications.component.ts`):
  - Replaced hard-coded `#0F0F0F` / `#121212` header gradient with `from-surface-alt via-background to-background`.
  - Disabled `Mark all as read` when `unreadCount === 0`.
  - Guarded `open()` and clickable card attributes with `isSafeInternalLink()` + `void this.router.navigateByUrl(...)`.
  - Hardened `formatTimestamp()` with `Number.isNaN(ms)` → `'Unknown time'` and `en-IN` locale formatting.

### WI-3 — Home Feature Cleanup, A11y & Design-System Alignment
- **`HomeComponent`** (`src/app/features/home/pages/home/home.component.{ts,html}`):
  - Disconnected `IntersectionObserver` and cleared its setup `setTimeout` via `destroyRef.onDestroy(...)`.
  - Prefixed both `router.navigate(...)` promises with `void`.
  - Guarded `setupCardSpotlight()` against `prefers-reduced-motion: reduce` and `pointer: coarse`.
  - Moved decorative connector `<div>` outside `<ol>` so `<ol>` contains only `<li>` children.
  - Replaced hard-coded CTA hex `#0D8A6B` / `#0B7A5E` with `from-accent-hover to-accent`.
  - Added `aria-hidden="true"` to both visible marquee ribbons and a single `<ul class="sr-only">` with the 5 questions for screen readers.
- **`FeatureStoryComponent` & `ProductRevealComponent`**:
  - Tracked pending `requestAnimationFrame` IDs and cancelled them in `destroyRef.onDestroy(...)`.

### WI-4 — Automated Unit Tests & Pipeline Verification (Rule 7 Waiver)
- Added `src/app/core/services/notification.service.spec.ts` and expanded `auth.service.spec.ts`, `auth.interceptor.spec.ts`, `notification-toast.component.spec.ts`, `notifications.component.spec.ts`, `home.component.spec.ts`, `feature-story.component.spec.ts`, and `product-reveal.component.spec.ts`.
- Pruned stale ESLint suppressions via `npx eslint src --prune-suppressions` (`eslint-suppressions.json`).

---

## 2. Files Created / Modified

| Action | File |
|---|---|
| Modified | `src/app/core/services/notification.service.ts` |
| Created | `src/app/core/services/notification.service.spec.ts` |
| Modified | `src/app/core/services/auth.service.ts` |
| Modified | `src/app/core/services/auth.service.spec.ts` |
| Modified | `src/app/core/interceptors/auth.interceptor.spec.ts` |
| Modified | `src/app/shared/components/notification-toast/notification-toast.component.ts` |
| Modified | `src/app/shared/components/notification-toast/notification-toast.component.html` |
| Modified | `src/app/shared/components/notification-toast/notification-toast.component.css` |
| Modified | `src/app/shared/components/notification-toast/notification-toast.component.spec.ts` |
| Modified | `src/app/features/notifications/notifications.component.ts` |
| Modified | `src/app/features/notifications/notifications.component.spec.ts` |
| Modified | `src/app/features/home/pages/home/home.component.ts` |
| Modified | `src/app/features/home/pages/home/home.component.html` |
| Modified | `src/app/features/home/pages/home/home.component.spec.ts` |
| Modified | `src/app/features/home/components/feature-story/feature-story.component.ts` |
| Modified | `src/app/features/home/components/feature-story/feature-story.component.spec.ts` |
| Modified | `src/app/features/home/components/product-reveal/product-reveal.component.ts` |
| Modified | `src/app/features/home/components/product-reveal/product-reveal.component.spec.ts` |
| Modified | `eslint-suppressions.json` |
| Created/Modified | `docs/features/home-notifications-alignment/*`, `docs/BACKLOG.md` |

---

## 3. Deviations From Plan & Why
- **`auth.interceptor.spec.ts` mock update:** `AuthInterceptor` tests instantiate real `AuthService` with a partial `NotificationService` spy (`{ addNotification }`); added `syncForUser` and `clearSessionNotifications` spies so existing interceptor tests pass cleanly.
- **`AuthService.loginAsDemo()`:** Also wired `notificationService.syncForUser(AuthService.DEMO_EMAIL)` so demo sessions isolate their notifications from real user accounts.

---

## 4. Verification Results (Local, Docker-Free)
- **`npm run verify`** (`eslint src`, `check-format.mjs`, `ngc` + `tsc`): **PASS** (0 errors, 0 warnings).
- **`npm run test:ci`**: **PASS** — `61/61` test files, `267/267` tests passed.
  - Overall coverage: **70.18% Stmts | 61.71% Branch | 63.28% Funcs | 70.76% Lines**.
  - Key touched files: `notification.service.ts` (81.57% lines), `auth.service.ts` (82.44% lines), `notification-toast.component.ts` (90.62% lines), `notifications.component.ts` (85.60% lines), `home.component.ts` (73.46% lines), `feature-story.component.ts` (100% lines), `product-reveal.component.ts` (100% lines).
- **`npm run build`**: **PASS** — production build succeeded (`dist/wealthlens`, 749.71 kB initial / 175.88 kB estimated transfer).

---

## 5. Limitations & Follow-Ups
- **DPDP Breach Notices (`GET /api/v1/me/privacy/breach-notices`):** Intentionally deferred to a dedicated Privacy/Settings feature (`Q1`).
- **General Notifications Backend Sync:** None exists on backend `master`; notifications remain frontend-managed with account-isolated `localStorage` persistence.

---

## 6. How to Run Locally
```bash
npm run verify
npm run test:ci
npm run build
npm start
```

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Completed WI-1 through WI-4 and recorded local verification results |

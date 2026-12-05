# Phase 5 — Manual Test Checklist: Home & Notifications Alignment

> **Branch:** `feature/home-notifications-alignment`  
> **Scope:** Manual browser verification checklist covering Notification Persistence, Authentication Lifecycle, Notification Toast, Notifications Page, Home Page, and Regression.  
> **Status Legend:** `Not Run` | `Pass` | `Fail` | `Blocked`  
> **Verification Mode:** Every case below is a **Manual Browser** check (DevTools Application/Network/Elements/Accessibility panels). The **Automated Coverage** column maps which unit tests already exercise the underlying logic so manual testing can focus on real browser behavior, visual rendering, and cross-tab events.

---

## 1. Notification Persistence (`localStorage` Isolation & Hygiene)

| ID | Priority | Title | Preconditions | Execution Steps | Expected Result | Automated Coverage | Status |
|---|---|---|---|---|---|---|---|
| `TC-NP-01` | P0 | Same-account reload persistence | Signed in as User A; at least 1 notification triggered (e.g., demo/upload/settings action). | 1. Open DevTools → Application → Local Storage and inspect `notifications_list`.<br>2. Hard-reload the browser (`Ctrl+Shift+R`) and navigate to `/notifications`. | `notifications_list` stores `{"owner":"<user-a-email>","items":[...]}`. After reload, User A's notifications remain visible with original titles, messages, read states, and timestamps. | `notification.service.spec.ts` | Not Run |
| `TC-NP-02` | P0 | Account switching isolation | Signed in as User A with 2+ notifications in `/notifications`. | 1. Log out of User A.<br>2. Sign in as User B (or Demo account).<br>3. Open `/notifications` and inspect `localStorage["notifications_list"]`. | User A's notifications and toasts are completely gone. User B starts with an empty notifications list (`No notifications yet`), and `localStorage` contains zero User A items. | `notification.service.spec.ts`, `auth.service.spec.ts` | Not Run |
| `TC-NP-03` | P0 | Legacy unowned `localStorage` data discarded | Signed out on `/home`. | 1. In DevTools Console, run `localStorage.setItem('notifications_list', JSON.stringify([{id:'old',title:'Leaked',message:'Old',type:'info',timestamp:new Date().toISOString(),read:false}]))`.<br>2. Sign in as User A and open `/notifications`. | Legacy unowned array is discarded and removed from `localStorage` (never adopted by User A). `/notifications` shows empty state; no console errors. | `notification.service.spec.ts` | Not Run |
| `TC-NP-04` | P1 | Corrupt JSON in `localStorage` handled gracefully | Signed in as User A. | 1. Set `localStorage.setItem('notifications_list', '{corrupt-json')`.<br>2. Reload the page and open `/notifications`. | App boots cleanly with empty notifications list, corrupt key is cleared from `localStorage`, and **no** `console.error` appears in DevTools Console. | `notification.service.spec.ts` | Not Run |
| `TC-NP-05` | P1 | 100-item history cap enforced | Signed in as User A. | 1. Seed `localStorage["notifications_list"]` with a valid envelope for User A containing 115 valid items, then reload.<br>2. Trigger 1 more notification. | `/notifications` displays at most **100** items (newest first); oldest items beyond 100 are pruned in both UI and `localStorage`. | `notification.service.spec.ts` | Not Run |
| `TC-NP-06` | P1 | Invalid dates, IDs, and unsafe links sanitized on restore | Signed in as User A. | 1. Seed `notifications_list` for User A with 1 item having `timestamp: "bad-date"`, 1 item having `id: ""`, and 1 valid item having `link: "https://evil.example"`.<br>2. Reload and open `/notifications`. | Invalid-date and empty-ID items are dropped silently. The valid item renders without a clickable arrow/link (`link` stripped), and clicking it does not navigate externally. | `notification.service.spec.ts` | Not Run |

---

## 2. Authentication Lifecycle Integration

| ID | Priority | Title | Preconditions | Execution Steps | Expected Result | Automated Coverage | Status |
|---|---|---|---|---|---|---|---|
| `TC-AL-01` | P0 | Standard login & Demo login bind owner | Signed out on `/home`. | 1. Click **Explore Demo Dashboard** and trigger a notification (or sign in as a real user).<br>2. Inspect `localStorage["notifications_list"]`. | `owner` equals `demo@wealthlens.com` (or the signed-in user's lowercased email). Refresh keeps those notifications. | `auth.service.spec.ts` | Not Run |
| `TC-AL-02` | P0 | Explicit logout clears notifications & toasts | Signed in with notifications in `/notifications` and an active toast visible. | 1. Click **Log Out** in the header.<br>2. Check `localStorage["notifications_list"]` and toast container. | `notifications_list` is removed from `localStorage`, active toasts disappear, and user is redirected to `/home`. | `auth.service.spec.ts` | Not Run |
| `TC-AL-03` | P0 | Token expiry / failed refresh clears session notifications | Signed in with an expired access token and invalid/expired refresh token. | 1. Reload page or trigger an authenticated API call that returns `401` and fails `/token/refresh`.<br>2. Inspect `localStorage["notifications_list"]` and toast area. | Prior user's `notifications_list` is wiped from `localStorage`. The "Session Expired" warning toast still displays on `/home` in memory, without being persisted to `localStorage`. | `auth.service.spec.ts`, `auth.interceptor.spec.ts` | Not Run |
| `TC-AL-04` | P0 | Password change clears session notifications | Signed in on Settings / Change Password modal with existing notifications. | 1. Complete a password change (`PUT /api/v1/me/auth/password`).<br>2. Inspect `localStorage["notifications_list"]`. | Local session tokens and `notifications_list` are cleared immediately without calling `/logout`. | `auth.service.spec.ts` | Not Run |
| `TC-AL-05` | P0 | Cross-tab logout & cross-tab login sync | Two browser tabs (`Tab 1` and `Tab 2`) signed in as User A with notifications. | 1. In `Tab 1`, click **Log Out**.<br>2. Observe `Tab 2` without reloading.<br>3. In `Tab 1`, sign in as User B.<br>4. Observe `Tab 2`. | On `Tab 1` logout, `Tab 2` immediately clears its in-memory notifications/toasts and navigates to `/home`. On `Tab 1` login as User B, `Tab 2` syncs to User B's notification owner. | `auth.service.spec.ts` | Not Run |
| `TC-AL-06` | P1 | Signed-out application boot wipes stale data | Signed out (no valid JWT or refresh token). | 1. Manually write a stale `notifications_list` entry in `localStorage`.<br>2. Reload `/home`. | On boot, `AuthService` calls `clearSessionNotifications()`, removing the stale `notifications_list` key immediately. | `auth.service.spec.ts` | Not Run |

---

## 3. Notification Toast (`NotificationToastComponent`)

| ID | Priority | Title | Preconditions | Execution Steps | Expected Result | Automated Coverage | Status |
|---|---|---|---|---|---|---|---|
| `TC-NT-01` | P1 | Success, error, warning, and info token styling | App running locally; trigger success and error toasts (e.g., invalid login for error, settings/upload for success). | 1. Inspect rendered toast in DevTools Elements.<br>2. Verify background/border classes and icon. | Uses external template/CSS (no `<style>` tag inside component DOM) and `@theme` classes (`bg-accent/95`, `bg-danger/95`, `bg-warning/95`, `bg-blue-accent/95`). | `notification-toast.component.spec.ts` | Not Run |
| `TC-NT-02` | P1 | Double-close prevention & timer cleanup | Trigger a toast. | 1. Rapidly double-click the dismiss (`X`) button.<br>2. Trigger another toast and immediately navigate/log out before 5 seconds elapse. | Toast exits smoothly once without duplicate close emissions or console errors; no lingering timer fires after component destruction. | `notification-toast.component.spec.ts` | Not Run |
| `TC-NT-03` | P1 | Keyboard & screen-reader accessibility | Trigger an `info`/`success` toast and an `error` toast. | 1. Inspect ARIA attributes in DevTools Accessibility tree.<br>2. Tab to the dismiss button and press `Enter` or `Space`. | Info/success/warning toasts expose `role="status"` and `aria-live="polite"`; error toasts expose `role="alert"` and `aria-live="assertive"`. Dismiss button has `type="button"`, `aria-label="Dismiss notification"`, visible focus ring, and closes via keyboard. | `notification-toast.component.spec.ts` | Not Run |
| `TC-NT-04` | P2 | Responsive layout & reduced-motion preference | DevTools device toolbar at `360px` width; toggle `prefers-reduced-motion: reduce` in DevTools Rendering tab. | 1. Trigger a toast with a long message at `360px` viewport.<br>2. Enable `prefers-reduced-motion: reduce` and trigger another toast. | Toast fits cleanly within viewport (`w-full max-w-80 sm:w-80`) with no horizontal overflow; progress-bar animation stops under `prefers-reduced-motion: reduce`. | `notification-toast.component.spec.ts` (partial) | Not Run |

---

## 4. Notifications Page (`/notifications`)

| ID | Priority | Title | Preconditions | Execution Steps | Expected Result | Automated Coverage | Status |
|---|---|---|---|---|---|---|---|
| `TC-PG-01` | P1 | Read/unread styling & Mark all as read disabled state | Signed in on `/notifications` with 2 unread notifications. | 1. Verify header gradient uses design-system surface/background tokens and `2 unread` is shown.<br>2. Click **Mark all as read**.<br>3. Observe button state and card styling. | Both cards transition to read styling, counter shows `0 unread`, and **Mark all as read** becomes `disabled`. Clicking **Clear all** opens the danger confirmation dialog. | `notifications.component.spec.ts` | Not Run |
| `TC-PG-02` | P0 | Internal link navigation & unsafe link blocking | Signed in on `/notifications` with 1 notification linked to `/investments-tracking` and 1 notification with no link. | 1. Click the `/investments-tracking` card (and test `Enter`/`Space` via keyboard).<br>2. Verify navigation and read status. | Marks notification as read and navigates cleanly to `/investments-tracking` with zero console/promise errors. Cards without safe internal links have no `role="button"`, no pointer cursor, and no right-arrow icon. | `notifications.component.spec.ts` | Not Run |
| `TC-PG-03` | P2 | Date formatting (`en-IN`) & invalid-date guard | Signed in on `/notifications` with a recent notification and one older than 7 days (seeded in `localStorage` with valid owner). | 1. View timestamps in `/notifications`. | Recent items show `Just now` / `Xm ago` / `Xh ago` / `Xd ago`; items >= 7 days old format in `en-IN` (`DD MMM YYYY`). Invalid dates never display `Invalid Date` or `NaN`. | `notifications.component.spec.ts` | Not Run |

---

## 5. Home Page (`/home`)

| ID | Priority | Title | Preconditions | Execution Steps | Expected Result | Automated Coverage | Status |
|---|---|---|---|---|---|---|---|
| `TC-HM-01` | P1 | Responsive layout & CTA design-system tokens | Open `/home` at `375px`, `768px`, and `1440px` viewports. | 1. Scroll through Hero, Marquee, Product Reveal, Feature Story, How it works, Who it's for, and Final CTA.<br>2. Inspect the **Start Free Today** CTA hover gradient in DevTools. | No horizontal overflow at any breakpoint. Final CTA hover overlay uses `from-accent-hover to-accent` (no `#0D8A6B` / `#0B7A5E`). "How it works" `<ol>` contains only `<li>` direct children (connector `<div>` is outside `<ol>`). | `home.component.spec.ts` | Not Run |
| `TC-HM-02` | P1 | Reduced-motion & coarse-pointer spotlight behavior | Open `/home`. | 1. Enable `prefers-reduced-motion: reduce` in DevTools Rendering tab and reload `/home`.<br>2. Move mouse over `.spot-card` cards.<br>3. Repeat with mobile/touch emulation (`pointer: coarse`). | Card spotlight `pointermove` listener is not attached; `--mx`/`--my` CSS vars are not mutated on pointer movement. | `home.component.spec.ts` | Not Run |
| `TC-HM-03` | P1 | Marquee screen-reader accessibility | Open `/home` and inspect `.ribbons` in DevTools Accessibility Tree (or NVDA/VoiceOver). | 1. Inspect `.ribbon-back`, `.ribbon-front`, and `ul.sr-only`. | Both animated `.ribbon` tracks have `aria-hidden="true"`, preventing 4× repeated announcements. Screen readers announce the 5 questions exactly once via `ul.sr-only`. | `home.component.spec.ts` | Not Run |
| `TC-HM-04` | P2 | Observer, timeout & `requestAnimationFrame` cleanup on navigation | Open `/home`, scroll halfway down, then navigate away (e.g., Sign In → `/portfolio-analytics` or Demo). | 1. Navigate rapidly between `/home` and `/portfolio-analytics` 3 times while scrolling.<br>2. Check DevTools Console and Performance/Event Listeners. | Zero console errors, no detached `IntersectionObserver` callbacks, and no post-destroy `requestAnimationFrame` errors from `FeatureStoryComponent` or `ProductRevealComponent`. | `home.component.spec.ts`, `feature-story.component.spec.ts`, `product-reveal.component.spec.ts` | Not Run |

---

## 6. Regression & Backend-Independence Checks

| ID | Priority | Title | Preconditions | Execution Steps | Expected Result | Automated Coverage | Status |
|---|---|---|---|---|---|---|---|
| `TC-RG-01` | P0 | Zero unintended backend API calls on Home & Notifications | Open DevTools → Network tab (Fetch/XHR filter). | 1. Load `/home` while signed out.<br>2. Sign in and navigate to `/notifications`, mark read, delete one, and clear all. | Zero HTTP requests are made to any `/home`, `/notifications`, or `/me/privacy/breach-notices` endpoint. | `auth.service.spec.ts`, `notifications.component.spec.ts` | Not Run |
| `TC-RG-02` | P1 | Home CTA & Feature Story auth-gated navigation | Test both signed-out and signed-in states on `/home`. | 1. Signed out: click **Start Free Today**.<br>2. Signed in: click **Start Free Today**. | Signed out opens the `sign-in` modal with `returnUrl=/investments-tracking`. Signed in navigates directly to `/investments-tracking`. No unhandled promise rejections in Console. | `home.component.spec.ts` (partial) | Not Run |

---

## Summary & Risk-Based Test Order

### Case Count by Priority
| Priority | Count | IDs |
|---|---|---|
| **P0 (Critical)** | 10 | `TC-NP-01`, `TC-NP-02`, `TC-NP-03`, `TC-AL-01`, `TC-AL-02`, `TC-AL-03`, `TC-AL-04`, `TC-AL-05`, `TC-PG-02`, `TC-RG-01` |
| **P1 (High)** | 12 | `TC-NP-04`, `TC-NP-05`, `TC-NP-06`, `TC-AL-06`, `TC-NT-01`, `TC-NT-02`, `TC-NT-03`, `TC-PG-01`, `TC-HM-01`, `TC-HM-02`, `TC-HM-03`, `TC-RG-02` |
| **P2 (Medium)** | 3 | `TC-NT-04`, `TC-PG-03`, `TC-HM-04` |
| **Total** | **25** | All currently `Not Run` |

### Riskiest Areas to Test First
1. **Cross-account & Cross-tab Isolation (`TC-NP-02`, `TC-NP-03`, `TC-AL-05`):** Highest privacy impact — verify User A's notifications never appear for User B across logout, login, legacy unowned storage, and multi-tab sign-out/sign-in.
2. **Session Expiry & Password Change Cleanup (`TC-AL-03`, `TC-AL-04`):** Confirm `localStorage["notifications_list"]` is wiped while the "Session Expired" toast still renders in memory without persisting.
3. **Toast Timer & Accessibility Behavior (`TC-NT-01`–`TC-NT-03`):** Verify the externalized `.html`/`.css` refactor renders identically with `@theme` tokens, proper ARIA roles, and clean double-close/destroy behavior.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 5 manual test checklist (25 cases across 6 areas, all `Not Run`) |

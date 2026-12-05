# Phase 2 — Plan: Home & Notifications Alignment

> **Approved Phase 1 Decisions:**
> - **Backend scope:** No Home backend integration; no general Notifications backend API; DPDP Breach Notices (`GET /api/v1/me/privacy/breach-notices`) deferred to a dedicated Privacy/Settings feature. Backend remains strictly read-only and untouched.
> - **Q1 (DPDP Breach Notices):** **DEFERRED** to a dedicated Privacy/Settings feature.
> - **Q2 (Orphaned `notification-toast` files):** **REFACTOR** actual template & styles into `notification-toast.component.html` and `notification-toast.component.css`, removing inline template/styles.
> - **Q3 (History cap):** **CAP at 100** most recent notifications in `localStorage`.
> - **Notification lifecycle:** Retain `localStorage` so notifications persist across page refreshes for the same signed-in user, while guaranteeing strict account isolation and immediate cleanup on logout, token expiration, session invalidation, cross-tab sign-out, and account switching.
> - **Branching:** Create `feature/home-notifications-alignment` from verified `origin/development` (`7abe9d1`) at Phase 4.

---

## 1. Existing App Audit & Reuse Inventory

| Concern | Existing Asset | Reuse Plan |
|---|---|---|
| Storage & Auth | `StorageService`, `AuthService` (already injects `NotificationService` at line 37 — zero circular dependencies) | Wire `NotificationService.syncForUser(email)` and `NotificationService.clearSessionNotifications()` directly from `AuthService` lifecycle hooks |
| Shared UI Primitives | `ui-button`, `ui-empty-state`, `ConfirmDialogService`, `FooterComponent`, `LucideIconsModule`, `TooltipDirective` | Keep existing primitives in `NotificationsComponent` & `HomeComponent` |
| Design Tokens | `@theme` tokens in `src/styles.scss` (`docs/design-system.md`) | Replace all hard-coded hex/raw colours (`#0D8A6B`, `#0B7A5E`, `#10A37F`, `#0F0F0F`, `#121212`, raw Tailwind `red-500`/`yellow-500`/`blue-500`) with `@theme` tokens |

---

## 2. Account-Isolated Notification Lifecycle Architecture

Because `AuthService` already injects `NotificationService`, we can enforce account isolation cleanly with zero new services or circular dependencies:

1. **Owned `localStorage` envelope (`notifications_list`):**
   - Stored shape: `{ owner: string, items: SerializedNotification[] }` (where `owner` is trimmed lowercase email).
   - **Validation on load (`loadFromStorage`):** Verify parsed JSON is an object with non-empty string `owner` and array `items`; validate each item (`id`, `title`, `message`, valid `type` in `['success','error','info','warning']`, valid `Date`, boolean `read`, optional safe internal `link`). Discard malformed entries or legacy unowned arrays without throwing or logging `console.error`.
   - **Max cap (`MAX_NOTIFICATIONS = 100`):** Slice to the latest `100` items whenever adding or loading notifications.
   - **Safe ID generation:** Use `crypto.randomUUID()` when available, falling back to a monotonic counter + `Date.now()` (removing `Math.random()`, eliminating Sonar hotspot `S2245`).
2. **Lifecycle synchronization via `AuthService`:**
   - **Same-user page reload:** `AuthService` constructor restores valid token & email → calls `notificationService.syncForUser(email)`. If stored `owner === normalizedEmail`, notifications remain intact across refreshes.
   - **Account switch (User A → User B, Demo ↔ Real, or cross-tab login):** `AuthService.applyAuthTokens()` and `handleStorageEvent()` call `notificationService.syncForUser(resolvedEmail)`. If stored `owner !== normalizedEmail`, `NotificationService` immediately wipes the previous user's notifications & toasts and binds to the new owner.
   - **Logout, token expiration, password-change invalidation, failed refresh, or cross-tab logout:** Every one of these paths in `AuthService` funnels through `clearLocalSession()`, which calls `notificationService.clearSessionNotifications()` — clearing in-memory `_notifications`, `_toasts`, active owner, and removing `notifications_list` from `localStorage`.
   - **Explicit `demo@wealthlens.com` handling:** Treated as its own owner (`demo@wealthlens.com`) while active, and cleared immediately on logout or switching to a real account.

---

## 3. Component-by-Component Plan

### 3.1 `NotificationService` (`WI-1.1`)
- Add `MAX_NOTIFICATIONS = 100`, `activeOwner: string | null`, `syncForUser(email: string | null)`, `clearSessionNotifications()`.
- Store `{ owner, items }` envelope in `localStorage` (`notifications_list`); drop legacy unowned arrays or mismatched-owner data on `syncForUser`.
- Validate parsed JSON items & timestamps cleanly (no `console.error`).
- Replace `Math.random()` with `crypto.randomUUID?.()` + monotonic counter fallback.
- Sanitize `link` on `addNotification()` & load (only accept internal routes starting with `/` and not `//`).
- Wire `AuthService` (`constructor`, `applyAuthTokens`, `handleStorageEvent`, `clearLocalSession`) to call `syncForUser()` / `clearSessionNotifications()` (`WI-1.2`).

### 3.2 `NotificationToastComponent` (`WI-2.1`)
- Move template & styles into `notification-toast.component.html` and `notification-toast.component.css` (`templateUrl` / `styleUrl`), deleting inline template & `<style>` block (`N1`, `Q2`).
- Fix double-close & timer cleanup (`N2`): guard `if (this.isExiting) return`, clear auto-dismiss `timer` on manual close, track & clear the `300ms` `exitTimer` in `ngOnDestroy()`.
- Accessibility (`N2`):
  - Container: `[attr.role]="notification.type === 'error' ? 'alert' : 'status'"` and `[attr.aria-live]="notification.type === 'error' ? 'assertive' : 'polite'"`.
  - Close button: `type="button"` and `aria-label="Dismiss notification"`.
- Styling & responsiveness (`N2`):
  - Replace hard-coded `#10A37F` and raw `red-500`/`yellow-500`/`blue-500` with `@theme` tokens (`bg-accent/95 border-accent`, `bg-danger/95 border-danger`, `bg-warning/95 border-warning`, `bg-blue-accent/95 border-blue-accent`).
  - Responsive width `w-full max-w-80 sm:w-80`.
  - Respect `prefers-reduced-motion: reduce` for progress bar / slide animation in CSS.

### 3.3 `NotificationsComponent` (`WI-2.2`)
- Replace hard-coded header gradient `from-[#0F0F0F] via-[#121212]` with `from-surface-alt via-background` (`N4`).
- Disable **Mark all as read** button when `unreadCount === 0` (`N4`).
- Guard `open()` with `void this.router.navigateByUrl(link)` only when `isSafeInternalLink(notification.link)` (`startsWith('/') && !startsWith('//')`) (`N4`).
- Fix `formatTimestamp()` to handle invalid dates (`Number.isNaN(ms)` → `'Unknown time'`) and format older dates with `en-IN` locale (`N4`).

### 3.4 Home Feature (`HomeComponent`, `FeatureStoryComponent`, `ProductRevealComponent`) (`WI-3.1`, `WI-3.2`)
- `HomeComponent` (`H1`–`H4`):
  - Track & clean up `IntersectionObserver` (`observer.disconnect()`) and `setTimeout` (`clearTimeout`) in `destroyRef.onDestroy(...)` (`H1`).
  - Prefix `this.router.navigate(...)` calls in `onNavigate()` with `void` (`H2`).
  - Guard `setupCardSpotlight()` with `matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches` (`H4`).
  - Fix invalid HTML in `home.component.html`: move the decorative step connector `<div>` outside `<ol>` into a wrapper `<div>` so `<ol>` only contains `<li>` children (`H3`).
  - Replace hard-coded CTA gradient `from-[#0D8A6B] to-[#0B7A5E]` with `from-accent-hover to-accent` (`H3`).
  - Mark decorative marquee tracks `aria-hidden="true"` and provide a single `sr-only` list of the 5 questions so screen readers announce them once instead of 4× (`H3`).
- `FeatureStoryComponent` & `ProductRevealComponent` (`H4`):
  - Track `rafId = requestAnimationFrame(frame)` and call `cancelAnimationFrame(rafId)` inside `destroyRef.onDestroy(...)`.

---

## 4. Finding-to-Work-Item Traceability

| Finding | Work Item |
|---|---|
| `N3` (account isolation, logout cleanup, 100-item cap, JSON validation, safe IDs) | `WI-1.1`, `WI-1.2` |
| `N1`, `N2` (external `.html`/`.css`, timer/double-close fix, ARIA/button type, tokens, mobile width) | `WI-2.1` |
| `N4` (tokens, safe internal link, disabled Mark all as read, `en-IN` & `NaN` date guard) | `WI-2.2` |
| `H1`, `H2`, `H3`, `H4` (`HomeComponent` observer/timer cleanup, `void` navigate, `<ol>` HTML, tokens, marquee a11y, reduced-motion spotlight) | `WI-3.1` |
| `H4` (`FeatureStoryComponent` & `ProductRevealComponent` `cancelAnimationFrame` cleanup) | `WI-3.2` |
| Automated unit tests & pipeline verification (`verify`, `test:ci`, `build`) | `WI-4.1`, `WI-4.2` |

---

## 5. Out of Scope
- Any backend API changes or new backend endpoints.
- DPDP Breach Notices UI (`GET /api/v1/me/privacy/breach-notices`) — deferred to a dedicated Privacy/Settings feature per decision.
- Removing `home.routes.ts` or changing `app.routes.ts` (`H5` noted as harmless).

---

## 6. Open Questions
None — all Phase 1 decisions (`Q1`–`Q3` + notification lifecycle) are resolved.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 2 Plan covering account-isolated `localStorage` notification lifecycle, external Toast refactor, Notifications UX/security fixes, and Home cleanup/a11y/token fixes. |

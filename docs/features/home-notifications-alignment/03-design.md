# Phase 3 — Design: Home & Notifications Alignment

> **Design System Reference:** [docs/design-system.md](file:///c:/Users/raja1/Documents/Coding/Angular/wealthlens-fe/docs/design-system.md)  
> **Reference Components:** `features/home`, `features/notifications`, `shared/components/notification-toast`, `core/services/{notification,auth}.service.ts` (zero new colours, fonts, or external UI libraries).

---

## 1. Notification Lifecycle State Diagram (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> SignedOut: App boot (no valid token)
    SignedOut --> ActiveSession: Login / Demo login / Cross-tab login\nAuthService calls syncForUser(email)

    state ActiveSession {
        [*] --> CheckOwner: Read localStorage["notifications_list"]
        CheckOwner --> Restored: Valid envelope & owner === email\n(keeps <= 100 valid items across refresh)
        CheckOwner --> FreshEmpty: Missing / corrupt / legacy unowned /\nowner !== email (wipes old user data)
        Restored --> Updated: addNotification / markAsRead / clear\n(capped at 100, saved with owner)
        FreshEmpty --> Updated: addNotification (safe UUID/counter ID)
        Updated --> Updated: Same-user activity or page reload
    }

    ActiveSession --> ActiveSession: Account switch (User A -> User B)\nsyncForUser(newEmail) wipes A & binds B
    ActiveSession --> SignedOut: Logout / Token expiry / Password change /\nFailed refresh / Cross-tab logout\nclearLocalSession() -> clearSessionNotifications()
    SignedOut --> [*]: Memory, toasts & localStorage cleared
```

### Account-Isolated `localStorage` Envelope
- **Key:** `notifications_list` (via `StorageService`).
- **Stored JSON:**
  ```json
  {
    "owner": "investor@wealthlens.com",
    "items": [
      {
        "id": "notif-...",
        "title": "Transactions imported",
        "message": "12 recorded",
        "type": "success",
        "timestamp": "2026-12-06T01:30:00.000Z",
        "read": false,
        "link": "/investments-tracking"
      }
    ]
  }
  ```
- **Validation & Safety Rules:**
  - `owner` compared case-insensitively (`trim().toLowerCase()`).
  - Any legacy unowned array, corrupt JSON, invalid `type`, invalid `Date`, or unsafe `link` (not starting with `/` or starting with `//`) is discarded silently (no `console.error`).
  - `items` capped at `MAX_NOTIFICATIONS = 100` (newest first).
  - IDs generated via `crypto.randomUUID()` with monotonic counter fallback (no `Math.random()`).

---

## 2. Low-Fidelity Wireframes

### 2.1 `NotificationToastComponent` (`notification-toast.component.html` & `.css`)

```text
+-------------------------------------------------------------------+
| (1) role="status" (or role="alert" for error)                     |
|     aria-live="polite" (or "assertive" for error)                 |
|     w-full max-w-80 sm:w-80 · @theme bg/border tokens             |
|                                                                   |
|  [Icon]  Notification Title                              [ X ] (2)|
|          Message body wraps cleanly without overflow              |
|                                                                   |
|  [=========================>                               ]  (3) |
+-------------------------------------------------------------------+
```

**Callouts:**
1. **Semantic Live Region & Tokens (`N1`, `N2`):** Template and styles live in external `notification-toast.component.html` & `.css` (no inline `<style>` tag). Uses `bg-accent/95 border-accent` (`success`), `bg-danger/95 border-danger` (`error`), `bg-warning/95 border-warning` (`warning`), and `bg-blue-accent/95 border-blue-accent` (`info`).
2. **Accessible Dismiss Button (`N2`):** `<button type="button" aria-label="Dismiss notification">` calls `handleClose()`, which guards `if (this.isExiting) return`, clears the 5s auto-dismiss timer, and schedules a tracked `300ms` `exitTimer` (both cleared in `ngOnDestroy`).
3. **Reduced-Motion Progress Bar (`N2`):** 5s linear countdown bar pauses/disables animation under `@media (prefers-reduced-motion: reduce)`.

---

### 2.2 `NotificationsComponent` (`/notifications`)

```text
+-----------------------------------------------------------------------------+
| HEADER STRIP (bg-gradient-to-br from-surface-alt via-background to-background)|
|   [Bell] NOTIFICATIONS                                                      |
|   Your activity                                                             |
|   Results of uploads, corporate actions and account changes...              |
+-----------------------------------------------------------------------------+
| MAIN BODY                                                                   |
|   (4) Actions Bar:                                                          |
|       [ Mark all as read ]*   [ Clear all ]                  N unread       |
|       (*[disabled]="unreadCount === 0")                                     |
|                                                                             |
|   (5) Notification Cards (max 100, account-scoped):                         |
|       +-------------------------------------------------------------------+ |
|       | [Icon] Title  (• Unread)                     [✓] [Trash] [->]     | |
|       |        Message body...                                            | |
|       |        5m ago · 06 Dec 2026 (en-IN)  [success]                    | |
|       +-------------------------------------------------------------------+ |
|       - Clicking card marks read & navigates ONLY if link is safe internal  |
|         route (startsWith('/') && !startsWith('//'))                        |
|                                                                             |
|   (6) Empty State: ui-empty-state ("No notifications yet")                  |
+-----------------------------------------------------------------------------+
```

**Callouts:**
4. **Unread Guard (`N4`):** `Mark all as read` is disabled when `unreadCount === 0`; `Clear all` uses existing `ConfirmDialogService` (`tone: 'danger'`).
5. **Safe Navigation & Date Formatting (`N4`):** `open()` validates internal link before `void this.router.navigateByUrl(link)`. `formatTimestamp()` guards `Number.isNaN(ms)` → `'Unknown time'` and uses `en-IN` locale for dates >= 7 days old.
6. **Token Consistency (`N4`):** Replaces `#0F0F0F` / `#121212` with `from-surface-alt via-background`.

---

### 2.3 Home Feature Cleanup & Accessibility (`HomeComponent`, `FeatureStoryComponent`, `ProductRevealComponent`)

```text
1. Marquee Ribbons (home.component.html) — H3:
   - Visible front & back animated ribbons: aria-hidden="true"
   - Single <ul class="sr-only"> lists the 5 questions ONCE for screen readers

2. "How it works" Steps (home.component.html) — H3:
   <div class="relative mt-12">
     <div class="hidden md:block ... draw" aria-hidden="true"></div>  <-- OUTSIDE <ol>
     <ol class="relative grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
       <li>...</li>  <-- ONLY <li> children inside <ol>
     </ol>
   </div>

3. Final CTA Button (home.component.html) — H3:
   - Replaces from-[#0D8A6B] to-[#0B7A5E] with from-accent-hover to-accent

4. Lifecycle & Motion Cleanup — H1, H2, H4:
   - HomeComponent: disconnect IntersectionObserver + clearTimeout on destroy;
     skip pointermove spotlight when prefers-reduced-motion or pointer: coarse;
     prefix router.navigate() with void.
   - FeatureStoryComponent & ProductRevealComponent: cancelAnimationFrame(rafId)
     in destroyRef.onDestroy().
```

---

## 3. Design-System Token Alignment Table

| Replaced Hard-Coded / Raw Value | Replacement `@theme` Token (`docs/design-system.md`) | File |
|---|---|---|
| `from-[#0D8A6B] to-[#0B7A5E]` | `from-accent-hover to-accent` | `home.component.html` |
| `from-[#0F0F0F] via-[#121212]` | `from-surface-alt via-background` | `notifications.component.ts` |
| `bg-[#10A37F]/95 border-[#10A37F]` | `bg-accent/95 border-accent` | `notification-toast.component.ts` |
| `bg-red-500/95 border-red-500` | `bg-danger/95 border-danger` | `notification-toast.component.ts` |
| `bg-yellow-500/95 border-yellow-500` | `bg-warning/95 border-warning` | `notification-toast.component.ts` |
| `bg-blue-500/95 border-blue-500` | `bg-blue-accent/95 border-blue-accent` | `notification-toast.component.ts` |

---

## 4. Risks & Assumptions
- **Legacy `localStorage` migration:** Existing users with an unowned `notifications_list` array from prior builds will have that unowned array cleanly discarded once on next `syncForUser()` to guarantee zero cross-account leakage.
- **No backend changes:** Confirmed zero backend contract dependencies; DPDP Breach Notices remain deferred.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-06 | Initial Phase 3 Design with Mermaid notification lifecycle state diagram, Toast/Notifications/Home wireframes & callouts, and `docs/design-system.md` token mapping. |

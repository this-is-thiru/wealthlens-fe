# Phase 1 — Discovery: Home & Notifications Alignment

> **Backend source of truth (read-only):** `https://github.com/this-is-thiru/wealthlens` (`master` branch)  
> **Frontend scope:** `src/app/features/home/`, `src/app/features/notifications/`, `src/app/core/services/notification.service.ts`, `src/app/shared/components/notification-toast/`  
> **Base branch dependency:** Verified `origin/development` is at `7abe9d1` (includes merged PR #36).

---

## 1. Plain-Language Feature Summary

### Home (`src/app/features/home/`)
- Public landing page (`/home`, guarded by `redirectSignedInGuard` so signed-in users go straight to their workspace).
- Presents the WealthLens product story via `HeroSceneComponent`, `ProductRevealComponent`, `FeatureStoryComponent`, "How it works", "Who it's for", and final CTA (`Start Free Today` → authenticated route or `sign-in` modal; `Explore Demo Dashboard` → `AuthService.loginAsDemo()`).
- Purely static/illustrative marketing copy; makes **zero** backend HTTP calls.

### Notifications & Toast (`src/app/features/notifications/`, `NotificationService`, `NotificationToastComponent`)
- Authenticated activity log (`/notifications`, guarded by `authGuard`) plus global transient toasts (`NotificationToastComponent`).
- Records client-side outcomes (uploads, corporate actions, settings changes) in `NotificationService`, persisted in `localStorage` (`notifications_list`).
- Supports viewing history, navigating to the originating page (`notification.link`), marking individual/all items as read, and deleting individual/all items (with `ConfirmDialogService`).

---

## 2. Backend Endpoint Audit (`this-is-thiru/wealthlens` `master`, Read-Only)

Full controller scan across `backend/src/main/java/com/thiru/wealthlens/**/controller/*Controller.java`:

| Domain | Backend Endpoint | Auth / Role | Contract / Finding |
|---|---|---|---|
| **Home / Dashboard** | *(None)* | Public | No backend home/landing API exists. Public landing page is 100% frontend static/illustrative. |
| **General Activity Notifications** | *(None)* | — | Backend has **no** `/notifications` REST endpoints. `NotificationService` is intentionally client-side (`localStorage`), so no backend API should be invented. |
| **DPDP Personal Data Breach Notices** | `GET /api/v1/me/privacy/breach-notices` (`UserBreachNoticeController.noticesFor`) | `@MeApi` (authenticated) | Returns `List<UserBreachNotice>`: `{ id: string, text: { description, consequences, mitigation, safetyMeasures }, postedAt: string (UTC LocalDateTime), contact: string }`. Currently **not surfaced anywhere in the UI**. |

*(Note: `PrivacyController` / `PrivacyPageController` serve public/me DPDP privacy notice & consent endpoints, already integrated in `auth-backend-alignment` PR #33.)*

---

## 3. Audit Findings

### Home Feature Findings (`H1`–`H5`)
| ID | Severity | Location | Finding |
|---|---|---|---|
| **H1** | 🟠 High | `home.component.ts:82-99` | **Memory leak & dangling timer:** `setupIntersectionObserver()` creates an `IntersectionObserver` and schedules a `setTimeout(..., 0)` that are **never disconnected or cleared** on `destroyRef.onDestroy(...)`. |
| **H2** | 🟡 Medium | `home.component.ts:104, 106` | **Floating router promises:** `this.router.navigate(...)` promises are not `void`-ed (SonarQube / ESLint hygiene). |
| **H3** | 🟡 Medium | `home.component.html:16-22, 40-41, 101` | **Invalid HTML, a11y duplication & hard-coded hex:** (1) `<div class="hidden md:block ...">` is a direct child of `<ol>` (invalid HTML — `<ol>` may only contain `<li>`); (2) hard-coded hex `from-[#0D8A6B] to-[#0B7A5E]` instead of design-system tokens; (3) front marquee ribbon repeats the 5 questions 4× without `aria-hidden="true"` on the decorative loops (screen readers read 20 repeated spans). |
| **H4** | 🟡 Medium | `home.component.ts:70-80`, `feature-story.component.ts:184-198`, `product-reveal.component.ts:58-72` | **Reduced motion & `rAF` cleanup:** `HomeComponent.setupCardSpotlight()` attaches `pointermove` even when `prefers-reduced-motion: reduce` or `(pointer: coarse)` matches; `FeatureStoryComponent` and `ProductRevealComponent` do not cancel any pending `requestAnimationFrame` ID in `destroyRef.onDestroy(...)`. |
| **H5** | 🔵 Low | `src/app/features/home/home.routes.ts` | Unused routes file (`app.routes.ts` lazy-loads `HomeComponent` directly via `loadComponent`). Noted as observation only; keep routing untouched. |

### Notifications & Toast Findings (`N1`–`N5`)
| ID | Severity | Location | Finding |
|---|---|---|---|
| **N1** | 🟠 High | `src/app/shared/components/notification-toast/` | **Orphaned dead files:** `notification-toast.component.ts` uses inline `template` and `styles`, leaving `notification-toast.component.html` and `notification-toast.component.css` completely unused (and broken — referencing a non-existent `getStyles()` method). |
| **N2** | 🟠 High | `notification-toast.component.ts:11-108` | **Timer leak, double-close, missing a11y & hard-coded colours:** (1) `handleClose()` does not guard `if (this.isExiting) return`, does not clear `this.timer` on manual dismiss, and leaks an untracked `300ms` exit `setTimeout` on `ngOnDestroy`; (2) inline `<style>` inside template instead of component `styles`; (3) close `<button>` missing `type="button"` and `aria-label`; (4) container missing `role="alert"` / `role="status"` and `aria-live`; (5) hard-coded `bg-[#10A37F]/95 border-[#10A37F]` and raw `red-500`/`yellow-500`/`blue-500` instead of design-system tokens (`bg-accent/95`, `bg-danger/95`, `bg-warning/95`, `bg-blue-accent/95`); (6) fixed `w-80` can overflow narrow mobile screens (`w-full max-w-80 sm:w-80`). |
| **N3** | 🟠 High | `notification.service.ts:47-100` | **Security, robustness & storage hygiene:** (1) uses `Math.random()` for IDs (SonarQube hotspot `S2245`) instead of `crypto.randomUUID?.()` / counter; (2) no max-history cap in `localStorage` (unbounded growth); (3) `loadFromStorage()` does not validate parsed JSON array/shape/dates and uses `console.error`; (4) notifications persist under a single global `notifications_list` key without clearing on sign-out. |
| **N4** | 🟡 Medium | `notifications.component.ts:31, 57, 144-167` | **Tokens, open-redirect defense & UX:** (1) hard-coded gradient `from-[#0F0F0F] via-[#121212]` instead of `from-surface-alt via-background`; (2) `open()` calls `this.router.navigateByUrl(notification.link)` without `void` or internal-path check (`startsWith('/') && !startsWith('//')`); (3) `Mark all as read` stays enabled when `unreadCount === 0`; (4) `formatTimestamp()` uses `en-US` instead of `en-IN` and does not guard against invalid `Date` (`NaN`). |
| **N5** | 🟡 Medium | Backend `UserBreachNoticeController` | **Supported backend capability not yet in UI:** `GET /api/v1/me/privacy/breach-notices` returns DPDP personal data breach notices (`List<UserBreachNotice>`) for signed-in users. |

---

## 4. Architecture & Data Flow (Mermaid)

```mermaid
flowchart LR
    App["App features (uploads, CA, settings)"] -->|"addNotification()"| NS["NotificationService (localStorage, capped, safe IDs)"]
    NS -->|"toasts$"| Toast["NotificationToastComponent (role=status/alert, clean timers, design tokens)"]
    NS -->|"notifications$, unreadCount$"| Page["NotificationsComponent (/notifications, internal-link guard)"]
    Backend["GET /api/v1/me/privacy/breach-notices (optional per Q1)"] -.-> Page
    Public["Public visitor"] --> Home["HomeComponent + HeroScene + ProductReveal + FeatureStory (clean observers & rAF)"]
```

---

## 5. Open Questions & Recommendations for Thiru (before Phase 2)

| ID | Question | Recommendation |
|---|---|---|
| **Q1** | **DPDP Breach Notices (`N5` — `GET /api/v1/me/privacy/breach-notices`):** Should we surface authenticated user breach notices as a top-level read-only banner/section inside `NotificationsComponent` (calling `GET /api/v1/me/privacy/breach-notices`, skipped in demo mode, hidden when empty), or defer it to a dedicated DPDP/Privacy feature? | **Include read-only Breach Notices section in `NotificationsComponent`** (lightweight single `GET`, only visible when backend returns >= 1 notice, with graceful fallback on error). |
| **Q2** | **Orphaned `notification-toast.component.html` & `.css` (`N1`):** Should we move the cleaned-up template & styles into `notification-toast.component.html` / `.css` (using `templateUrl`/`styleUrl` so no orphaned files remain), or delete the unused `.html`/`.css` files and keep inline? | **Move template & styles into `notification-toast.component.html` / `.css`** (matches Angular component conventions across the repo and eliminates the inline `<style>` tag). |
| **Q3** | **Notification history cap (`N3`):** Cap `localStorage` notification history at **100** most recent items (dropping oldest beyond 100) to prevent unbounded storage growth? | **Yes — cap at 100 items.** |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-05 | Initial Phase 1 Discovery audit of `this-is-thiru/wealthlens` (`master`) and frontend `home`, `notifications`, `NotificationService`, and `NotificationToastComponent`. |

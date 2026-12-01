# Design — Auth UI Production Hardening (`auth-ui-hardening`)

> Track: Feature (enhancement) · Slug: `auth-ui-hardening` · Design system reference: `docs/design-system.md` (uses existing `@theme` tokens and `ui-*` primitives only — no new colours, fonts, or libraries).

---

## 1. Reference components & design-system alignment

| Enhancement | Component(s) | Existing primitives / tokens reused |
|---|---|---|
| Cross-tab session sync | `AuthService` (`core/services/auth.service.ts`) | Logic-only; uses existing `Router` & signals |
| Browser `autocomplete` | `InputComponent` (`ui-input`) + Sign-In, Sign-Up, Change-Password, Settings | Existing `ui-input` markup; optional `[attr.autocomplete]` only |
| Live `429` countdown | `http-error.util.ts`, `SignInComponent`, `SignUpComponent` | Existing `ui-alert` (`tone="warning"`) and `ui-button` (`[disabled]`) |
| Modal focus trap & ARIA | `ModalComponent` (`ui-modal`) | Existing `.ui-modal__panel`, `.ui-modal__title`, `isTopmost()` |

---

## 2. Cross-tab session synchronization (Mermaid sequence)

```mermaid
sequenceDiagram
    participant TabA as Tab A (Initiator)
    participant LS as localStorage (shared)
    participant BE as Backend (/api/v1)
    participant TabB as Tab B (Sibling)

    Note over TabA,TabB: Case 1 — Logout or Password Change in Tab A
    TabA->>LS: removeItem('jwtToken') & removeItem('userEmail')
    TabA->>BE: POST /api/v1/public/auth/logout (once, if regular logout)
    LS-->>TabB: window 'storage' event (key='jwtToken', newValue=null)
    TabB->>TabB: isLoggedIn() == true -> clearLocalSession() (NO /logout HTTP call)
    alt Tab B not on /home
        TabB->>TabB: router.navigate(['/home'])
    end

    Note over TabA,TabB: Case 2 — Login or Token Refresh in Tab A
    TabA->>BE: POST /api/v1/public/auth/login (or /token/refresh)
    BE-->>TabA: 200 { access_token, refresh_token }
    TabA->>LS: setItem('jwtToken', newJwt)
    LS-->>TabB: window 'storage' event (key='jwtToken', newValue=newJwt)
    TabB->>TabB: isTokenValid(newJwt) -> sync userEmail, userRoles, isLoggedIn(true), startAutoLogout(newJwt)

    Note over TabA,TabB: Case 3 — localStorage.clear() in Tab A
    TabA->>LS: clear()
    LS-->>TabB: window 'storage' event (key=null, newValue=null)
    TabB->>TabB: isLoggedIn() == true -> clearLocalSession() -> navigate('/home')
```

---

## 3. Live `429` rate-limit countdown & submit lockout

### 3.1 Wireframe (Sign-In / Sign-Up modal during active `429` lockout)

```text
+--------------------------------------------------+
| Welcome back / Create your account           [X] |  (1)
+--------------------------------------------------+
| +----------------------------------------------+ |
| | ! Too many attempts                          | |  (2)
| |   Too many attempts. Please try again in     | |
| |   44 seconds.                                | |
| +----------------------------------------------+ |
|                                                  |
| Email / Password fields (remain editable)        |  (3)
|                                                  |
| [          Try again in 44s (disabled)         ] |  (4)
+--------------------------------------------------+
```

**Callouts:**
1. Closing the modal (`[X]`, backdrop, `Escape`) destroys the component and clears `setInterval` in `ngOnDestroy()`.
2. Existing `ui-alert` (`tone="warning"`) updates every second as `rateLimitSecondsRemaining` decrements.
3. Form inputs remain editable so the user can correct a mistyped email/password while waiting.
4. Primary `ui-button` stays `[disabled]="true"` while `rateLimitSecondsRemaining > 0`, showing `"Try again in <N>s"` (or normal `"Sign in"` / `"Sign up"` once unlocked at `0s`).

### 3.2 Countdown state machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Submitting: Submit clicked
    Submitting --> Idle: 200 / 400 / 401 / 500
    Submitting --> RateLimited: 429 received\n(parse Retry-After header -> fallback ProblemDetail.detail)
    RateLimited --> Ticking: seconds > 0\n(start 1s setInterval, disable Submit)
    RateLimited --> StaticAlert: seconds == null\n(show static alert, keep Submit enabled)
    Ticking --> Ticking: every 1000ms\n(remaining -= 1, update alert & button label)
    Ticking --> Idle: remaining == 0\n(clearInterval, clear alert, re-enable Submit)
    Ticking --> [*]: ngOnDestroy()\n(clearInterval — zero leaked timers)
```

---

## 4. Modal ARIA, Tab focus trap & focus restoration (`ModalComponent`)

### 4.1 Stacked modal focus lifecycle (Mermaid sequence)

```mermaid
sequenceDiagram
    participant Page as Background Page
    participant SU as SignUpComponent (ui-modal #1)
    participant PN as PrivacyNoticeModal (ui-modal #2)

    Page->>SU: Open Sign-Up modal
    SU->>SU: Save previouslyFocusedElement (Page trigger)
    SU->>SU: Focus first focusable control inside Sign-Up panel

    Note over SU: User clicks "Privacy Notice" button inside Sign-Up
    SU->>PN: Open stacked Privacy Notice modal (open: false -> true)
    PN->>PN: Save previouslyFocusedElement ("Privacy Notice" button)
    PN->>PN: Focus first focusable control inside Privacy Notice panel

    Note over PN: User presses Tab / Shift+Tab
    PN->>PN: isTopmost() == true -> wrap focus strictly within Privacy Notice panel
    SU->>SU: isTopmost() == false -> ignore Tab & Escape events

    Note over PN: User presses Escape or clicks Close / Backdrop
    PN->>PN: open: true -> false -> restore focus to "Privacy Notice" button
    SU->>SU: Sign-Up remains open with form values & focus restored on trigger

    Note over SU: User closes Sign-Up
    SU->>Page: ngOnDestroy() -> restore focus to Page trigger (if isConnected)
```

### 4.2 ARIA & keyboard contract on `.ui-modal__panel`
- `role="dialog"` and `aria-modal="true"` on `.ui-modal__panel`.
- `[attr.aria-labelledby]="title ? titleId : null"` paired with `[id]="titleId"` on `.ui-modal__title`.
- `tabindex="-1"` on `.ui-modal__panel` as fallback focus target when a modal has no focusable children.
- Focusable selector: `button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])`.
- Focus restoration checks `previouslyFocusedElement?.isConnected` before calling `.focus()` so detached elements never throw.

---

## 5. Browser `autocomplete` attribute mapping

| Screen | Input `id` | `autocomplete` value |
|---|---|---|
| Sign-In (`sign-in.component.html`) | `login-email` | `email` |
| Sign-In (`sign-in.component.html`) | `login-password` | `current-password` |
| Sign-Up (`sign-up.component.html`) | `register-email` | `email` |
| Sign-Up (`sign-up.component.html`) | `register-password` | `new-password` |
| Sign-Up (`sign-up.component.html`) | `register-confirm-password` | `new-password` |
| Change-Password (`change-password.component.html`) | `change-old-password` | `current-password` |
| Change-Password (`change-password.component.html`) | `change-new-password` | `new-password` |
| Change-Password (`change-password.component.html`) | `change-confirm-password` | `new-password` |
| Settings (`settings.component.html`) | `current-password` | `current-password` |
| Settings (`settings.component.html`) | `new-password` | `new-password` |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | Created Phase 3 Design for `auth-ui-hardening` with Mermaid flows, `429` countdown wireframe, modal focus-trap contract, and `autocomplete` mapping |

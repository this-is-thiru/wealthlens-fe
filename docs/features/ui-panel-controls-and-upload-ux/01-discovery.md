# Phase 1 — Discovery: Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

- **Feature slug:** `ui-panel-controls-and-upload-ux` (Row `#29`)
- **Track:** Feature (Pure UI / UX)
- **Base branch (verified):** `origin/development` at `bf09b63`
- **Backend audit (read-only):** `this-is-thiru/wealthlens` `master` (`BrokerImportController.java`)

---

## 1. Plain-Language Overview
1. **Part A — Floating Right-Side Page Quick Actions (`Expand All / Collapse All`):**
   - Pages like Investments Tracking, Broker Charges, Portfolio Analytics, Tax Filing, and Settings each contain 4–6 independent `<app-expansion-panel>` sections.
   - Today users must scroll and click each panel's header individually to expand or collapse the page.
   - A small floating dock on the right edge of the viewport automatically detects all `<app-expansion-panel>` instances mounted on the active page (hiding itself whenever `< 2` panels are present) and lets the user **Expand All** or **Collapse All** in a single click — while providing an extensible rail for future page-level quick tools.
2. **Part B — Auto-Hide "Set Import Start Date" Once Configured (Pure UI):**
   - On `/investments-tracking`, Step 1 of `BrokerTradebookUploadComponent` always displays *"First time for `<BROKER>`? Set Import Start Date"*, even after the user has already saved a start date or successfully imported from that broker.
   - Because `BrokerImportController.java` exposes only `PUT /api/v1/me/portfolio/broker-import-starts` and `POST /api/v1/me/portfolio/transactions/broker-imports` (no `GET` endpoint), the UI will track configured `(userEmail, brokerName, accountHolderId)` pairs in user-scoped `localStorage` (cleared on sign-out).
   - Once configured (via successful `PUT`, confirmed `400` *"already set"* on `PUT`, or any successful `POST /broker-imports`), the trigger is hidden for that `(broker, holder)` pair. If a missing-start-date `400` ever occurs, the stale local flag is cleared and the 1-click **Set Import Start Date** shortcut appears.
3. **Part C — 4 Upload Tradebook Simplifications:**
   - **Single-holder simplification:** When `getAccountHolders()` returns only `Self` (1 holder, or fallback on error), hide the 1-option `<p-select>` dropdown and render a compact read-only `Account: Self` pill.
   - **Smart broker-mismatch detection + 1-click switch:** Extend `broker-tradebook-preview.util.ts` to check whether a mismatched file's headers match another supported broker (e.g., Zerodha headers inside an Upstox selection, or vice versa) and offer a 1-click **`Switch to <BROKER>`** button that updates `brokerName` and re-parses the already-selected file automatically.
   - **Pre-import `BUY / SELL` count summary:** Display e.g. `4 BUY · 0 SELL` above the preview table beside `Showing X of Y rows`.
   - **Broker / Account Holder switch hygiene:** Automatically close and reset the Import Start Date panel whenever `brokerName` or `brokerAccountHolderId` changes, re-evaluating the configured state for the new `(broker, holder)` pair.

---

## 2. Existing Frontend Audit (Read-Only)

### A. Expansion Panels & App Root
| File | Current Implementation | Discovery Findings |
|---|---|---|
| `src/app/shared/components/expansion-panel/expansion-panel.component.ts` | Standalone `<app-expansion-panel>` with `@Input() isExpanded = true`, `@Output() isExpandedChange`, `toggleExpansion()` | No central registry yet. Adding `ngOnInit` / `ngOnDestroy` registration + `setExpanded(expanded: boolean)` method lets a shared registry toggle all mounted panels cleanly and emit `isExpandedChange` so parent bindings stay synchronized. |
| `src/app/app.component.ts` | Inline `template:` containing `<router-outlet>`, `<app-toast-container>`, `<ui-confirm-dialog>` | Note: `app.component.ts` uses an **inline `template:`** (not `app.component.html`). Mount `<app-page-quick-actions></app-page-quick-actions>` directly in `AppComponent`'s inline template. |
| Pages with `<app-expansion-panel>` | `/investments-tracking` (4), `/broker-charges` (6), `/portfolio-analytics` (4), `/tax-filing` (6), `/settings` (6) | 5 multi-panel pages will automatically get the floating right-side dock with zero per-page template edits; single/zero-panel pages (Home, Login, Admin) stay completely clean. |

### B. Session Storage & Sign-Out Cleanup
| File | Current Implementation | Discovery Findings |
|---|---|---|
| `src/app/core/services/storage.service.ts` | Browser-safe `getItem`, `setItem`, `removeItem` wrappers around `localStorage` | Reuse directly; SSR/test safe. |
| `src/app/core/services/auth.service.ts` | `clearLocalSession()` clears tokens, signals, and calls `notificationService.clearSessionNotifications()` (used by `logOut()`, `clearSessionAfterPasswordChange()`, token expiry, and cross-tab storage logout) | Injecting `BrokerImportStartStateService` (or clearing the `localStorage` key in `clearLocalSession()`) guarantees user-specific start-date tracking is wiped on every sign-out path. |

### C. Upload Tradebook & Preview Parser
| File | Current Implementation | Discovery Findings |
|---|---|---|
| `src/app/features/investments-tracking/components/upload-transactions/broker-tradebook-preview.util.ts` | Checks `BROKER_REQUIRED_HEADERS[brokerName]` (`ZERODHA`, `UPSTOX`, `FYERS`); returns `detectedHeaderMatched` and generic `warning` | Can scan the remaining `ALLOWED_BROKERS` when `matchedHeaderIdx < 0` and return `suggestedBroker: BrokerName | null` (plus `buyCount` and `sellCount` computed from the side/trade-type column in a single pass). |
| `src/app/features/investments-tracking/components/broker-tradebook-upload/broker-tradebook-upload.component.{ts,html}` | Guided 2-step flow; `<p-select>` Account Holder always shown; `showImportStartPanel` toggle always shown when `brokerName` is set; `isMissingStartDateError` detects `/start\s*date/i` | Straightforward integration for: `hasConfiguredStartDate` getter, single-holder pill, `switchToSuggestedBroker()`, `BUY / SELL` summary badges, and `onAccountHolderChange()` reset. |

---

## 3. Backend Contract Verification (Read-Only — Zero New Endpoints)

| Method | Path | Purpose | Notes |
|---|---|---|---|
| `PUT` | `/api/v1/me/portfolio/broker-import-starts` | Sets one-time cutoff date `{ brokerName, accountHolderId, startsOn }` | Returns `200 text/plain` on first set or idempotent same-date retry; returns `400 ProblemDetail` if already set to a different date. **No `GET` endpoint exists.** |
| `POST` | `/api/v1/me/portfolio/transactions/broker-imports` | Imports raw broker tradebook (`ZERODHA` `.xlsx`, `UPSTOX` `.xlsx`, `FYERS` `.csv`) | Returns `200 text/plain` summary (including `0 recorded, N already recorded`); returns `400 ProblemDetail` if start date is missing. |

---

## 4. Gaps, Limitations & Risks
- **Accepted Limitation (No Backend `GET /broker-import-starts`):** On a brand-new browser or after clearing browser storage, the *"Set Import Start Date"* trigger will appear once per `(broker, holder)` until the user either saves a start date or completes any successful import for that `(broker, holder)`.
- **Risk #1 — Change Detection When Registry Toggles Panels:** Calling `panel.setExpanded(next)` from the floating dock must trigger change detection on `ExpansionPanelComponent` (via `ChangeDetectorRef.markForCheck()` or Angular signal) so `OnPush` parents/children update immediately.
- **Risk #2 — Mobile Viewport Overlap:** On narrow screens (`375px`), a wide floating tab could obscure content. Keep the right-side tab compact (icon-only or narrow vertical pill on `< sm`, tooltip/aria-label always present, `z-30` below modals/toasts).
- **Risk #3 — Demo Mode Isolation:** In Demo mode (`demo@wealthlens.com`), `PUT /broker-import-starts` and `POST /broker-imports` are refused with `403`, so demo sessions will never pollute real users' `localStorage` entries.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Completed Phase 1 read-only discovery auditing `ExpansionPanelComponent`, `AppComponent` (inline template), `AuthService.clearLocalSession()`, `StorageService`, `broker-tradebook-preview.util.ts`, `BrokerTradebookUploadComponent`, and backend `BrokerImportController.java`. |

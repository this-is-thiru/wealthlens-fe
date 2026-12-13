# Phase 2 — Plan: Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

- **Feature slug:** `ui-panel-controls-and-upload-ux` (Row `#29`)
- **Base branch (Phase 4):** `feature/ui-panel-controls-and-upload-ux` from `origin/development` (`bf09b63`)
- **Backend changes:** None (100% pure UI; zero new API endpoints assumed)

---

## 1. Architecture & Component/Service Responsibilities

### Part A — Floating Right-Side Page Quick Actions (`Expand All / Collapse All`)

| Unit | Path | Responsibility |
|---|---|---|
| **`ExpansionPanelRegistryService`** *(new)* | `src/app/shared/components/expansion-panel/expansion-panel-registry.service.ts` | Root-provided signal store tracking all currently mounted `ExpansionPanelComponent` instances on the active page. Exposes `panelCount`, `hasMultiplePanels` (`>= 2`), `allExpanded`, `register(panel)`, `unregister(panel)`, `notifyChanged()`, `expandAll()`, `collapseAll()`, and `toggleAll()`. |
| **`ExpansionPanelComponent`** *(updated)* | `src/app/shared/components/expansion-panel/expansion-panel.component.ts` | Registers itself on `ngOnInit` and unregisters on `ngOnDestroy` so navigating between routes automatically isolates the registry to the active page. Adds `setExpanded(expanded: boolean)` (updates `isExpanded`, emits `isExpandedChange`, calls `cdr.markForCheck()`, and notifies registry). Calls `registry.notifyChanged()` inside `toggleExpansion()`. |
| **`PageQuickActionsComponent`** *(new)* | `src/app/shared/components/page-quick-actions/page-quick-actions.component.{ts,html}` | Standalone floating right-edge dock (`fixed right-0 top-1/2 -translate-y-1/2 z-30`) rendered only when `registry.hasMultiplePanels()` is `true` (≥ 2 panels). Renders Action #1 (**Expand All** / **Collapse All** button with `aria-label`, `title`, and `chevrons-up-down` / `chevrons-down-up` icon). Designed as a vertical action rail (`<aside aria-label="Page quick actions">`) so future page actions slot in cleanly. |
| **`AppComponent`** *(updated)* | `src/app/app.component.ts` | Imports and mounts `<app-page-quick-actions></app-page-quick-actions>` once in the inline `template:` beside `<app-toast-container>` and `<ui-confirm-dialog>`. |
| **`lucide-icons.ts`** *(updated)* | `src/app/core/icons/lucide-icons.ts` | Registers `ChevronsUpDown` and `ChevronsDownUp` icons. |

### Part B — User-Scoped Import Start Date Tracking

| Unit | Path | Responsibility |
|---|---|---|
| **`BrokerImportStartStateService`** *(new)* | `src/app/core/services/broker-import-start-state.service.ts` | Root-provided service persisting a user-scoped JSON envelope `{ owner: string; entries: Record<string, string> }` in `StorageService` under `wealthlens_broker_import_starts`. Key format: `${brokerName}::${normalizedHolderId || 'SELF'}`. Enforces strict owner isolation (mismatched email never reads another user's entries) and ignores Demo sessions (`demo@wealthlens.com`). |
| **`AuthService`** *(updated)* | `src/app/core/services/auth.service.ts` | Calls `this.brokerImportStartState.clearSession()` inside `clearLocalSession()` so every sign-out path (manual logout, password change, token expiry, cross-tab logout) wipes the stored start-date state. |

#### Start-Date State Transitions (in `BrokerTradebookUploadComponent`)
| Event | Action | UI Result |
|---|---|---|
| `PUT /broker-import-starts` → `200 OK` | `markConfigured(email, broker, holderId, startsOn)` | Closes Start Date panel; hides *"First time for `<BROKER>`? Set Import Start Date"* trigger for this `(broker, holder)`. |
| `PUT /broker-import-starts` → `400` matching `/already\s+(set\|configured\|exists)/i` | `markConfigured(email, broker, holderId)` | Shows backend message and hides the trigger going forward for this `(broker, holder)`. |
| `POST /transactions/broker-imports` → `200 OK` *(incl. `0 recorded, N already recorded`)* | `markConfigured(email, broker, holderId)` | Silently records that the backend has a start date for `(broker, holder)` so future visits skip the trigger. |
| `POST /transactions/broker-imports` → `400` matching `/start\s*date/i` | `clearEntry(email, broker, holderId)` | Clears any stale flag and renders the 1-click **Set Import Start Date** button inside the error alert. |
| Broker or Account Holder changes | Close `showImportStartPanel`, clear `importStartResult` | Immediately re-evaluates `hasConfiguredStartDate` for the newly selected `(broker, holder)` pair. |
| Sign-out (`clearLocalSession()`) | `clearSession()` | Removes `wealthlens_broker_import_starts` from `localStorage`. |

*Accepted limitation:* Without a backend `GET /broker-import-starts` endpoint, a brand-new browser or cleared storage displays the trigger once per `(broker, holder)` until the first save or successful import.

### Part C — 4 Upload Tradebook Simplifications

| # | Enhancement | Files | Behavior |
|---|---|---|---|
| **1** | **Single-holder read-only pill** | `broker-tradebook-upload.component.{ts,html}` | `hasMultipleAccountHolders` (`accountHolders.length > 1`). When `false`, hide `<p-select>` and render a compact `h-[42px]` read-only pill (`Account: Self`) aligned flush with the Broker pills; still show inline `accountHoldersError` if API failed. |
| **2** | **Broker-header mismatch detection + 1-click switch** | `broker-tradebook-preview.util.ts`, `broker-tradebook-upload.component.{ts,html}` | Extend `ParsedBrokerTradebookPreview` with `suggestedBroker: BrokerName | null`. When `matchedHeaderIdx < 0`, scan the other `ALLOWED_BROKERS` (`ZERODHA`, `UPSTOX`, `FYERS`) for a matching header row. If found and compatible with the uploaded file's extension, show a 1-click **`Switch to {{ preview.suggestedBroker }}`** button in the `Header check` warning banner that switches `brokerName` and re-parses the already-selected file automatically (while keeping `Change Broker` as fallback). |
| **3** | **`BUY / SELL` count summary** | `broker-tradebook-preview.util.ts`, `broker-tradebook-upload.component.{ts,html}` | Extend `ParsedBrokerTradebookPreview` with `buyCount: number` and `sellCount: number` computed from the `Side` / `Trade Type` column. Render compact emerald `N BUY` and red `M SELL` `<ui-badge>` pills above the preview table beside `Showing X of Y rows` whenever `buyCount + sellCount > 0`. |
| **4** | **Reset/re-check Start Date panel on Broker or Account Holder change** | `broker-tradebook-upload.component.{ts,html}` | Add `onAccountHolderChange(holderId: string)` wired to `<p-select (ngModelChange)>` (and update `onBrokerChange`) to close `showImportStartPanel`, clear `importStartResult`, and re-evaluate `hasConfiguredStartDate`. |

---

## 2. Accessibility, Responsiveness & Security
- **Accessibility:**
  - `<aside aria-label="Page quick actions">` with semantic `<button type="button">` carrying dynamic `aria-label` (`"Expand all sections"` / `"Collapse all sections"`), `aria-pressed`, and visible `focus-visible:ring-2 focus-visible:ring-accent`.
  - Single-holder `Account: Self` pill maintains `aria-label` and `h-[42px]` contrast parity with Broker controls.
- **Responsiveness:**
  - Right-side dock stays compact on mobile (`375px`, icon-only pill docked flush to `right-0`, `z-30` below modals `z-50` and toasts `z-50`) and shows icon + subtle short label on hover/desktop without obscuring tables or forms.
- **Security & Demo Isolation:**
  - `BrokerImportStartStateService` never writes for `demo@wealthlens.com`, enforces `owner === normalizedEmail`, and clears on `AuthService.clearLocalSession()`.
  - Zero tokens or sensitive financial data stored in `localStorage` (only broker name + holder ID + optional start date).

---

## 3. Verification & Unit Test Plan (Rule 7 Waiver + Rule 11 Docker-Free)
- `expansion-panel-registry.service.spec.ts` + `expansion-panel.component.spec.ts`: auto-register/unregister, `hasMultiplePanels` threshold (`0`, `1`, `2+`), `expandAll()`, `collapseAll()`, `toggleAll()`, `isExpandedChange` emission.
- `page-quick-actions.component.spec.ts`: hidden when `< 2` panels, visible when `>= 2` panels, toggles between Expand All and Collapse All labels/actions.
- `broker-import-start-state.service.spec.ts` + `auth.service.spec.ts`: user-scoped isolation (User A vs User B), demo-user no-op, `markConfigured`/`clearEntry`, and `clearLocalSession()` cleanup.
- `broker-tradebook-preview.util.spec.ts`: `suggestedBroker` detection (Zerodha file parsed under Upstox → `suggestedBroker: 'ZERODHA'`), `buyCount` & `sellCount` calculation.
- `broker-tradebook-upload.component.spec.ts`: auto-hide Start Date after `PUT 200`, `PUT 400 already set`, and `POST 200` (`0 recorded`); clear stale flag on `POST 400 missing start date`; single-holder `Account: Self` pill vs multi-holder dropdown; 1-click `switchToSuggestedBroker()`; `onAccountHolderChange()` resets Start Date panel.
- Full local checks: `npm run format:changed`, `npm run verify`, `npm run test:ci`, `npm run build`.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Initial Phase 2 Plan covering Part A (`ExpansionPanelRegistryService` + `<app-page-quick-actions>`), Part B (`BrokerImportStartStateService` + `AuthService.clearLocalSession()`), and Part C (4 Upload Tradebook simplifications). |

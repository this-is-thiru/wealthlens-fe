# Phase 4 — Implementation Notes: Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

- **Feature slug:** `ui-panel-controls-and-upload-ux` (Row `#29`)
- **Branch:** `feature/ui-panel-controls-and-upload-ux` (branched from verified `origin/development` at `bf09b63`; 7 local commits — not pushed, no PR opened; `feature/w540-pending-trades-rebuild-alignment` untouched)
- **Rule 7 Waiver:** GRANTED (Vitest `*.spec.ts` executed via `npm run test:ci`)
- **Rule 11 Compliance:** 100% Docker-free local verification

---

## 1. Independently Verified Commits (WI-1 through WI-4)

| WI | Commit Hash | Conventional Commit Message | Files |
|---|---|---|---|
| **WI-1** | `c8a4f6c` | `feat(ui): add ExpansionPanelRegistryService and floating right-side PageQuickActions dock` | 10 (`+358 / -39`, incl. pruned obsolete ESLint suppression) |
| **WI-2** | `2eb688e` | `feat(upload): add user-scoped BrokerImportStartStateService with sign-out cleanup` | 4 (`+245 / -0`) |
| **WI-3** | `bc0e230` | `feat(upload): detect suggested broker on mismatch and count BUY/SELL rows in preview` | 2 (`+79 / -3`) |
| **WI-4** | `a1fa6a8` | `feat(upload): auto-hide Set Import Start Date and simplify tradebook upload UX` | 3 (`+245 / -41`) |
| **UX Refinement 1** | `d90518a` | `fix(upload): block repeat Start Date save in UI and clear inline success alert` | — |
| **UX Refinement 2** | `cb88351` | `refactor(upload): show Import Start Date form only when triggered by upload error` | 2 (`+86 / -72`) |
| **UX Refinement 3** | `99c5524` | `feat(upload): auto-guide to Start Date on missing-start error and return to Step 2 on save` | 3 (`+89 / -38`) |

---

## 2. Summary of What Was Built

1. **WI-1 (`c8a4f6c`) — Floating Right-Side Page Quick Actions Dock:**
   - Created `ExpansionPanelRegistryService` (`src/app/shared/components/expansion-panel/expansion-panel-registry.service.ts`) exposing signal-based `panelCount`, `hasMultiplePanels` (`>= 2`), `allExpanded`, `expandAll()`, `collapseAll()`, and `toggleAll()`.
   - Wired `ExpansionPanelComponent` to auto-register on `ngOnInit`, notify on `ngOnChanges`/`toggleExpansion`, unregister on `ngOnDestroy`, and emit `isExpandedChange` via `setExpanded(expanded)`.
   - Created extensible `<app-page-quick-actions>` (`fixed right-0 top-1/2 -translate-y-1/2 z-30`), registered `ChevronsUpDown` & `ChevronsDownUp` in `lucide-icons.ts`, and mounted once in `AppComponent`'s inline template.
2. **WI-2 (`2eb688e`) — User-Scoped Import Start Date State & Sign-Out Cleanup:**
   - Created `BrokerImportStartStateService` storing `{ owner, entries }` in `StorageService` under `wealthlens_broker_import_starts` keyed by `${brokerName}::${accountHolderId || 'SELF'}` with strict owner isolation and demo-user no-op protection.
   - Wired `brokerImportStartState.clearSession()` inside `AuthService.clearLocalSession()` so every sign-out path wipes cached start-date state.
3. **WI-3 (`bc0e230`) — Preview Parser Enhancements:**
   - Extended `ParsedBrokerTradebookPreview` with `suggestedBroker: BrokerName | null` (scans the remaining supported brokers on header mismatch) and `buyCount` / `sellCount` computed in a single pass.
4. **WI-4 (`a1fa6a8`) — Upload Tradebook UX Integration:**
   - Auto-hides *"First time for `<BROKER>`? Set Import Start Date"* once configured via `PUT 200`, `PUT 400` *"already set"*, or any successful `POST /transactions/broker-imports` (including `0 recorded, N already recorded`); clears stale flag on `POST 400` missing-start-date error.
   - Resets/re-checks Start Date panel on both `onBrokerChange()` and `onAccountHolderChange()`.
   - Hides `<p-select>` Account Holder dropdown when only `Self` exists and renders a flush `h-[42px]` read-only `Account: Self` pill.
   - Adds 1-click **`Switch to <BROKER>`** action in the header-mismatch warning banner (re-parsing the already-selected file automatically) and **`N BUY` / `M SELL`** summary badges above the preview table.

---

## 3. Verification Results (Docker-Free, Rule 11)

| Check | Command | Result |
|---|---|---|
| Format check | `npm run format:changed` (×2) | ✅ PASS |
| Verify (lint + format + typecheck) | `npm run verify` | ✅ PASS (0 ESLint errors, 0 TS errors) |
| Unit tests + coverage | `npm run test:ci` | ✅ PASS — **100/100 test files (+3 new), 443/443 tests (+9 new), 76.44% line coverage** (up from 75.81% on `bf09b63`) |
| Production build | `npm run build` | ✅ PASS (Initial total `751.58 kB`, `investments-component` `203.11 kB`) |

- **Deviations from plan:** None.
- **Limitations:** Accepted pure-UI limitation — without a backend `GET /broker-import-starts` endpoint, a fresh browser or cleared storage displays the Set Import Start Date trigger once per `(broker, holder)` until the first save or successful import.
- **Manual Testing:** Not yet executed (Phase 5 checklist next).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Completed Phase 4 Implementation Notes with 4 independently verified commits (`c8a4f6c`, `2eb688e`, `bc0e230`, `a1fa6a8`) and full Docker-free verification results. |
| 1.1 | 2026-12-13 | Recorded error-only Import Start Date trigger refinement (`cb88351`): removed proactive Step 1 header trigger so the Start Date form opens only when triggered from a missing-start-date upload error (with close button and auto-close on save/broker/holder change). |
| 1.2 | 2026-12-13 | Recorded auto-guided Start Date return flow (`99c5524`): widened missing-import-start detection to match backend `"No import start is set ... PUT /api/v1/me/portfolio/broker-import-starts first"`, automatically opening the Start Date form (preserving the selected file) and automatically returning straight to Step 2 once saved. |

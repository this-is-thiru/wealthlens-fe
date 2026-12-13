# Work Items — Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

Strict dependency order. Only one sub-item `IN_PROGRESS` at a time. Parent is `DONE` only when all sub-items are `DONE`.
Every work item (`WI-1`–`WI-4`) is independently buildable, testable, and committable on its own.

| ID | Work Item | Dependencies | Status |
|---|---|---|---|
| **WI-1** | **Expansion Panel Registry & Floating Right-Side Page Quick Actions (Part A — Commit 1)** | — | DONE |
| WI-1.1 | Create `ExpansionPanelRegistryService` + spec, wire auto-register/unregister & `setExpanded()` in `ExpansionPanelComponent` + spec, register `ChevronsUpDown`/`ChevronsDownUp` in `lucide-icons.ts`, create `<app-page-quick-actions>` + spec (visible only when ≥ 2 panels), and mount once in `AppComponent` inline template. **Acceptance:** `npm run verify`, `npm run test:ci`, `npm run build` pass; ≥ 2 panels show dock, `< 2` hides it, Expand/Collapse All syncs all panels. | — | DONE |
| **WI-2** | **User-Scoped Import Start Date State Service & Sign-Out Cleanup (Part B — Commit 2)** | — | DONE |
| WI-2.1 | Create `BrokerImportStartStateService` (`StorageService`-backed `{ owner, entries }` envelope keyed by `(userEmail, brokerName, accountHolderId)`, demo-safe, owner-isolated) + spec, and wire `clearSession()` into `AuthService.clearLocalSession()` + spec assertion. **Acceptance:** `npm run verify`, `npm run test:ci`, `npm run build` pass; cross-user isolation & sign-out cleanup verified. | — | DONE |
| **WI-3** | **Preview Parser: Mismatch Broker Suggestion & BUY/SELL Counts (Part C.2 & C.3 — Commit 3)** | — | DONE |
| WI-3.1 | Extend `ParsedBrokerTradebookPreview` in `broker-tradebook-preview.util.ts` with `suggestedBroker: BrokerName \| null`, `buyCount`, and `sellCount`, with full unit tests in `broker-tradebook-preview.util.spec.ts`. **Acceptance:** `npm run verify`, `npm run test:ci`, `npm run build` pass; Zerodha↔Upstox mismatch suggests the true broker and counts BUY/SELL accurately. | — | DONE |
| **WI-4** | **Integrate Start-Date Auto-Hide & 4 Upload Simplifications in `BrokerTradebookUploadComponent` (Part B + C — Commit 4)** | WI-2, WI-3 | DONE |
| WI-4.1 | Wire `BrokerImportStartStateService` into `BrokerTradebookUploadComponent` (auto-hide on `PUT 200`, `PUT 400 already set`, `POST 200`; clear stale flag on `POST 400 missing start date`; reset/re-check on broker or holder change), hide Account Holder dropdown when only `Self` exists (`Account: Self` pill), add 1-click `Switch to <BROKER>` on mismatch, and render `BUY / SELL` count summary above preview table; add comprehensive unit tests in `broker-tradebook-upload.component.spec.ts`. **Acceptance:** `npm run verify`, `npm run test:ci`, `npm run build` pass. | WI-2.1, WI-3.1 | DONE |
| **WI-5** | **Full Verification & Implementation Notes** | WI-1, WI-4 | DONE |
| WI-5.1 | Run `npm run format:changed` (×2), `npm run verify`, `npm run test:ci` (record coverage vs `origin/development` `bf09b63` baseline), `npm run build` (Docker-free, Rule 11), and write `04-implementation-notes.md`. | WI-1.1, WI-4.1 | DONE |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Created `WORK-ITEMS.md` skeleton during Phase 0 — Intake. |
| 1.1 | 2026-12-13 | Populated `WI-1.1`–`WI-5.1` as 4 independently buildable, testable, and committable code units + final verification for Phase 2 Planning. |

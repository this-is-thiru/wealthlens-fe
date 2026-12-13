# Phase 3 — Design: Floating Right-Side Page Panel Controls & Upload Tradebook UX (`ui-panel-controls-and-upload-ux`)

- **Feature slug:** `ui-panel-controls-and-upload-ux` (Row `#29`)
- **Design System Reference:** `docs/design-system.md` (strictly existing `@theme` tokens, `ui-badge`, `ui-alert`, `ui-button`, `ui-input`, PrimeNG `<p-select>`, Lucide icons — zero new colors, fonts, or libraries).

---

## 1. Wireframes

### A. Floating Right-Side Page Quick Actions Dock (`WI-1`)
Mounted once in `AppComponent` inline template (`z-30`, below modals/toasts `z-50`).

```text
  Viewport (< 2 panels on page: Home, Login, Admin)
  ┌──────────────────────────────────────────────────────────┐
  │  Page content...                                         │
  │  (Dock is NOT rendered in DOM)                           │
  └──────────────────────────────────────────────────────────┘

  Viewport (≥ 2 panels on page: Investments, Broker Charges, Analytics, Tax Filing, Settings)
  ┌──────────────────────────────────────────────────────────┐
  │  [ Panel 1: Import Broker Tradebook      [Collapse v] ]  │
  │  [ Panel 2: Current Holdings             [Collapse v] ]  │
  │                                               ┌────────┐ │
  │  [ Panel 3: Pending / Corporate Actions  [v] ]│ [⇅]    │◄── fixed right-0 top-1/2 -translate-y-1/2
  │                                               │Collapse│ │    bg-surface-alt/95 border-l border-y border-border
  │  [ Panel 4: Property Sales               [v] ]│  All   │ │    rounded-l-xl shadow-lg backdrop-blur-sm
  │                                               └────────┘ │    hover:border-accent hover:text-accent
  └──────────────────────────────────────────────────────────┘

  State 1 (all panels expanded):   Icon = chevrons-down-up  | Label (sm+): "Collapse All" | aria-label="Collapse all sections"
  State 2 (any panel collapsed):   Icon = chevrons-up-down  | Label (sm+): "Expand All"   | aria-label="Expand all sections"
  Mobile (< 640px):                Icon-only compact 36×40px dock flush to right edge (never obscures tables/forms).
  Extensibility:                   Vertical flex-col stack inside <aside aria-label="Page quick actions"> — future buttons
                                   (scroll-to-top, refresh, section jumper) drop in as sibling <button> items.
```

### B. Step 1 — Single-Holder Pill vs Multi-Holder Dropdown & Auto-Hidden Start Date (`WI-2`, `WI-4`)

```text
  Case 1: Single holder (only Self) + Start Date ALREADY configured for (ZERODHA, Self)
  ┌──────────────────────────────────────────────────────────────────────────────────┐
  │ (1) Broker & Account Holder                                (Start Date trigger   │
  │     Raw Zerodha equity or mutual fund tradebook (.xlsx).    HIDDEN cleanly)      │
  ├──────────────────────────────────────────────────────────────────────────────────┤
  │  BROKER *                                ACCOUNT                                 │
  │  [ ZERODHA | UPSTOX | FYERS ]            [ 👤 Self ]   <-- h-[42px] read-only    │
  │                                                            pill (bg-surface      │
  │                                                            border-border)        │
  ├──────────────────────────────────────────────────────────────────────────────────┤
  │  Selected: ZERODHA · Self                                [ Continue to Upload → ]│
  └──────────────────────────────────────────────────────────────────────────────────┘

  Case 2: Multiple holders (Self + Chandana) + Start Date NOT yet configured for (FYERS, Chandana)
  ┌──────────────────────────────────────────────────────────────────────────────────┐
  │ (1) Broker & Account Holder           [📅 First time for FYERS? Set Start Date >]│
  │     Raw Fyers UTF-8 tradebook export (.csv, Max 20 MB).                          │
  ├──────────────────────────────────────────────────────────────────────────────────┤
  │  BROKER *                     EXCHANGE *      ACCOUNT HOLDER                     │
  │  [ ZERODHA | UPSTOX | FYERS ] [ NSE | BSE ]   [ Chandana                     v ] │
  │                                                (PrimeNG <p-select> w-full sm:w-72)│
  ├──────────────────────────────────────────────────────────────────────────────────┤
  │  (Switching Broker or Account Holder auto-closes Start Date panel & re-checks    │
  │   configured state for the new (broker, holder) pair.)                           │
  └──────────────────────────────────────────────────────────────────────────────────┘
```

### C. Step 2 — Header Mismatch 1-Click Switch & Preview `BUY / SELL` Summary (`WI-3`, `WI-4`)

```text
  Header Mismatch Banner (e.g. UPSTOX selected, Zerodha .xlsx dropped):
  ┌──────────────────────────────────────────────────────────────────────────────────┐
  │ ⚠ Header check                                                                   │
  │   Expected UPSTOX headers were not detected — this file looks like a ZERODHA     │
  │   tradebook.                                                                     │
  │   [ Switch to ZERODHA ]   [ Change Broker ]                                      │
  └──────────────────────────────────────────────────────────────────────────────────┘
  (Clicking "Switch to ZERODHA" updates brokerName='ZERODHA' and re-parses the
   already-selected file immediately without losing it or returning to Step 1.)

  Preview Table Header Bar:
  ┌──────────────────────────────────────────────────────────────────────────────────┐
  │ [ Filter preview rows… ]             [ 3 BUY ] [ 1 SELL ]   Showing 4 of 4 rows  │
  └──────────────────────────────────────────────────────────────────────────────────┘
  (Emerald <ui-badge tone="success"> for BUY, red <ui-badge tone="danger"> for SELL;
   omitted only when buyCount === 0 && sellCount === 0.)
```

---

## 2. Screen-Flow & State Diagrams

### Flow 1 — Page Quick Actions Registry Lifecycle (`WI-1`)
```mermaid
flowchart LR
  Mount["ExpansionPanelComponent ngOnInit"] --> Reg["ExpansionPanelRegistryService.register(this)"]
  Unmount["ExpansionPanelComponent ngOnDestroy"] --> Unreg["ExpansionPanelRegistryService.unregister(this)"]
  Reg --> Count{"panelCount() >= 2?"}
  Unreg --> Count
  Count -- "No (< 2)" --> Hide["Hide <app-page-quick-actions>"]
  Count -- "Yes (>= 2)" --> Show["Show Right-Edge Dock"]
  Show --> Click["Click Expand/Collapse All"]
  Click --> AllExp{"allExpanded()?"}
  AllExp -- "Yes" --> Coll["Each panel.setExpanded(false) + emit isExpandedChange"]
  AllExp -- "No" --> Exp["Each panel.setExpanded(true) + emit isExpandedChange"]
```

### Flow 2 — Import Start Date Auto-Hide State Machine (`WI-2`, `WI-4`)
```mermaid
stateDiagram-v2
  [*] --> Unconfigured: New browser / cleared storage (no backend GET)
  Unconfigured --> Configured: PUT 200 OK
  Unconfigured --> Configured: PUT 400 "already set"
  Unconfigured --> Configured: POST /broker-imports 200 OK (incl. 0 recorded)
  Configured --> Unconfigured: POST /broker-imports 400 missing start date (stale flag cleared)
  Configured --> [*]: AuthService.clearLocalSession() (sign-out wipes localStorage)
  Unconfigured --> [*]: AuthService.clearLocalSession()
```

---

## 3. States, Accessibility & Design-Token Matrix

| Surface | Loading / Empty / Error / Disabled | Accessibility & Tokens |
|---|---|---|
| **Right-side dock** | Hidden when `panelCount < 2`; never blocks clicks on page content | `<aside aria-label="Page quick actions">`, `<button type="button" [attr.aria-label]="..." [attr.aria-pressed]="allExpanded()">`, `focus-visible:ring-2 focus-visible:ring-accent`, `bg-surface-alt/95 border-border text-text-secondary hover:text-accent hover:border-accent`. |
| **Single-holder pill** | When `accountHoldersError` is set, still renders `Account: Self` pill + non-blocking `role="status"` inline error below | `h-[42px] inline-flex items-center gap-2 px-3.5 rounded-lg border border-border bg-surface text-sm text-text-primary`. |
| **Mismatch switch button** | Shown only when `preview.suggestedBroker` is non-null and its file extension matches the dropped file; `Change Broker` remains fallback | `<ui-button variant="primary" size="sm">` for 1-click `Switch to <BROKER>`, `<ui-button variant="secondary" size="sm">` for `Change Broker`. |
| **BUY / SELL summary** | Hidden when `buyCount + sellCount === 0` or during `isParsingPreview` | `<ui-badge tone="success">{{ preview.buyCount }} BUY</ui-badge>` and `<ui-badge tone="danger">{{ preview.sellCount }} SELL</ui-badge>`. |

---

## 4. Work-Item Traceability

| WI | Design Element Covered |
|---|---|
| **WI-1** | Floating right-side Page Quick Actions dock (Wireframe A + Flow 1) |
| **WI-2** | User-scoped `BrokerImportStartStateService` & `AuthService.clearLocalSession()` cleanup (Flow 2) |
| **WI-3** | `suggestedBroker`, `buyCount`, `sellCount` in `broker-tradebook-preview.util.ts` (Wireframe C) |
| **WI-4** | Single-holder `Account: Self` pill, auto-hidden Start Date trigger, broker/holder reset, 1-click `Switch to <BROKER>`, `BUY/SELL` summary (Wireframes B & C + Flow 2) |
| **WI-5** | Full Docker-free verification (`verify`, `test:ci`, `build`) & `04-implementation-notes.md` |

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Initial Phase 3 Design with ASCII wireframes, Mermaid flows, state/a11y matrix, and WI-1..WI-5 traceability. |

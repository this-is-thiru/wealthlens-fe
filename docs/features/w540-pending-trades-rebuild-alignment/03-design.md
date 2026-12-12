# Phase 3 — Design: W-540 Unified Pending Trades, Holding Rebuild, Corporate Action Legs & Fyers Guard (`w540-pending-trades-rebuild-alignment`)

- **Feature slug:** `w540-pending-trades-rebuild-alignment` (Row `#26`)
- **Track:** Feature
- **Phase 1/2 reference:** `01-discovery.md`, `02-plan.md` (both approved)
- **Decisions binding this phase:** `OQ-1` Holding Corrections → new tab in `TempCorporateTabsComponent` · `OQ-2` Tax Filing cross-panel wiring deferred to Phase 4 · `A3` perform response handling approved as interpreted (error-path-only text fallback)
- **Design system:** `docs/design-system.md` already exists (v1.0, 2026-11-23) — audited below, no new tokens introduced, nothing added to it.

Tokens referenced by name throughout (no new ones): surfaces `bg-background` / `bg-surface` / `bg-surface-alt` / `bg-surface-hover` / `bg-surface-input`; borders `border-border` / `border-border-hover` / `border-divider`; text `text-text-primary` / `text-text-secondary` / `text-text-muted` / `text-text-disabled`; accents `text-accent` / `bg-accent`, `text-blue-accent`, `text-purple-accent`; status `text-warning` / `text-danger` / `text-success`; radius `rounded-lg` / `rounded-xl` / `rounded-2xl`; shared primitives `ui-alert`, `ui-badge`, `ui-button`, `ui-card`, `ui-confirm-dialog` (via `ConfirmDialogService`), `ui-empty-state`, `ui-input`, `ui-modal`, `ui-tabs`, `ui-spinner`; PrimeNG `p-table` (existing data-table pattern) and `p-select`/`SelectModule` (already installed, unused — `ui-select`'s target).

---

## 1. Screen-Flow Diagram (all 8 journeys)

```mermaid
flowchart TD
    subgraph INV["Investments & Transactions page — TempCorporateTabsComponent (ui-tabs host)"]
        T1[Tab: Pending Trades]
        T2[Tab: All Actions]
        T3[Tab: Add Action — SUPER_USER]
        T4[Tab: Corrections — NEW]
    end
    subgraph ADM["/admin — AdminConsoleComponent"]
        A1[Tab: Holding Rebuild — NEW]
    end
    subgraph TAX["/tax-filing — ItrWorkspacePanelComponent"]
        X1[Draft header + holdingsChanged banner]
    end
    subgraph UP["Broker Tradebook Upload"]
        U1[File pick]
    end

    T1 -->|J1 resolve row/group| T1
    T1 -->|Release| T1
    T1 -.auto-release WAITING_BEHIND.-> T1
    T2 -->|J3 view legs| T2
    T2 -->|J2 quarterly perform| R1{Perform result\nper action/broker}
    R1 -->|SKIPPED row| T1
    T3 -->|unchanged Add form| T2
    A1 -->|J4 enter email, Look Up| A2[Differences list\n= dry-run, non-mutating]
    A2 -->|pick key, Rebuild + confirm| A3[Execute POST]
    A3 -->|result + refresh| A2
    A3 -.produces.-> T4
    T4 -->|J5 read own history| T4
    X1 -->|J6 Recalculate| X2[Existing compute call]
    X2 -->|new revision, banner clears| X1
    U1 -->|J7 pick FYERS .csv| U2{Resave guard scan}
    U2 -->|match| U3[Advisory warning, upload still enabled]
    U2 -->|clean| U4[No warning]
    T1 -. uses ui-select for status filter .-> S1
    ADM -. uses ui-select nowhere new, migrated files only .-> S1
    S1[ui-select — J8, used across 16 migrated files + new screens]
```

---

## 2. Wireframes Per Screen

### 2.1 Pending Trades tab — *modeled on `held-trades-table.component.html`'s header-toolbar / banner / `p-table` pattern, replacing both its and `temp-transactions-table.component.html`'s data role*

```
┌─ ui-tabs: [Pending Trades] [All Actions] [Add Action] [Corrections] ─────────┐
│                                                                                │
│ (1) ┌───────────────────────────────────────────┬─────────────────────────┐  │
│     │ ⚠ Pending Trades (7 open)                  │ [Status: PENDING ▾](8) │  │
│     │ Trades waiting on a decision or another     │        [⟳ Refresh]      │  │
│     │ trade ahead of them release automatically.  │                         │  │
│     └───────────────────────────────────────────┴─────────────────────────┘  │
│                                                                                │
│ (2) [ui-alert success, dismissible] "Released: 3 recorded, 1 still pending"  │
│ (3) [ui-alert danger] "Could not load pending trades"      [Retry]          │
│                                                                                │
│ (4) ── loading state ──────────────────────────────────────────────────────  │
│     ⟲  Loading pending trades...                                            │
│                                                                                │
│ (5) ── empty state (ui-empty-state) ───────────────────────────────────────  │
│     ✓  Nothing to review — all trades are recorded or resolved               │
│                                                                                │
│ (6) ── populated: p-table, grouped rows share a left rail tag ─────────────  │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ ▌GROUP g1  RELIANCE · ZERODHA · 12-Mar  Qty 10  ₹2,450  [RESEMBLES]   │   │
│  │ ▌GROUP g1  RELIANCE · ZERODHA · 13-Mar  Qty 10  ₹2,460  [WAITING]     │   │
│  │            [Resolve row ▾] [Resolve group ▾] (7)                     │   │
│  │ INFY · UPSTOX · 14-Mar  Qty 5  ₹1,520  [AWAITING_CORPORATE_ACTION]    │   │
│  │            [Resolve row ▾]                                            │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                              [Release] (9)  [‹ 1 2 3 ›]       │
└────────────────────────────────────────────────────────────────────────────┘

(1) Header toolbar — count + explanatory copy, mirrors held-trades-table lines 1-34.
(2) Outcome banner after Release — ui-alert tone=success, dismissible.
(3) Load-error banner — ui-alert tone=danger + Retry button (existing pattern).
(4) Loading — centered spinner row, shown only while list.length===0.
(5) Empty — ui-empty-state, check-circle icon, shown when !loadError && list.length===0.
(6) Populated — p-table; grouped rows (same groupId) get a left accent rail + shared
    label so a multi-row group reads as one unit without a nested table.
(7) "Resolve row" opens an inline expand (see 2.1a); "Resolve group" only appears when
    a row's groupId has >1 member.
(8) ui-select (NEW — built fresh here, not migrated) for the status filter.
(9) Release button — always visible, disabled while any resolve call is in flight.
```

**2.1a — Row resolution expand (inline, not a modal — matches `held-trades-table`'s inline answer row):**
```
┌ RELIANCE · ZERODHA · 12-Mar-2026 · Qty 10 · ₹2,450 ────────────────────────┐
│ Resolution:  (●) Record   ( ) Record Corrected   ( ) Not a Trade   ( ) Same Trade │
│                                                                              │
│  ── shown only when "Record Corrected" selected ──                         │
│  Quantity [ui-input: 10      ]   Price [ui-input: 2450.00  ]               │
│  Corporate action [ui-select: — none — ▾]   Note [ui-input: ............]  │
│  ⓘ at least one of Quantity / Price / Corporate action is required         │
│                                                                              │
│                              [Cancel]  [Confirm] ──┐                       │
└─────────────────────────────────────────────────────┼──────────────────────┘
                                                        ▼
                               (Not a Trade / Same Trade only) ui-confirm-dialog:
                               "Mark this trade as NOT A TRADE? This cannot be undone."
                               [Cancel]  [Confirm]  — tone: danger
```
Group variant: the same panel, but Quantity/Price inputs render **disabled** with helper text "Quantity/price corrections aren't available when resolving a group — resolve this row individually instead," and "Corporate action"/Note remain editable.

---

### 2.2 Corporate Action — Legs & Structured Perform Result — *modeled on `corporate-action-list.component.html`'s existing card/table list, extended; `add-corporate-action` stays pixel-for-pixel unchanged*

```
┌─ All Actions tab ───────────────────────────────────────────────────────────┐
│ RELIANCE — BONUS — Record date 15-Apr-2026                      [Apply now] │
│ (1) Legs: "Bonus issue: 1 new share credited per 2 held (1:2), as RELIANCE" │
│                                                                              │
│ TATASTEEL — DEMERGER — Record date 02-May-2026                             │
│ (1) Legs: "Demerges into: TATASTEEL (70% cost) · TATASTEELLP (30% cost)"    │
└──────────────────────────────────────────────────────────────────────────── ┘

┌─ Quarterly Perform (unchanged inputs: Quarter / Year / Broker / All brokers) ┐
│                      [Perform]                                              │
│ (2) ── structured result, one block per PerformedAction ──────────────────  │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ ✓ RELIANCE · BONUS · ZERODHA            [PERFORMED]                 │    │
│  │   └ Holdings rebuilt: RELIANCE/ZERODHA/Self → REBUILT               │    │
│  ├────────────────────────────────────────────────────────────────────┤    │
│  │ ℹ TATASTEEL · DEMERGER · UPSTOX          [ALREADY_PERFORMED]        │    │
│  │   reason: "already applied for this quarter"                       │    │
│  ├────────────────────────────────────────────────────────────────────┤    │
│  │ ⚠ INFY · BONUS · ZERODHA                 [SKIPPED]            (3)  │    │
│  │   reason: "A trade is waiting — resolve it, then press Release    │    │
│  │            on the Pending Trades tab to pick this back up."        │    │
│  └────────────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────────── ┘

(1) Per-kind plain-language leg sentence (5 template branches: TO_INSTRUMENT,
    CASH_PER_UNIT, FACE_VALUE_TO, CALL, LAPSE). A corporate action with no `legs`
    (none derived/sent) renders exactly as today — this line is simply omitted.
(2) Replaces today's single {tone,title,message} banner with one block per
    PerformedAction, expandable to its holdings[] (HoldingOutcome rows).
(3) R2 fix — reason text is rewritten client-side (rewriteSkippedReason) to name
    "Release" on the Pending Trades tab instead of the legacy redrive path.
    Icon/tone mapping: PERFORMED=success, ALREADY_PERFORMED=info/neutral,
    SKIPPED=warning.
```

---

### 2.3 Holding Rebuild tab (admin) — *modeled on Charges Admin's email-lookup block + Gazette Watch's drift-list-then-apply block, both inline in `admin-console.component.html`*

```
┌─ AdminConsoleComponent tabs: [...existing 5...] [Holding Rebuild] (NEW) ────┐
│                                                                              │
│ (1) Target user                                                            │
│     Email [ui-input: user@example.com        ]   [Look Up]                │
│     ⓘ normalized to lowercase before sending; rejects empty / missing "@"  │
│     [ui-alert danger] "No such user" / "Enter a valid email"  (lookupError)│
│                                                                              │
│ (2) ── loading (lookupLoading) ────────────────────────────────────────── │
│     ⟲  Looking up differences...                                          │
│                                                                              │
│ (3) ── empty (no differences) ────────────────────────────────────────── │
│     ✓  No differences — this user's holdings match their replayed history │
│                                                                              │
│ (4) ── populated: differences grouped by (stockCode, broker, accountHolder)│
│  ┌────────────────────────────────────────────────────────────────────┐   │
│  │ ▌ RELIANCE · ZERODHA · Self                        [Rebuild] (5)    │   │
│  │   LOT  lot-9931   field=quantity   stored=10   replayed=12          │   │
│  │   OUTCOME txn-771 field=realisedGain  stored=1200  replayed=1180    │   │
│  │   ⚑ hasV1OrFlowlessTrade — rules differ for pre-V1 trades            │   │
│  └────────────────────────────────────────────────────────────────────┘   │
│                                                        [‹ 1 2 ›]            │
└────────────────────────────────────────────────────────────────────────────┘
                                   │ click "Rebuild" (per distinct key)
                                   ▼
                    ┌─ ui-confirm-dialog — tone: danger ─────────────┐
                    │ Rebuild RELIANCE / ZERODHA / Self?              │
                    │ This mutates stored holdings data for          │
                    │ user@example.com. 2 differences will be        │
                    │ corrected.                                     │
                    │                      [Cancel]  [Rebuild] (6)   │
                    └──────────────────────────────────────────────┘
                                   │ confirm
                                   ▼
            [ui-alert] "REBUILT — before: 3 lots / after: 3 lots, 1 adjusted"
            (7) differences list auto-refreshes; rebuilt key drops out or shows UNCHANGED

(1) Email lookup — same validation shape as Charges Admin's `chargesUserEmail`.
(2)-(4) Loading/empty/populated states for the dry-run differences GET — this
    call itself never mutates; it IS the dry-run (no separate "preview" button).
(5) "Rebuild" is scoped per distinct (stockCode, brokerName, accountHolderId) key,
    not per individual difference row — a key may have multiple difference rows.
(6) Only this confirmed action calls the mutating POST.
(7) Result shown inline; rebuildingKey guard disables all Rebuild buttons for
    other keys while one is in flight.
```

---

### 2.4 Holding Corrections tab (NEW, read-only) — *modeled on `corporate-action-list.component.html`'s plain read-only list pattern; `OQ-1`: a distinct 4th tab in `TempCorporateTabsComponent`, visually and semantically separate from Pending Trades*

```
┌─ ui-tabs: [Pending Trades] [All Actions] [Add Action] [Corrections ★NEW] ───┐
│                                                                              │
│ (1) Holding Corrections                                                    │
│     Read-only history of holdings that were corrected during a rebuild.    │
│     This tab never lets you change anything — see Pending Trades to act.   │
│                                                                              │
│ (2) ── loading ──────────────────────────────────────────────────────────  │
│     ⟲  Loading correction history...                                      │
│                                                                              │
│ (3) ── empty (ui-empty-state) ────────────────────────────────────────── │
│     ✓  No corrections yet — your holdings have never been rebuilt         │
│                                                                              │
│ (4) ── error ────────────────────────────────────────────────────────────  │
│     [ui-alert danger] "Could not load corrections"           [Retry]      │
│                                                                              │
│ (5) ── populated ───────────────────────────────────────────────────────  │
│  ┌────────────────────────────────────────────────────────────────────┐   │
│  │ RELIANCE · ZERODHA · Self        since 01-Mar-2026                  │   │
│  │ Qty: 10 → 12            FY25: ₹1200 → ₹1180   FY26: ₹0 → ₹40        │   │
│  │ Corrected 03-Mar-2026 11:04                                          │   │
│  └────────────────────────────────────────────────────────────────────┘   │
│                                                        [‹ 1 2 ›]            │
└────────────────────────────────────────────────────────────────────────────┘

(1) Header explicitly states read-only nature — visual distinction from the
    action-taking tabs beside it (no action buttons anywhere on this screen).
(2)-(5) Standard loading/empty/error/populated states, no confirm dialogs
    (nothing here mutates).
```

---

### 2.5 Tax Filing — stale-holdings banner — *modeled on the existing banner/alert slot already used for other inline notices in `itr-workspace-panel.component.html`*

```
┌─ /tax-filing → ItrWorkspacePanelComponent ──────────────────────────────────┐
│ Draft: AY 2026-27 · Status: IN_PROGRESS                                    │
│                                                                              │
│ (1) [ui-alert tone="warning" dismissible] ─────────────────────────────── │
│     ⚠ Holdings changed since this draft was computed                       │
│     A holding you're taxed on was corrected on 03-Mar-2026.                │
│                                    [Dismiss]   [Recalculate] (2)            │
│ ─────────────────────────────────────────────────────────────────────────  │
│ (3) ...rest of workspace panel (inputs, other sections) — fully usable     │
│     while the banner is shown; it never covers or disables anything.       │
└──────────────────────────────────────────────────────────────────────────── ┘

States:
  • absent        — holdingsChanged is null → no banner rendered at all.
  • shown         — holdingsChanged present, not yet dismissed this session.
  • dismissed     — hidden for this session only (local UI state); reappears on
                    next visit because the field is only cleared by the backend
                    when the draft is actually recomputed.
  • recalculating — (2) shows a loading state on the button while the existing
                    compute call (fired from ItrComputationPanelComponent today)
                    runs — exact cross-component trigger deferred to Phase 4 (OQ-2).
  • recalculated  — next draft fetch has holdingsChanged = null → banner clears.
```

---

### 2.6 Fyers Excel-Resave Guard — *modeled on `broker-tradebook-upload.component`'s existing pre-parse validation step, where other advisory banners already render*

```
┌─ Broker Tradebook Upload — Broker: FYERS, file picked ─────────────────────┐
│ [Choose file] fyers_trades.csv                               [Remove]      │
│                                                                              │
│ (1) ── clean file: no warning rendered, straight to preview ─────────────  │
│                                                                              │
│ (1') ── guard match: non-blocking advisory, upload stays enabled ────────  │
│  [ui-alert tone="warning" dismissible]                                    │
│  ⚠ This file may have been opened and re-saved in Excel                   │
│    Detected: order IDs no longer look like ="12345" formulas.             │
│    Re-export directly from Fyers if the upload below fails.               │
│                                                                              │
│ (2) ...existing file preview table (unchanged)...                          │
│                              [Upload]  ← still enabled either way          │
└──────────────────────────────────────────────────────────────────────────── ┘

(1)/(1') Guard runs only when brokerName === 'FYERS', before parsePreview();
    purely advisory per journey J7 (false positives possible) — never blocks
    the Upload button.
```

---

### 2.7 `<ui-select>` — representative states — *new primitive in `shared/ui/select`, mirrors `ui-input` exactly*

```
 default            focused              open (p-select panel)
┌─────────────┐    ┌─────────────┐      ┌─────────────┐
│ Label        │    │ Label        │ ←  │ Label        │
│[Choose... ▾] │    │[Choose... ▾] │    │[Option A   ▾]│
└─────────────┘    └ accent border┘     ├─────────────┤
  bg-surface-input    (focus ring,         │ Option A  ✓ │  bg-surface,
  border-border        border-accent)      │ Option B    │  border-border,
                                            │ Option C    │  hover→bg-surface-hover
                                            └─────────────┘

 disabled                error                    placeholder (unselected)
┌─────────────┐        ┌─────────────┐          ┌─────────────┐
│ Label        │       │ Label        │          │ Label        │
│[Choose... ▾] │       │[Choose... ▾] │          │[Select one ▾]│
└─────────────┘       └─ border-danger┘          └─────────────┘
 text-text-disabled,    + helper text below        text-text-muted
 bg-surface-alt,        (same [error] input as      placeholder styling,
 not focusable          ui-input today)             same as native <select>'s
                                                       current empty-option text
```
Every migrated/new `ui-select` keeps the exact `<label for="…">` (or `aria-label` where a visible label doesn't exist today) association via the component's auto-generated `id` — same `nextId` mechanism as `ui-input` — so no file in the 16-file/45-occurrence list loses its current label/ARIA association; any file currently *missing* one gains it (per `02-plan.md` §3.7's preservation rule, not a new requirement introduced here).

---

## 3. Traceability — Design section → Work Items

| Design section | Covers | Work items |
|---|---|---|
| §2.1, §2.1a (Pending Trades) | J1 | WI-2.1, WI-2.2, WI-3.1, WI-3.2, WI-3.3, WI-3.4 |
| §2.2 (Corporate Action legs + perform result) | J2, J3 | WI-4.1, WI-4.2, WI-4.3, WI-4.4 |
| §2.3 (Holding Rebuild) | J4 | WI-5.1, WI-5.2, WI-5.3 |
| §2.4 (Holding Corrections) | J5 | WI-5.1, WI-5.4 |
| §2.5 (Tax Filing banner) | J6 | WI-6.1, WI-6.2 |
| §2.6 (Fyers guard) | J7 | WI-7.1, WI-7.2 |
| §2.7 (`ui-select`) | J8 | WI-1.1, WI-1.2, WI-1.3, WI-1.4 |

All 29 work items across `WI-1`…`WI-7` (parents + sub-items) map to a design section above — none are undepicted.

---

## 4. Open Questions / Assumptions

- **No new open questions raised in this phase.** `OQ-1` is resolved (§2.4 depicts the approved placement); `OQ-2` is intentionally left unresolved at the UI-wiring level only, as instructed — the banner's "Recalculate" action (§2.5) is shown functionally, not mechanically.
- **⚠️ ASSUMPTION (carried, non-blocking):** §2.5's "recalculating" state assumes the existing compute call already exposes a loading signal/observable the banner's button can bind to; if `ItrComputationPanelComponent`'s compute trigger has no such externally-observable loading state today, Phase 4 may need a small additional wire-up beyond what `02-plan.md` anticipated — flag at Phase 4 kickoff if so, don't treat as a design gap.
- **⚠️ ASSUMPTION (carried from Phase 2, A3):** the Corporate Action perform result wireframe (§2.2) assumes the success path is always valid JSON per the confirmed backend contract; no error-state wireframe beyond the existing load-error banner pattern is needed for a "legacy text" success body, since that shape cannot occur on this route.
- Design system (`docs/design-system.md`) had everything needed — no gaps found; no new tokens, components, or variants were introduced.

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Initial Phase 3 Design: ASCII wireframes for all 7 screens, Mermaid screen-flow diagram covering all 8 journeys, full work-item traceability table, and open-questions/assumptions — built on the approved `01-discovery.md`/`02-plan.md` and the `OQ-1`/`OQ-2`/`A3` decisions, using only existing `docs/design-system.md` tokens and components. |

# Phase 2 — Planning: W-540 Unified Pending Trades, Holding Rebuild, Corporate Action Legs & Fyers Guard (`w540-pending-trades-rebuild-alignment`)

- **Feature slug:** `w540-pending-trades-rebuild-alignment` (Row `#26`)
- **Track:** Feature
- **Phase 1 reference:** `docs/features/w540-pending-trades-rebuild-alignment/01-discovery.md` (approved)
- **Decisions binding this plan:** `Q1` stay pinned to `m1.29-runlog` `c040c49` · `R1` stop calling legacy endpoints · `R2` client-side patch the `SKIPPED` message · `R3` free-text email lookup for Holding Rebuild

---

## 0. Existing-App Scan (reuse inventory)

| Convention | Found at | Reuse plan |
|---|---|---|
| Feature routing | `app.routes.ts` — `investments-tracking`, `tax-filing`, `admin` each `loadComponent` a single top-level page component (no nested feature `.routes.ts` for the first two; `admin.routes.ts` has one flat `''` route) | No new routes needed — Pending Trades and Holding Rebuild are new **tabs inside existing pages** (`TempCorporateTabsComponent`, `AdminConsoleComponent`), not new routes. |
| Tab pattern | `AdminConsoleComponent` (`admin-console.component.ts:34-39,66-76`): `type AdminTab = '...'`, `TabItem[]`, `signal<AdminTab>`, `onTabChange` with lazy-load-once flags (`driftLoadedOnce` etc.) | New `'holding-rebuild'` tab follows this exact shape: add to `AdminTab` union, push a `TabItem`, add a `holdingRebuildLoadedOnce` flag, extend `onTabChange`. |
| List+resolve flow | `HeldTradesTableComponent` / `TempTransactionsTableComponent`: `signal`-free plain fields (`loading`, `loadError`, page/size/totalElements/totalPages from `PagedResponse.page`), `ConfirmDialogService.confirm()` before a destructive/irreversible action, `describeHttpError`/`extractErrorMessage` for error text, `finalize()` to clear loading, `Subscription` bag + `ngOnDestroy` | New `PendingTradesTableComponent` reuses this exact shape (not signals-only, not a new state pattern) — same page/size/loading/error fields, same confirm-before-resolve pattern for `NOT_A_TRADE`/`SAME_TRADE`. |
| Error handling | `extractErrorMessage(err, fallback)` in `core/utils/http-error.util.ts`, aliased as `describeHttpError` in `corporate-action.service.ts` — parses RFC 9457 `ProblemDetail` from JSON **or** `responseType:'text'` JSON-string bodies, falls back to legacy `{message}`, then to `fallback` | Every new service method surfaces errors through `extractErrorMessage`; no new error-parsing code. |
| Confirm-before-destructive | `ConfirmDialogService.confirm({title, message, tone, confirmLabel, cancelLabel})`, rendered globally via `<ui-confirm-dialog>` in `app.component.ts` | Used for: resolving a pending trade as `NOT_A_TRADE`/`SAME_TRADE`, group-resolution, Holding Rebuild **execute** step (R3/item 4), release/redrive. |
| Inline banner | `<ui-alert tone="..." title="..." [dismissible]="true">` (`shared/ui/alert/alert.component.ts`) | Used for: pending-trade resolution outcome, perform-result summary, Holding Rebuild dry-run/execute results, Tax Filing `holdingsChanged` banner. |
| CVA form wrapper | `ui-input` (`shared/ui/input/input.component.ts`): standalone, `selector: 'ui-input'` (no `app-` prefix), `NG_VALUE_ACCESSOR` via `forwardRef`, `writeValue/registerOnChange/registerOnTouched/setDisabledState`, `@Input() error`/`disabled`, auto `id` via module-level `nextId` counter, barrel-exported from `shared/ui/index.ts` | `ui-select` mirrors this file-for-file: same selector style, same CVA wiring, same `error`/`disabled` inputs, new `@Input() options`, barrel-exported alongside it. |
| Pagination | `PagedResponse<T>.page.{number,size,totalElements,totalPages}` (Spring `PagedModel` shape), `fetchAllPages()` helper in `core/utils/pagination.util.ts` for "fetch everything" cases | Pending Trades list and Holding Rebuild differences list both page server-side with the same `PagedResponse<T>` shape — no new pagination model. |
| Admin user-lookup UX | `AdminConsoleComponent.loadAdminReconciliation/loadAdminGaps/loadAdminContractNote` (lines 369-464): `chargesUserEmail` plain string field, validated `!email.trim() || !email.includes('@')` → `chargesLookupError.set(...)`, no normalization beyond `.trim()` | Holding Rebuild's email field uses the **same** validation call shape, plus (per R3) explicit normalization (`trim().toLowerCase()`) since emails are case-insensitive identifiers and the backend path variable `{email}` should not vary by case accidentally. |

---

## 1. User Journeys End to End

**J1 — Resolve pending trades (any user).** User opens Investments → Pending Trades tab → sees rows needing a decision, each tagged with *why* (`reasonCode`) → resolves a row (`RECORD` / `RECORD_CORRECTED` with qty/price/note / `NOT_A_TRADE` / `SAME_TRADE`) or a whole group at once → waiting rows behind it release automatically → user clicks **Release** to redrive anything now unblocked → sees a release summary (recorded / still pending / failed).

**J2 — Perform corporate actions for a quarter (any user, not demo).** User picks quarter/year/broker in the existing quarterly-perform form (unchanged inputs) → submits → now sees a **structured** result: per action, per broker, outcome (`PERFORMED`/`ALREADY_PERFORMED`/`SKIPPED`) and why, with holdings rebuilt per key → for a `SKIPPED` entry, the shown next-step message points at **Release** (pending-trades), not the retired redrive text.

**J3 — View a corporate action's legs (any user).** User opens the corporate-action list/detail (unchanged Add form) → sees the typed legs the backend derived or was given, in plain language per `kind`.

**J4 — Dry-run and rebuild a holding (super-user only).** Admin opens `/admin` → Holding Rebuild tab → enters a user's email → looks up → sees a paged list of stored-vs-replayed differences per holding key → picks one key → runs **dry-run** (separate button, no mutation) → reviews before/after → explicitly confirms → runs **execute** (separate button, confirm dialog) → sees the result (`REBUILT`/`UNCHANGED`/`REFUSED_*`) with before/after figures.

**J5 — View my own holding corrections (any user).** User opens a read-only "Holding Corrections" list (newest first) showing what changed and when, with before/after quantity and realised-gain-by-year.

**J6 — See a stale tax draft (any user, Tax Filing).** User has a draft computed; a holding it's taxed on later gets corrected (via J4) → next time the user opens that draft in `itr-workspace-panel`, a dismissible warning banner says the holding figures changed since this draft was computed, with a **Recalculate** action that re-runs the existing compute flow.

**J7 — Avoid an Excel-mangled Fyers upload (any user).** User picks a Fyers `.csv` in Broker Tradebook Upload → before parsing/preview, the file is scanned for the 5 resave tell-tales → if any match, a non-blocking warning explains the likely cause and tells the user to re-export from Fyers directly (upload is still allowed — advisory, not blocking, since false positives are possible on edge-case files).

**J8 — Use a dropdown anywhere in the app.** Every native `<select>` across the 16 affected files behaves identically to today (same options, same binding, same disabled/validation states) but is visually and behaviourally the shared `<ui-select>` control.

---

## 2. Screen Inventory

| Screen | Route | Purpose | Entry points | Endpoints |
|---|---|---|---|---|
| Pending Trades tab | `/investments-tracking` (existing page, new tab inside `TempCorporateTabsComponent`) | List + resolve + release pending trades | Replaces "Temporary" + "Held Trades" tabs | `GET/POST .../pending-trades*` (4) |
| Corporate Actions list/detail | `/investments-tracking` (existing `CorporateActionListComponent`, "All Actions" tab) | Show legs; show structured perform result | Existing tab, unchanged entry | `GET /me/corporate-actions[/{id}]`, `PUT /me/corporate-actions/perform` |
| Add Corporate Action | `/investments-tracking` (existing `AddCorporateActionComponent`, "Add Action" tab, super-user only) | **Unchanged** — no new fields | Existing tab | `POST /admin/corporate-actions` (unchanged payload) |
| Holding Rebuild tab | `/admin` (existing `AdminConsoleComponent`, new 6th tab) | Email lookup → dry-run differences → execute rebuild per key | New tab | `GET/POST /admin/portfolio/users/{email}/holding-rebuild*` |
| Holding Corrections | `/investments-tracking` (existing page — new read-only panel, placement: a 5th tab "Corrections" in `TempCorporateTabsComponent`, or a section under the portfolio page — **see Open Question OQ-1**) | Read-only history of corrections to the user's own holdings | New tab/section | `GET /me/portfolio/holding-corrections` |
| Tax Filing draft staleness banner | `/tax-filing` (existing `itr-workspace-panel`) | Warn + offer recalculate when `holdingsChanged` is present | Existing panel, no navigation change | Rides existing draft read (`GET` draft) — no new endpoint |
| Fyers resave guard | `/investments-tracking` (existing `BrokerTradebookUploadComponent`) | Pre-upload advisory warning | Existing file-pick flow | None (client-side only) |
| `<ui-select>` everywhere | 16 existing files | Drop-in replacement for native `<select>` | N/A | N/A |

---

## 3. Per-Screen Detail

### 3.1 Pending Trades tab (new `PendingTradesTableComponent`, replacing `TempTransactionsTableComponent` + `HeldTradesTableComponent`'s *data* role)

- **Components:** New `PendingTradesTableComponent` (new, mirrors `HeldTradesTableComponent`'s structure). `TempCorporateTabsComponent` (reuse, modified): tab union becomes `'pending' | 'add-action' | 'list-actions' | 'corrections'`, dropping `'temporary'`/`'held-trades'`; `pendingCount`/`heldCount` collapse into one `pendingTradeCount` sourced from `GET .../pending-trades?status=PENDING&size=1` (`page.totalElements`). The quarterly-perform sub-form (quarter/year/broker + redrive) currently lives *inside* `TempTransactionsTableComponent` — it is extracted to its own small reused block (either kept as a sibling section inside the new `PendingTradesTableComponent`'s host tab, or its own `CorporateActionPerformFormComponent`; **implementation detail for Phase 4**, not a new requirement — the inputs/behaviour are unchanged per journey J2).
- **Field → API mapping:**
  | UI field | API field | Notes |
  |---|---|---|
  | Row list | `GET /pending-trades?status=&page=&size=` | `status` filter dropdown (`PENDING` default, or "all resolved") — **new `<ui-select>`**, not a 17th native `<select>` (this screen doesn't exist yet, so it's built with `ui-select` from day one, not migrated later) |
  | Resolution choice (radio/segmented: Record / Record Corrected / Not a Trade / Same Trade) | `resolution` | `RECORD_CORRECTED` reveals qty/price/note inputs (`ui-input`) |
  | Corrected qty/price/note | `quantity`, `price`, `note` | Only sent for `RECORD_CORRECTED`; disabled/hidden on a multi-row group (backend rejects qty/price corrections on groups) |
  | Group "resolve all" action | `POST /pending-trades/groups/{groupId}/resolution` | Only `RECORD` / `RECORD_CORRECTED` (via `corporateActionId` only, no qty/price) / `NOT_A_TRADE` / `SAME_TRADE` offered for groups |
  | Release button | `POST /pending-trades/release` | No body |
- **Action → API call:** resolve row → `POST .../pending-trades/{id}/resolution`; resolve group → `POST .../pending-trades/groups/{groupId}/resolution`; release → `POST .../pending-trades/release`; list refresh → `GET .../pending-trades`.
- **Client validation:** mirrors backend rules from Discovery §3.1 so the user isn't round-tripped for an obvious mistake: `RECORD_CORRECTED` requires ≥1 of qty/price/corporateActionId (disable submit otherwise); qty `> 0`; price `>= 0`; qty/price fields disabled (not just hidden) when resolving a group of >1 rows, with inline copy explaining why.
- **States:** loading (skeleton/spinner, reuse `ui-spinner`), empty (`ui-empty-state`, "Nothing to review"), error (`ui-alert tone="danger"` via `extractErrorMessage`), success (per-row optimistic removal + `ui-alert tone="success"` summary after release), no-permission (N/A — any signed-in user).
- **Confirmations:** `NOT_A_TRADE` and `SAME_TRADE` are irreversible-feeling drops — reuse the exact `ConfirmDialogService` pattern from `HeldTradesTableComponent.answerTrade` (tone `danger` for `NOT_A_TRADE`-equivalent-drop semantics, `accent` for `RECORD`-equivalent); `RECORD`/`RECORD_CORRECTED` on a single row does not need a confirm dialog (matches existing `HeldTradesTableComponent` behaviour, which only confirms `SAME_TRADE`/`DIFFERENT_TRADE`, not a plain record).
- **Navigation:** stays within the existing tab host; no route change.

### 3.2 Corporate Action Legs & Perform Result

- **Components:** `CorporateActionListComponent` (reuse, extended: render `legs` per `kind` in plain language, e.g. "Converts to {targetStockCode} at ratio {ratio}" for `TO_INSTRUMENT`, "₹{cashPerUnit}/unit cash" for `CASH_PER_UNIT`, etc. — 5 template branches, one per `kind`). `AddCorporateActionComponent` — **unchanged** (Finding F1: backend derives legs when omitted). The quarterly-perform result display (currently in `TempTransactionsTableComponent.performOutcome`, a single `{tone,title,message}`) becomes a structured breakdown: one line per `PerformedAction` (`type`/`stockCode`/`outcome`), expandable to its `holdings[]`.
- **Field → API mapping:** `CorporateActionDto` model gains `legs?: CorporateActionLegDto[]`, `announcementDate?`, `windowOpens?`, `windowCloses?`, `windowSettles?` (all optional, read-only display — Add form doesn't send them). New `CorporateActionLegDto`, `CorporateActionLegKind`, `CorporateActionPerformResult`, `PerformedAction`, `HoldingOutcome`, `CorporateActionPerformOutcome`, `HoldingRebuildStatus` types added to `shared/models/corporate-action.model.ts`.
- **Action → API call:** `CorporateActionService.performBatchCorporateActions`'s return type changes `Observable<CorporateActionPerformDto>` → `Observable<CorporateActionPerformResult>` (item 2). Per the user's requirement for safe JSON/text handling: since this call does **not** set `responseType: 'text'` today (it's a normal typed `http.put<T>`), Angular's `HttpClient` already expects JSON and will error if the body isn't valid JSON — so "safe handling of a legacy text response" means: if the call ever errors with a body that *looks like* plain text (not a `ProblemDetail`), the existing `describeHttpError` fallback chain already degrades gracefully to showing that raw text as the error message (confirmed in `http-error.util.ts:74-77`) rather than throwing — **no new defensive-parsing code is needed beyond keeping that existing fallback path**, since a non-JSON *success* body is not a real risk on this endpoint (confirmed Discovery: "no plain-text variant exists on this route"). Document this reasoning in `04-implementation-notes.md` rather than writing speculative dead code for a response shape the backend contract rules out. **⚠️ ASSUMPTION A3** — flagging this explicitly since it narrows the user's "safe handling of JSON and legacy text responses" instruction to the error path only; raise at the Phase 2 gate if a defensive try/catch around a *successful* response is wanted regardless.
- **R2 fix:** client-side message map — when `PerformedAction.outcome === 'SKIPPED'` and `reason` contains the legacy redrive path text, display a rewritten message pointing to "Release" (pending-trades) instead of rendering `reason` verbatim. Implemented as a small pure function (e.g. `rewriteSkippedReason(reason: string): string`) in the component, not a backend-text mutation — the original `reason` is still available/loggable, only the rendered copy changes.
- **States:** loading/error/success per existing `performOutcome` pattern, extended for the structured breakdown; empty state N/A (perform always returns at least a message).
- **Confirmations:** none new — performing is already a deliberate quarter/year/broker-scoped submit, matching current behaviour.

### 3.3 Holding Rebuild tab (new, `/admin`)

- **Components:** New inline tab block in `AdminConsoleComponent` (following the Charges Admin/Gazette Watch inline-panel convention — **not** a new extracted component, consistent with 3 of the 5 existing tabs being inline rather than extracted like Privacy/Instruments; extraction is optional at Phase 4's discretion if the inline block grows large).
- **Field → API mapping:**
  | UI field | API | Notes |
  |---|---|---|
  | `holdingRebuildEmail` (text input, `ui-input`) | path `{email}` on both endpoints | Validated + normalized before use (see below) |
  | Differences list (paged table) | `GET .../holding-rebuild/differences?page=&size=` | Columns: stockCode, brokerName, accountHolderId, kind, field, stored, replayed, hasV1OrFlowlessTrade (badge) |
  | "Rebuild this key" button per distinct `(stockCode, brokerName, accountHolderId)` group in the differences list | `POST .../holding-rebuild` body `{stockCode, brokerName, accountHolderId}` | Only enabled per distinct key, not per individual difference row |
- **Action → API call:**
  1. Enter email → **Look Up** button → `GET .../holding-rebuild/differences?page=0` (this *is* the dry-run; the backend has no separate "dry-run" endpoint — the differences list itself is read-only and non-mutating, matching the discovery note "dry-run: every stored-vs-replayed difference").
  2. Pick a key from the list → **Rebuild** button → confirm dialog (R3 requirement) showing the exact key (`stockCode` / `brokerName` / `accountHolderId`) and a reminder this mutates stored data → on confirm → `POST .../holding-rebuild` → show `HoldingRebuildResult` (status + before/after figures) inline, and refresh the differences list (the rebuilt key should disappear or show `UNCHANGED` next look-up).
  - This satisfies requirement 4 (dry-run/execute as **two separate, clearly distinguished operations** — looking up differences never mutates; only the explicit per-key **Rebuild** button, gated by a confirm dialog, calls the mutating endpoint).
- **Client validation (R3):**
  - Email: `trim().toLowerCase()` before any request; reject empty or missing `@` client-side (same shape as `chargesUserEmail`'s check) with an inline error, no request sent.
  - "No such user" / malformed-email backend error (surfaced via `extractErrorMessage`) is shown in a dedicated `lookupError` signal/field, distinct from a later `rebuildError`, so a failed rebuild doesn't clear a successful lookup's list.
  - Rebuild button disabled while a rebuild for *any* key is in flight (single `rebuildingKey` guard, mirroring `applyingScheduleCode` in Charges Admin) to prevent double-submit.
- **States:** loading (`lookupLoading`/`rebuildLoading`), empty (`ui-empty-state`, "No differences — this user's holdings match their replayed history"), error (`ui-alert`), success (result banner + updated list), no-permission (route already gated by `superUserGuard`; no separate check needed here).
- **Confirmations:** explicit confirm dialog before **every** execute call (R3 + requirement 4), reusing `ConfirmDialogService` with `tone: 'danger'` (irreversible data mutation), message naming the exact key and, where available, a one-line summary of what will change (e.g. "N differences will be corrected").
- **Navigation:** new tab value `'holding-rebuild'` added to `AdminTab` union and `tabs: TabItem[]`; no new route.

### 3.4 Holding Corrections (read-only history)

- **Components:** New `HoldingCorrectionsListComponent` (small, read-only — closer to `CorporateActionListComponent`'s read-only list pattern than to a resolve-flow table).
- **Field → API mapping:** `GET /me/portfolio/holding-corrections?page=&size=` → table columns `stockCode`, `brokerName`, `accountHolderId`, `fromDate`, `quantityBefore → quantityAfter`, `realisedGainBefore/After` (rendered as a small per-year diff, e.g. "FY24: ₹X → ₹Y"), `createdAt`.
- **Action → API call:** read-only; pagination controls only (no mutation, no confirm needed).
- **States:** loading/empty ("No corrections yet — your holdings have never been rebuilt")/error/success; no no-permission state (any signed-in user, own data only — path has no `{email}`, scoped to caller).
- **Placement — see Open Question OQ-1** (new tab in `TempCorporateTabsComponent` vs. elsewhere); plan assumes a new tab for consistency with the rest of this feature's investments-tracking surface, but this is confirmable at Phase 3 (Design) rather than re-opening Phase 2.

### 3.5 Tax Filing draft staleness banner

- **Components:** `ItrWorkspacePanelComponent` (reuse, extended) — this is the component that owns `selectedDraft()`/loads/patches drafts (confirmed at `itr-workspace-panel.component.ts:158,279-282`). New inline `<ui-alert tone="warning" title="Holdings changed since this draft was computed" [dismissible]="true">` rendered directly below the draft header/status area, visible whenever `selectedDraft()?.holdingsChanged` is non-null.
- **Field → API mapping:** `DraftView.holdingsChanged?: { since, accountHolderId, correctionIds } | null` — new field added to the existing `DraftView` interface in `itr-workspace.model.ts` (additive; does not touch the pre-existing, separately-unused `staleness` field — Finding F3).
- **Action → API call:** banner's **Recalculate** button calls the *existing* compute action already present in `ItrComputationPanelComponent` (same draft) — implemented as an `@Output() recalculateRequested` from the workspace panel (or a shared draft-state service each panel reads, if one already exists — **confirm exact cross-panel signal in Phase 4**; functionally it must trigger the same compute call the Computation panel's own "Compute" button fires, not a new endpoint). Dismiss just hides the banner for the session (local UI state) — it does **not** clear `holdingsChanged` server-side (per Discovery: "cleared only when the draft is computed again"), so re-opening the draft without recalculating shows it again. This is deliberate: the user's requirement is "do not silently ignore the field."
- **States:** banner absent (no `holdingsChanged`), banner shown + dismissible (present, not yet recalculated), recalculating (button shows loading, banner stays until the compute call's response confirms a new revision), recalculated (banner clears because the next draft fetch no longer carries `holdingsChanged`).
- **Confirmations:** none — recalculating is non-destructive (draft computation is idempotent/replayable), consistent with existing Computation panel behaviour.
- **No blocking:** per requirement 3, the rest of the workspace (editing inputs, viewing other panels, changing draft status) remains fully usable while the banner is shown — it is advisory, not a gate.

### 3.6 Fyers Excel-Resave Guard

- **Components:** `BrokerTradebookUploadComponent` (reuse, extended) — new pure utility, e.g. `fyers-resave-guard.util.ts`, called from the existing `validateBrokerFile()`/pre-`parsePreview()` step when `brokerName === 'FYERS'`.
- **Field → API mapping:** none (client-only, operates on the raw file text before any request).
- **Action → API call:** none — this only changes what's shown before the existing upload call fires.
- **Client validation:** scans decoded file text for the 5 signatures from Discovery §3.5 (CRLF, missing AM/PM, missing `.00`, evaluated `="..."` order IDs, header mismatch) — any hit → non-blocking `ui-alert tone="warning"` above the file preview, upload button stays enabled (advisory only, per journey J7 — false positives are possible, e.g. a genuinely different but valid export).
- **States:** no warning (clean file or non-Fyers broker), warning shown (one or more signatures matched, lists which).

### 3.7 `<ui-select>` Standardization (all 16 files)

- **New component:** `shared/ui/select/select.component.ts` (+ `.html`, `.css`, `.spec.ts`), selector `ui-select`, mirrors `ui-input` exactly: standalone, `NG_VALUE_ACCESSOR`, `@Input() options: {label:string; value: unknown}[]`, `@Input() placeholder`, `@Input() error`, `@Input() disabled`, `@Input() id` (module-level `nextId` counter), wraps `<p-select>` from the already-exported `SelectModule`. Barrel-exported from `shared/ui/index.ts`.
- **Migration targets (16 files, preserve exact existing behaviour per file):**
  | # | File | Occurrences |
  |---|---|---|
  | 1 | `broker-charges.component.html` | 8 |
  | 2 | `itr-profile-references-panel.component.html` | 6 |
  | 3 | `broker-import-panel.component.html` | 4 |
  | 4 | `tax-profiles-panel.component.html` | 4 |
  | 5 | `property-sales-panel.component.html` | 3 |
  | 6 | `itr-computation-panel.component.html` | 3 |
  | 7 | `itr-workspace-panel.component.html` | 3 |
  | 8 | `admin-instruments-panel.component.html` | 2 |
  | 9 | `calculators.component.html` | 2 |
  | 10 | `held-assets-panel.component.html` | 2 |
  | 11 | `itr-documents-panel.component.html` | 2 |
  | 12 | `tax-filing.component.html` | 2 |
  | 13 | `admin-privacy-panel.component.html` | 1 |
  | 14 | `admin-console.component.html` | 1 |
  | 15 | `itr-salary-import-panel.component.html` | 1 |
  | 16 | `account-holders-panel.component.html` | 1 |
- **Preservation requirements (apply to every file above):** identical `[(ngModel)]`/`formControlName` binding target (no model/service changes); identical option set (static arrays unchanged, API-driven option lists unchanged); identical `disabled` conditions; identical validation-driven `error` state (map any existing red-border/invalid class to the new `[error]` input); labels: every native `<select>` paired with a `<label for>`/`aria-label` today must keep an equivalent association to the new control's generated `id` — if a file is currently missing that association, fixing it is **in scope** here since it's required to "preserve... accessibility" without regressing, not optional polish.
- **States:** disabled, error, placeholder/empty-selection — all must visually and functionally match what each file does today; this is a like-for-like swap, not a redesign (per `feature-lifecycle.md` Phase 4 rule 3 — no restyling).

---

## 4. Data / State

- **Models (new, in `shared/models/corporate-action.model.ts` unless noted):** `CorporateActionLegDto`, `CorporateActionLegKind`, `CorporateActionPerformResult`, `PerformedAction`, `HoldingOutcome`, `CorporateActionPerformOutcome`. New file `shared/models/pending-trade.model.ts`: `PendingTradeResponse`, `PendingTradeResolutionRequest`, `PendingTradeResolutionResponse`, `PendingTradeReleaseResponse`, `PendingTradeResolution`, `PendingTradeStatus`, `PendingReasonCode`. New file `features/admin/models/holding-rebuild.model.ts`: `HoldingDifference`, `HoldingDifferenceKind`, `HoldingRebuildRequest`, `HoldingRebuildResult`, `HoldingRebuildStatus`, `LotFigure`. New file `shared/models/holding-correction.model.ts`: `HoldingCorrectionResponse`. `itr-workspace.model.ts`: add `DraftHoldingsChanged` interface + `DraftView.holdingsChanged?`.
- **Services:** New `PendingTradeService` (`features/investments-tracking/services/`) — `list`, `resolve`, `resolveGroup`, `release`, all via `BaseurlService`-prefixed URLs matching the existing service style. Extend `AdminOperationsService` (or a new `HoldingRebuildService` if the admin service is already large — **Phase 4 discretion**) with `getHoldingRebuildDifferences(email, page, size)`, `rebuildHolding(email, request)`. Extend `TransactionService` (or `PendingTradeService`) with `getHoldingCorrections(page, size)`. `CorporateActionService`: fix `performBatchCorporateActions` return type; no new methods needed (legs ride the existing `getCorporateActionsPage`/`getCorporateActionById`/`addCorporateAction` calls once the model gains `legs`).
- **Caching/refresh:** No new caching layer — matches existing per-component `refresh()` methods and parent-emits-event-on-change patterns (`actionApplied`, `dataChanged`, `countChange`) already used by `TempCorporateTabsComponent` and its children. Pending Trades list refetches on tab activation (lazy-once, like `gazetteLoadedOnce`) and after any resolve/release call succeeds.
- **R1 — legacy call removal:** `TempTransactionsTableComponent`'s `getTemporaryTransactions`/redrive calls and `HeldTradesTableComponent`'s `getHeldTradesPage`/`answerHeldTrade` calls are removed from the UI entirely (not just hidden) once `PendingTradesTableComponent` replaces both tabs' data role, per R1. `TransactionService`'s legacy methods themselves stay in the service file (still technically usable, just unused by any component after this feature) — removing the service methods themselves is out of scope (that's a separate cleanup, and the lifecycle rule says don't duplicate but also don't over-reach beyond the plan).

---

## 5. Roles, Messages, Confirmations, Responsiveness, Accessibility

- **Roles:** Pending Trades, Holding Corrections, Tax Filing banner, Fyers guard, `ui-select` — any signed-in user. Add Corporate Action, single-action perform, Holding Rebuild tab (both lookup and execute) — `SUPER_USER` only, gated by the existing `superUserGuard` (admin route) and existing `isSuperUser` checks (`add-action` tab). Batch perform (`/me/corporate-actions/perform`) — any signed-in user except the fixed demo account (`demo@wealthlens.com`), already blocked client-side in `CorporateActionService.performBatchCorporateActions` — unchanged.
- **Messages:** Every new user-facing message sourced from `extractErrorMessage`/explicit success copy, no raw backend text shown unmodified for the one known case needing a rewrite (R2). Confirm-dialog copy follows the existing house style ("Rebuild <stockCode>/<brokerName> for <email>? This mutates stored holdings data.").
- **Confirmations:** Listed per-screen above; summary — resolve-as-drop (`NOT_A_TRADE`/`SAME_TRADE`), group resolution, Holding Rebuild execute. Plain `RECORD` and read-only actions never confirm (matches existing precedent).
- **Responsiveness:** All new tables/panels use the same existing responsive table/card patterns already in `held-trades-table.component.html`/`corporate-action-list.component.html` (Tailwind-based, mobile-stacking) — no new breakpoints invented.
- **Accessibility:** `ui-select` must match `ui-input`'s existing accessibility baseline (label association, keyboard focus, `aria-invalid` on `[error]`) and the native `<select>`s' current keyboard behaviour (arrow-key option navigation is native to `<p-select>`, already used elsewhere — no regression expected, confirm in Phase 5 testing). Confirm dialogs, alerts, and badges reuse existing a11y-reviewed components (recent commit `4e11529` already fixed sr-only label association on upload inputs — same bar applies here).

---

## 6. Out of Scope

- Backend changes of any kind (fixed project-wide constraint).
- Removing `held-trades`/`temporary-transactions` **backend** endpoints or the `held_trades` table (explicitly deferred to backend's own `W-540m`).
- Rewriting the Add Corporate Action form to accept explicit per-kind leg input (Finding F1 — not needed; a future super-user "override derived legs" UI is a separate, unrequested feature).
- A user-search/autocomplete endpoint for Holding Rebuild (none exists; R3 explicitly chose free-text email).
- Any new design tokens, colours, or component restyling (Phase 4 rule 3) — `ui-select` and all new screens use only existing `docs/design-system.md` tokens and existing shared components.
- Incorporating `m1.29-runlog` commits past `c040c49` (`W-540e1`, `W-551`) per the Q1 decision.
- Automated test specs (`*.spec.ts`) beyond what Rule 7's waiver already covers for existing patterns — Phase 5 remains the manual checklist; any `*.spec.ts` touched incidentally (e.g. a renamed import) still runs through `npm run test:ci` per the waiver.

---

## 7. Open Questions

- **OQ-1 — Holding Corrections placement.** Plan assumes a new tab inside `TempCorporateTabsComponent` (§3.4) for consistency with this feature's other investments-tracking additions. Confirm, or redirect to a different existing page (e.g. a section of the portfolio/holdings page) before Phase 3 wireframes it.
- **OQ-2 — Cross-panel recalculate trigger (Tax Filing).** `itr-workspace-panel` and `itr-computation-panel` are siblings; §3.5 assumes an `@Output()`/shared-state hookup to trigger the existing compute call from the new banner. Confirm whether a shared signal/service already exists for cross-panel draft events, or whether Phase 4 should add a thin one — this is an implementation detail, not expected to change scope.
- **A3 (carried from §3.2):** confirmation that the existing error-path fallback in `extractErrorMessage` is sufficient "safe JSON/legacy-text handling" for `performBatchCorporateActions`, rather than adding a defensive try/catch around a successful response body that the backend contract says cannot occur on this route.
- **No open questions on:** work-item scope/ordering (resolved below), `<ui-select>` target file list (fixed at 16/45, confirmed against the live tree), Holding Rebuild dry-run/execute separation (resolved — the differences GET *is* the non-mutating dry-run; only the POST mutates).

---

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | Initial Phase 2 Planning: user journeys, screen inventory, per-screen detail, data/state, roles/messages/confirmations/responsiveness/accessibility, out of scope, and open questions, built on the approved Phase 1 discovery and binding `Q1`/`R1`/`R2`/`R3` decisions. |

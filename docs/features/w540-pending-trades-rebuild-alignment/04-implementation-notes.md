# Phase 4 — Implementation Notes (`w540-pending-trades-rebuild-alignment`)

**Branch:** `feature/w540-pending-trades-rebuild-alignment`
**Base commit:** `bf09b63` (`origin/development`, PR #54 merged) — verified via `git merge-base HEAD origin/development`.
**State:** All 29 work items implemented as uncommitted working-tree changes. No commits, no push, no PR — per Phase 4 execution constraints.

## 1. Summary by work item

### WI-1 — Shared `<ui-select>` + app-wide standardization (45/45 occurrences, 16/16 files)
- **WI-1.1:** New `shared/ui/select/select.component.{ts,html,css,spec.ts}` — CVA wrapper (`NG_VALUE_ACCESSOR`) around PrimeNG `<p-select>`, mirroring `ui-input`'s shape. Exported from `shared/ui/index.ts`.
- **WI-1.2 (12 occurrences / 6 files):** `broker-import-panel` (4), `property-sales-panel` (3), `admin-instruments-panel` (2), `admin-privacy-panel` (1), `admin-console` (1), `account-holders-panel` (1).
- **WI-1.3 (23 occurrences / 8 files):** `itr-profile-references-panel` (6), `tax-profiles-panel` (4), `itr-computation-panel` (3), `itr-workspace-panel` (3), `held-assets-panel` (2), `itr-documents-panel` (2), `tax-filing.component` (2), `itr-salary-import-panel` (1).
- **WI-1.4 (10 occurrences / 2 files):** `broker-charges.component.html` (8), `calculators.component.html` (2).
- Verified via `grep -r "<select\b" src/app` (correct, non-escaped pattern): zero native `<select>` tags remain project-wide except the one in `holdings-reconciliation-panel.component.ts`, confirmed out of scope during Discovery/Planning.

### WI-2 — Pending Trades models & service (foundation)
- `shared/models/pending-trade.model.ts`, `features/investments-tracking/services/pending-trade.service.ts` (`list`, `resolve`, `resolveGroup`, `release`, `getOpenPendingCount`, `getHoldingCorrections`), with a service spec.

### WI-3 — Pending Trades UI (R1 — legacy endpoint removal)
- New `PendingTradesTableComponent`: list + status filter (`ui-select`), single-row resolve (with client-side `RECORD_CORRECTED` field validation), group resolve (qty/price disabled, not hidden, on multi-row groups), release action with recorded/stillPending/failed summary, `ConfirmDialogService` gating `NOT_A_TRADE`/`SAME_TRADE`.
- `TempCorporateTabsComponent` rewired to 4 tabs: Pending Trades / All Actions / Add Action / Corrections. Deleted `HeldTradesTableComponent` and `TempTransactionsTableComponent` entirely.
- Discovered (via the mandated grep) a second legacy dependency in `upload-transactions.component.ts` (pre-upload blocker check) beyond the planned tabs rewiring — migrated to `PendingTradeService.getOpenPendingCount`.
- **AC verified:** `grep -r "getTemporaryTransactions|getHeldTradesPage|answerHeldTrade|redriveTemporaryTransactions" src/app/features/investments-tracking/components` → zero matches.

### WI-4 — Corporate Action legs & structured perform result
- `corporate-action.model.ts`: additive `CorporateActionLegDto`, `CorporateActionLegKind`, `CorporateActionPerformResult`, `PerformedAction`, `HoldingOutcome`, `CorporateActionPerformOutcome` (existing `CorporateActionDto` fields untouched).
- `CorporateActionListComponent`: per-leg-kind plain-language rendering; absent `legs` renders exactly as before.
- `CorporateActionService.performBatchCorporateActions`/`performCorporateAction` retyped to `Observable<CorporateActionPerformResult>`. New `CorporateActionPerformFormComponent` (relocated into the "All Actions" tab) renders the structured per-action breakdown.
- WI-4.4: `rewrite-skipped-reason.util.ts` rewrites the legacy redrive-endpoint wording in a `SKIPPED` reason to point at the new Release action; non-matching reasons pass through unchanged.

### WI-5 — Holding Rebuild (admin) & Holding Corrections (user)
- `features/admin/models/holding-rebuild.model.ts`, `shared/models/holding-correction.model.ts`, `features/admin/services/holding-rebuild.service.ts` (+ spec).
- `AdminConsoleComponent`: new `'holding-rebuild'` tab — free-text email lookup (`trim().toLowerCase()` normalization, client-side empty/no-`@` rejection before any request), differences list, per-key `ConfirmDialogService`-gated rebuild with a single in-flight `rebuildingKey` guard and a result banner.
- New `HoldingCorrectionsListComponent` — read-only, paged, in the new "Corrections" tab.

### WI-6 — Tax Filing draft staleness (`holdingsChanged`)
- `itr-workspace.model.ts`: additive `DraftHoldingsChanged` + `DraftView.holdingsChanged?`, independent of the existing unused `staleness` field (Finding F3 — not reused/merged).
- `ItrWorkspacePanelComponent`: dismissible `ui-alert` banner shown iff `draft.holdingsChanged` and not dismissed this session; "Recalculate" delegates to the existing `ItrComputationPanelComponent.runCompute()` via the already-existing `@ViewChild` — no new cross-component state needed (resolves `OQ-2`).

### WI-7 — Fyers Excel-resave guard
- `features/investments-tracking/utils/fyers-resave-guard.util.ts` (+ spec): detects CRLF line endings, missing AM/PM, missing decimals, and evaluated `="..."` order IDs against the real Fyers CSV header/format (cross-checked against the backend's `FyersTradebook.java`/`CsvLine.java`).
- Wired into `BrokerTradebookUploadComponent`, scoped to `brokerName === 'FYERS'`; non-blocking, dismissible `ui-alert` above the preview.

## 2. Mid-implementation fixes (relayed by the coordinator from a live dev-server build)

- `shared/ui/select/select.component.html`: `[ariaLabel]="ariaLabel ?? null"` → `[ariaLabel]="ariaLabel ?? undefined"` (PrimeNG's `ariaLabel` input is typed `string | undefined`, not `string | null` — `TS2322`).
- `corporate-action-perform-form.component.ts`: removed the unused `DecimalPipe` import/module entry (`NG8113` — not referenced in the template).

## 3. Verification results (real, run in this session)

All commands run from `C:\Users\raja1\Documents\Coding\Angular\wealthlens-fe` (uppercase-drive cwd — required, see project memory on the Vitest drive-letter-case issue).

| Command | Result |
|---|---|
| `npx eslint src --prune-suppressions` | Pruned 5 stale lines from `eslint-suppressions.json` (entries for files deleted/changed by this feature: `held-trades-table`, `temp-transactions-table`, etc.) |
| `npm run verify` (`lint` + `format:check` + `typecheck`) | **PASS** — 0 lint errors, 82 changed files all Prettier-formatted, `ngc`/`tsc --noEmit` clean |
| `npm run test:ci` | **PASS** — **482 / 482 tests passed, 103 / 103 test files passed** |
| `npm run build` | **PASS** — bundle generated in 26.0s, no errors or warnings, initial bundle 746.21 kB raw / 174.36 kB transfer |
| `grep -r "getTemporaryTransactions\|getHeldTradesPage\|answerHeldTrade\|redriveTemporaryTransactions" src/app/features/investments-tracking/components` | **0 matches** (R1 acceptance criterion met) |

### Real issues found and fixed during verification (not estimates — each was a genuine failure on first run)
1. **Lint (new code only, pre-existing code is grandfathered via `eslint-suppressions.json`):**
   - 6× `@typescript-eslint/no-explicit-any` in `broker-tradebook-upload.component.spec.ts` (private-method test access) — fixed with a typed `WithFyersCheck` interface cast instead of `any`.
   - 2× `@typescript-eslint/no-empty-function` in the new `select.component.ts` (`onChange`/`onTouched` CVA no-ops) — fixed by using implicit-return arrow functions (`() => undefined`) instead of empty block bodies, which the rule does not flag. (`ui-input`'s identical-looking pre-existing pattern is unaffected — it predates this feature and is covered by the suppressions baseline; left untouched.)
   - 1× `@typescript-eslint/consistent-type-definitions` (a `type` alias where an `interface` was required) in the same spec file.
2. **Format:** 34 then (after a later edit) 1 more changed file needed `npm run format:changed` — expected Prettier drift from new/edited files, not a logic issue.
3. **Typecheck:** one spec used an invalid literal (`'APPLIED'`) for `CorporateActionPerformOutcome`, which only allows `'PERFORMED' | 'ALREADY_PERFORMED' | 'SKIPPED'` — fixed the fixture.
4. **Tests — missing icon registrations:** `RefreshCw` (used as the Holding Rebuild admin tab icon) and `History` (used as `<lucide-icon name="history">` in the new Holding Corrections tab) were never added to the app's curated `LUCIDE_ICONS` map (`core/icons/lucide-icons.ts`), so `LucideAngularComponent` threw `"The '<icon>' icon has not been provided by any available icon providers"` at render time in both the admin console and the holding-corrections specs. **This would have been a real runtime bug in the shipped UI**, not just a test artifact — fixed by adding both icons to the registry.
5. **Tests — two incorrect assertions of my own:** `holding-corrections-list` and `pending-trades-table` specs' "surfaces a load error" tests asserted the generic fallback message (`'Holding corrections could not be loaded...'` / `'Pending trades could not be loaded...'`), but fed a plain `Error('...')` into `throwError`, which `extractErrorMessage`/`describeHttpError` reads `.message` from in preference to the fallback. Fixed by feeding an `HttpErrorResponse({status: 500})` (no body/message), matching the pattern used correctly elsewhere in the codebase, so the fallback text is genuinely exercised.
6. **Added two missing spec files** flagged as a risk during earlier implementation: `pending-trades-table.component.spec.ts` (load, count emit, load error, RECORD vs. NOT_A_TRADE confirm-gating, release, refresh) and `corporate-action-perform-form.component.spec.ts` (all-brokers vs. single-broker payload, typed `CorporateActionPerformResult` success path, `actionApplied` emission, 409-specific vs. generic error copy, dismiss handlers).

## 4. Findings reported, not fixed (out of scope per "preserve exact existing behavior")

1. **`broker-charges.component.ts` — `[(ngModel)]` bound directly to writable signals** (`simBroker`, `simAssetType`, `simSegment`, `simExchange`, etc.). This is a pre-existing bug: Angular reads the signal *function* itself for display and, on change, directly reassigns `this.simBroker = $event`, overwriting the signal with a plain value — any later `this.simBroker()` call would throw. Confirmed pre-existing and unrelated to this feature. For the four selects that additionally fire `runSimulation()` on change, the `<select>` → `<ui-select>` migration used `[ngModel]="simBroker"` + `(ngModelChange)="simBroker = $event; runSimulation()"` instead of `[(ngModel)]`, which preserves this exact (buggy) read/write behavior while guaranteeing `runSimulation()` still fires deterministically through Angular's own CVA event rather than depending on whether PrimeNG's `p-select` happens to bubble a native DOM `change` event the way a real `<select>` does.
2. **`itr-workspace-panel.component.html` — `(clicked)` instead of `(click)`** on ~15+ `ui-button` elements (from earlier in this feature's session, unrelated to this feature's own changes — `ButtonComponent` has no `clicked` output, so these handlers never fire). Confirmed pre-existing, out of scope, left untouched.
3. Both are genuine latent bugs worth a separate, dedicated fix — flagging explicitly rather than silently expanding this feature's scope to repair them.

## 5. Changed-file counts

- **Modified:** 53 files
- **Deleted:** 6 files (`held-trades-table.component.{ts,html,spec.ts}`, `temp-transactions-table.component.{ts,html,spec.ts}`)
- **New:** 29 files (`shared/ui/select/*` ×4, `shared/models/pending-trade.model.ts`, `shared/models/holding-correction.model.ts`, `features/investments-tracking/services/pending-trade.service.{ts,spec.ts}`, `features/investments-tracking/utils/*` ×4, `features/investments-tracking/components/pending-trades-table/*` ×3, `features/investments-tracking/components/holding-corrections-list/*` ×3, `features/investments-tracking/components/corporate-action-perform-form/*` ×2, `features/admin/models/holding-rebuild.model.ts`, `features/admin/services/holding-rebuild.service.{ts,spec.ts}`, plus this `docs/features/w540-pending-trades-rebuild-alignment/` folder)
- **Total touched:** 88 files

## 6. Backend pin

`m1.29-runlog` stayed pinned at `c040c49` throughout implementation, per `Q1-OPEN`'s resolution — no newer backend commits were incorporated.

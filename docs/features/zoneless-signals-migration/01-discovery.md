# 01 — Discovery: Zoneless Change Detection — Signals Migration (Chore)

## 1. Current state in plain language
- **Symptom (Thiru):** after expanding a panel or triggering a load, the API result doesn't appear until you click
  somewhere else on the page. This happens across the app, not only in expandables.
- **Framework:** Angular `^21.2.17`. `src/main.ts` bootstraps with `bootstrapApplication` and **does not** call
  `provideZoneChangeDetection()`. In Angular 21 the app therefore runs **zoneless**. `zone.js` is still listed in
  `angular.json` → `polyfills` but no longer drives change detection.
- **Zoneless rule:** a view refreshes only when one of these happens:
  1. a **signal** the app reads is written (`.set()` / `.update()`);
  2. `ChangeDetectorRef.markForCheck()` (or `detectChanges()`) is called;
  3. a **template event listener** fires (click, input, …);
  4. an `async` pipe emits, or a view is attached or detached.

  An `HttpClient` response, `setTimeout`, Promise or `FileReader.onload` does **not** trigger a refresh by itself.
- **Why it looks like "one more click":** a `subscribe` callback writes `this.rows = data`, a **plain field**. Nothing
  schedules a refresh, so the DOM stays stale until the user's next click (rule 3) re-renders everything.
- **Existing conventions:** standalone components; newer code (tax-filing, broker-charges, ITR) already uses
  `signal()`/`computed()`/`input()`. Older code (investments-tracking, settings, some admin, portfolio-analytics)
  uses plain fields, and ~23 files patch this with `inject(ChangeDetectorRef).markForCheck()`. 5 components use
  `OnPush` (auth only). `ExpansionPanelComponent` is fine: its toggle is a template click and calls `markForCheck()`.
  Panel content is always rendered (CSS grid collapse), so expanding doesn't cause the delay. The delay comes from
  the async writes inside the panels.

## 2. Method
A TypeScript-AST analyzer (compiler API, run outside the repo) inspected every `@Component`/`@Directive`/`@Injectable`
in `src/app` (non-spec). It reports **plain class fields** (not `signal`/`computed`/`input`/`model`/`inject`/…) that are
**assigned or mutated** (`=`, `+=`, `++`, `push`/`splice`/…, nested `this.x.y =`) **inside an async callback**
(`subscribe` next/error/complete, `then`/`catch`/`finally`, `tap`/`finalize`/`catchError`/pipe `map`, `setTimeout`,
`setInterval`, `requestAnimationFrame`, `addEventListener`, `on*` handlers, `async` methods) and **read in the
template**. A write counts as *notified* when the same callback also calls `markForCheck()`/`detectChanges()` or
writes a signal (`.set`/`.update`), because any of these schedules a refresh. Spot-checked by hand (e.g.
`privacy-rights-panel` lines 437–493; `tax-filing` `livePriceStatus` lines 420–432).

| Metric | Count |
|---|---|
| Classes with async-written plain fields | 34 |
| Template-bound async-written fields | 182 |
| **Group A: bound fields with ≥1 unnotified async write (render late, the bug)** | **87 in 17 files** |
| Group B: bound fields always followed by `markForCheck()`/signal write (work today, legacy pattern) | 95 in 24 files |

## 3. Group A — broken today (render on next click)
| File (`src/app/…`) | # | Fields | Async source |
|---|---|---|---|
| `features/investments-tracking/components/trade-amendments-panel/trade-amendments-panel.component.ts` | 11 | `transactionId`, `reason`, `quantity`, `price`, `transactionDate`, `tradesLoadError`, `selectedTrade`, `outcome`, `amendments`, `totalElements`, `loadError` | subscribe, async-method |
| `features/investments-tracking/components/custody-transfers-panel/custody-transfers-panel.component.ts` | 9 | `stockCode`, `quantity`, `transferDate`, `dpCharge`, `notes`, `sourceLotIdsText`, `outcome`, `transfers`, `loadError` | subscribe, async-method |
| `features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.ts` | 3 | `exportingEntity`, `exportError`, `lastFailedExport` | subscribe |
| `shared/components/settings/components/privacy-rights-panel/privacy-rights-panel.component.ts` | 12 | `privacyNotice`, `noticeLoading`, `noticeError`, `breachNotices`, `breachesLoading`, `breachesError`, `grievances`, `grievancesLoading`, `grievancesError`, `grievanceText`, `grievanceSubmitError`, `isSubmittingGrievance` | subscribe |
| `features/investments-tracking/components/pending-trades-table/pending-trades-table.component.ts` | 8 | `trades`, `page`, `totalElements`, `totalPages`, `loadError`, `resolveOutcome`, `releaseResult`, `releaseError` | subscribe, async-method |
| `features/admin/components/staged-corporate-actions-panel/staged-corporate-actions-panel.component.ts` | 7 | `selectedFile`, `importResult`, `page`, `totalElements`, `totalPages`, `rows`, `feedback` | subscribe, async-method |
| `features/investments-tracking/components/corporate-action-list/corporate-action-list.component.ts` | 4 | `actions`, `loadError`, `detailIsPartial`, `editingPriorityId` | subscribe |
| `features/investments-tracking/components/security-movements-panel/security-movements-panel.component.ts` | 3 | `outcome`, `movements`, `loadError` | subscribe, async-method |
| `shared/components/settings/settings.component.ts` | 6 | `businessTimeZone`, `timeZoneFallback`, `oldPassword`, `newPassword`, `isChangingPassword`, `isResetting` | subscribe, async-method |
| `features/investments-tracking/components/holding-corrections-list/holding-corrections-list.component.ts` | 5 | `corrections`, `page`, `totalElements`, `totalPages`, `loadError` | subscribe |
| `features/investments-tracking/components/add-corporate-action/add-corporate-action.component.ts` | 3 | `successMessage`, `validationError`, `errorTitle` | subscribe |
| `features/portfolio-analytics/components/holdings-reconciliation-panel/holdings-reconciliation-panel.component.ts` | 4 | `loading`, `errorMessage`, `result`, `statusFilter` | subscribe |
| `shared/components/settings/components/account-erasure-panel/account-erasure-panel.component.ts` | 4 | `isSubmitting`, `errorMessage`, `receipt`, `copied` | async-method, subscribe |
| `features/investments-tracking/components/corporate-action-perform-form/corporate-action-perform-form.component.ts` | 2 | `performResult`, `performError` | subscribe |
| `features/portfolio-analytics/components/xirr-calculator-panel/xirr-calculator-panel.component.ts` | 3 | `loading`, `errorMessage`, `result` | subscribe |
| `features/tax-filing/pages/tax-filing/tax-filing.component.ts` | 2 | `livePriceStatus`, `loadError` | subscribe |
| `features/style-guide/style-guide.component.ts` | 1 | `buttonLoading` | setTimeout |
## 4. Group B — works today via `markForCheck()`, legacy pattern
Not visibly broken, but one missed `markForCheck()` in a new code path brings the bug back. Converting them is what
"full signals migration" means and lets `ChangeDetectorRef` be removed.

| File (`src/app/…`) | # | Fields |
|---|---|---|
| `features/investments-tracking/components/broker-tradebook-upload/broker-tradebook-upload.component.ts` | 16 | `brokerAccountHolderId`, `accountHoldersError`, `step1Confirmed`, `showImportStartPanel`, `returnToUploadAfterStartSave`, `isSavingImportStart`, `importStartResult`, `brokerFileError`, `isParsingPreview`, `preview`, `fyersResaveWarnings`, `isBrokerImporting`, `brokerUploadPhase`, `brokerProgress`, `brokerResult`, `hasCompletedImportForCurrentFile` |
| `features/investments-tracking/components/trade-amendments-panel/trade-amendments-panel.component.ts` | 3 | `tradesLoading`, `submitting`, `loading` |
| `features/investments-tracking/components/custody-transfers-panel/custody-transfers-panel.component.ts` | 4 | `holderOptions`, `submitting`, `undoingId`, `loading` |
| `features/portfolio-analytics/pages/portfolio-analytics/portfolio-analytics.component.ts` | 9 | `portfolioTransactions`, `apiHoldings`, `knownAccountHolders`, `heldTradesCount`, `serverAssetAllocation`, `performanceMetrics`, `analyticsError`, `loading`, `loadError` |
| `features/investments-tracking/components/pending-trades-table/pending-trades-table.component.ts` | 3 | `loading`, `resolvingKey`, `releasing` |
| `features/investments-tracking/components/portfolio-stocks/portfolio-stocks.component.ts` | 11 | `holdings`, `filteredHoldings`, `loading`, `exporting`, `loadError`, `heldTradesHeaderCount`, `stockTransactions`, `loadingStockTransactions`, `availableAssetTypes`, `availableBrokers`, `availableHolders` |
| `features/admin/components/staged-corporate-actions-panel/staged-corporate-actions-panel.component.ts` | 3 | `importing`, `loading`, `processingId` |
| `features/investments-tracking/components/corporate-action-list/corporate-action-list.component.ts` | 5 | `isLoading`, `isDetailLoading`, `isExecutingAction`, `isSavingPriority`, `deletingId` |
| `features/investments-tracking/components/security-movements-panel/security-movements-panel.component.ts` | 6 | `voidingId`, `holderOptions`, `filterHolderOptions`, `counterpartyOptions`, `submitting`, `loading` |
| `features/investments-tracking/components/excel-template-upload/excel-template-upload.component.ts` | 7 | `fileError`, `isUploading`, `isDownloadingTemplate`, `uploadResult`, `previewHeaders`, `previewRows`, `rowIssues` |
| `shared/components/settings/settings.component.ts` | 1 | `timeZoneLoading` |
| `features/investments-tracking/components/holding-corrections-list/holding-corrections-list.component.ts` | 1 | `loading` |
| `features/auth/components/sign-up/sign-up.component.ts` | 5 | `isLoading`, `privacyNotice`, `isLoadingPrivacyNotice`, `privacyNoticeError`, `noticeUpdatedMessage` |
| `features/investments-tracking/components/add-corporate-action/add-corporate-action.component.ts` | 2 | `isLoading`, `existingActions` |
| `features/admin/components/admin-instruments-panel/admin-instruments-panel.component.ts` | 4 | `aliasForm`, `foldForm`, `bondForm`, `fundForm` |
| `features/admin/components/admin-privacy-panel/admin-privacy-panel.component.ts` | 4 | `lookupNoticeId`, `extensionDueAtLocal`, `extensionReference`, `emailedAddressesText` |
| `features/admin/pages/admin-console/admin-console.component.ts` | 4 | `adminAmendReason`, `adminAmendQuantity`, `adminAmendPrice`, `adminAmendDate` |
| `features/investments-tracking/components/corporate-action-perform-form/corporate-action-perform-form.component.ts` | 1 | `isPerforming` |
| `features/admin/components/admin-charges-panel/admin-charges-panel.component.ts` | 1 | `publishForm` |
| `features/auth/components/change-password/change-password.component.ts` | 1 | `isLoading` |
| `features/auth/components/sign-in/sign-in.component.ts` | 1 | `isLoading` |
| `features/investments-tracking/components/holdings-opening-panel/holdings-opening-panel.component.ts` | 1 | `accountHolderId` |
| `features/investments-tracking/components/property-sales-panel/property-sales-panel.component.ts` | 1 | `accountHolderId` |
| `features/investments-tracking/components/upload-transactions/upload-transactions.component.ts` | 1 | `pendingTradeCount` |
## 5. Related findings
- **Branch overlap:** `tax-filing.component.ts` is also changed in open PR `feature/tax-filing-ux-admin-split`.
  Touching it here causes a merge conflict. Its 2 Group A fields (`livePriceStatus`, `loadError`) on `development`
  are fields that PR already reworked.
- **Specs:** Vitest + TestBed (Angular 21 TestBed is also zoneless). Specs that read or assign converted fields
  (`component.rows = …`, `expect(component.loading)`) must switch to `component.rows.set(…)` / `component.loading()`.
- **Regression guard available:** Angular's `provideCheckNoChangesConfig({ exhaustive: true })` (dev builds only)
  throws `NG0100` when a bound value changed without a refresh, so the bug can't creep back unnoticed. It goes in
  `main.ts` (global), so it needs explicit plan approval.
- **Services:** `auth.service.ts` has 2 async-written plain fields, but no template reads them directly, so they
  have no visible impact.
- Directives `tooltip.directive.ts` and `notification-toast` write plain fields from timers. They aren't bound in a
  template, and the rendering goes through the DOM or signals, so they're out of scope.

## 6. Gaps and risks
| # | Risk | Mitigation |
|---|---|---|
| 1 | `[(ngModel)]` on form fields (e.g. `trade-amendments-panel` `quantity`, `price`; `settings` `oldPassword`) can't bind a writable signal two-way with native `ngModel` (already hit once, backlog #27) | Use `[ngModel]="x()" (ngModelChange)="x.set($event)"`, the pattern already used in tax-filing |
| 2 | Large diff across 41 files; spec churn | One work item per feature area, test after each, one commit per area |
| 3 | Analyzer misses (dynamic access, writes via helper methods called from callbacks) | Manual review per file, plus the optional `exhaustive` dev guard to catch leftovers at runtime |
| 4 | Merge conflict with the open tax-filing PR | Skip `tax-filing.component.ts` here and convert it on the tax-filing branch, or after that PR merges |

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created (Phase 1) |

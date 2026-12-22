# 04 — Implementation Notes — Zoneless Change Detection — Signals Migration

## What was built
- All template-bound state written from async code in the 29 in-scope components is now signal-based, so API results render the moment they arrive, including inside expansion panels. Before, they appeared only on the next click.
- `markForCheck()` / `detectChanges()` workarounds removed from the migrated files: 101 calls, plus the unused `ChangeDetectorRef` injections.
- App change detection declared explicitly in one place, with a development-only NG0100 guard.
- `zone.js` removed from the build, tests and dependencies after an audit (evidence below).
- Regression specs that fail if the plain-field pattern comes back.

## Coverage: 182 values
Correction to Phase 1: the 17 Group A and 24 Group B files overlap in 11 files, so the **182 values sit in 30 distinct component files**, not 33. All 182 are migrated. `tax-filing.component.ts` was first excluded (open PR) and migrated after PR #70 merged; see "Tax-filing (follow-up F1, done)".

| File | Group A | Group B | Values (ᴮ = Group B) | Status |
|---|---|---|---|---|
| `admin-charges-panel.component.ts` |  | 1 | `publishForm`ᴮ | Migrated |
| `admin-instruments-panel.component.ts` |  | 4 | `aliasForm`ᴮ, `foldForm`ᴮ, `bondForm`ᴮ, `fundForm`ᴮ | Migrated |
| `admin-privacy-panel.component.ts` |  | 4 | `lookupNoticeId`ᴮ, `extensionDueAtLocal`ᴮ, `extensionReference`ᴮ, `emailedAddressesText`ᴮ | Migrated |
| `staged-corporate-actions-panel.component.ts` | 7 | 3 | `selectedFile`, `importResult`, `page`, `totalElements`, `totalPages`, `rows`, `feedback`, `importing`ᴮ, `loading`ᴮ, `processingId`ᴮ | Migrated |
| `admin-console.component.ts` |  | 4 | `adminAmendReason`ᴮ, `adminAmendQuantity`ᴮ, `adminAmendPrice`ᴮ, `adminAmendDate`ᴮ | Migrated |
| `change-password.component.ts` |  | 1 | `isLoading`ᴮ | Migrated |
| `sign-in.component.ts` |  | 1 | `isLoading`ᴮ | Migrated |
| `sign-up.component.ts` |  | 5 | `isLoading`ᴮ, `privacyNotice`ᴮ, `isLoadingPrivacyNotice`ᴮ, `privacyNoticeError`ᴮ, `noticeUpdatedMessage`ᴮ | Migrated |
| `add-corporate-action.component.ts` | 3 | 2 | `successMessage`, `validationError`, `errorTitle`, `isLoading`ᴮ, `existingActions`ᴮ | Migrated |
| `broker-tradebook-upload.component.ts` |  | 16 | `brokerAccountHolderId`ᴮ, `accountHoldersError`ᴮ, `step1Confirmed`ᴮ, `showImportStartPanel`ᴮ, `returnToUploadAfterStartSave`ᴮ, `isSavingImportStart`ᴮ, `importStartResult`ᴮ, `brokerFileError`ᴮ, `isParsingPreview`ᴮ, `preview`ᴮ, `fyersResaveWarnings`ᴮ, `isBrokerImporting`ᴮ, `brokerUploadPhase`ᴮ, `brokerProgress`ᴮ, `brokerResult`ᴮ, `hasCompletedImportForCurrentFile`ᴮ | Migrated |
| `corporate-action-list.component.ts` | 4 | 5 | `actions`, `loadError`, `detailIsPartial`, `editingPriorityId`, `isLoading`ᴮ, `isDetailLoading`ᴮ, `isExecutingAction`ᴮ, `isSavingPriority`ᴮ, `deletingId`ᴮ | Migrated |
| `corporate-action-perform-form.component.ts` | 2 | 1 | `performResult`, `performError`, `isPerforming`ᴮ | Migrated |
| `custody-transfers-panel.component.ts` | 9 | 4 | `stockCode`, `quantity`, `transferDate`, `dpCharge`, `notes`, `sourceLotIdsText`, `outcome`, `transfers`, `loadError`, `holderOptions`ᴮ, `submitting`ᴮ, `undoingId`ᴮ, `loading`ᴮ | Migrated |
| `excel-template-upload.component.ts` |  | 7 | `fileError`ᴮ, `isUploading`ᴮ, `isDownloadingTemplate`ᴮ, `uploadResult`ᴮ, `previewHeaders`ᴮ, `previewRows`ᴮ, `rowIssues`ᴮ | Migrated |
| `holding-corrections-list.component.ts` | 5 | 1 | `corrections`, `page`, `totalElements`, `totalPages`, `loadError`, `loading`ᴮ | Migrated |
| `holdings-opening-panel.component.ts` |  | 1 | `accountHolderId`ᴮ | Migrated |
| `pending-trades-table.component.ts` | 8 | 3 | `trades`, `page`, `totalElements`, `totalPages`, `loadError`, `resolveOutcome`, `releaseResult`, `releaseError`, `loading`ᴮ, `resolvingKey`ᴮ, `releasing`ᴮ | Migrated |
| `portfolio-stocks.component.ts` |  | 11 | `holdings`ᴮ, `filteredHoldings`ᴮ, `loading`ᴮ, `exporting`ᴮ, `loadError`ᴮ, `heldTradesHeaderCount`ᴮ, `stockTransactions`ᴮ, `loadingStockTransactions`ᴮ, `availableAssetTypes`ᴮ, `availableBrokers`ᴮ, `availableHolders`ᴮ | Migrated |
| `property-sales-panel.component.ts` |  | 1 | `accountHolderId`ᴮ | Migrated |
| `security-movements-panel.component.ts` | 3 | 6 | `outcome`, `movements`, `loadError`, `voidingId`ᴮ, `holderOptions`ᴮ, `filterHolderOptions`ᴮ, `counterpartyOptions`ᴮ, `submitting`ᴮ, `loading`ᴮ | Migrated |
| `trade-amendments-panel.component.ts` | 11 | 3 | `transactionId`, `reason`, `quantity`, `price`, `transactionDate`, `tradesLoadError`, `selectedTrade`, `outcome`, `amendments`, `totalElements`, `loadError`, `tradesLoading`ᴮ, `submitting`ᴮ, `loading`ᴮ | Migrated |
| `upload-transactions.component.ts` |  | 1 | `pendingTradeCount`ᴮ | Migrated |
| `holdings-reconciliation-panel.component.ts` | 4 |  | `loading`, `errorMessage`, `result`, `statusFilter` | Migrated |
| `xirr-calculator-panel.component.ts` | 3 |  | `loading`, `errorMessage`, `result` | Migrated |
| `portfolio-analytics.component.ts` | 3 | 9 | `exportingEntity`, `exportError`, `lastFailedExport`, `portfolioTransactions`ᴮ, `apiHoldings`ᴮ, `knownAccountHolders`ᴮ, `heldTradesCount`ᴮ, `serverAssetAllocation`ᴮ, `performanceMetrics`ᴮ, `analyticsError`ᴮ, `loading`ᴮ, `loadError`ᴮ | Migrated |
| `style-guide.component.ts` | 1 |  | `buttonLoading` | Migrated |
| `tax-filing.component.ts` | 2 |  | `livePriceStatus`, `loadError` | Migrated after PR #70 merged (see below) |
| `account-erasure-panel.component.ts` | 4 |  | `isSubmitting`, `errorMessage`, `receipt`, `copied` | Migrated |
| `privacy-rights-panel.component.ts` | 12 |  | `privacyNotice`, `noticeLoading`, `noticeError`, `breachNotices`, `breachesLoading`, `breachesError`, `grievances`, `grievancesLoading`, `grievancesError`, `grievanceText`, `grievanceSubmitError`, `isSubmittingGrievance` | Migrated |
| `settings.component.ts` | 6 | 1 | `businessTimeZone`, `timeZoneFallback`, `oldPassword`, `newPassword`, `isChangingPassword`, `isResetting`, `timeZoneLoading`ᴮ | Migrated |
| **Total (30 files)** | **87** | **95** | **182 values** | **182 migrated** |

### Converted beyond the 182 (needed for correctness)
| Item | Why |
|---|---|
| `temp-corporate-tabs.component.ts`: `tabs`, `activeTab` | The analyzer missed it (async writes via `finalize`); residual check flagged it once `markForCheck` was gone |
| `settings.component.ts`: `activeTab` | Written from an async route/query path; caused NG0100 in the zoneless spec |
| `features/auth/utils/rate-limit-countdown.util.ts`: `secondsRemaining`, `message` | The 429 countdown ticked via `setInterval` + an `onTick` → `markForCheck` callback; it would have frozen. Now signals; the `onTick` constructor parameter was removed (callers: sign-in, sign-up, change-password) |
| `portfolio-analytics` `enrichApiHoldings()` | It mutated array items in place; it now builds enriched copies and calls `apiHoldings.set(...)` once |
| `portfolio-stocks` map state | Key-indexed writes now use `.update(m => ({ ...m, [key]: v }))` |

## Tax-filing (follow-up F1, done)
- PR #70 merged into `development` and reworked the page. `livePriceStatus` and `loadError` no longer exist; profiles and capital-gains state were already signals.
- Remaining plain fields converted: `activeTab`, `profilesExpanded`, `capitalGainsExpanded`, `heldAssetsExpanded`. `profilesExpanded` was written inside the profiles API callback when no profiles come back.
- `[(isExpanded)]="profilesExpanded"` stays as is: Angular two-way binding accepts a writable signal.
- Regression specs: capital gains render when the API emits after the first render; Profiles auto-expands on an empty profile list.

## Conversion approach
- **Codemod** (TypeScript type-checker + Angular `parseTemplate`): field declarations become `signal<T>(init)`, reads become `x()`, writes become `x.set()` / `x.update()`. Applied to `.ts`, external and inline templates, and specs. It is CRLF-aware: Angular's lexer normalises `\r\n`, so template offsets are mapped back to raw offsets.
- **Narrowing:** about 70 template blocks rewritten to `@if (x(); as x)`; TS narrowing reads the signal into a local `const`.
- **Forms (backlog #27):**
  - Scalar signals: `[ngModel]="x()" (ngModelChange)="x.set($event)"`.
  - Form-object signals: `[(ngModel)]="form().field"` in templates, with programmatic resets through `.set()` / `.update()`.
  - Verified: 0 `(ngModelChange)="x = $event"` on signals.
- **Left as plain fields:** 122 helper-written form fields, such as values reset in `resetForm()`. Each async callback that writes them also writes a signal, so the view refreshes in the same pass. The residual check confirms this, and the dev guard reports a regression if that companion write is ever removed. Converting them would be churn with no behaviour change (plan R7).

## zone.js removal: decision and evidence
**Decision:** removed.

| Check | Result |
|---|---|
| Bootstrap | No `provideZoneChangeDetection` anywhere; `provideZonelessChangeDetection()` explicit. Angular 21 `bootstrapApplication` and TestBed are zoneless by default (Angular source: `core.mjs`, `testing.mjs`) |
| Third-party deps | 0 references to the `Zone` global in primeng, @primeng/themes, @primeuix/themes, chart.js, lucide-angular, xlsx, rxjs, primeflex, primeicons, tslib, @tailwindcss/postcss |
| App code | `NgZone.runOutsideAngular` / `zone.run` in home components work under zoneless's `NoopNgZone`; the code inside `zone.run` writes signals |
| Tests / polyfills | No `fakeAsync` / `waitForAsync`. The `test-setup.ts` zone FileReader patch was removed. The test builder has no polyfills of its own |
| Startup (dev server on :4300) | `window.Zone` undefined, only `main.js` loaded, home and demo dashboard render, async data shows without interaction |
| Production bundle | No `polyfills-*.js`; 0 zone.js references; `index.html` loads only `main-*.js` |
| Tests | 4 specs failed with NG0100 once zone.js was gone (settings, holdings-reconciliation, modal, notification-toast). They passed on `0d482ec` with zone.js installed. Fixed with `setInput()` / signals: zone.js had been masking plain-property test hosts |

## Development guard
- **Where:** `src/app/core/config/change-detection.providers.ts` → `provideAppChangeDetection(devMode = isDevMode())`, spread in `src/main.ts`.
- **Behaviour:** in development, every 1000 ms Angular re-checks every view (OnPush included). A binding that changed without notifying Angular is reported as `NG0100 ExpressionChangedAfterItHasBeenChecked` via the `ErrorHandler`, in the browser console with the component name.
- **Production:** not included. In the prod bundle, `isDevMode()` compiles to `return!1` and `provideCheckNoChangesConfig` compiles to an empty provider list.
- **How to use during verification:**
  1. Run `npm start` (dev server) and open DevTools → Console.
  2. Exercise the screen: expand panels, submit, wait for API calls, wait more than 1 s.
  3. Filter the console for `NG0100`. Any hit names the component; convert the field it shows to a signal.
- **Known third-party report:**
  - PrimeNG `DatePicker` raises one NG0100 (`null` → `''`) when a page with a date picker loads. Its template reads the input element's DOM value directly (`inputfieldViewChild.nativeElement.value`) to toggle its clear icon.
  - Both values are falsy, so nothing visible changes.
  - Not our state; ignore it (documented in the manual test cases).

## Files
- **Created:**
  - `src/app/core/config/change-detection.providers.ts` (+ `.spec.ts`)
  - `src/app/features/auth/utils/rate-limit-countdown.util.spec.ts`
- **Modified, platform:**
  - `src/main.ts`, `angular.json`, `package.json`, `package-lock.json`
  - `src/test-setup.ts`
  - `eslint-suppressions.json`: `--prune-suppressions` lowered stale counts for sign-in and sign-up (`prefer-inject`: the `ChangeDetectorRef` constructor parameter is gone), for `style-guide.component.ts` (`no-unused-vars`), and dropped `test-setup.ts` `no-explicit-any` (zone patch removed)
- **Modified, components:** the 29 component `.ts` files in the table, plus their templates and specs, the auth util, `temp-corporate-tabs`, and the notification-toast and modal specs. See `git status`; 91 paths in total.
- **Regression specs added to existing files:** `privacy-rights-panel`, `custody-transfers-panel`, `staged-corporate-actions-panel`, `xirr-calculator-panel`. Each checks that API data renders when an Observable emits after the first render, with no `detectChanges()`.

## Deviations from plan
| Deviation | Reason |
|---|---|
| New spec files (2) and spec additions | User-requested regression tests; overrides lifecycle rule 7 for this chore |
| `provideAppChangeDetection` helper instead of inline `main.ts` providers | Makes the dev/prod split testable |
| Extra conversions (table above) | Required so nothing freezes after the workarounds were removed |

## Backend–UI mismatches
None. No API contracts touched.

## Limitations and follow-ups
| # | Item |
|---|---|
| F1 | DONE — `tax-filing.component.ts` migrated after PR #70 merged |
| F2 | Out-of-scope `ChangeDetectorRef` users kept on purpose: `shared/ui/tabs`, tooltip directive, investments page, expansion-panel (Expand/Collapse-All registry) |
| F3 | The browser smoke test ran on demo data: the backend rejected the :4300 origin, so it fell back to sample data. Real-backend screens are covered by the manual test cases |
| F4 | The running dev server on :4200 was started before `angular.json` changed and still loads zone.js (NG0914 warning). Restart it before manual testing |

## How to run locally
- `npm install`: zone.js is gone from `package.json`, so re-sync `node_modules`.
- `npm start`: dev server, guard on.
- Checks: `npm run verify`, `npm run test:ci` (run from `C:\` with an uppercase drive letter), `npm run build`.

## Verification results
| Check | Result |
|---|---|
| `npm run verify` (lint, format:check, typecheck) | PASS |
| `npm run test:ci` | PASS: 120 files, 568 tests (after rebase onto PR #70). Coverage: statements 73.58 %, branches 65.42 %, functions 70.65 %, lines 74.23 % |
| `ng build` (production) | PASS |
| Guard absent from prod bundle | PASS (see above) |
| Dev guard catches the old pattern | PASS: `change-detection.providers.spec.ts` (NG0100 for a plain field; quiet for signals; no guard in production mode). Dev-server run reported only the known PrimeNG DatePicker item |
| Residual analyzer (async callbacks that write plain bound fields without any signal write) | 0 across the whole app, tax-filing included |

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created (Phase 4) |

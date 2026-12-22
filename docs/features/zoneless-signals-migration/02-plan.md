# 02 — Plan — Zoneless Change Detection — Signals Migration

## Target setup
| Item | Before | After |
|---|---|---|
| Change detection | Zoneless by Angular 21 default, implicit | Zoneless, explicit: `provideZonelessChangeDetection()` via `provideAppChangeDetection()` |
| `zone.js` | In `angular.json` polyfills + `package.json`; loaded but unused (NG0914 warning) | Removed from build, tests and dependencies (if audit passes, see below) |
| Async-updated, template-bound state | Plain fields; some repaired with `markForCheck()`/`detectChanges()` | `signal()` / `computed()`; no change-detection workarounds |
| Dev safety net | None | Dev-only exhaustive `checkNoChanges` every 1 s → NG0100 in the console |

## Conversion rules
| # | Rule |
|---|---|
| R1 | A field that the template reads **and** async code writes (`subscribe`, `then`, `setTimeout`, `finalize`, `async` methods) becomes `readonly x = signal<T>(init)`. Reads → `x()`, writes → `x.set(v)` / `x.update(fn)`. |
| R2 | Value derived from other signals → `computed()` only where the derivation already existed as a getter over migrated fields; no new derived state. |
| R3 | Form binding on a signal (backlog #27 bug): `[ngModel]="x()" (ngModelChange)="x.set($event)"`. Never `(ngModelChange)="x = $event"` on a signal. |
| R4 | Form **object** signals (e.g. `publishForm`, `aliasForm`): template `[(ngModel)]="form().field"` is allowed (the template event schedules a refresh). Async or programmatic writes use `form.update(f => ({ ...f, k: v }))` or `form.set({...})`. |
| R5 | Templates: narrowing on a signal uses `@if (x(); as x)`; TS narrowing reads the signal into a local `const` first. |
| R6 | Remove `markForCheck()` / `detectChanges()` / injected `ChangeDetectorRef` from migrated files once their writes go through signals. Keep them only where state is genuinely outside signals (e.g. `expansion-panel` Expand/Collapse-All registry). |
| R7 | Keep public API, inputs/outputs, validation, loading/error/empty states and backend contracts unchanged. No restyling. |
| R8 | Specs: update only what the conversion forces (`component.x()` reads, `.set()` writes, `fixture.componentRef.setInput()` for inputs). Add focused regression specs (user-approved exception to lifecycle rule 7). |

## zone.js removal criteria (all must hold)
1. Bootstrap installs no `provideZoneChangeDetection`.
2. No third-party runtime dependency references the `Zone` global.
3. Tests do not use `fakeAsync` / `waitForAsync` / zone patches; `test-setup.ts` patch removable.
4. App starts and async UI updates render without zone.js (tests + dev-server smoke).

## Exclusions
| Item | Reason | Follow-up |
|---|---|---|
| `features/tax-filing/pages/tax-filing/tax-filing.component.ts` | Initially excluded: open PR `feature/tax-filing-ux-admin-split` | DONE: migrated after PR #70 merged (v1.1) |

## Repo vs manual changes
- Repo: `src/main.ts`, new `src/app/core/config/change-detection.providers.ts`, `angular.json`, `package.json`, `package-lock.json`, `src/test-setup.ts`, `eslint-suppressions.json` (pruned), 29 component files + templates + specs.
- Manual (GitHub/Sonar/Docker): none.

## Changelog
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Created (Phase 2) |
| 1.1 | 2026-12-22 | Tax-filing exclusion lifted after PR #70 merged |

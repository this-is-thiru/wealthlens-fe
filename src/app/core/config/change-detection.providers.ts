import {
  EnvironmentProviders,
  Provider,
  isDevMode,
  provideCheckNoChangesConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

/** How often (ms) the development guard re-checks every view for unnotified changes. */
export const CHECK_NO_CHANGES_INTERVAL_MS = 1000;

/**
 * Change detection for the whole app.
 *
 * Zoneless (Angular 21 default, declared explicitly): views refresh on signal writes,
 * template events, `async` pipe emissions and `markForCheck()` — NOT on HTTP responses,
 * timers or Promises. State that async code updates must therefore be a signal.
 *
 * Development-only guard: every {@link CHECK_NO_CHANGES_INTERVAL_MS} ms Angular re-checks
 * all views (OnPush included) and reports NG0100 (ExpressionChangedAfterItHasBeenChecked)
 * through the ErrorHandler — i.e. in the browser console — for any binding whose value
 * changed without notifying Angular, such as a plain field written in a `subscribe`
 * callback. Production builds leave it out (`isDevMode()` is false and
 * `provideCheckNoChangesConfig` is itself a no-op when `ngDevMode` is off).
 *
 * @param devMode defaults to `isDevMode()`; overridable so tests can cover both modes.
 */
export function provideAppChangeDetection(
  devMode: boolean = isDevMode(),
): (Provider | EnvironmentProviders)[] {
  return [
    provideZonelessChangeDetection(),
    ...(devMode
      ? [
          provideCheckNoChangesConfig({
            exhaustive: true,
            interval: CHECK_NO_CHANGES_INTERVAL_MS,
          }),
        ]
      : []),
  ];
}

import { Component, ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHECK_NO_CHANGES_INTERVAL_MS,
  provideAppChangeDetection,
} from './change-detection.providers';

/** The pre-migration anti-pattern: a plain field written from async code. */
@Component({
  selector: 'app-plain-field-probe',
  template: '<p>{{ status }}</p>',
})
class PlainFieldProbeComponent {
  status = 'loading';
  load(): void {
    setTimeout(() => (this.status = 'loaded'));
  }
}

/** The migrated pattern: the same async write, through a signal. */
@Component({ selector: 'app-signal-probe', template: '<p>{{ status() }}</p>' })
class SignalProbeComponent {
  readonly status = signal('loading');
  load(): void {
    setTimeout(() => this.status.set('loaded'));
  }
}

const waitForGuard = () =>
  new Promise((resolve) =>
    setTimeout(resolve, CHECK_NO_CHANGES_INTERVAL_MS * 1.5),
  );

function setUp(devMode: boolean) {
  const handleError = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      ...provideAppChangeDetection(devMode),
      { provide: ErrorHandler, useValue: { handleError } },
    ],
  });
  return handleError;
}

describe('provideAppChangeDetection', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('leaves the guard out in production mode', () => {
    expect(provideAppChangeDetection(false)).toHaveLength(1);
    expect(provideAppChangeDetection(true)).toHaveLength(2);
  });

  it('renders an async signal write without any further interaction', async () => {
    setUp(true);
    const fixture = TestBed.createComponent(SignalProbeComponent);
    await fixture.whenStable();

    fixture.componentInstance.load();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'loaded',
    );
  });

  it(
    'dev guard reports NG0100 for a plain field written from async code',
    async () => {
      const handleError = setUp(true);
      const fixture = TestBed.createComponent(PlainFieldProbeComponent);
      await fixture.whenStable();

      fixture.componentInstance.load();
      await waitForGuard();

      // The bug this migration fixes: the value changed but the view never refreshed...
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'loading',
      );
      // ...and the guard flags it in development.
      expect(handleError).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining('NG0100') }),
      );
    },
    CHECK_NO_CHANGES_INTERVAL_MS * 5,
  );

  it(
    'dev guard stays quiet for the signal pattern',
    async () => {
      const handleError = setUp(true);
      const fixture = TestBed.createComponent(SignalProbeComponent);
      await fixture.whenStable();

      fixture.componentInstance.load();
      await waitForGuard();

      expect(handleError).not.toHaveBeenCalled();
    },
    CHECK_NO_CHANGES_INTERVAL_MS * 5,
  );

  it(
    'production mode has no guard, so a plain-field write is not reported',
    async () => {
      const handleError = setUp(false);
      const fixture = TestBed.createComponent(PlainFieldProbeComponent);
      await fixture.whenStable();

      fixture.componentInstance.load();
      await waitForGuard();

      expect(handleError).not.toHaveBeenCalled();
    },
    CHECK_NO_CHANGES_INTERVAL_MS * 5,
  );
});

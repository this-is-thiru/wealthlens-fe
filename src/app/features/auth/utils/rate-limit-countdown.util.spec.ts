import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RateLimitCountdown } from './rate-limit-countdown.util';

@Component({
  selector: 'app-countdown-host',
  template: '<p>{{ countdown.message() }}</p>',
})
class CountdownHostComponent {
  readonly countdown = new RateLimitCountdown();
}

describe('RateLimitCountdown', () => {
  afterEach(() => vi.useRealTimers());

  it('counts down once per second and clears the message at zero', () => {
    vi.useFakeTimers();
    const countdown = new RateLimitCountdown();

    countdown.start(2);
    expect(countdown.secondsRemaining()).toBe(2);
    expect(countdown.message()).toBe(
      'Too many attempts. Please try again in 2 seconds.',
    );

    vi.advanceTimersByTime(1000);
    expect(countdown.secondsRemaining()).toBe(1);
    expect(countdown.message()).toBe(
      'Too many attempts. Please try again in 1 second.',
    );

    vi.advanceTimersByTime(1000);
    expect(countdown.secondsRemaining()).toBe(0);
    expect(countdown.message()).toBeNull();

    vi.advanceTimersByTime(5000);
    expect(countdown.secondsRemaining()).toBe(0);
  });

  it('ignores non-positive durations and stops ticking after clear()', () => {
    vi.useFakeTimers();
    const countdown = new RateLimitCountdown();

    countdown.start(0);
    expect(countdown.secondsRemaining()).toBe(0);
    expect(countdown.message()).toBeNull();

    countdown.start(5);
    countdown.clear();
    vi.advanceTimersByTime(3000);
    expect(countdown.secondsRemaining()).toBe(0);
  });

  it('re-renders a template on every tick without any change-detection call', async () => {
    const fixture = TestBed.createComponent(CountdownHostComponent);
    await fixture.whenStable();

    fixture.componentInstance.countdown.start(2);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('2 seconds');

    await new Promise((resolve) => setTimeout(resolve, 1100));
    await fixture.whenStable();
    expect(el.textContent).toContain('1 second.');

    fixture.componentInstance.countdown.clear();
  });
});

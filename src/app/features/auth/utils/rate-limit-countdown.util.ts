import { signal } from '@angular/core';

/**
 * Manages a 1-second rate-limit countdown (`429 Too Many Requests`) for auth forms,
 * updating remaining seconds and user-facing message until `0` or disposal.
 * Both values are signals, so any template reading them re-renders on each tick
 * (zoneless change detection) without a change-detection callback.
 */
export class RateLimitCountdown {
  readonly secondsRemaining = signal(0);
  readonly message = signal<string | null>(null);

  private timer: ReturnType<typeof setInterval> | null = null;

  start(seconds: number): void {
    this.clear();
    if (seconds <= 0) return;

    this.secondsRemaining.set(seconds);
    this.message.set(this.formatMessage(seconds));

    this.timer = setInterval(() => {
      this.secondsRemaining.update((current) => current - 1);
      if (this.secondsRemaining() <= 0) {
        this.clear();
        this.message.set(null);
      } else {
        this.message.set(this.formatMessage(this.secondsRemaining()));
      }
    }, 1000);
  }

  clear(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.secondsRemaining.set(0);
  }

  private formatMessage(seconds: number): string {
    const unit = seconds === 1 ? 'second' : 'seconds';
    return `Too many attempts. Please try again in ${seconds} ${unit}.`;
  }
}

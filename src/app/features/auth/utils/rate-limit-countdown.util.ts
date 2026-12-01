/**
 * Manages a 1-second rate-limit countdown (`429 Too Many Requests`) for auth forms,
 * updating remaining seconds and user-facing message until `0` or disposal.
 */
export class RateLimitCountdown {
  secondsRemaining = 0;
  message: string | null = null;

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly onTick: () => void) {}

  start(seconds: number): void {
    this.clear();
    if (seconds <= 0) return;

    this.secondsRemaining = seconds;
    this.message = this.formatMessage(seconds);

    this.timer = setInterval(() => {
      this.secondsRemaining -= 1;
      if (this.secondsRemaining <= 0) {
        this.clear();
        this.message = null;
      } else {
        this.message = this.formatMessage(this.secondsRemaining);
      }
      this.onTick();
    }, 1000);
  }

  clear(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.secondsRemaining = 0;
  }

  private formatMessage(seconds: number): string {
    const unit = seconds === 1 ? 'second' : 'seconds';
    return `Too many attempts. Please try again in ${seconds} ${unit}.`;
  }
}

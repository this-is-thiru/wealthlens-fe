import { DestroyRef, NgZone } from '@angular/core';

export const clamp = (v: number): number => Math.min(1, Math.max(0, v));

export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Registers passive scroll/resize listeners outside Angular that coalesce work
 * into a single animation frame and cancel any pending frame on destroy.
 */
export function bindScrollFrame(
  zone: NgZone,
  destroyRef: DestroyRef,
  onFrame: (reducedMotion: boolean) => void,
): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ticking = false;
  let rafId: number | null = null;

  const frame = () => {
    ticking = false;
    rafId = null;
    onFrame(reduced);
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      rafId = requestAnimationFrame(frame);
    }
  };

  zone.runOutsideAngular(() => {
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
  });

  destroyRef.onDestroy(() => {
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  frame();
}

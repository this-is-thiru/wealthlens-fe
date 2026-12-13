/**
 * `R2` — the backend's `SKIPPED` perform-result reason still names the
 * retired legacy redrive endpoint (`POST .../temporary-transactions/redrive`).
 * Rewrites the rendered copy to point at the unified Pending Trades Release
 * action instead, without mutating the original backend text.
 */
export function rewriteSkippedReason(
  reason: string | null | undefined,
): string {
  const text = reason ?? '';
  if (!text) return text;
  if (/temporary-transactions\/redrive/i.test(text) || /redrive/i.test(text)) {
    return 'A trade is waiting — resolve it, then press Release on the Pending Trades tab to pick this back up.';
  }
  return text;
}

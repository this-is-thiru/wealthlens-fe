import { describe, expect, it } from 'vitest';
import { rewriteSkippedReason } from './rewrite-skipped-reason.util';

describe('rewriteSkippedReason', () => {
  it('rewrites a reason naming the legacy redrive path', () => {
    const legacy =
      'Transactions are waiting; redrive them at POST /api/v1/me/portfolio/temporary-transactions/redrive.';
    expect(rewriteSkippedReason(legacy)).toBe(
      'A trade is waiting — resolve it, then press Release on the Pending Trades tab to pick this back up.',
    );
  });

  it('passes through a reason that does not mention redrive', () => {
    const other = 'already applied for this quarter';
    expect(rewriteSkippedReason(other)).toBe(other);
  });

  it('passes through null/undefined/empty unchanged', () => {
    expect(rewriteSkippedReason(null)).toBe('');
    expect(rewriteSkippedReason(undefined)).toBe('');
    expect(rewriteSkippedReason('')).toBe('');
  });
});

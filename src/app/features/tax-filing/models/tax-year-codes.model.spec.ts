import { describe, expect, it } from 'vitest';
import { taxYearCodes } from './tax-year-codes.model';
import { formatRupees } from './tax-filing.model';

describe('taxYearCodes', () => {
  it('offers only what each year accepts, and nothing for a year not set up', () => {
    const kinds = (year: number) =>
      JSON.stringify(taxYearCodes(year)).match(/S\d+_\d+/g) ?? [];
    expect(new Set(kinds(2025))).toEqual(
      new Set(['S139_1', 'S139_4', 'S139_5']),
    );
    expect(new Set(kinds(2026))).toEqual(new Set(['S263_1']));
    expect(kinds(2031)).toEqual([]);
  });

  it('shows a dash, never ₹0, for a missing amount', () => {
    expect(formatRupees(null)).toBe('—');
    expect(formatRupees({ amountInRupees: 0 })).toContain('0');
  });
});

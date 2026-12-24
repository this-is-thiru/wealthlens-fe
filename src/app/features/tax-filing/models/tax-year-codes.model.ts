import { SelectOption } from '@shared/ui/select/select.component';

/**
 * Regime and return-kind codes the backend accepts, per tax year.
 * No endpoint lists them, so a new tax year needs an entry here.
 */
export interface TaxYearCodes {
  regimes: SelectOption<string>[];
  returnKinds: SelectOption<string>[];
  /** Said beside the return kinds when some are not available for the year. */
  returnKindNote?: string;
}

export const REGIME_LABELS: Record<string, string> = {
  NEW_TAX_REGIME: 'New tax regime',
  FIRST_SCHEDULE_RATES: 'Old regime rates (First Schedule)',
};

export const RETURN_KIND_LABELS: Record<string, string> = {
  S139_1: 'Original return',
  S139_4: 'Late return',
  S139_5: 'Revised return',
  S263_1: 'Original return',
};

const REGIMES: SelectOption<string>[] = [
  'NEW_TAX_REGIME',
  'FIRST_SCHEDULE_RATES',
].map((value) => ({ value, label: REGIME_LABELS[value] }));

const kinds = (...codes: string[]): SelectOption<string>[] =>
  codes.map((value) => ({ value, label: RETURN_KIND_LABELS[value] }));

/** Keyed by the calendar year the tax year starts in. */
const CODES_BY_TAX_YEAR: Record<number, TaxYearCodes> = {
  2025: { regimes: REGIMES, returnKinds: kinds('S139_1', 'S139_4', 'S139_5') },
  2026: {
    regimes: REGIMES,
    // The year's ITR forms refuse late (S263_4) and revised (S263_5) returns.
    returnKinds: kinds('S263_1'),
    returnKindNote:
      'Late and revised returns are not available yet for this tax year.',
  },
};

const NO_CODES: TaxYearCodes = {
  regimes: [],
  returnKinds: [],
  returnKindNote: 'Return kinds for this tax year are not set up yet.',
};

export function taxYearCodes(taxYearStart: number): TaxYearCodes {
  return CODES_BY_TAX_YEAR[taxYearStart] ?? NO_CODES;
}

/** `SET_OFF_ORDER` → `Set off order`; for codes that have no label of their own. */
export function humanizeCode(code: string | null | undefined): string {
  if (!code) return '—';
  const words = code.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function regimeLabel(code: string | null | undefined): string {
  if (!code) return '—';
  return REGIME_LABELS[code] ?? humanizeCode(code);
}

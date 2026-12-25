import {
  ChargeCatalogueEntry,
  ChargeCategory,
  ChargeLine,
  UserCharge,
} from '../models/broker-charges.model';

export interface ChargeCategorySummary {
  turnover: number | null;
  statutoryCharges: number | null;
  otherCharges: number | null;
  classified: boolean;
}

export interface LedgerCategorySummary {
  statutory: number | null;
  other: number | null;
  classified: boolean;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildCategoryMap(
  catalogue: readonly ChargeCatalogueEntry[],
): Map<string, ChargeCategory> {
  const map = new Map<string, ChargeCategory>();
  for (const entry of catalogue) {
    if (entry?.code && entry?.category) {
      map.set(entry.code, entry.category);
    }
  }
  return map;
}

/**
 * Classifies charge lines strictly by verified backend `ChargeCategory`:
 * - `STATUTORY` (government statutory levies such as STT and Stamp Duty)
 * - Other categories (`BROKERAGE`, `EXCHANGE`, `REGULATORY`, `DEPOSITORY`, `TAX`, `SUBSCRIPTION`, `FUND`)
 *
 * Does NOT infer or imply Income Tax capital-gains deductibility.
 */
export function summarizeChargeBreakdown(
  lines:
    | readonly (Pick<ChargeLine, 'code' | 'amount'> & {
        category?: ChargeCategory;
      })[]
    | null
    | undefined,
  catalogue: readonly ChargeCatalogueEntry[],
  turnoverInput?: { quantity: number; price: number },
): ChargeCategorySummary {
  const turnover =
    turnoverInput &&
    Number.isFinite(turnoverInput.quantity) &&
    Number.isFinite(turnoverInput.price) &&
    turnoverInput.quantity >= 0 &&
    turnoverInput.price >= 0
      ? roundCurrency(turnoverInput.quantity * turnoverInput.price)
      : null;

  if (!lines || lines.length === 0) {
    return {
      turnover,
      statutoryCharges: 0,
      otherCharges: 0,
      classified: true,
    };
  }

  const lookup = buildCategoryMap(catalogue);
  let statutory = 0;
  let other = 0;

  for (const line of lines) {
    const category = line.category ?? lookup.get(line.code);
    if (!category) {
      return {
        turnover,
        statutoryCharges: null,
        otherCharges: null,
        classified: false,
      };
    }
    if (category === 'STATUTORY') {
      statutory += line.amount || 0;
    } else {
      other += line.amount || 0;
    }
  }

  return {
    turnover,
    statutoryCharges: roundCurrency(statutory),
    otherCharges: roundCurrency(other),
    classified: true,
  };
}

/**
 * Aggregates `STATUTORY` vs other charges across a user's charge ledger using
 * line categories directly, falling back to `ChargeCatalogueEntry.category` for `amountByCode`.
 */
export function summarizeLedgerByCategory(
  charges: readonly UserCharge[],
  catalogue: readonly ChargeCatalogueEntry[],
): LedgerCategorySummary {
  if (!charges || charges.length === 0) {
    return { statutory: 0, other: 0, classified: true };
  }

  const lookup = buildCategoryMap(catalogue);
  let statutory = 0;
  let other = 0;

  for (const item of charges) {
    if (item.lines && item.lines.length > 0) {
      for (const line of item.lines) {
        const category = line.category ?? lookup.get(line.code);
        if (!category) {
          return { statutory: null, other: null, classified: false };
        }
        if (category === 'STATUTORY') {
          statutory += line.amount || 0;
        } else {
          other += line.amount || 0;
        }
      }
      continue;
    }

    const entries = Object.entries(item.amountByCode || {});
    for (const [code, amount] of entries) {
      const category = lookup.get(code);
      if (!category) {
        return { statutory: null, other: null, classified: false };
      }
      if (category === 'STATUTORY') {
        statutory += amount || 0;
      } else {
        other += amount || 0;
      }
    }
  }

  return {
    statutory: roundCurrency(statutory),
    other: roundCurrency(other),
    classified: true,
  };
}

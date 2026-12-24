export const REGIMES = [
  { label: 'New regime', value: 'NEW_TAX_REGIME' },
  { label: 'Old regime', value: 'FIRST_SCHEDULE_RATES' },
];

export interface Payment {
  paidOn: string;
  amount: { amountInRupees: number };
}
export interface DerivativeResult {
  broker: string;
  resultBeforeCharges: { amountInRupees: number };
  chargesByCode: Record<string, { amountInRupees: number }>;
}
export interface ReturnInputs {
  onboarding?: { answered?: string[] };
  filing?: FilingInputs;
  entered?: { derivativeResults?: DerivativeResult[] };
  brought?: {
    regimeOptionsExercised?: Record<
      string,
      {
        chosenFor: { startYear: number };
        withdrawnFor?: { startYear: number } | null;
      }
    >;
  };
}
export interface FilingInputs {
  advanceTaxPaid?: Payment[];
  selfAssessmentPaid?: Payment[];

  dueDate?: string | null;
  furnishedOn?: string | null;
  taxAtSource?: { amountInRupees: number } | null;
  revisedReturn?: {
    furnishedOn: string;
    firstReturnRegime: { value: string };
  } | null;
  declarations?: Record<
    string,
    | { '@type': 'YesNo'; yes: boolean }
    | { '@type': 'Amount'; amount: { amountInRupees: number } }
  >;
}

export function returnOptions(year: number) {
  const prefix = year >= 2026 ? 'S263' : 'S139';
  return [
    { label: 'Original', value: prefix + '_1' },
    { label: 'Belated', value: prefix + '_4' },
    { label: 'Revised', value: prefix + '_5' },
  ];
}

export function returnKind(
  year: number,
  filing?: FilingInputs,
  today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(
    new Date(),
  ),
) {
  const options = returnOptions(year);
  if (filing?.revisedReturn) return options[2].value;
  return filing?.dueDate && (filing.furnishedOn || today) > filing.dueDate
    ? options[1].value
    : options[0].value;
}

export type DraftPatch =
  | { op: 'add' | 'replace'; path: string; value: unknown }
  | { op: 'remove'; path: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Keep edits to independent fields separate so the server can merge concurrent changes.
// Replace changed arrays as a unit because their indices may have shifted.
export function diffInputs(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  parent = '',
): DraftPatch[] {
  const changes: DraftPatch[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const path = parent + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
    const prev = before[key],
      next = after[key];
    if (!Object.hasOwn(after, key)) changes.push({ op: 'remove', path });
    else if (!Object.hasOwn(before, key))
      changes.push({ op: 'add', path, value: next });
    else if (isObject(prev) && isObject(next))
      changes.push(...diffInputs(prev, next, path));
    else if (JSON.stringify(prev) !== JSON.stringify(next))
      changes.push({ op: 'replace', path, value: next });
  }
  return changes;
}

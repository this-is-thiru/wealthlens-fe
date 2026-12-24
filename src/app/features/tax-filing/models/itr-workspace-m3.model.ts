import { TaxMoney } from './tax-filing.model';
import { DraftComputationView, RegimeStanding } from './itr-workspace.model';

/** Matches valid non-negative rupee amounts accepted by backend `Money.of(cashFloor)`. */
export const RUPEE_AMOUNT_STRING_PATTERN = /^\d+(\.\d{1,2})?$/;

export function isValidRupeeAmountString(
  raw: string | null | undefined,
): boolean {
  if (!raw) {
    return false;
  }
  return RUPEE_AMOUNT_STRING_PATTERN.test(raw.trim());
}

export interface DeclarationQuestion {
  code?: string;
  question?: string;
  answerKind?: 'YES_NO' | 'AMOUNT';
  source?: string;
  label?: string;
  description?: string;
  [key: string]: unknown;
}

export interface DraftFirstFigureRequest {
  label: string;
  grossPay: TaxMoney;
  dueDate?: string | null;
}

export interface DraftFirstFigure {
  draftId: string;
  revision: number;
  figures: DraftComputationView[];
}

export interface ElectionResolved {
  election?: string;
  chosen?: string;
  mode?: string;
  priced?: { choice: string; bill: TaxMoney }[];
  regime?: string;
  totalTax?: TaxMoney | number | null;
  taxPayable?: TaxMoney | number | null;
  note?: string | null;
  [key: string]: unknown;
}

export interface DraftElectionComparison {
  elections: ElectionResolved[];
  standings?: RegimeStanding[];
  coarse: boolean;
  says?: string | null;
}

export interface DraftOptimisationRequest {
  movable: string[];
  movableFunds?: string[];
  contributions?: string[];
  residual: string;
  cashFloor: string;
  verificationBreadth?: number;
  providentFund?: Record<string, unknown>;
}

export interface HrSupportItem {
  name: string;
  likelihood: string;
}

export interface DraftOptimisation {
  optimisation: {
    before?: { regime: string; netPayable: TaxMoney };
    after?: { regime: string; netPayable: TaxMoney };
    residualAfter?: TaxMoney;
    changes?: Record<
      string,
      {
        component?: string;
        fund?: string;
        name?: string;
        current: TaxMoney;
        suggested: TaxMoney;
      }[]
    >;
    search?: { discrepancy?: string; pipelineRuns: number };
    [key: string]: unknown;
  };
  hrSupport: HrSupportItem[];
}

export interface DraftForecast {
  settlement?: string;
  net?: TaxMoney;
  payableBy?: string;
  notIncluded?: string[];
  regime?: string;
  asOf?: string;
  liability: TaxMoney | number;
  byEmployer?: TaxMoney | number | null;
  byEmployerBasis?: string | null;
  [key: string]: unknown;
}

export interface EmployerEstimate {
  employmentId: string;
  asOf: string;
  regime: string;
  salaryAsKnown: TaxMoney | number;
  taxForYear: TaxMoney | number;
  [key: string]: unknown;
}

export interface TdsProjectionRun {
  month: string;
  on: string;
  source: string;
  deductibleForYear: TaxMoney | number;
  deductedBefore: TaxMoney | number;
  [key: string]: unknown;
}

export interface TdsProjection {
  employmentId: string;
  regime: string;
  runs: TdsProjectionRun[];
  deducted: TaxMoney | number;
  projected: TaxMoney | number;
  [key: string]: unknown;
}

export interface DraftReconciliation {
  draftId: string;
  revision: number;
  regime: string;
  assembly: Record<string, unknown>;
  unconfirmedDocumentIds?: string[];
  report: ReconciliationResult;
}
export interface ReconciliationResult {
  verdict?: string;
  lines?: {
    printed: string;
    documentValue: TaxMoney;
    computedValue: TaxMoney;
    difference: TaxMoney;
  }[];
  explanations?: string[];
  [key: string]: unknown;
}

export interface DepartmentStatement {
  documentId: string;
  uploadedOn: string;
  uploadedBeforeYearEnded: boolean;
  note?: string | null;
}

export interface DepartmentFigureItem {
  part: string;
  category?: string | null;
  informationCode?: string | null;
  informationDescription?: string;
  informationSource?: string;
  amount?: TaxMoney;
  inactiveRows?: number;
  [key: string]: unknown;
}

export interface DepartmentFigures {
  draftId: string;
  revision: number;
  taxYear: string;
  statement?: DepartmentStatement | null;
  items: DepartmentFigureItem[];
  credits?: ReconciliationResult;
  [key: string]: unknown;
}

export interface DraftCalendarEntry {
  on: string;
  kind: string;
  rule: string;
  amountToPay?: TaxMoney | number | null;
  paidByThen?: TaxMoney | number | null;
  note?: string;
  costOfMissing?: TaxMoney;
  furnishedOn?: string;
  [key: string]: unknown;
}

export interface DraftCalendar {
  asOf: string;
  measuredAsOf: string;
  regime: string;
  revision: number;
  entries: DraftCalendarEntry[];
  notIncluded?: string[];
}

export interface DraftOnboardingStep {
  step: string;
  answered: boolean;
  [key: string]: unknown;
}

export interface DraftOnboarding {
  asOf: string;
  regime: string;
  revision: number;
  steps: DraftOnboardingStep[];
  next?: string | null;
}

export interface DraftClaimEntry {
  playbook?: {
    rule?: string;
    plainName?: string;
    [key: string]: unknown;
  };
  allowed?: TaxMoney | number | null;
  [key: string]: unknown;
}

export interface DraftClaims {
  asOf: string;
  regime: string;
  revision: number;
  claimed: DraftClaimEntry[];
  notClaimed: DraftClaimEntry[];
  notIncluded?: string[];
}

export interface DraftClaimIntegrityRow {
  rule: string;
  allowed: TaxMoney | number;
  evidenced: TaxMoney | number;
  gap: TaxMoney | number;
  limitedBy?: string | null;
}

export interface DraftClaimIntegrity {
  asOf: string;
  regime: string;
  revision: number;
  rows: DraftClaimIntegrityRow[];
  notIncluded: string[];
}

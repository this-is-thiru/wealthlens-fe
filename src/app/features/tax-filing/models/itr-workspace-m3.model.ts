import { TaxMoney } from './tax-filing.model';
import {
  DraftComputationView,
  OwedAmount,
  RegimeStanding,
} from './itr-workspace.model';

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

export interface ElectionPriced {
  choice: string;
  bill: TaxMoney;
}

export interface ElectionResolved {
  election: 'REGIME' | 'HOUSES' | 'SET_OFF_ORDER' | string;
  chosen: string;
  mode: string;
  priced: ElectionPriced[];
}

export interface DraftElectionComparison {
  elections: ElectionResolved[];
  standings: RegimeStanding[];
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
  optimisation: Record<string, unknown>;
  hrSupport: HrSupportItem[];
}

export type ForecastSettlement = 'PAYABLE_NOW' | 'REFUND_AFTER_FILING' | 'NIL';

export interface ForecastEmployerPart {
  employmentId: string;
  amount: TaxMoney;
}

export interface ForecastDriver {
  rule: string;
  kind: string;
  onReturn: TaxMoney;
  inEmployersView: TaxMoney;
}

export interface ForecastEmployerDrivers {
  employmentId: string;
  employerRegime: string;
  returnRegime: string;
  rules: ForecastDriver[];
}

export interface DraftForecast {
  liability: TaxMoney;
  byEmployer?: TaxMoney | null;
  byEmployerBasis?: 'STATED' | 'PROJECTED' | null;
  byEmployment: ForecastEmployerPart[];
  otherCredits: TaxMoney;
  rounding: TaxMoney;
  net: TaxMoney;
  settlement: ForecastSettlement;
  /** `yyyy-MM-dd` */
  payableBy?: string | null;
  interestOnRefund: OwedAmount[];
  regime: string;
  asOf: string;
  revision: number;
  notIncluded: string[];
  drivers: ForecastEmployerDrivers[];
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
  report: Record<string, unknown>;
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
  [key: string]: unknown;
}

export interface DepartmentFigures {
  draftId: string;
  revision: number;
  taxYear: string;
  statement?: DepartmentStatement | null;
  items: DepartmentFigureItem[];
  [key: string]: unknown;
}

export type DraftCalendarKind =
  | 'ADVANCE_TAX_INSTALMENT'
  | 'DEFERMENT_RELIEF_PAID_BY'
  | 'RETURN_DUE'
  | 'DEDUCTION_PAID_BY'
  | 'REGIME_ELECTION';

export interface DraftCalendarEntry {
  on: string;
  kind: DraftCalendarKind;
  rule: string;
  amountToPay?: TaxMoney | null;
  paidByThen?: TaxMoney | null;
  /** `yyyy-MM-dd` */
  furnishedOn?: string | null;
  costOfMissing: TaxMoney;
  note?: string | null;
}

export interface DraftCalendar {
  asOf: string;
  measuredAsOf: string;
  regime: string;
  revision: number;
  entries: DraftCalendarEntry[];
  notIncluded: string[];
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
  notIncluded: string[];
}

export interface DraftClaimIntegrityRow {
  rule: string;
  allowed: TaxMoney | number;
  evidenced: TaxMoney | number;
  gap: TaxMoney | number;
  limitedBy?: string | null;
  says: string[];
}

export interface DraftClaimIntegrity {
  asOf: string;
  regime: string;
  revision: number;
  rows: DraftClaimIntegrityRow[];
  notIncluded: string[];
}

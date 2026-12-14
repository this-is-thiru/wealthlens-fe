export type CalculationType =
  | 'EMI'
  | 'TOTAL_AMOUNT'
  | 'PRINCIPAL_AMOUNT'
  | 'RATE_OF_INTEREST'
  | 'TIME_PERIOD'
  | 'NONE';

export type StepUpFrequency =
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'YEARLY';

export interface FinanceRequest {
  calculationType: CalculationType;
  principalAmount: number;
  rateOfInterest: number;
  timePeriod: number;
  finalAmount: number;
  emiAmount: number;
}

export interface FinanceResponse {
  principalAmount: number;
  rateOfInterest: number;
  timePeriod: number;
  finalAmount: number;
  emiAmount: number;
}

export interface StepUpSIPRequest {
  initialAmount: number;
  /** Decimal fraction per step (e.g. 0.1 = 10%). */
  stepUpRate: number;
  stepUpFrequency: StepUpFrequency;
  months: number;
  targetAmount: number;
}

export interface InterestRateResponse {
  /** Monthly interest rate already expressed as a percentage (e.g. 1.04 = 1.04%). */
  monthlyRate: number;
  /** Annual interest rate already expressed as a percentage (e.g. 12.48 = 12.48%). */
  annualRate: number;
}

// --- Monthly chit fund calculator (`POST /api/v1/public/finances/chits/monthly`) ---

/** Overrides the planned amount of one instalment (1-based). Zero is allowed. */
export interface ChitMonthlyOverride {
  instalmentNumber: number;
  amount: number;
}

/** Net cash payout: exactly one of `monthNumber` or `date` must be sent. */
export interface ChitPayout {
  amount: number;
  monthNumber?: number;
  /** ISO `YYYY-MM-DD`. */
  date?: string;
}

export interface ChitDeferred {
  amount: number;
  /** ISO `YYYY-MM-DD`; must be after the payout date. */
  date: string;
}

/** A non-cash amount that satisfies one instalment's subscription. */
export interface ChitOffset {
  month: number;
  amount: number;
}

/** The subscriber's share of the discount, credited against one instalment. */
export interface ChitCredit {
  month: number;
  amount: number;
}

export interface ChitDifference {
  auctionDiscount?: number;
  deferred?: ChitDeferred;
  offsets?: ChitOffset[];
  subscriberCredit?: ChitCredit;
}

export interface ChitMirrAssumptions {
  /** Annual funding rate as a decimal fraction (0.08 = 8%); must be above -1. */
  fundingRate: number;
  /** Annual reinvestment rate as a decimal fraction (0.12 = 12%); must be above -1. */
  reinvestmentRate: number;
}

export interface ChitMonthlyRequest {
  grossAmount: number;
  /** Send either `instalmentCount` or `durationYears` + `durationMonths`. */
  instalmentCount?: number;
  durationYears?: number;
  durationMonths?: number;
  /** ISO `YYYY-MM-DD`. */
  firstInstalmentDate: string;
  defaultMonthlyAmount: number;
  overrides?: ChitMonthlyOverride[];
  payout: ChitPayout;
  difference?: ChitDifference;
  /** Decimal fraction (0.08 = 8%); must be above -1. */
  benchmark?: number;
  /** ISO `YYYY-MM-DD`; defaults to the first instalment date on the server. */
  valuationDate?: string;
  /** Optional funding & reinvestment rates for dated MIRR. */
  mirrAssumptions?: ChitMirrAssumptions;
}

export interface ChitScheduleRow {
  instalmentNumber: number;
  dueDate: string;
  plannedAmount: number;
  credit: number;
  offset: number;
  cashOutflow: number;
  payout: number;
}

export interface ChitReceipt {
  date: string;
  amount: number;
}

export interface ChitTotals {
  totalCashPaid: number;
  totalCashReceived: number;
  nominalNet: number;
  remainingAfterPayout: number;
}

export interface ChitPrizeGap {
  grossBasis: number;
  primaryReceipt: number;
  auctionDiscount: number;
  deferred: number;
  offset: number;
  unexplained: number;
}

export type ChitXnpvStatus =
  | 'AVAILABLE'
  | 'NOT_REQUESTED'
  | 'OUTSIDE_NUMERICAL_RANGE';

/** The backend sends a free string; these are the six documented values. */
export type ChitXirrStatus =
  | 'UNIQUE_RATE'
  | 'MIXED_SIGN_CHANGES'
  | 'NO_FINITE_RATE'
  | 'INSUFFICIENT_DATA'
  | 'INCOMPLETE_SETTLEMENT'
  | 'RATE_NOT_VERIFIED';

export type ChitXirrInterpretation = 'INVESTMENT_RETURN' | 'FINANCING_COST';

export interface ChitXirr {
  status: ChitXirrStatus | string;
  /** Decimal fraction (0.2861 = 28.61%); present only for `UNIQUE_RATE`. */
  annualRate?: number | null;
  reason?: string | null;
  /** Role of the verified rate from the subscriber's perspective; present only for `UNIQUE_RATE`. */
  interpretation?: ChitXirrInterpretation | null;
}

export type ChitMirrStatus =
  | 'AVAILABLE'
  | 'INSUFFICIENT_DATA'
  | 'INCOMPLETE_SETTLEMENT'
  | 'OUTSIDE_NUMERICAL_RANGE';

export interface ChitMirrResult {
  status: ChitMirrStatus;
  fundingRate: number;
  reinvestmentRate: number;
  /** Decimal fraction; present only when `status` is `AVAILABLE`. */
  annualRate?: number | null;
  /** ISO `YYYY-MM-DD`; present only when `status` is `AVAILABLE`. */
  startDate?: string | null;
  /** ISO `YYYY-MM-DD`; present only when `status` is `AVAILABLE`. */
  endDate?: string | null;
}

export interface ChitMonthlyResponse {
  payoutDate: string;
  schedule: ChitScheduleRow[];
  receipts: ChitReceipt[];
  totals: ChitTotals;
  prizeGap: ChitPrizeGap;
  valuationDate: string;
  /** Absent or null unless `xnpvStatus` is `AVAILABLE`. */
  xnpv?: number | null;
  xnpvStatus: ChitXnpvStatus;
  xirr: ChitXirr;
  warnings: string[];
  conditional: boolean;
  /** Absent when `mirrAssumptions` was not sent. */
  mirr?: ChitMirrResult | null;
}

/** Converts a user-facing percentage (e.g. 10) into the backend decimal fraction (0.1). */
export function percentToFraction(percent: number): number {
  if (!Number.isFinite(percent) || percent < 0) {
    return 0;
  }
  return Number((percent / 100).toFixed(6));
}

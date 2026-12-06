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

/** Converts a user-facing percentage (e.g. 10) into the backend decimal fraction (0.1). */
export function percentToFraction(percent: number): number {
  if (!Number.isFinite(percent) || percent < 0) {
    return 0;
  }
  return Number((percent / 100).toFixed(6));
}

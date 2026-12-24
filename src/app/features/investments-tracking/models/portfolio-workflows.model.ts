export type BrokerName = 'UPSTOX' | 'FYERS' | 'ZERODHA';

export type PropertyAcquisitionMode =
  | 'PURCHASE'
  | 'GIFT'
  | 'WILL'
  | 'INHERITANCE'
  | 'PARTITION'
  | 'LIQUIDATION'
  | 'DISSOLUTION';

export const PROPERTY_ACQUISITION_MODES: readonly PropertyAcquisitionMode[] = [
  'PURCHASE',
  'GIFT',
  'WILL',
  'INHERITANCE',
  'PARTITION',
  'LIQUIDATION',
  'DISSOLUTION',
];

export const PROPERTY_ACQUISITION_MODE_LABELS: Record<
  PropertyAcquisitionMode,
  string
> = {
  PURCHASE: 'Purchase',
  GIFT: 'Gift',
  WILL: 'Will',
  INHERITANCE: 'Inheritance',
  PARTITION: 'HUF Partition',
  LIQUIDATION: 'Company Liquidation',
  DISSOLUTION: 'Firm / AOP Dissolution',
};

export type PropertyKind = 'RESIDENTIAL_HOUSE' | 'OTHER_LAND_OR_BUILDING';

export const PROPERTY_KIND_LABELS: Record<PropertyKind, string> = {
  RESIDENTIAL_HOUSE: 'Residential House',
  OTHER_LAND_OR_BUILDING: 'Other Land or Building',
};

export type PropertyExpense =
  | 'STAMP_DUTY'
  | 'REGISTRATION'
  | 'BROKERAGE'
  | 'LEGAL_FEE';

export const PROPERTY_EXPENSES: readonly PropertyExpense[] = [
  'STAMP_DUTY',
  'REGISTRATION',
  'BROKERAGE',
  'LEGAL_FEE',
];

export const PROPERTY_EXPENSE_LABELS: Record<PropertyExpense, string> = {
  STAMP_DUTY: 'Stamp Duty',
  REGISTRATION: 'Registration',
  BROKERAGE: 'Brokerage',
  LEGAL_FEE: 'Legal Fee',
};

export type PropertyPaymentMode =
  | 'ACCOUNT_PAYEE_CHEQUE'
  | 'ACCOUNT_PAYEE_BANK_DRAFT'
  | 'ELECTRONIC_CLEARING_SYSTEM'
  | 'CREDIT_CARD'
  | 'DEBIT_CARD'
  | 'NET_BANKING'
  | 'IMPS'
  | 'UPI'
  | 'RTGS'
  | 'NEFT'
  | 'BHIM_AADHAAR_PAY'
  | 'CENTRAL_BANK_DIGITAL_CURRENCY'
  | 'CASH'
  | 'OTHER';

export const PROPERTY_PAYMENT_MODES: readonly PropertyPaymentMode[] = [
  'ACCOUNT_PAYEE_CHEQUE',
  'ACCOUNT_PAYEE_BANK_DRAFT',
  'ELECTRONIC_CLEARING_SYSTEM',
  'NET_BANKING',
  'UPI',
  'IMPS',
  'NEFT',
  'RTGS',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'BHIM_AADHAAR_PAY',
  'CENTRAL_BANK_DIGITAL_CURRENCY',
  'CASH',
  'OTHER',
];

export const PROPERTY_PAYMENT_MODE_LABELS: Record<PropertyPaymentMode, string> =
  {
    ACCOUNT_PAYEE_CHEQUE: 'Account Payee Cheque',
    ACCOUNT_PAYEE_BANK_DRAFT: 'Account Payee Bank Draft',
    ELECTRONIC_CLEARING_SYSTEM: 'Electronic Clearing System (ECS)',
    CREDIT_CARD: 'Credit Card',
    DEBIT_CARD: 'Debit Card',
    NET_BANKING: 'Net Banking',
    IMPS: 'IMPS',
    UPI: 'UPI',
    RTGS: 'RTGS',
    NEFT: 'NEFT',
    BHIM_AADHAAR_PAY: 'BHIM Aadhaar Pay',
    CENTRAL_BANK_DIGITAL_CURRENCY: 'CBDC (Digital Rupee)',
    CASH: 'Cash',
    OTHER: 'Other',
  };

export interface BrokerImportStartRequest {
  brokerName: BrokerName;
  accountHolderId?: string | null;
  startsOn: string;
}

export interface PropertyImprovement {
  improvedOn: string;
  costRupees: number;
}

export interface PropertyPayment {
  paidOn: string;
  rupees: number;
  mode: PropertyPaymentMode;
}

export interface PropertyAgreement {
  agreedOn: string;
  stampDutyValueRupees: number;
  payments: PropertyPayment[];
}

export interface PropertyValuation {
  valuedOn: string;
  fairMarketValueRupees: number;
  stampDutyValueRupees?: number | null;
}

export interface PropertyPreviousOwner {
  acquiredOn: string;
  costRupees?: number | null;
  fairMarketValueRupees?: number | null;
  acquisitionExpenses: Record<string, number>;
  improvements: PropertyImprovement[];
}

export interface PropertySaleRequest {
  propertyName: string;
  acquiredOn: string;
  acquisitionMode?: PropertyAcquisitionMode | null;
  costRupees: number;
  acquisitionExpenses: Record<string, number>;
  transferredOn: string;
  considerationRupees: number;
  transferExpenses: Record<string, number>;
  stampDutyValueRupees: number;
  agreement?: PropertyAgreement | null;
  improvements: PropertyImprovement[];
  valuation?: PropertyValuation | null;
  previousOwner?: PropertyPreviousOwner | null;
  taxedOnReceiptRupees?: number | null;
  propertyKind?: PropertyKind | null;
  accountHolderId?: string | null;
}

export interface PropertySaleResponse {
  id: string;
  propertyName: string;
  acquiredOn: string;
  acquisitionMode: PropertyAcquisitionMode | null;
  costRupees: number;
  acquisitionExpenses: Record<string, number>;
  transferredOn: string;
  considerationRupees: number;
  transferExpenses: Record<string, number>;
  stampDutyValueRupees: number | null;
  agreement: PropertyAgreement | null;
  improvements: PropertyImprovement[];
  valuation: PropertyValuation | null;
  previousOwner: PropertyPreviousOwner | null;
  taxedOnReceiptRupees: number | null;
  propertyKind: PropertyKind | null;
}

export interface PagedPropertySales {
  content: PropertySaleResponse[];
  page?: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
  totalElements?: number;
  totalPages?: number;
  number?: number;
  size?: number;
}

export function requiresPreviousOwner(
  mode: PropertyAcquisitionMode | null | undefined,
): boolean {
  return (
    mode === 'GIFT' ||
    mode === 'WILL' ||
    mode === 'INHERITANCE' ||
    mode === 'PARTITION' ||
    mode === 'LIQUIDATION' ||
    mode === 'DISSOLUTION'
  );
}

export function formatAcquisitionMode(
  mode: PropertyAcquisitionMode | null | undefined,
): string {
  const key = mode ?? 'PURCHASE';
  return PROPERTY_ACQUISITION_MODE_LABELS[key] ?? key;
}

export function formatPropertyKind(
  kind: PropertyKind | null | undefined,
): string {
  if (!kind) return 'Unspecified';
  return PROPERTY_KIND_LABELS[kind] ?? kind;
}

export function formatPropertyExpense(code: string): string {
  return (
    PROPERTY_EXPENSE_LABELS[code as PropertyExpense] ??
    code.replaceAll('_', ' ')
  );
}

export function formatPaymentMode(mode: PropertyPaymentMode): string {
  return PROPERTY_PAYMENT_MODE_LABELS[mode] ?? mode;
}

/** Matches backend `CostEvidence.java` (`W-586c`). */
export type CostEvidence = 'COMPLETE' | 'STATED_OPENING' | 'UNKNOWN_COST';

/** Matches backend `AcquisitionDateBound.java` (`W-591`). */
export type { AcquisitionDateBound } from '@models/security-movement.model';
import { AcquisitionDateBound } from '@models/security-movement.model';

/** Matches backend `HoldingsOpeningResponse.OpeningLine` (`W-591`). */
export interface OpeningLine {
  row: number;
  stockCode: string;
  stockName: string;
  isin?: string | null;
  quantity: number;
  totalCost?: number | null;
  costUnknown: boolean;
  costEvidence: CostEvidence;
  acquisitionDateBound: AcquisitionDateBound;
  acquisitionDate?: string | null;
  movementId?: string | null;
}

/** Matches backend `HoldingsOpeningResponse.SkippedLine` (`W-591`). */
export interface SkippedLine {
  row: number;
  name?: string | null;
  isin?: string | null;
  stockCode?: string | null;
  reason: string;
}

/** Matches backend `HoldingsOpeningResponse.java` (`POST /api/v1/me/portfolio/holdings/openings`). */
export interface HoldingsOpeningResponse {
  brokerName: BrokerName;
  accountHolder?: string | null;
  statementDate?: string | null;
  acquiredOnOrBefore: string;
  confirmed: boolean;
  importStartsOn?: string | null;
  openings: OpeningLine[];
  skipped: SkippedLine[];
}

/** Matches backend `CoverageTimeline.Range` (`W-586e`). */
export interface CoverageRange {
  coversFrom: string;
  coversTo: string;
}

/** Matches backend `CoverageTimeline.java` (`GET /api/v1/me/portfolio/covered-periods`). */
export interface CoverageTimeline {
  islands: CoverageRange[];
  gaps: CoverageRange[];
  /** Gaps that hold back sales until their period is imported. */
  blockingGaps: BlockingGap[];
}

/** A missing period the user chose to import, passed from coverage to the upload form. */
export interface ImportPeriodRequest extends CoverageRange {
  brokerName: BrokerName;
  accountHolderId: string;
}

export interface BlockingGap extends CoverageRange {
  heldSales: {
    pendingTradeId: string;
    stockCode: string;
    /** `yyyy-MM-dd` */
    saleDate: string;
    quantity: number;
  }[];
}

/** Rows deleted, by kind, when one broker's data is reset. */
export interface BrokerResetResponse {
  accountHolderId: string;
  brokerName: BrokerName;
  lots: number;
  tradeOutcomes: number;
  transactions: number;
  tradeAmendments: number;
  holdingCorrections: number;
  securityMovements: number;
  deletedHeldTrades: number;
  pendingTrades: number;
  coveredPeriods: number;
  brokerImportStarts: number;
  userCharges: number;
  appliedCorporateActions: number;
  corporateActionWatermarks: number;
  recomputedFinancialYears: string[];
}

export const COST_EVIDENCE_LABELS: Record<CostEvidence, string> = {
  COMPLETE: 'Complete',
  STATED_OPENING: 'Stated opening',
  UNKNOWN_COST: 'Unknown cost',
};

export function formatCostEvidence(evidence: CostEvidence): string {
  return COST_EVIDENCE_LABELS[evidence] ?? evidence;
}

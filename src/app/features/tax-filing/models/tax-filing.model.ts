export type AssesseeKind = 'INDIVIDUAL' | 'HUF';
export type ResidentialStatus = 'RESIDENT' | 'RNOR' | 'NON_RESIDENT';
export type DisabilitySeverity = 'DISABILITY' | 'SEVERE_DISABILITY';
export type HeldAssetTerm = 'SHORT_TERM' | 'LONG_TERM';

export interface TaxMoney {
  amountInRupees: number | string;
}

/**
 * Safely converts backend `Money` (`{ amountInRupees }` or bare numeric/string) to a finite number.
 */
export function moneyToNumber(
  value: TaxMoney | number | string | null | undefined,
): number {
  if (value === null || value === undefined) {
    return 0;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const raw = Number(value.amountInRupees);
  return Number.isFinite(raw) ? raw : 0;
}

export interface TaxpayerProfileRequest {
  name: string;
  pan: string;
  kind: AssesseeKind;
  dateOfBirth?: string | null;
  residentialStatus: ResidentialStatus;
  disability?: DisabilitySeverity | null;
  dateOfDeath?: string | null;
  accountHolderId?: string | null;
}

export interface TaxpayerProfileResponse {
  id: string;
  name: string;
  maskedPan: string | null;
  kind: AssesseeKind;
  dateOfBirth: string | null;
  residentialStatus: ResidentialStatus;
  disability: DisabilitySeverity | null;
  dateOfDeath: string | null;
  accountHolderId: string | null;
}

export interface CapitalGainsBucketCharge {
  side: string;
  code: string;
  amount: TaxMoney | number;
  limb: string;
}

export interface CapitalGainsBucketFacts {
  assetKind: string;
  sttOnAcquisition: string;
  sttOnTransfer: string;
  acquisitionMode: string;
  corporateAction?: string | null;
  disposalAction?: string | null;
  maturesOn?: string | null;
  acquiredOn: string;
  transferredOn: string;
}

export interface CapitalGainsBucket {
  facts: CapitalGainsBucketFacts;
  gain: TaxMoney | number;
  charges: CapitalGainsBucketCharge[];
  term: string | null;
  termRow: string | null;
  monthsRead: number | null;
  leftOutBy: string | null;
}

export interface CapitalGainsHeldLot {
  stockCode: string;
  quantity: number;
  acquiredOn: string;
  term: string | null;
  termRow: string | null;
  monthsRead: number | null;
  refusal: string | null;
}

export interface CapitalGainsView {
  realised: CapitalGainsBucket[];
  heldAsOf: string | null;
  held: CapitalGainsHeldLot[];
}

export interface HeldAssetLot {
  stockCode: string;
  broker: string | null;
  accountHolder: string | null;
  quantity: number;
  acquiredOn: string;
  term: string | null;
  termRow: string | null;
  monthsRead: number | null;
  longTermFrom: string | null;
  note: string | null;
}

export interface HeldAssetStockTotal {
  stockCode: string;
  longTermQuantity: number;
  shortTermQuantity: number;
  quantityWithoutTerm: number;
}

export interface HeldAssetsView {
  asOf: string;
  lots: HeldAssetLot[];
  totals: HeldAssetStockTotal[];
}

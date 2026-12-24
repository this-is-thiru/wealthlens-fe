import { formatNumber } from '@angular/common';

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

/** The rupee amount, or `null` when the backend sent none. A missing amount is never zero. */
export function moneyOrNull(
  value: TaxMoney | number | string | null | undefined,
): number | null {
  const raw =
    value !== null && typeof value === 'object' ? value.amountInRupees : value;
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  const amount = Number(raw);
  return Number.isFinite(amount) ? amount : null;
}

/** Whole rupees for display; `—` when the backend sent no amount. */
export function formatRupees(
  value: TaxMoney | number | string | null | undefined,
): string {
  const amount = moneyOrNull(value);
  if (amount === null) {
    return '—';
  }
  const text = formatNumber(Math.abs(amount), 'en-US', '1.0-0');
  return amount < 0 ? `-₹${text}` : `₹${text}`;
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

/** `LEVIED_NIL`: the tax was charged and rounded to ₹0, which is not the same as not paid. */
export type SttEvidence = 'PAID' | 'LEVIED_NIL' | 'NOT_PAID' | 'UNKNOWN';

export const STT_LABELS: Record<SttEvidence, string> = {
  PAID: 'paid',
  LEVIED_NIL: '₹0 after rounding',
  NOT_PAID: 'not paid',
  UNKNOWN: 'not known',
};

export interface CapitalGainsBucketFacts {
  assetKind: string;
  sttOnAcquisition: SttEvidence;
  sttOnTransfer: SttEvidence;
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
  estimatedFromYear: string | null;
}

/** A sale left out of `realised`, because a fact its tax turns on is not registered. */
export interface SaleWithoutFacts {
  assetType: string;
  stockCode: string;
  /** `yyyy-MM-dd` */
  soldOn: string;
  quantity: number;
  /** What is not registered, as a sentence. */
  missing: string;
}

export interface CapitalGainsView {
  realised: CapitalGainsBucket[];
  /** While this is not empty the year is incomplete and has no total. */
  salesWithoutFacts: SaleWithoutFacts[];
  heldAsOf: string | null;
  held: CapitalGainsHeldLot[];
}

/** The term one way of leaving the holder gives. */
export interface SaleRouteTerm {
  term: string | null;
  termRow: string | null;
  monthsRead: number | null;
  longTermFrom: string | null;
  note: string | null;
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
  /** The earlier year whose fund figures were read, such as `2025-2026`: the term is an estimate. */
  estimatedFromYear: string | null;
  /** A gold bond's only. */
  saleRoutes: {
    onExchange: SaleRouteTerm;
    offExchange: SaleRouteTerm;
  } | null;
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

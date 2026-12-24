import { BrokerName } from '@models/asset-request.model';

export type InstrumentAliasKind = 'ISIN' | 'SCRIP_CODE' | 'BROKER_SYMBOL';

export const INSTRUMENT_ALIAS_KINDS: readonly InstrumentAliasKind[] = [
  'ISIN',
  'SCRIP_CODE',
  'BROKER_SYMBOL',
] as const;

export interface AdminHoldingAsset {
  email?: string;
  stockCode: string;
  stockName?: string;
  exchangeName?: string;
  brokerName?: BrokerName | string;
  assetType?: string;
  quantity?: number | null;
  price?: number;
  maturityDate?: string | null;
}

export interface InstrumentAliasRequest {
  kind: InstrumentAliasKind;
  /** Must be null for `ISIN`; required `BrokerName` for `SCRIP_CODE` and `BROKER_SYMBOL`. */
  brokerName: BrokerName | null;
  value: string;
  stockCode: string;
  /** Inclusive `yyyy-MM-dd` start date (ISIN only; null/omitted = open start). */
  validFrom?: string | null;
  /** Inclusive `yyyy-MM-dd` end date (ISIN only; null/omitted = open end). */
  validTo?: string | null;
}

export interface InstrumentAliasesRequest {
  aliases: InstrumentAliasRequest[];
}

export interface InstrumentAliasResponse {
  kind: InstrumentAliasKind;
  brokerName: BrokerName | null;
  value: string;
  stockCode: string;
  validFrom?: string | null;
  validTo?: string | null;
}

export interface IsinValidityRequest {
  validFrom: string | null;
  validTo: string | null;
}

export interface StockCodeFoldRequest {
  toStockCode: string;
  toStockName: string;
}

export interface StockCodeFold {
  lots: number;
  transactions: number;
  heldTrades: number;
  saleOutcomes: number;
  aliases: number;
  fundShares: number;
  bondFacts: number;
  chargeProfiles: number;
  recordedCharges: number;
  corporateActions: number;
  guards: number;
  maturities: number;
  securityMovements: number;
  custodyTransfers: number;
}

export interface InstrumentBondFactsRequest {
  stockCode: string;
  listed: boolean;
  marketLinked: boolean;
}

export interface InstrumentBondFactsListRequest {
  bonds: InstrumentBondFactsRequest[];
}

export interface InstrumentBondFactsResponse {
  stockCode: string;
  listed: boolean;
  marketLinked: boolean;
}

export interface InstrumentFundSharesRequest {
  stockCode: string;
  taxYear: string;
  listedEquityBasisPoints: number;
  debtAndMoneyMarketBasisPoints: number;
  exchangeTradedFundUnitsBasisPoints: number;
  exchangeTradedFundEquityBasisPoints: number;
  debtFundUnitsBasisPoints: number;
}

export interface InstrumentFundSharesListRequest {
  funds: InstrumentFundSharesRequest[];
}

export interface InstrumentFundSharesResponse {
  stockCode: string;
  taxYear: string;
  listedEquityBasisPoints: number;
  debtAndMoneyMarketBasisPoints: number;
  exchangeTradedFundUnitsBasisPoints: number;
  exchangeTradedFundEquityBasisPoints: number;
  debtFundUnitsBasisPoints: number;
}

export interface RegistrationReport<T = string> {
  created: T[];
  skipped: T[];
}

export interface InstrumentMaturity {
  stockCode: string;
  /** `yyyy-MM-dd` */
  maturesOn: string;
}

export type BusinessTrustKind = 'REIT' | 'INVIT';

export interface InstrumentBusinessTrust {
  stockCode: string;
  kind: BusinessTrustKind;
}

export type ValuationBasis = 'QUOTED_HIGH' | 'NAV' | 'NOT_LISTED';

export interface InstrumentValuation {
  stockCode: string;
  /** `yyyy-MM-dd` */
  valuedOn: string;
  /** Left out for `NOT_LISTED`; required for the others. */
  valuePerUnitRupees?: number;
  basis: ValuationBasis;
  exchange?: string;
  quotedOn?: string;
}

export interface ValuationSeedReport {
  created: number;
  skipped: number;
  /** Stock codes whose hand-entered value was kept. */
  handEntered: string[];
  /** ISINs that no registered instrument has. */
  unregistered: number;
}

const FINANCIAL_YEAR_RE = /^(\d{4})-(\d{4})$/;

/** Validates consecutive financial-year format `YYYY-YYYY` (e.g. `2025-2026`). */
export function isValidFinancialYear(taxYear: string): boolean {
  const match = FINANCIAL_YEAR_RE.exec((taxYear ?? '').trim());
  if (!match) {
    return false;
  }
  return Number(match[2]) === Number(match[1]) + 1;
}

/** Validates an integer basis-points share in `[0, 10000]` (6500 = 65%). */
export function isValidBasisPoints(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 10000;
}

const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

/** Validates 12-character ISIN shape (no outer whitespace). */
export function isValidIsinFormat(value: string): boolean {
  return ISIN_RE.test(value);
}

/** Validates inclusive ISO `yyyy-MM-dd` bounds where either or both may be null/open. */
export function isValidDateRange(
  validFrom: string | null | undefined,
  validTo: string | null | undefined,
): boolean {
  if (!validFrom || !validTo) {
    return true;
  }
  return validFrom <= validTo;
}

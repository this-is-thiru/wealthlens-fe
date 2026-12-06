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
}

export interface InstrumentAliasesRequest {
  aliases: InstrumentAliasRequest[];
}

export interface InstrumentAliasResponse {
  kind: InstrumentAliasKind;
  brokerName: BrokerName | null;
  value: string;
  stockCode: string;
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

export interface RegistrationReport {
  created: string[];
  skipped: string[];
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

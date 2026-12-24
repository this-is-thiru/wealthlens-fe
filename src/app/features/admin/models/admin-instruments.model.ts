import { AssetType, BrokerName } from '@models/asset-request.model';

export type InstrumentAliasKind =
  | 'ISIN'
  | 'NSE_SYMBOL'
  | 'BSE_NUMBER'
  | 'SCRIP_CODE'
  | 'BROKER_SYMBOL';

export const INSTRUMENT_ALIAS_LABELS: Record<InstrumentAliasKind, string> = {
  ISIN: 'ISIN',
  NSE_SYMBOL: 'NSE symbol',
  BSE_NUMBER: 'BSE number',
  SCRIP_CODE: "Broker's scrip code",
  BROKER_SYMBOL: "Broker's symbol",
};

/** Only a broker's own code or symbol names its broker. */
export function namesBroker(kind: InstrumentAliasKind): boolean {
  return kind === 'SCRIP_CODE' || kind === 'BROKER_SYMBOL';
}

export type InstrumentKind =
  | 'COMPANY_SHARE'
  | 'EXCHANGE_TRADED_FUND'
  | 'REIT'
  | 'INVIT'
  | 'MUTUAL_FUND'
  | 'BOND'
  | 'GOLD_BOND';

/** Each kind's label, and the asset type its trades are recorded under. */
export const INSTRUMENT_KINDS: Record<
  InstrumentKind,
  { label: string; assetType: AssetType }
> = {
  COMPANY_SHARE: { label: 'Company share', assetType: 'EQUITY' },
  EXCHANGE_TRADED_FUND: { label: 'Exchange-traded fund', assetType: 'EQUITY' },
  REIT: { label: 'REIT', assetType: 'EQUITY' },
  INVIT: { label: 'InvIT', assetType: 'EQUITY' },
  MUTUAL_FUND: { label: 'Mutual fund', assetType: 'MUTUAL_FUND' },
  BOND: { label: 'Bond', assetType: 'BOND' },
  GOLD_BOND: { label: 'Gold bond', assetType: 'GOLD_BOND' },
};

export interface BondFacts {
  listed: boolean;
  marketLinked: boolean;
}

/** An ISIN, exchange code or broker's name. Only an ISIN has days, both inclusive; null is open. */
export interface InstrumentIdentifier {
  kind: InstrumentAliasKind;
  brokerName: BrokerName | null;
  value: string;
  validFrom: string | null;
  validTo: string | null;
}

export interface InstrumentAlias extends InstrumentIdentifier {
  stockCode: string;
}

/** One row of `GET /api/v1/admin/portfolio/instruments`. */
export interface Instrument {
  stockCode: string;
  name: string | null;
  assetType: AssetType | null;
  /** Null until confirmed. */
  kind: InstrumentKind | null;
  category: string | null;
  bondFacts: BondFacts | null;
  /** `yyyy-MM-dd` */
  maturesOn: string | null;
  confirmedAt: string | null;
  aliases: InstrumentAlias[];
}

/**
 * One instrument of `POST /instruments/confirmations`; a proposal has the same shape. `name`,
 * `kind` and `category` replace what is on file, `identifiers` adds, and `bondFacts` and
 * `maturesOn` keep what is on file when null.
 */
export interface InstrumentConfirmation {
  stockCode: string;
  name: string;
  kind: InstrumentKind;
  category: string | null;
  identifiers: InstrumentIdentifier[];
  bondFacts: BondFacts | null;
  maturesOn: string | null;
}

export interface InstrumentProposals {
  proposals: InstrumentConfirmation[];
  unsettled: { stockCode: string; reason: string }[];
  unchanged: number;
}

/** A deposit, policy or property has no kind to confirm. */
export function takesKind(instrument: Instrument): boolean {
  return (
    instrument.assetType === null ||
    Object.values(INSTRUMENT_KINDS).some(
      (kind) => kind.assetType === instrument.assetType,
    )
  );
}

export function needsConfirmation(instrument: Instrument): boolean {
  return (
    takesKind(instrument) &&
    (instrument.kind === null || instrument.confirmedAt === null)
  );
}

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
  chargeProfiles: number;
  recordedCharges: number;
  corporateActions: number;
  guards: number;
  securityMovements: number;
  custodyTransfers: number;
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

export type BrokerName = 'ZERODHA' | 'UPSTOX' | 'FYERS';

export type AssetType =
  | 'EQUITY'
  | 'MUTUAL_FUND'
  | 'BOND'
  | 'GOLD_BOND'
  | 'FD'
  | 'INSURANCE'
  | 'LAND_OR_BUILDING';

export type TradeSegment =
  | 'DELIVERY'
  | 'INTRADAY'
  | 'FUTURES'
  | 'OPTIONS'
  | 'NA';

export type ExchangeName = 'NSE' | 'BSE';

export type AmountBasis =
  | 'TURNOVER'
  | 'NOTIONAL'
  | 'PREMIUM'
  | 'INTRINSIC'
  | 'PRINCIPAL';

export type ChargeEvent =
  | 'BUY'
  | 'SELL'
  | 'ACCOUNT_OPENING'
  | 'AMC_CYCLE'
  | 'CALL_AND_TRADE'
  | 'AUTO_SQUARE_OFF'
  | 'PLEDGE';

export type ChargeCategory =
  | 'BROKERAGE'
  | 'STATUTORY'
  | 'EXCHANGE'
  | 'REGULATORY'
  | 'DEPOSITORY'
  | 'TAX'
  | 'SUBSCRIPTION'
  | 'FUND';

export type ChargeResolution =
  | 'RESOLVED'
  | 'NO_MATCHING_RULES'
  | 'NO_SCHEDULE'
  | 'NO_INSTRUMENT_PROFILE'
  | 'NO_STATUTORY_SCHEDULE'
  | 'RULE_NOT_PRICED'
  | 'CORPORATE_ACTION_EXEMPT';

export type AmcChargeFrequency = 'QUARTERLY' | 'ANNUALLY';
export type EntityStatus = 'ACTIVE' | 'INACTIVE' | 'SUPERSEDED';

export const CHARGE_RESOLUTION_DESCRIPTIONS: Record<ChargeResolution, string> =
  {
    RESOLVED: 'All applicable broker and statutory charges were assessed.',
    NO_MATCHING_RULES:
      'A rate card matched, but no active rule applied to this trade side or eligibility.',
    NO_SCHEDULE:
      'No broker rate card covers this broker, asset class, segment, and trade date.',
    NO_INSTRUMENT_PROFILE:
      'Broker charges were assessed, but the scheme has no instrument charge profile (e.g. exit load).',
    NO_STATUTORY_SCHEDULE:
      'Broker charges were assessed, but no statutory rate card covers STT, stamp duty, or GST for this date.',
    RULE_NOT_PRICED:
      'A rule could not be priced because a required trade fact or slab band was missing.',
    CORPORATE_ACTION_EXEMPT:
      'Corporate action transaction is exempt from brokerage, tax, and statutory duty.',
  };

export function isUnresolvedResolution(resolution?: ChargeResolution): boolean {
  return (
    !!resolution &&
    resolution !== 'RESOLVED' &&
    resolution !== 'CORPORATE_ACTION_EXEMPT'
  );
}

export interface LotSlice {
  quantity: number;
  /** `yyyy-MM-dd`, on or before the trade date */
  acquisitionDate: string;
  price: number;
  /** Units of the original allotment; the lot's quantity when left out. */
  unitsAllotted?: number;
  unitsSoldBefore?: number;
}

export interface ChargeSimulationRequest {
  accountHolderId?: string;
  brokerName: BrokerName | string;
  assetType: AssetType;
  segment?: TradeSegment;
  exchange?: ExchangeName;
  event: ChargeEvent;
  stockCode?: string;
  orderId?: string;
  quantity: number;
  price: number;
  transactionDate: string;
  lotSize?: number;
  planCode?: string;
  corporateActionType?: string;
  baseAmounts?: Partial<Record<AmountBasis, number>>;
  lots?: LotSlice[];
  attributes?: Record<string, unknown>;
}

export interface ChargeLine {
  code: string;
  displayName: string;
  category: ChargeCategory;
  basis?: string;
  source?: string;
  amount: number;
  rate?: number;
  baseAmount?: number;
  taxable: boolean;
  /** Optional display note (not emitted by backend `ChargeLine`, kept for backwards compatibility with mocks). */
  notes?: string;
}

export interface ChargeBreakdownResponse {
  scheduleCode?: string;
  statutoryScheduleCode?: string;
  instrumentId?: string;
  resolution: ChargeResolution;
  totalCharges: number;
  lines: ChargeLine[];
  amountByCode?: Record<string, number>;
}

export interface ChargeCatalogueEntry {
  code: string;
  displayName: string;
  category: ChargeCategory;
  description?: string;
  statutoryReference?: string;
  status?: EntityStatus | string;
}

export interface UserCharge {
  id?: string;
  email: string;
  accountHolderId?: string;
  accountHolder?: string;
  brokerName: BrokerName | string;
  assetType: AssetType;
  segment?: TradeSegment;
  exchange?: string;
  stockCode?: string;
  transactionId: string;
  orderId?: string;
  event: ChargeEvent;
  transactionDate: string;
  computedOn?: string;
  resolution: ChargeResolution;
  scheduleId?: string;
  scheduleCode: string;
  statutoryScheduleId?: string;
  statutoryScheduleCode?: string;
  instrumentId?: string;
  turnover?: number;
  quantity?: number;
  lines: ChargeLine[];
  amountByCode: Record<string, number>;
  totalCharges: number;
}

export interface ChargeReconciliationRow {
  transactionId: string;
  stockCode?: string;
  transactionDate: string;
  brokerName: BrokerName | string;
  assetType: AssetType;
  event: ChargeEvent;
  resolution: ChargeResolution;
  scheduleCode?: string;
  computed: number;
  entered?: number | null;
  delta?: number | null;
  comparable: boolean;
  note?: string | null;
}

export interface ChargeReconciliationResponse {
  rows: ChargeReconciliationRow[];
  totalComputed: number;
  totalEntered: number;
  totalDelta: number;
  comparableCount: number;
  unresolvedCount: number;
  transactionsWithoutComputation: number;
}

export interface BillingEvent {
  userChargeId: string;
  periodFrom: string;
  periodTo: string;
  chargedOn: string;
  amount: number;
}

/**
 * Strict request body for `POST /api/v1/me/charges/charge-accounts` (`fail-on-unknown-properties: true`).
 */
export interface ChargeAccountRequest {
  accountHolderId: string;
  brokerName: BrokerName | string;
  dematAccountId: string;
  planCode?: string;
  openedOn?: string;
  amcFrequency: AmcChargeFrequency;
  status?: EntityStatus;
}

export interface ChargeAccount {
  email: string;
  accountHolderId?: string;
  accountHolder?: string;
  brokerName: BrokerName | string;
  dematAccountId: string;
  planCode?: string;
  openedOn?: string;
  amcFrequency: AmcChargeFrequency;
  lastBilledThrough?: string;
  billingEvents?: BillingEvent[];
  status?: EntityStatus | string;
}

export interface ChargeSlab {
  fromValue: number;
  toValue?: number;
  rate?: number;
  flatAmount?: number;
}

export interface ChargeRule {
  code: string;
  displayName: string;
  category: ChargeCategory;
  basis: string;
  source?: string;
  side?: string;
  events: ChargeEvent[];
  amountBasis?: AmountBasis;
  rate?: number;
  flatAmount?: number;
  perUnitAmount?: number;
  /** Share of the original allotment that can be sold without this charge. */
  freeUnitsPercent?: number;
  slabs?: ChargeSlab[];
  slabBandBasis?: string;
  baseCodes?: string[];
  formula?: string;
  eligibility?: string;
  minAmount?: number;
  maxAmount?: number;
  aggregator?: string;
  dedupeScope?: string;
  rounding?: string;
  perLot?: boolean;
  appliesToCorporateActions?: boolean;
  taxable: boolean;
  active: boolean;
  order: number;
  notes?: string;
}

/**
 * Strict request body for `POST /api/v1/admin/charges/charge-schedules` (`fail-on-unknown-properties: true`).
 */
export interface ChargeScheduleRequest {
  scheduleCode: string;
  brokerName: BrokerName | string;
  assetType?: AssetType;
  segment?: TradeSegment;
  exchange?: ExchangeName | string;
  planCode?: string;
  startDate: string;
  endDate?: string;
  status?: EntityStatus;
  requiresInstrumentProfile?: boolean;
  verifiedOn?: string;
  sourceUrl?: string;
  rules: ChargeRule[];
}

export interface ChargeSchedule extends ChargeScheduleRequest {
  status?: EntityStatus;
  requiresInstrumentProfile?: boolean;
}

export interface ChargeScheduleDrift {
  scheduleCode: string;
  fileName: string;
  differingFields: string[];
}

export interface ChargeInstrumentDrift {
  stockCode: string;
  /** `yyyy-MM-dd` */
  startDate: string;
  fileName: string;
  differingFields: string[];
}

export interface ChargeSeedReport {
  seededBy: string;
  catalogueCreated: string[];
  schedulesCreated: string[];
  schedulesSkipped: string[];
  instrumentsCreated: string[];
  instrumentsSkipped: string[];
  drift: ChargeScheduleDrift[];
  instrumentDrift?: ChargeInstrumentDrift[];
}

export interface ChargeTotalsResponse {
  charges: number;
  withoutFigure: number;
  totalCharges: number;
  byCode: {
    code: string;
    displayName?: string;
    category?: ChargeCategory;
    amount: number;
  }[];
}

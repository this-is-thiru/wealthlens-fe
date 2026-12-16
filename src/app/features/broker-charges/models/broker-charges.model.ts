export type AssetType =
  | 'EQUITY'
  | 'MUTUAL_FUND'
  | 'GOLD'
  | 'BOND'
  | 'REAL_ESTATE';
export type TradeSegment =
  | 'DELIVERY'
  | 'INTRADAY'
  | 'FUTURES'
  | 'OPTIONS'
  | 'NA';
export type ExchangeName = 'NSE' | 'BSE';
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
export type EntityStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export interface LotSlice {
  quantity: number;
  date: string;
  price: number;
}

export interface ChargeSimulationRequest {
  accountHolderId?: string;
  brokerName: string;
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
  lots?: LotSlice[];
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
  brokerName: string;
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
  brokerName: string;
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
  brokerName: string;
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
  brokerName: string;
  dematAccountId: string;
  planCode?: string;
  openedOn?: string;
  amcFrequency: AmcChargeFrequency;
  lastBilledThrough?: string;
  billingEvents?: BillingEvent[];
  status?: EntityStatus | string;
}

export interface ChargeSlab {
  fromAmount: number;
  toAmount?: number;
  rate?: number;
  flatAmount?: number;
}

export interface ChargeRule {
  code: string;
  displayName: string;
  category: ChargeCategory;
  basis: string;
  events: ChargeEvent[];
  rate?: number;
  flatAmount?: number;
  perUnitAmount?: number;
  slabs?: ChargeSlab[];
  minAmount?: number;
  maxAmount?: number;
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
  brokerName: string;
  assetType?: AssetType;
  segment?: TradeSegment;
  exchange?: ExchangeName;
  planCode?: string;
  startDate: string;
  endDate?: string;
  verifiedOn?: string;
  sourceUrl?: string;
  rules: ChargeRule[];
}

export interface ChargeSchedule extends ChargeScheduleRequest {
  status?: EntityStatus | string;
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

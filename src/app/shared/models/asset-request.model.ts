export type UploadQuarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export const ALLOWED_UPLOAD_QUARTERS: readonly UploadQuarter[] = [
  'Q1',
  'Q2',
  'Q3',
  'Q4',
];

/** Frontend max upload file size (20 MB), aligned below backend's 21 MB cap. */
export const MAX_UPLOAD_FILE_SIZE_BYTES = 20 * 1024 * 1024;

export type BrokerName = 'ZERODHA' | 'UPSTOX' | 'FYERS';

export const ALLOWED_BROKERS: readonly BrokerName[] = [
  'ZERODHA',
  'UPSTOX',
  'FYERS',
];

export type AssetType =
  | 'EQUITY'
  | 'MUTUAL_FUND'
  | 'BOND'
  | 'GOLD_BOND'
  | 'FD'
  | 'INSURANCE'
  | 'LAND_OR_BUILDING';

/** Asset types accepted on broker trade & Excel template upload paths (LAND_OR_BUILDING is refused). */
export const ALLOWED_TRADE_ASSET_TYPES: readonly Exclude<
  AssetType,
  'LAND_OR_BUILDING'
>[] = ['EQUITY', 'MUTUAL_FUND', 'BOND', 'GOLD_BOND', 'FD', 'INSURANCE'];

export type TransactionType = 'BUY' | 'SELL';

export const ALLOWED_TRANSACTION_TYPES: readonly TransactionType[] = [
  'BUY',
  'SELL',
];

export type TradeSegment =
  | 'DELIVERY'
  | 'INTRADAY'
  | 'FUTURES'
  | 'OPTIONS'
  | 'NA';

export const ALLOWED_TRADE_SEGMENTS: readonly TradeSegment[] = [
  'DELIVERY',
  'INTRADAY',
  'FUTURES',
  'OPTIONS',
  'NA',
];

export type AccountType = 'SELF' | 'OUTSOURCED';

export const ALLOWED_ACCOUNT_TYPES: readonly AccountType[] = [
  'SELF',
  'OUTSOURCED',
];

export type FyersExchange = 'NSE' | 'BSE';

export const ALLOWED_FYERS_EXCHANGES: readonly FyersExchange[] = ['NSE', 'BSE'];

export interface OrderTimeQuantity {
  orderExecutionTime?: string;
  quantity: number;
}

/**
 * Strict request payload matching backend `AssetRequest.java` (`fail-on-unknown-properties: true`).
 * Note: backend `@JsonIgnore` fields (`tempTransactionId`, `orderExecutionDateTime`) are intentionally omitted.
 */
export interface AssetRequest {
  idempotencyKey?: string;
  email?: string;
  stockCode: string;
  stockName?: string;
  exchangeName?: string;
  brokerName: BrokerName | string;
  assetType: AssetType | string;
  price: number;
  quantity: number;
  transactionType: TransactionType | string;
  accountType?: AccountType | string;
  accountHolder?: string;
  orderId?: string;
  segment?: TradeSegment;
  brokerCharges?: number;
  miscCharges?: number;
  comment?: string;
  maturityDate?: string;
  transactionDate: string;
  orderTimeQuantities?: OrderTimeQuantity[];
  timezoneId?: string;
}

/** Form payload for `POST /api/v1/me/portfolio/transactions/broker-imports`. */
export interface BrokerImportRequest {
  file: File;
  brokerName: BrokerName;
  accountHolder: string;
  accountType: AccountType;
  /** Required for `FYERS` only (`NSE` | `BSE`); must be omitted for `ZERODHA` and `UPSTOX`. */
  exchangeName?: FyersExchange;
}

/** Request payload for `PUT /api/v1/me/portfolio/broker-import-starts`. */
export interface BrokerImportStartRequest {
  brokerName: BrokerName;
  accountHolder: string;
  /** `yyyy-MM-dd` */
  startsOn: string;
}

/** Minimal summary item returned in `PagedResponse` by `GET /api/v1/me/portfolio/held-trades`. */
export interface HeldTradeSummary {
  id: string;
  status?: string;
  stockCode?: string;
  brokerName?: string;
}

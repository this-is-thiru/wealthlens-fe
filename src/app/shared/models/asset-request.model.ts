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
  /** Optional 12-char ISIN for depository securities (`EQUITY`, `MUTUAL_FUND`, `BOND`, `GOLD_BOND`). */
  isin?: string | null;
  exchangeName?: string;
  brokerName: BrokerName | string;
  assetType: AssetType | string;
  price: number;
  quantity: number;
  transactionType: TransactionType | string;
  accountHolderId?: string;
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
  /** Optional account holder id; omitted / `null` means the login's own account. */
  accountHolderId?: string | null;
  /** Required for `FYERS` only (`NSE` | `BSE`); must be omitted for `ZERODHA` and `UPSTOX`. */
  exchangeName?: FyersExchange;
}

/** Request payload for `PUT /api/v1/me/portfolio/broker-import-starts`. */
export interface BrokerImportStartRequest {
  brokerName: BrokerName;
  /** Optional account holder id; `null` means the login's own account. */
  accountHolderId?: string | null;
  /** `yyyy-MM-dd` */
  startsOn: string;
}

export type HeldTradeStatus = 'HELD' | 'WAITING' | 'SAME_TRADE';

export type HeldTradeSource = 'BROKER_IMPORT' | 'BY_HAND';

export type HeldTradeAnswer = 'SAME_TRADE' | 'DIFFERENT_TRADE';

/** Held trade item returned in `PagedResponse` by `GET /api/v1/me/portfolio/held-trades`. */
export interface HeldTradeResponse {
  id: string;
  status: HeldTradeStatus;
  source: HeldTradeSource;
  reason: string;
  resemblesId?: string | null;
  fileName?: string | null;
  fileRow?: number | null;
  stockCode: string;
  stockName?: string | null;
  brokerName: BrokerName | string;
  accountHolder?: string | null;
  transactionType: TransactionType | string;
  /** `yyyy-MM-dd` */
  transactionDate: string;
  quantity: number;
  price: number;
}

/** Alias kept for backwards compatibility with existing imports. */
export type HeldTradeSummary = Pick<
  HeldTradeResponse,
  'id' | 'status' | 'stockCode' | 'brokerName'
>;

/** Request body for `POST /api/v1/me/portfolio/held-trades/{id}/answers`. */
export interface HeldTradeAnswerRequest {
  answer: HeldTradeAnswer;
}

/** Typed holding item returned by `GET /api/v1/me/portfolio/stocks` (`AssetResponse.java`). */
export interface AssetHoldingResponse {
  stockCode: string;
  stockName: string;
  exchangeName?: string;
  brokerName?: BrokerName | string;
  assetType: AssetType | string;
  price: number;
  quantity: number;
  totalQuantity?: number;
  totalValue: number;
  brokerCharges?: number;
  miscCharges?: number;
  allocatedBuyCharges?: number;
  allocatedBuyMiscCharges?: number;
  buyTransactionIds?: string[];
  sellTransactionIds?: string[];
  transactionQuantities?: Record<string, number>;
  daysHeld?: Record<string, number>;
  segment?: TradeSegment;
}

/** Holdings payload paired with backend `X-Held-Trades` response header count. */
export interface HoldingsWithMeta {
  holdings: AssetHoldingResponse[];
  heldTradesCount: number;
}

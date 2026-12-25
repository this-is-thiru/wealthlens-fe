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
  /**
   * Repeatable `CODE:yyyy-MM-dd` depository credit dates for IPO rows (`W-540l2`): the symbol for
   * Zerodha, the scrip code for Upstox. The code's case must match the file.
   */
  ipoCreditDates?: string[];
  /** First and last day the file covers, `yyyy-MM-dd`; both or neither. */
  coversFrom?: string;
  coversTo?: string;
}

/** Request payload for `PUT /api/v1/me/portfolio/broker-import-starts`. */
export interface BrokerImportStartRequest {
  brokerName: BrokerName;
  /** Optional account holder id; `null` means the login's own account. */
  accountHolderId?: string | null;
  /** `yyyy-MM-dd` */
  startsOn: string;
}

export type HeldTradeSource = 'BROKER_IMPORT' | 'BY_HAND';

/** Typed holding item returned by `GET /api/v1/me/portfolio/stocks` (`AssetResponse.java`). */
export interface AssetHoldingResponse {
  /** W-661 includes sales for this broker and holder. Null means never traded. */
  firstTradedOn?: string | null;
  lastTradedOn?: string | null;
  stockCode: string;
  stockName: string;
  exchangeName?: string;
  brokerName?: BrokerName | string;
  accountHolder?: string;
  accountHolderId?: string;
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
  /** What is known about the cost of each open lot, by buy date. */
  lotEvidence?: HoldingLotEvidence[];
  /** The records that brought these shares in. */
  maturityDate?: string;
  acquisitions?: { kind: 'TRADE' | 'MOVEMENT' | 'TRANSFER'; id: string }[];
}

export interface HoldingLotEvidence {
  /** `yyyy-MM-dd` */
  buyDate: string;
  costEvidence: 'COMPLETE' | 'STATED_OPENING' | 'UNKNOWN_COST';
  acquisitionDateBound: 'EXACT' | 'ON_OR_BEFORE' | null;
  quantity: number;
}

/** Holdings payload paired with backend `X-Held-Trades` response header count. */
export interface HoldingsWithMeta {
  holdings: AssetHoldingResponse[];
  heldTradesCount: number;
}

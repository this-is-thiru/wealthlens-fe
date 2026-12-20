import {
  AssetType,
  BrokerName,
  HeldTradeSource,
  TransactionType,
} from './asset-request.model';

export type PendingTradeStatus =
  | 'PENDING'
  | 'RECORDED'
  | 'NOT_A_TRADE'
  | 'SAME_TRADE';

export type PendingReasonCode =
  | 'RESEMBLES_RECORDED'
  | 'WAITING_BEHIND'
  | 'AWAITING_CORPORATE_ACTION'
  | 'REFUSED_ON_RELEASE'
  | 'INSIDE_TENDER_WINDOW'
  | 'OFFSETTING_PAIR'
  | 'EXCEEDS_HOLDING'
  | 'UNKNOWN_INSTRUMENT'
  | 'BEFORE_OPENING'
  | 'REBUILD_REFUSED';

export type PendingTradeResolution =
  | 'RECORD'
  | 'RECORD_CORRECTED'
  | 'NOT_A_TRADE'
  | 'SAME_TRADE'
  | 'TENDER'
  | 'KEEP_RESIDUAL_OPENING';

/** Matches backend `PendingTradeResponse.java` — one row of `GET /api/v1/me/portfolio/pending-trades`. */
export interface PendingTradeResponse {
  id: string;
  status: PendingTradeStatus;
  reasonCode: PendingReasonCode;
  reason: string;
  resemblesId?: string | null;
  groupId?: string | null;
  source: HeldTradeSource;
  fileName?: string | null;
  fileRow?: number | null;
  stockCode: string;
  stockName?: string | null;
  assetType?: AssetType | string | null;
  brokerName: BrokerName | string;
  accountHolderId?: string | null;
  accountHolder?: string | null;
  transactionType: TransactionType | string;
  /** `yyyy-MM-dd` */
  transactionDate: string;
  quantity: number;
  price: number;
  resolution?: PendingTradeResolution | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
}

/**
 * Request body for both `POST /pending-trades/{id}/resolution` and
 * `POST /pending-trades/groups/{groupId}/resolution`. `quantity`/`price`/
 * `corporateActionId` apply only to `RECORD_CORRECTED`; backend rejects
 * qty/price corrections when resolving a group of more than one row.
 */
export interface PendingTradeResolutionRequest {
  resolution: PendingTradeResolution;
  quantity?: number;
  price?: number;
  corporateActionId?: string;
  note?: string;
  /** Accepted quantity for a `TENDER` resolution (`W-540f`); null/omitted for other resolutions. */
  acceptedQuantity?: number;
}

/** `id` is null on the group-resolve response; `groupId` is null on the single-row response. */
export interface PendingTradeResolutionResponse {
  id?: string | null;
  groupId?: string | null;
  status: PendingTradeStatus;
  resolution: PendingTradeResolution;
  alreadyResolved: boolean;
  releasedCount: number;
  message: string;
}

/** Response of `POST /api/v1/me/portfolio/pending-trades/release`. */
export interface PendingTradeReleaseResponse {
  recorded: string[];
  stillPending: string[];
  failed: Record<string, string>;
  message: string;
}

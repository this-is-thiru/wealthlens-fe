import { AssetType, BrokerName } from './asset-request.model';

export type AcquisitionMode =
  | 'PURCHASE'
  | 'CORPORATE_ACTION'
  | 'GIFT'
  | 'WILL'
  | 'INHERITANCE'
  | 'PARTITION'
  | 'LIQUIDATION'
  | 'DISSOLUTION'
  | 'IPO'
  | 'ESOP'
  | 'UNRECORDED';

export type MovementDirection = 'CREDIT' | 'DEBIT';

export type MovementReasonCode =
  | 'OPENING_POSITION'
  | 'IPO_CREDIT'
  | 'ESOP_CREDIT'
  | 'OWN_ACCOUNT_TRANSFER'
  | 'GIFT'
  | 'FAMILY_TRANSFER';

export type AcquisitionDateBound = 'EXACT' | 'ON_OR_BEFORE';

export type OpeningSource = 'HAND' | 'HOLDINGS_STATEMENT';

/** How the previous owner of gifted or inherited shares came to hold them. */
export type PreviousOwnerAcquisition =
  | 'ON_EXCHANGE'
  | 'ALLOTMENT'
  | 'PREFERENTIAL_ISSUE'
  | 'OFF_MARKET'
  | 'WHILE_DELISTED'
  | 'UNSTATED';

/** A holding that must have existed before the first known record (`GET /me/portfolio/opening-suggestions`). */
export interface OpeningSuggestion {
  stockCode: string;
  brokerName: BrokerName;
  accountHolderId: string;
  /** `yyyy-MM-dd` */
  openOn: string;
  /** Smallest quantity that covers the waiting sales; absent when `reason` says why. */
  atLeast?: number | null;
  reason?: string | null;
  pendingTradeIds: string[];
}

export interface SecurityMovementRequest {
  accountHolderId?: string | null;
  brokerName?: BrokerName | null;
  assetType?: AssetType | null;
  stockCode: string;
  stockName?: string | null;
  isin?: string | null;
  direction: MovementDirection;
  reasonCode: MovementReasonCode;
  quantity: number;
  /** `yyyy-MM-dd` */
  movementDate: string;
  unitCost?: number | null;
  totalCost?: number | null;
  charges?: number | null;
  notes?: string | null;
  /** `yyyy-MM-dd` (ESOP allotment or transfer date, `W-540n1`) */
  allotmentOrTransferDate?: string | null;
  /** `yyyy-MM-dd` (Gift / family transfer prior-owner acquisition date, `W-526`) */
  previousOwnerAcquisitionDate?: string | null;
  counterpartyHolderId?: string | null;
  /** The next five are accepted only for `OPENING_POSITION`. */
  acquisitionDate?: string;
  acquisitionDateBound?: AcquisitionDateBound;
  acquisitionMode?: AcquisitionMode;
  openingSource?: OpeningSource;
  costUnknown?: boolean;
  /** Only for a gift or family credit, or an opening that was gifted or inherited. */
  previousOwnerAcquisition?: PreviousOwnerAcquisition;
}

export interface SecurityMovementResponse {
  id: string;
  accountHolderId: string | null;
  brokerName: BrokerName | null;
  assetType: AssetType | null;
  stockCode: string;
  stockName: string | null;
  isin: string | null;
  direction: MovementDirection;
  reasonCode: MovementReasonCode;
  depositoryCode: number | null;
  quantity: number;
  movementDate: string;
  unitCost: number | null;
  totalCost: number | null;
  charges: number;
  notes: string | null;
  voided: boolean;
  createdAt: string;
  allotmentOrTransferDate: string | null;
  previousOwnerAcquisitionDate: string | null;
  counterpartyHolderId: string | null;
  acquisitionDate?: string | null;
  acquisitionDateBound?: AcquisitionDateBound | null;
  acquisitionMode?: AcquisitionMode | null;
  openingSource?: OpeningSource | null;
  previousOwnerAcquisition?: PreviousOwnerAcquisition | null;
  /** What the backend wants checked about an opening it just recorded. */
  warnings?: string[];
}

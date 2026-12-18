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
  | 'IPO_CREDIT'
  | 'ESOP_CREDIT'
  | 'OWN_ACCOUNT_TRANSFER'
  | 'GIFT'
  | 'FAMILY_TRANSFER';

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
}

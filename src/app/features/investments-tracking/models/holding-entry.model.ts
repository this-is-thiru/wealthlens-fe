import { AssetType, BrokerName } from '@models/asset-request.model';
import {
  MovementDirection,
  MovementReasonCode,
} from '@models/security-movement.model';

export type HoldingEntryKind = 'TRADE' | 'MOVEMENT' | 'TRANSFER';

/** `NOT_RECORDED` means the cash is unknown; it is never zero. */
export type CashRecord = 'RECORDED' | 'NONE' | 'NOT_RECORDED';

/** One change to a holding (`GET /me/portfolio/holding-entries`). `id` is unique only within its `kind`. */
export interface HoldingEntryResponse {
  kind: HoldingEntryKind;
  id: string;
  /** `yyyy-MM-dd` */
  date: string;
  stockCode: string;
  stockName: string | null;
  assetType: AssetType | null;
  accountHolderId: string | null;
  brokerName: BrokerName | null;
  fromBroker: BrokerName | null;
  toBroker: BrokerName | null;
  direction: MovementDirection | null;
  reasonCode: MovementReasonCode | null;
  corporateActionType: string | null;
  tradeNature: string | null;
  quantity: number | null;
  price: number | null;
  charges: number | null;
  cashRecord: CashRecord;
  cashFlowRupees: number | null;
}

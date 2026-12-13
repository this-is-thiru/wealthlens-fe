import { BrokerName } from './corporate-action.model';

/** One page item of `GET /api/v1/me/portfolio/holding-corrections` (newest first). */
export interface HoldingCorrectionResponse {
  id: string;
  stockCode: string;
  brokerName: BrokerName | string;
  accountHolderId?: string | null;
  /** `yyyy-MM-dd` */
  fromDate: string;
  quantityBefore: number;
  quantityAfter: number;
  realisedGainBefore: Record<string, number>;
  realisedGainAfter: Record<string, number>;
  /** ISO datetime, UTC */
  createdAt: string;
}

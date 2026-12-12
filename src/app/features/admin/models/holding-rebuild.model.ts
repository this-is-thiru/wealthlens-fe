import { BrokerName } from '@models/corporate-action.model';

export type HoldingDifferenceKind = 'LOT' | 'OUTCOME' | 'NOT_REPLAYED';

export type HoldingRebuildStatus =
  | 'REBUILT'
  | 'UNCHANGED'
  | 'REFUSED_NOT_REPLAYED'
  | 'REFUSED_V1_FLOW';

/** One row of `GET /api/v1/admin/portfolio/users/{email}/holding-rebuild/differences` (the non-mutating dry-run). */
export interface HoldingDifference {
  stockCode: string;
  brokerName: BrokerName | string;
  accountHolderId?: string | null;
  kind: HoldingDifferenceKind;
  id: string;
  field: string;
  stored: string;
  replayed: string;
  hasV1OrFlowlessTrade: boolean;
}

/** Request body for `POST /api/v1/admin/portfolio/users/{email}/holding-rebuild` (the mutating execute). */
export interface HoldingRebuildRequest {
  stockCode: string;
  brokerName: BrokerName | string;
  accountHolderId: string;
}

export interface LotFigure {
  stockCode: string;
  brokerName: BrokerName | string;
  quantity: number;
  price: number;
}

export interface HoldingFigures {
  lots: LotFigure[];
  realisedGainByYear: Record<string, number>;
}

export interface HoldingRebuildResult {
  status: HoldingRebuildStatus;
  reason?: string | null;
  differences: HoldingDifference[];
  before: HoldingFigures;
  after: HoldingFigures;
}

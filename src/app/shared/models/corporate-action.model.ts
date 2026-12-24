import { AssetType, BrokerName } from './asset-request.model';

export type { BrokerName };

export type CorporateActionType =
  | 'DIVIDEND'
  | 'BONUS'
  | 'STOCK_SPLIT'
  | 'BUYBACK'
  | 'RIGHTS_ISSUANCE'
  | 'DEMERGER'
  | 'MERGER'
  | 'NAME_OR_SYMBOL_CHANGE'
  | 'ISIN_CHANGE'
  | 'CONSOLIDATION_WITH_CASH'
  | 'SCHEME_MERGER'
  | 'SEGREGATED_PORTFOLIO'
  | 'RIGHTS_ENTITLEMENT'
  | 'RIGHTS_ENTITLEMENT_LAPSE'
  | 'PARTLY_PAID_CALL'
  | 'BOND_FACE_VALUE_REDUCTION';

export interface DemergerStock {
  stockCode: string;
  stockName: string;
  isin?: string | null;
}

export interface DemergerDetail {
  demergerRatio: string;
  demergerPriceRatio: string;
  mainStockCode: string;
  mainStockName: string;
  demergerStocks: DemergerStock[];
}

/**
 * Matches backend `CorporateActionDto.java` & `CorporateActionResponse.java`
 * (`fail-on-unknown-properties: true`). Note: backend uses `allotmentDate` (NOT `date`)
 * and `actionPrice` (NOT `dividendAmount`).
 */
export interface CorporateActionDto {
  id?: string;
  stockCode: string;
  stockName?: string;
  toStockCode?: string;
  toStockName?: string;
  toIsin?: string | null;
  type: CorporateActionType;
  assetType?: AssetType | string;
  description?: string;
  actionPrice?: string;
  ratio?: string;
  priority?: number;
  demergerDetail?: DemergerDetail;
  exDate?: string;
  recordDate: string;
  allotmentDate?: string;
  /** `W-540c2` — read-only unless explicitly sent; omitted on create lets the backend derive canonical legs. */
  legs?: CorporateActionLegDto[];
  announcementDate?: string;
  windowOpens?: string;
  windowCloses?: string;
  windowSettles?: string;
}

export interface CorporateActionPerformDto {
  month: string;
  year: number;
  brokerName?: BrokerName;
}

/** `W-540c2` — one leg of a corporate action; irrelevant fields for a given `kind` are simply absent. */
export type CorporateActionLegKind =
  | 'TO_INSTRUMENT'
  | 'CASH_PER_UNIT'
  | 'FACE_VALUE_TO'
  | 'CALL'
  | 'LAPSE';

export interface CorporateActionLegDto {
  kind: CorporateActionLegKind;
  targetStockCode?: string;
  targetStockName?: string;
  targetIsin?: string;
  /** `TO_INSTRUMENT` */
  ratio?: string;
  /** `TO_INSTRUMENT` demerger cost-split; sums to 100 across a demerger's instrument legs */
  costSharePercent?: number;
  /** `TO_INSTRUMENT` */
  creditedOn?: string;
  /** `CASH_PER_UNIT`, > 0 */
  cashPerUnit?: number;
  /** `FACE_VALUE_TO`, > 0 */
  faceValueTo?: number;
  /** `CALL`, required together with `callDueDate` */
  callAmount?: number;
  callDueDate?: string;
  /** `LAPSE`, required */
  lapseDate?: string;
}

/** `W-540d3b` — structured response of `PUT /api/v1/me/corporate-actions/perform`. */
export type CorporateActionPerformOutcome =
  | 'PERFORMED'
  | 'ALREADY_PERFORMED'
  | 'SKIPPED';

export type HoldingRebuildStatus =
  | 'REBUILT'
  | 'UNCHANGED'
  | 'REFUSED_NOT_REPLAYED'
  | 'REFUSED_V1_FLOW'
  | 'REFUSED_MOVED_LOTS';

export interface HoldingOutcome {
  stockCode: string;
  brokerName: BrokerName | string;
  accountHolderId?: string | null;
  status: HoldingRebuildStatus;
  reason?: string | null;
}

export interface PerformedAction {
  corporateActionId: string;
  type: CorporateActionType;
  stockCode: string;
  /** `yyyy-MM-dd` */
  recordDate: string;
  brokerName: BrokerName | string;
  outcome: CorporateActionPerformOutcome;
  reason?: string | null;
  holdings: HoldingOutcome[];
}

export interface CorporateActionPerformResult {
  actions: PerformedAction[];
}

import { AssetType, BrokerName } from './asset-request.model';

export type { BrokerName };

export type CorporateActionType =
  | 'DIVIDEND'
  | 'BONUS'
  | 'STOCK_SPLIT'
  | 'BUYBACK'
  | 'RIGHTS_ISSUANCE'
  | 'DEMERGER'
  | 'NAME_OR_SYMBOL_CHANGE'
  | 'ISIN_CHANGE';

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
  exDate: string;
  recordDate: string;
  allotmentDate?: string;
}

export interface CorporateActionPerformDto {
  month: string;
  year: number;
  brokerName?: BrokerName;
}

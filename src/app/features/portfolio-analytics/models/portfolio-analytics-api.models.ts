export interface PortfolioSummaryResponse {
  totalInvested: number;
  currentPortfolioValue: number | null;
  totalRealizedProfit: number;
  totalUnrealizedProfit: number | null;
  overallReturnPercentage: number | null;
  totalTrades: number;
  buyTrades: number;
  sellTrades: number;
  holdingCount: number;
  /** Holdings that arrived by a movement (gift, IPO, opening) rather than a buy. */
  movementCredits: number;
  /** Stocks whose cost is not known, so profit figures leave them out. */
  unknownCostStocks: string[];
  lastUpdated: string;
}

export interface AssetAllocationResponse {
  assetType: string;
  investedValue: number;
  currentValue: number | null;
  percentage: number;
}

export interface StockPerformance {
  stockCode: string;
  stockName: string | null;
  returnPercentage: number;
  absoluteReturn: number;
}

export interface PerformanceMetricsResponse {
  totalTrades: number;
  winCount: number;
  lossCount: number;
  breakevenCount: number;
  averageProfitPerWin: number;
  averageLossPerLoss: number;
  winLossRatio: number | null;
  averageHoldingPeriodDays: number;
  portfolioTurnover: number;
  bestPerformingStock: StockPerformance | null;
  worstPerformingStock: StockPerformance | null;
}

export interface MarketPriceEntry {
  stockCode: string;
  price: number;
}

export interface XirrRequest {
  currentPrices: MarketPriceEntry[];
}

export interface XirrResponse {
  xirr: number;
  xirrPercentage: number;
  calculationDate: string;
  cashFlowsCount: number;
  converged: boolean;
  includesOpenPositions: boolean;
  message: string | null;
}

export type ExportEntityName =
  | 'assets'
  | 'transactions'
  | 'transactions-template';

export interface EntityExportRequest {
  entityName: ExportEntityName;
  emailAddresses: string[];
  selectedColumns: string[];
  queryFilters: Record<string, unknown>[];
}

export type ReconciliationBroker = 'ZERODHA' | 'UPSTOX' | 'FYERS';

export type ReconciliationStatus =
  | 'EQUAL'
  | 'QUANTITY_DIFFERS'
  | 'ONLY_AT_BROKER'
  | 'ONLY_IN_APP'
  | 'UNREGISTERED';

export interface BrokerHolding {
  row: number;
  name: string;
  isin: string;
  quantity: number;
  averagePrice: number | null;
}

export type ReconciliationCause =
  | 'PENDING_ROW'
  | 'V1_OR_FLOWLESS_TRADE'
  | 'ACTION_NOT_APPLIED'
  | 'TRANSFER_NOT_RECORDED'
  | 'UNEXPLAINED';

export interface ReconciliationAppSide {
  openQuantity: number;
  replayedQuantity?: number | null;
  averagePrice: number | null;
  lastTrade: string | null;
}

export interface ReconciliationLine {
  stockCode: string | null;
  broker: BrokerHolding | null;
  app: ReconciliationAppSide | null;
  quantityGap: number | null;
  status: ReconciliationStatus;
  /** Present when the broker statement ISIN differs from the registry ISIN in force on statementDate (W-523). */
  isinNotice?: string | null;
  /** Likely causes computed from stored facts on `master` (W-540o). */
  likelyCauses?: ReconciliationCause[];
}

export interface HoldingsReconciliation {
  brokerName: ReconciliationBroker;
  accountHolder: string;
  statementDate: string;
  recordedThrough: string | null;
  tradeDatesAfterStatement: string[];
  lines: ReconciliationLine[];
}

export interface ExportDownloadResult {
  blob: Blob;
  filename: string;
}

export interface TradeActivityGroup {
  name?: string;
  buys: number;
  sells: number;
  boughtRupees: number;
  soldRupees: number;
}

export interface TradeActivityResponse extends TradeActivityGroup {
  chargesRupees: number;
  firstTradeOn?: string;
  byBroker: TradeActivityGroup[];
  byExchange: TradeActivityGroup[];
  byAssetType: TradeActivityGroup[];
  byMonth: TradeActivityGroup[];
  profitByStock: {
    stockCode: string;
    stockName: string | null;
    assetType: string;
    sales: number;
    soldRupees: number;
    profitRupees: number;
  }[];
  stocksWithoutProfit: string[];
}

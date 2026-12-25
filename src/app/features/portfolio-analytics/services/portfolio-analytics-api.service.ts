import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseurlService } from '@services/baseurl.service';
import { AuthService } from '@services/auth.service';
import {
  AssetAllocationResponse,
  TradeActivityResponse,
  EntityExportRequest,
  ExportDownloadResult,
  ExportEntityName,
  HoldingsReconciliation,
  PerformanceMetricsResponse,
  PortfolioSummaryResponse,
  ReconciliationBroker,
  XirrRequest,
  XirrResponse,
} from '../models/portfolio-analytics-api.models';
import { ProfitAndLossResponse } from '../models/profit-and-loss.model';

export function extractDownloadFilename(
  contentDisposition: string | null,
  fallback: string,
): string {
  if (!contentDisposition) {
    return fallback;
  }
  const parts = contentDisposition.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.toLowerCase().startsWith('filename=')) {
      const raw = trimmed.slice('filename='.length).trim();
      const unquoted =
        raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2
          ? raw.slice(1, -1)
          : raw;
      if (unquoted.length > 0) {
        return unquoted;
      }
    }
  }
  return fallback;
}

function demoProfitAndLoss(
  financialYear: string,
  accountHolderId?: string,
): ProfitAndLossResponse {
  const totals = {
    purchaseAmount: 24000,
    sellAmount: 28900,
    profit: 4850,
    brokerage: 20,
    miscCharges: 30,
  };
  return {
    financialYear,
    accountHolderId: accountHolderId ?? null,
    accountHolder: null,
    realisedProfits: {
      gainsByAssetAndSegment: accountHolderId
        ? {}
        : {
            MUTUAL_FUND: { NA: { ...totals, monthlyReport: { MAY: totals } } },
          },
    },
    heldTrades: 0,
    unknownCostSales: [],
  };
}

@Injectable({
  providedIn: 'root',
})
export class PortfolioAnalyticsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get analyticsBase(): string {
    return `${this.baseUrl.getBaseUrl()}/api/v1/me/portfolio/analytics`;
  }

  private get portfolioBase(): string {
    return `${this.baseUrl.getBaseUrl()}/api/v1/me/portfolio`;
  }

  getTradeActivity(range?: {
    from: string;
    to: string;
  }): Observable<TradeActivityResponse> {
    return this.http.get<TradeActivityResponse>(
      `${this.analyticsBase}/trade-activity`,
      { params: range ?? {} },
    );
  }

  getPortfolioSummary(): Observable<PortfolioSummaryResponse> {
    if (this.authService.isDemo()) {
      return of({
        totalInvested: 39000,
        currentPortfolioValue: null,
        totalRealizedProfit: 4850,
        totalUnrealizedProfit: null,
        overallReturnPercentage: null,
        totalTrades: 19,
        buyTrades: 14,
        sellTrades: 5,
        holdingCount: 2,
        movementCredits: 0,
        unknownCostStocks: [],
        lastUpdated: new Date().toISOString(),
      });
    }
    return this.http.get<PortfolioSummaryResponse>(
      `${this.analyticsBase}/portfolio-summary`,
    );
  }

  /** Realised profit of one financial year (`YYYY-YYYY`). With no holder, the login's own. */
  getProfitAndLoss(
    financialYear: string,
    accountHolderId?: string,
  ): Observable<ProfitAndLossResponse> {
    if (this.authService.isDemo()) {
      return of(demoProfitAndLoss(financialYear, accountHolderId));
    }
    let params = new HttpParams().set('financialYear', financialYear);
    if (accountHolderId) {
      params = params.set('accountHolderId', accountHolderId);
    }
    return this.http.get<ProfitAndLossResponse>(
      `${this.portfolioBase}/profit-and-loss`,
      { params },
    );
  }

  getAssetAllocation(): Observable<AssetAllocationResponse[]> {
    if (this.authService.isDemo()) {
      return of([
        {
          assetType: 'MUTUAL_FUND',
          investedValue: 39000,
          currentValue: null,
          percentage: 100,
        },
      ]);
    }
    return this.http.get<AssetAllocationResponse[]>(
      `${this.analyticsBase}/asset-allocation`,
    );
  }

  getPerformanceMetrics(): Observable<PerformanceMetricsResponse> {
    if (this.authService.isDemo()) {
      return of({
        totalTrades: 5,
        winCount: 4,
        lossCount: 1,
        breakevenCount: 0,
        averageProfitPerWin: 1425,
        averageLossPerLoss: 850,
        winLossRatio: 4,
        averageHoldingPeriodDays: 142,
        portfolioTurnover: 0.34,
        bestPerformingStock: {
          stockCode: 'QUANT_SMALL',
          stockName: null,
          returnPercentage: 22.4,
          absoluteReturn: 3350,
        },
        worstPerformingStock: {
          stockCode: 'SBI_BLUE',
          stockName: null,
          returnPercentage: -3.5,
          absoluteReturn: -850,
        },
      });
    }
    return this.http.get<PerformanceMetricsResponse>(
      `${this.analyticsBase}/performance-metrics`,
    );
  }

  calculateXirr(request: XirrRequest): Observable<XirrResponse> {
    if (this.authService.isDemo()) {
      const hasPrices = (request.currentPrices?.length ?? 0) > 0;
      return of({
        xirr: hasPrices ? 0.1684 : 0.142,
        xirrPercentage: hasPrices ? 16.84 : 14.2,
        calculationDate: new Date().toISOString().slice(0, 10),
        cashFlowsCount: hasPrices ? 20 : 10,
        converged: true,
        includesOpenPositions: hasPrices,
        message: hasPrices
          ? null
          : 'Left out for want of a current price: QUANT_SMALL, SBI_BLUE. Give currentPrices for them to include them.',
      });
    }
    return this.http.post<XirrResponse>(`${this.analyticsBase}/xirr`, request);
  }

  exportPortfolio(
    entityName: ExportEntityName,
    selectedColumns: string[] = [],
    queryFilters: Record<string, unknown>[] = [],
  ): Observable<ExportDownloadResult> {
    const payload: EntityExportRequest = {
      entityName,
      emailAddresses: [],
      selectedColumns,
      queryFilters,
    };
    const fallbackName =
      entityName === 'assets'
        ? 'portfolio-holdings.xlsx'
        : 'portfolio-transactions.xlsx';

    return this.http
      .post(`${this.portfolioBase}/stocks/download`, payload, {
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(
        map((response: HttpResponse<Blob>) => ({
          blob: response.body ?? new Blob(),
          filename: extractDownloadFilename(
            response.headers.get('content-disposition'),
            fallbackName,
          ),
        })),
      );
  }

  reconcileHoldings(
    brokerName: ReconciliationBroker,
    accountHolder: string,
    file: File,
  ): Observable<HoldingsReconciliation> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('brokerName', brokerName);
    formData.append('accountHolder', accountHolder.trim());

    return this.http.post<HoldingsReconciliation>(
      `${this.portfolioBase}/holdings/reconciliations`,
      formData,
    );
  }
}

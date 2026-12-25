import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountHolderService } from '@core/services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';
import { PortfolioAnalyticsComponent } from './portfolio-analytics.component';

const REPORT = {
  purchaseAmount: 10000,
  sellAmount: 13250,
  profit: 3200,
  brokerage: 20,
  miscCharges: 30,
};
const PROFIT = {
  financialYear: '2026-2027',
  accountHolderId: 'h-own',
  accountHolder: 'Asha',
  realisedProfits: {
    gainsByAssetAndSegment: {
      EQUITY: { DELIVERY: { ...REPORT, monthlyReport: { MAY: REPORT } } },
    },
  },
  heldTrades: 0,
  unknownCostSales: [
    {
      id: 's-1',
      stockCode: 'GIFTCO',
      sellDate: '2026-05-04',
      quantity: 3,
      saleValue: 900,
    },
  ],
};

describe('PortfolioAnalyticsComponent', () => {
  let component: PortfolioAnalyticsComponent;
  let fixture: ComponentFixture<PortfolioAnalyticsComponent>;
  let authSpy: {
    getUserEmail: ReturnType<typeof vi.fn>;
    isDemo: ReturnType<typeof vi.fn>;
  };
  let txnSpy: {
    getCurrentTransactions: ReturnType<typeof vi.fn>;
    getAllHoldingsWithMeta: ReturnType<typeof vi.fn>;
  };
  let apiSpy: {
    getTradeActivity: ReturnType<typeof vi.fn>;
    getPortfolioSummary: ReturnType<typeof vi.fn>;
    getAssetAllocation: ReturnType<typeof vi.fn>;
    getPerformanceMetrics: ReturnType<typeof vi.fn>;
    calculateXirr: ReturnType<typeof vi.fn>;
    exportPortfolio: ReturnType<typeof vi.fn>;
    reconcileHoldings: ReturnType<typeof vi.fn>;
    getProfitAndLoss: ReturnType<typeof vi.fn>;
  };
  let notificationSpy: { addNotification: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authSpy = {
      getUserEmail: vi.fn().mockReturnValue('investor@wealthlens.com'),
      isDemo: vi.fn().mockReturnValue(false),
    };
    txnSpy = {
      getCurrentTransactions: vi.fn().mockReturnValue(of([])),
      getAllHoldingsWithMeta: vi.fn().mockReturnValue(
        of({
          holdings: [
            {
              stockCode: 'INFY',
              stockName: 'Infosys Ltd',
              assetType: 'EQUITY',
              accountHolder: 'Self',
              quantity: 10,
              totalQuantity: 10,
              totalValue: 15000,
              price: 1500,
              brokerCharges: 20,
              miscCharges: 5,
            },
          ],
          heldTradesCount: 2,
        }),
      ),
    };
    apiSpy = {
      getTradeActivity: vi
        .fn()
        .mockReturnValue(throwError(() => ({ status: 404 }))),
      getPortfolioSummary: vi.fn().mockReturnValue(
        of({
          totalInvested: 15000,
          currentPortfolioValue: null,
          totalRealizedProfit: 3200,
          totalUnrealizedProfit: null,
          overallReturnPercentage: null,
          totalTrades: 5,
          buyTrades: 3,
          sellTrades: 2,
          holdingCount: 1,
          movementCredits: 2,
          unknownCostStocks: ['GIFTCO'],
          lastUpdated: '2026-12-06T00:00:00',
        }),
      ),
      getAssetAllocation: vi.fn().mockReturnValue(
        of([
          {
            assetType: 'EQUITY',
            investedValue: 15000,
            currentValue: null,
            percentage: 100,
          },
        ]),
      ),
      getPerformanceMetrics: vi.fn().mockReturnValue(
        of({
          totalTrades: 2,
          winCount: 2,
          lossCount: 0,
          breakevenCount: 0,
          averageProfitPerWin: 1600,
          averageLossPerLoss: 0,
          winLossRatio: null,
          averageHoldingPeriodDays: 90,
          portfolioTurnover: 0.5,
          bestPerformingStock: {
            stockCode: 'INFY',
            stockName: null,
            returnPercentage: 21.3,
            absoluteReturn: 3200,
          },
          worstPerformingStock: null,
        }),
      ),
      calculateXirr: vi.fn().mockReturnValue(
        of({
          xirr: 0.15,
          xirrPercentage: 15,
          calculationDate: '2026-12-06',
          cashFlowsCount: 4,
          converged: true,
          includesOpenPositions: false,
          message: null,
        }),
      ),
      exportPortfolio: vi.fn().mockReturnValue(
        of({
          blob: new Blob(['xlsx']),
          filename: 'portfolio-2026.xlsx',
        }),
      ),
      reconcileHoldings: vi.fn(),
      getProfitAndLoss: vi.fn().mockReturnValue(of(PROFIT)),
    };
    notificationSpy = { addNotification: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [PortfolioAnalyticsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
        { provide: AuthService, useValue: authSpy },
        { provide: TransactionService, useValue: txnSpy },
        { provide: PortfolioAnalyticsApiService, useValue: apiSpy },
        {
          provide: AccountHolderService,
          useValue: {
            getAccountHolders: () =>
              of([
                { id: 'h-own', name: 'Asha', own: true },
                { id: 'h-2', name: 'Ravi', own: false },
              ]),
          },
        },
        { provide: NotificationService, useValue: notificationSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PortfolioAnalyticsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads authoritative server summary, surfaces X-Held-Trades, and renders null valuation as unavailable', () => {
    expect(component).toBeTruthy();
    expect(component.isDemo).toBe(false);
    expect(component.isUsingServerOverview).toBe(true);
    expect(component.totalInvested).toBe(15000);
    expect(component.realizedPnl).toBe(3200);
    expect(component.currentPortfolioValue).toBeNull();
    expect(component.heldTradesCount()).toBe(2);
    expect(component.knownAccountHolders()).toEqual(['Self']);
    expect(
      component.resolveStockName(
        component.performanceMetrics()?.bestPerformingStock ?? null,
      ),
    ).toBe('Infosys Ltd');

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Live price unavailable');
    expect(text).toContain('2 trade(s) are currently held');
  });

  const group = { buys: 2, sells: 1, boughtRupees: 1200, soldRupees: 700 };
  const activity = {
    ...group,
    chargesRupees: 29,
    firstTradeOn: '2022-04-05',
    byBroker: [{ ...group, name: 'UPSTOX' }],
    byExchange: [group],
    byAssetType: [{ ...group, name: 'BOND' }],
    byMonth: [{ ...group, name: '2026-05' }],
    profitByStock: [
      {
        stockCode: 'INFY',
        stockName: null,
        assetType: 'EQUITY',
        sales: 1,
        soldRupees: 700,
        profitRupees: 48,
      },
    ],
    stocksWithoutProfit: ['UNKNOWN'],
  };

  it('uses per-holder trade dates including explicit nulls without downloading transactions', () => {
    txnSpy.getCurrentTransactions.mockClear();
    apiSpy.getTradeActivity.mockReturnValue(of(activity));
    txnSpy.getAllHoldingsWithMeta.mockReturnValue(
      of({
        heldTradesCount: 0,
        holdings: [
          {
            stockCode: 'INFY',
            accountHolder: 'Self',
            totalValue: 500,
            quantity: 2,
            firstTradedOn: '2024-02-01',
            lastTradedOn: '2025-04-02',
          },
          {
            stockCode: 'INFY',
            accountHolder: 'Family',
            totalValue: 100,
            quantity: 1,
            firstTradedOn: null,
            lastTradedOn: null,
          },
        ],
      }),
    );
    component.refresh();
    component.setActiveTab('holdings');
    expect(
      component.apiHoldings().map((h) => [h.firstDate, h.lastDate]),
    ).toEqual([
      ['2024-02-01', '2025-04-02'],
      ['N/A', 'N/A'],
    ]);
    expect(txnSpy.getCurrentTransactions).not.toHaveBeenCalled();
  });

  it('renders server groups and delivery profits without loading trade pages on the overview or tax tab', () => {
    txnSpy.getCurrentTransactions.mockClear();
    apiSpy.getTradeActivity.mockReturnValue(of(activity));
    component.refresh();
    fixture.detectChanges();
    expect(component.visibleTrades).toBe(3);
    expect(component.totalInvested).toBe(15000);
    expect(component.totalCharges).toBe(29);
    expect(component.earliestTradeDate).toBe('2022-04-05');
    expect(component.brokerData['labels']).toEqual(['UPSTOX']);
    expect(component.exchangeData['labels']).toEqual(['Unknown']);
    expect(component.activityData['labels']).toEqual(['2026-05']);
    expect(component.winners[0].gain).toBe(48);
    expect(component.sellCountFor('INFY')).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('UNKNOWN');
    component.setActiveTab('tax');
    expect(txnSpy.getCurrentTransactions).not.toHaveBeenCalled();
    txnSpy.getCurrentTransactions.mockReturnValue(
      of([{ stockCode: 'INFY', transactionDate: '2023-01-01' }]),
    );
    component.setActiveTab('holdings');
    expect(component.apiHoldings()[0].firstDate).toBe('2023-01-01');
    component.setActiveTab('overview');
    component.setActiveTab('holdings');
    expect(txnSpy.getCurrentTransactions).toHaveBeenCalledTimes(1);
  });

  it('uses the inclusive range, cancels stale requests and restores all-time figures from memory', () => {
    apiSpy.getTradeActivity.mockReturnValue(of(activity));
    component.refresh();
    const slow = new Subject<unknown>();
    apiSpy.getTradeActivity.mockReturnValueOnce(slow);
    component.setDatePreset('30d');
    component.from = '2026-04-01';
    component.to = '2026-04-30';
    component.setDatePreset('custom');
    expect(slow.observed).toBe(false);
    expect(apiSpy.getTradeActivity).toHaveBeenLastCalledWith({
      from: component.from,
      to: component.to,
    });
    expect(component.totalInvested).toBe(1200);
    expect(component.assetAllocData['labels']).toEqual(['BOND']);
    expect(component.realizedPnl).toBeNull();
    apiSpy.getTradeActivity.mockClear();
    component.resetFilters();
    expect(component.totalInvested).toBe(15000);
    expect(apiSpy.getTradeActivity).not.toHaveBeenCalled();
  });

  it('does not download every trade when the aggregate service has a transient error', () => {
    txnSpy.getCurrentTransactions.mockClear();
    apiSpy.getTradeActivity.mockReturnValue(
      throwError(() => ({ status: 503 })),
    );
    component.refresh();
    expect(component.historyUnavailable()).toBe(true);
    expect(txnSpy.getCurrentTransactions).not.toHaveBeenCalled();
  });

  it('shows the all-time summary before the trade history finishes', () => {
    const history = new Subject<unknown>();
    txnSpy.getCurrentTransactions.mockReturnValueOnce(history);
    component.refresh();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'All-time portfolio summary',
    );
    expect(fixture.nativeElement.textContent).toContain('15,000.00');
    history.next([
      { transactionDate: '2025-03-03' },
      { transactionDate: '2021-01-01' },
    ]);
    history.complete();
    expect(component.earliestTradeDate).toBe('2021-01-01');
    expect(component.loading()).toBe(false);
  });

  it('renders the dashboard while performance loads and retries only that request', () => {
    const performance = new Subject<unknown>();
    apiSpy.getPerformanceMetrics.mockReturnValueOnce(performance);
    component.refresh();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Loading performance metrics',
    );
    expect(fixture.nativeElement.textContent).toContain('15,000.00');
    expect(
      fixture.nativeElement.querySelector('app-xirr-calculator-panel'),
    ).toBeTruthy();
    performance.error(new Error('offline'));
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('[role="status"] ui-button button')
      .click();
    fixture.detectChanges();
    expect(component.analyticsErrors()).toEqual([]);
    expect(component.performanceMetrics()?.totalTrades).toBe(2);
    expect(txnSpy.getCurrentTransactions).toHaveBeenCalledTimes(2);
    expect(txnSpy.getAllHoldingsWithMeta).toHaveBeenCalledTimes(2);
    expect(apiSpy.getPerformanceMetrics).toHaveBeenCalledTimes(3);
  });

  it('keeps date filters intact when summary and allocation arrive late', () => {
    const summary = new Subject<unknown>();
    const allocation = new Subject<unknown>();
    const original = component.portfolioSummary;
    apiSpy.getPortfolioSummary.mockReturnValueOnce(summary);
    apiSpy.getAssetAllocation.mockReturnValueOnce(allocation);
    component.refresh();
    component.setDatePreset('30d');
    const chart = component.assetAllocData;
    summary.next(original);
    allocation.next([{ assetType: 'BOND', investedValue: 100 }]);
    expect(component.assetAllocData).toBe(chart);
    expect(component.realizedPnl).toBeNull();
    component.resetFilters();
    expect(component.realizedPnl).toBe(3200);
    expect(component.assetAllocData['labels']).toEqual(['BOND']);
  });

  it('updates all-time figures on a late summary without recalculating movers', async () => {
    const summary = new Subject<unknown>();
    const original = component.portfolioSummary;
    apiSpy.getPortfolioSummary.mockReturnValueOnce(summary);
    component.refresh();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(
      'Loading portfolio summary',
    );
    const movers = component.winners;
    summary.next(original);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('15,000.00');
    expect(component.realizedPnl).toBe(3200);
    expect(component.winners).toBe(movers);
  });

  it('reuses realized XIRR across tabs until the portfolio refreshes', () => {
    expect(apiSpy.calculateXirr).toHaveBeenCalledTimes(1);
    component.setActiveTab('tax');
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    component.setActiveTab('overview');
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(apiSpy.calculateXirr).toHaveBeenCalledTimes(1);
    component.refresh();
    fixture.detectChanges();
    expect(apiSpy.calculateXirr).toHaveBeenCalledTimes(2);
  });

  it('keeps server figures but hides charge leakage if complete history is unavailable', () => {
    txnSpy.getCurrentTransactions.mockReturnValueOnce(
      throwError(() => new Error('History exceeds the download limit.')),
    );
    component.refresh();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'History exceeds the download limit.',
    );
    expect(fixture.nativeElement.textContent).toContain('15,000.00');
    expect(fixture.nativeElement.textContent).not.toContain(
      'Charges Leakage Impact',
    );
  });

  it('ignores stale responses from a previous refresh', () => {
    const summary = new Subject<unknown>();
    apiSpy.getPortfolioSummary.mockReturnValueOnce(summary);
    component.refresh();
    component.refresh();
    summary.next({ totalInvested: 1 });
    expect(component.portfolioSummary?.totalInvested).toBe(15000);
  });

  it('shows inline error for real users on API failure and NEVER falls back to mock data', () => {
    txnSpy.getAllHoldingsWithMeta.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Backend unavailable' } })),
    );
    component.refresh();
    fixture.detectChanges();

    expect(component.isDemo).toBe(false);
    expect(component.loadError()).toContain('Backend unavailable');
    expect(component.apiHoldings()).toEqual([]);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Unable to load portfolio data');
    expect(text).not.toContain('QUANT SMALL CAP');
  });

  it('shows the server profit on the Realised Profit tab, with unknown-cost sales apart', () => {
    component.setActiveTab('tax');
    fixture.detectChanges();

    expect(apiSpy.getProfitAndLoss).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}-\d{4}$/),
      undefined,
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('3,200.00');
    expect(text).toContain('Equity · Delivery');
    expect(text).toContain('Sales with unknown cost');
    expect(text).toContain('See your tax in Tax Filing');
    expect(text).not.toContain('client FIFO');
  });

  it('shows no realised profit figure for a date range', () => {
    component.setDatePreset('30d');
    fixture.detectChanges();
    expect(component.realizedPnl).toBeNull();
  });

  it('triggers JWT-scoped Excel export for real users and blocks export in Demo mode', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    component.exportData('assets');
    expect(apiSpy.exportPortfolio).toHaveBeenCalledWith('assets');
    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Export ready',
      'Downloaded portfolio-2026.xlsx',
      'success',
      '/portfolio-analytics',
    );

    apiSpy.exportPortfolio.mockClear();
    component.isDemo = true;
    component.exportData('transactions');
    expect(apiSpy.exportPortfolio).not.toHaveBeenCalled();
  });
});

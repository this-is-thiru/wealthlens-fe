import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { Subject, of, throwError } from 'rxjs';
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
      getPortfolioSummary: vi.fn().mockReturnValue(
        of({
          totalInvested: 15000,
          unknownCostStocks: [],
          movementCredits: 0,
          currentPortfolioValue: null,
          totalRealizedProfit: 3200,
          totalUnrealizedProfit: null,
          overallReturnPercentage: null,
          totalTrades: 5,
          buyTrades: 3,
          sellTrades: 2,
          holdingCount: 1,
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
    expect(txnSpy.getCurrentTransactions).not.toHaveBeenCalled();
    expect(component.portfolioSummary()?.totalInvested).toBe(15000);
    expect(component.portfolioSummary()?.totalRealizedProfit).toBe(3200);
    expect(txnSpy.getAllHoldingsWithMeta).not.toHaveBeenCalled();
    expect(apiSpy.calculateXirr).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Live price unavailable',
    );
    component.selectTab('holdings');
    fixture.detectChanges();
    expect(component.heldTradesCount()).toBe(2);
    expect(component.knownAccountHolders()).toEqual(['Self']);
    expect(
      component.resolveStockName(
        component.performanceMetrics()?.bestPerformingStock ?? null,
      ),
    ).toBe('Infosys Ltd');

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('2 trade(s) are currently held');
  });

  it('shows the server profit on the Realised Profit tab, with unknown-cost sales apart', () => {
    component.selectTab('tax');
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

  it('loads trade dates only for Realised Profit and reuses the earliest date', () => {
    txnSpy.getCurrentTransactions.mockReturnValue(
      of([
        { transactionDate: '2026-04-01' },
        { transactionDate: '2022-03-31' },
      ]),
    );
    component.selectTab('tax');
    expect(component.tradeHistory.data()?.earliest).toBe('2022-03-31');
    component.selectTab('overview');
    component.selectTab('tax');
    expect(txnSpy.getCurrentTransactions).toHaveBeenCalledTimes(1);
    expect(txnSpy.getAllHoldingsWithMeta).not.toHaveBeenCalled();
  });

  it('shows inline error for real users on API failure and NEVER falls back to mock data', () => {
    txnSpy.getAllHoldingsWithMeta.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Backend unavailable' } })),
    );
    component.selectTab('holdings');
    fixture.detectChanges();

    expect(component.isDemo).toBe(false);
    expect(component.holdings.error()).toContain('Backend unavailable');
    expect(component.apiHoldings()).toEqual([]);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Unable to load holdings');
    expect(text).not.toContain('QUANT SMALL CAP');
  });

  it('shows the summary while performance is pending and retries only the failed request', () => {
    const slow = new Subject<unknown>();
    apiSpy.getPerformanceMetrics.mockReturnValueOnce(slow);
    const fresh = TestBed.createComponent(PortfolioAnalyticsComponent);
    fresh.detectChanges();
    const root: HTMLElement = fresh.nativeElement;
    expect(root.textContent).toContain('15,000.00');
    expect(root.textContent).toContain('Loading performance metrics');
    expect(root.textContent).toContain('100%');
    slow.error(new Error('offline'));
    fresh.detectChanges();
    root
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Retry performance metrics"]',
      )!
      .click();
    fresh.detectChanges();
    expect(root.textContent).toContain('2 closed outcome');
    expect(apiSpy.getPortfolioSummary).toHaveBeenCalledTimes(2);
    expect(apiSpy.getAssetAllocation).toHaveBeenCalledTimes(2);
    expect(apiSpy.getPerformanceMetrics).toHaveBeenCalledTimes(3);
    expect(txnSpy.getAllHoldingsWithMeta).not.toHaveBeenCalled();
  });
  it('loads holdings once when opening the price editor and shares them with both tabs', () => {
    const root: HTMLElement = fixture.nativeElement;
    Array.from(root.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Include open positions'))!
      .click();
    fixture.detectChanges();
    expect(root.querySelector('#xirr-price-0')).toBeTruthy();
    component.selectTab('holdings');
    component.selectTab('reconcile');
    expect(txnSpy.getAllHoldingsWithMeta).toHaveBeenCalledTimes(1);
    expect(apiSpy.calculateXirr).not.toHaveBeenCalled();
  });
  it('clears stale totals on failure without reconstructing them from trades', () => {
    apiSpy.getPortfolioSummary.mockReturnValueOnce(
      throwError(() => new Error('offline')),
    );
    component.refresh();
    fixture.detectChanges();
    expect(component.portfolioSummary()).toBeNull();
    expect(component.performanceMetrics()).toBeTruthy();
    expect(txnSpy.getCurrentTransactions).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('a[href="/tax-filing"]'),
    ).toBeTruthy();
  });
  it('renders a zero valuation, exclusions and server weights unchanged', () => {
    apiSpy.getPortfolioSummary.mockReturnValueOnce(
      of({
        ...component.portfolioSummary(),
        currentPortfolioValue: 0,
        unknownCostStocks: ['ABC'],
        movementCredits: 2,
      }),
    );
    apiSpy.getAssetAllocation.mockReturnValueOnce(
      of([
        {
          assetType: 'EQUITY',
          investedValue: 15000,
          currentValue: null,
          percentage: 37.25,
        },
      ]),
    );
    component.refresh();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('37.25%');
    expect(text).toContain('ABC');
    expect(text).toContain('₹0.00');
    expect(text).not.toContain('Live price unavailable');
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

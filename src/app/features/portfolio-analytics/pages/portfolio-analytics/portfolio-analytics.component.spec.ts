import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { of, throwError } from 'rxjs';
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

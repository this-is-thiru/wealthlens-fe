import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { AccountHolderService } from '@core/services/account-holder.service';
import { LivePriceService } from '@services/live-price.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { PendingTradeService } from '../../../investments-tracking/services/pending-trade.service';
import { TaxFilingService } from '../../services/tax-filing.service';
import { TaxFilingComponent } from './tax-filing.component';

describe('TaxFilingComponent (aligned)', () => {
  let component: TaxFilingComponent;
  let fixture: ComponentFixture<TaxFilingComponent>;

  const isDemoSignal = signal(false);
  const userEmailSignal = signal<string | null>('investor@wealthlens.com');

  let txServiceMock: {
    getCurrentTransactions: ReturnType<typeof vi.fn>;
  };
  let pendingTradeMock: {
    list: ReturnType<typeof vi.fn>;
  };
  let livePriceMock: {
    fetchPrices: ReturnType<typeof vi.fn>;
    getGoogleSheetUrl: ReturnType<typeof vi.fn>;
  };
  let taxServiceMock: {
    getProfiles: ReturnType<typeof vi.fn>;
    getCapitalGains: ReturnType<typeof vi.fn>;
    getHeldAssets: ReturnType<typeof vi.fn>;
    downloadHeldAssetsWorkbook: ReturnType<typeof vi.fn>;
  };

  function createComponent(): void {
    fixture = TestBed.createComponent(TaxFilingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    isDemoSignal.set(false);
    userEmailSignal.set('investor@wealthlens.com');

    txServiceMock = {
      getCurrentTransactions: vi.fn().mockReturnValue(
        of([
          {
            id: 1,
            rowId: 'r-1',
            email: 'investor@wealthlens.com',
            stockName: 'RELIANCE',
            stockCode: 'RELIANCE',
            assetType: 'EQUITY',
            exchangeName: 'NSE',
            brokerName: 'ZERODHA',
            quantity: 100,
            transactionType: 'BUY',
            price: 1000,
            totalValue: 100000,
            transactionDate: '2024-08-01',
          },
          {
            id: 2,
            rowId: 'r-2',
            email: 'investor@wealthlens.com',
            stockName: 'RELIANCE',
            stockCode: 'RELIANCE',
            assetType: 'EQUITY',
            exchangeName: 'NSE',
            brokerName: 'ZERODHA',
            quantity: 50,
            transactionType: 'SELL',
            price: 1200,
            totalValue: 60000,
            transactionDate: '2024-10-01',
          },
        ]),
      ),
    };

    pendingTradeMock = {
      list: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { number: 0, size: 200, totalElements: 0, totalPages: 0 },
        }),
      ),
    };

    livePriceMock = {
      fetchPrices: vi.fn().mockReturnValue(of(new Map<string, number>())),
      getGoogleSheetUrl: vi.fn().mockReturnValue(''),
    };

    taxServiceMock = {
      getProfiles: vi.fn().mockReturnValue(
        of([
          {
            id: 'p-1',
            name: 'Thiru',
            maskedPan: 'XXXXX1234F',
            kind: 'INDIVIDUAL',
            dateOfBirth: '1992-05-10',
            residentialStatus: 'RESIDENT',
            disability: null,
            dateOfDeath: null,
            accountHolderId: 'h-1',
          },
        ]),
      ),
      getCapitalGains: vi.fn().mockReturnValue(
        of({
          realised: [],
          heldAsOf: null,
          held: [],
        }),
      ),
      getHeldAssets: vi
        .fn()
        .mockReturnValue(of({ asOf: '2026-03-31', lots: [], totals: [] })),
      downloadHeldAssetsWorkbook: vi.fn().mockReturnValue(of(new Blob())),
    };

    await TestBed.configureTestingModule({
      imports: [TaxFilingComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        providePrimeNG(),
        {
          provide: AuthService,
          useValue: {
            isDemo: isDemoSignal,
            userEmail: userEmailSignal,
          },
        },
        { provide: TransactionService, useValue: txServiceMock },
        { provide: PendingTradeService, useValue: pendingTradeMock },
        { provide: LivePriceService, useValue: livePriceMock },
        { provide: TaxFilingService, useValue: taxServiceMock },
        {
          provide: AccountHolderService,
          useValue: { getAccountHolders: vi.fn().mockReturnValue(of([])) },
        },
        {
          provide: NotificationService,
          useValue: { addNotification: vi.fn() },
        },
      ],
    }).compileComponents();
  });

  it('loads profiles and server-computed capital gains, and supports 3-tab switching', () => {
    createComponent();

    expect(taxServiceMock.getProfiles).toHaveBeenCalledTimes(1);
    expect(taxServiceMock.getCapitalGains).toHaveBeenCalledWith(
      'p-1',
      component.selectedTaxYear(),
    );
    expect(component.activeTab).toBe('summary');

    component.setActiveTab('profiles');
    expect(component.activeTab).toBe('profiles');

    component.setActiveTab('held-assets');
    expect(component.activeTab).toBe('held-assets');
  });

  it('never silently falls back to mock transactions on API failure for real users', () => {
    txServiceMock.getCurrentTransactions.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Portfolio API unavailable' } })),
    );
    createComponent();

    expect(component.loadError).toBe('Portfolio API unavailable');
    expect(component.portfolioTransactions).toHaveLength(0);
    expect(component.hasRows).toBe(false);
  });

  it('never fabricates prices in Tax-Loss Harvesting when live prices are unavailable for real users (Q2)', () => {
    createComponent();

    expect(component.livePricesRequiredForTlh).toBe(true);
    expect(component.harvestOpportunities).toHaveLength(0);
    expect(component.totalHarvestableLoss).toBe(0);
    expect(component.potentialTaxSavings).toBe(0);
  });

  it('computes post-Budget 2024 STCG (20%) for FY 2024-25 and pre-Budget (15%) for FY 2023-24', () => {
    createComponent();

    // 50 shares bought at 1000, sold at 1200 => STCG 10,000 => 20% = 2,000
    expect(component.capitalGains.stcg).toBe(10000);
    expect(component.estimatedTax).toBe(2000);

    // Pre-Budget FY 2023-24 rate check
    component.selectedFy = '2023-24';
    expect(
      (
        component as unknown as {
          computeEstimatedTax: (s: typeof component.capitalGains) => number;
        }
      ).computeEstimatedTax(component.capitalGains),
    ).toBe(1500);
  });

  it('uses deterministic Demo transactions in Demo mode without calling TransactionService', () => {
    isDemoSignal.set(true);
    createComponent();

    expect(txServiceMock.getCurrentTransactions).not.toHaveBeenCalled();
    expect(pendingTradeMock.list).not.toHaveBeenCalled();
    expect(component.portfolioTransactions.length).toBeGreaterThan(0);
    expect(component.livePricesRequiredForTlh).toBe(false);
  });

  it('includes the 4th ITR Workspace tab and switches activeTab to workspace', () => {
    createComponent();

    expect(component.tabItems.map((t) => t.value)).toEqual([
      'summary',
      'profiles',
      'held-assets',
      'workspace',
    ]);
    component.setActiveTab('workspace');
    expect(component.activeTab).toBe('workspace');
  });
});

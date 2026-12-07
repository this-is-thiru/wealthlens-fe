import type { MockedObject } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';

import {
  PortfolioStocksComponent,
  PortfolioStockRow,
} from './portfolio-stocks.component';
import { TransactionsResponse } from '@models/transactions-response.model';
import { TransactionService } from '@services/transaction.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';

describe('PortfolioStocksComponent', () => {
  let component: PortfolioStocksComponent;
  let fixture: ComponentFixture<PortfolioStocksComponent>;
  let mockTransactionService: MockedObject<TransactionService>;

  beforeEach(async () => {
    mockTransactionService = {
      getAllHoldingsWithMeta: vi
        .fn()
        .mockName('TransactionService.getAllHoldingsWithMeta'),
      searchAssetsWithMeta: vi
        .fn()
        .mockName('TransactionService.searchAssetsWithMeta'),
      searchStocksByDateRangeWithMeta: vi
        .fn()
        .mockName('TransactionService.searchStocksByDateRangeWithMeta'),
      getTransactionsByStock: vi
        .fn()
        .mockName('TransactionService.getTransactionsByStock'),
    } as unknown as MockedObject<TransactionService>;

    await TestBed.configureTestingModule({
      imports: [
        PortfolioStocksComponent,
        CommonModule,
        DecimalPipe,
        LucideIconsModule,
        ExpansionPanelComponent,
        PrimeNgModule,
      ],
      providers: [
        { provide: TransactionService, useValue: mockTransactionService },
        MessageService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PortfolioStocksComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load holdings and X-Held-Trades count on init (P3, Q3)', () => {
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({
        holdings: [
          {
            stockCode: 'AAPL',
            stockName: 'Apple Inc',
            assetType: 'EQUITY',
            brokerName: 'ZERODHA',
            totalQuantity: 10,
            quantity: 10,
            totalValue: 1000,
            price: 100,
            brokerCharges: 5,
            miscCharges: 2,
          },
          {
            stockCode: 'NO_BROKER',
            stockName: 'No Broker Ltd',
            assetType: 'EQUITY',
            totalQuantity: 5,
            quantity: 5,
            totalValue: 500,
            price: 100,
          },
        ],
        heldTradesCount: 3,
      }),
    );
    component.userEmail = 'user@example.com';

    component.ngOnInit();

    expect(component.holdings).toHaveLength(2);
    expect(component.heldTradesHeaderCount).toBe(3);

    // P2: Server-side broker filter sends snake_case broker_name with isDateField: false
    mockTransactionService.searchAssetsWithMeta.mockReturnValue(
      of({
        holdings: [
          {
            stockCode: 'AAPL',
            stockName: 'Apple Inc',
            assetType: 'EQUITY',
            brokerName: 'ZERODHA',
            totalQuantity: 10,
            quantity: 10,
            totalValue: 1000,
            price: 100,
          },
        ],
        heldTradesCount: 3,
      }),
    );
    component.filterBroker = 'ZERODHA';
    component.applyFilters();
    expect(mockTransactionService.searchAssetsWithMeta).toHaveBeenCalledWith(
      'user@example.com',
      [
        {
          filterKey: 'broker_name',
          operation: 'EQUALS',
          value: 'ZERODHA',
          isDateField: false,
        },
      ],
    );
    expect(component.filteredHoldings.map((h) => h.stockCode)).toEqual([
      'AAPL',
    ]);
  });

  it('calls server-side POST /stocks/search when date range is provided and validates inverted range', () => {
    mockTransactionService.searchStocksByDateRangeWithMeta.mockReturnValue(
      of({
        holdings: [
          {
            stockCode: 'INFY',
            stockName: 'Infosys',
            assetType: 'EQUITY',
            brokerName: 'ZERODHA',
            totalQuantity: 5,
            quantity: 5,
            totalValue: 7500,
            price: 1500,
          },
        ],
        heldTradesCount: 1,
      }),
    );
    component.userEmail = 'user@example.com';
    component.filterStartDate = '2026-04-01';
    component.filterEndDate = '2025-04-01';
    component.applyFilters();
    expect(
      mockTransactionService.searchStocksByDateRangeWithMeta,
    ).not.toHaveBeenCalled();
    expect(component.loadError).toContain('From date');

    component.filterStartDate = '2025-04-01';
    component.filterEndDate = '2026-03-31';
    component.applyFilters();
    expect(
      mockTransactionService.searchStocksByDateRangeWithMeta,
    ).toHaveBeenCalledWith('user@example.com', '2025-04-01', '2026-03-31');
    expect(component.filteredHoldings.map((h) => h.stockCode)).toEqual([
      'INFY',
    ]);
  });

  it('should fetch transactions on expand and clear cache on refresh (P1)', () => {
    const holding: PortfolioStockRow = {
      stockCode: 'AAPL',
      stockName: 'Apple Inc',
      assetType: 'EQUITY',
      totalBought: 10,
      totalSold: 0,
      netHeld: 10,
      totalInvested: 1000,
      totalSoldValue: 0,
      netInvested: 1000,
      txnCount: 1,
      avgPrice: 100,
      totalCharges: 0,
      sharePercent: 100,
    };
    component.userEmail = 'user@example.com';
    component.holdings = [holding];
    component.expandedRows = { AAPL: true };
    mockTransactionService.getTransactionsByStock.mockReturnValue(
      of([
        {
          stockCode: 'AAPL',
          transactionType: 'BUY',
          quantity: 10,
          price: 100,
          totalValue: 1000,
          transactionDate: '2024-01-01',
          brokerName: 'ZERODHA',
          brokerCharges: 0,
          miscCharges: 0,
        },
      ] as unknown as TransactionsResponse[]),
    );
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({ holdings: [], heldTradesCount: 0 }),
    );

    component.onRowExpand({ data: holding });
    expect(component.stockTransactions['AAPL']).toHaveLength(1);

    component.refresh();
    expect(component.stockTransactions).toEqual({});
    expect(component.expandedRows).toEqual({});
  });

  it('should surface inline loadError when holdings fail to load (P4)', () => {
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { detail: 'Holdings service unavailable' },
          }),
      ),
    );
    component.userEmail = 'user@example.com';

    component.loadHoldings();

    expect(component.loadError).toBe('Holdings service unavailable');
    expect(component.loading).toBe(false);
  });
});

import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import type { MockedObject } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';

import {
  PortfolioStocksComponent,
  PortfolioStockRow,
} from './portfolio-stocks.component';
import { TransactionsResponse } from '@models/transactions-response.model';
import { HoldingsWithMeta } from '@models/asset-request.model';
import { TransactionService } from '@services/transaction.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';

describe('PortfolioStocksComponent', () => {
  let component: PortfolioStocksComponent;
  let fixture: ComponentFixture<PortfolioStocksComponent>;
  let mockTransactionService: MockedObject<TransactionService>;

  const getHoldingEntry = vi.fn();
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
      searchTransactionsPage: vi.fn(),
      getTransactionsByStock: vi
        .fn()
        .mockName('TransactionService.getTransactionsByStock'),
      exportPortfolioStocks: vi
        .fn()
        .mockName('TransactionService.exportPortfolioStocks'),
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
        { provide: PortfolioWorkflowsService, useValue: { getHoldingEntry } },
        { provide: TransactionService, useValue: mockTransactionService },
        MessageService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PortfolioStocksComponent);
    component = fixture.componentInstance;
  });

  it('keeps distinct lots and zero cost even when price and quantity are nonzero', () => {
    const lot = {
      stockCode: 'INFY',
      stockName: 'Infosys',
      assetType: 'EQUITY',
      quantity: 2,
      price: 95,
      totalValue: 0,
    };
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({ holdings: [lot, { ...lot, totalValue: 170 }], heldTradesCount: 0 }),
    );
    component.userEmail = 'user@example.com';
    component.ngOnInit();
    const rows = component.holdings();
    expect(rows).toHaveLength(2);
    expect(rows[0].rowKey).not.toBe(rows[1].rowKey);
    expect(rows[1]).toMatchObject({
      totalInvested: 0,
      avgPrice: 95,
      quantity: 2,
    });
  });
  it('opens the UPSTOX gold bond acquisition without requiring a BUY trade', () => {
    const stockName = '2.50%GOLDBONDS2032SR-IV';
    const holding: HoldingsWithMeta['holdings'][number] = {
      stockName,
      stockCode: 'SGB',
      assetType: 'GOLD_BOND',
      brokerName: 'UPSTOX',
      quantity: 1,
      price: 100,
      totalValue: 100,
      daysHeld: { lot: 1028 },
      maturityDate: '2032-02-21',
      acquisitions: [{ kind: 'MOVEMENT', id: 'credit' }],
    };
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({ holdings: [holding], heldTradesCount: 0 }),
    );
    getHoldingEntry.mockReturnValue(
      of({
        ...holding,
        kind: 'MOVEMENT',
        id: 'credit',
        direction: 'CREDIT',
        reasonCode: 'IPO_CREDIT',
        cashRecord: 'NOT_RECORDED',
      }),
    );
    component.userEmail = 'person@example.com';
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    root
      .querySelector<HTMLButtonElement>('button[aria-label="Toggle Row"]')!
      .click();
    fixture.detectChanges();
    expect(getHoldingEntry).toHaveBeenCalledWith('credit');
    expect(
      mockTransactionService.getTransactionsByStock,
    ).not.toHaveBeenCalled();
    expect(root.textContent).toContain('IPO_CREDIT');
    expect(root.textContent).toContain('Maturity 2032-02-21');
    expect(root.textContent).toContain('1028d');
    expect(root.textContent).not.toContain('No BUY');
  });
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads holdings, excludes 0-qty lots, preserves server values, and filters by broker server-side', () => {
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({
        holdings: [
          {
            stockCode: 'AAPL',
            stockName: 'Apple Inc',
            assetType: 'EQUITY',
            brokerName: 'ZERODHA',
            accountHolder: 'Thiru',
            accountHolderId: 'h-1',
            totalQuantity: 10,
            quantity: 10,
            totalValue: 1000,
            price: 100,
            brokerCharges: 5,
            miscCharges: 2,
          },
          {
            stockCode: 'SOLD_OUT',
            stockName: 'Sold Out Ltd',
            assetType: 'EQUITY',
            brokerName: 'ZERODHA',
            quantity: 0,
            totalValue: 0,
            price: 100,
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

    expect(component.holdings()).toHaveLength(2);
    expect(component.heldTradesHeaderCount()).toBe(3);
    expect(component.holdings()[0].totalInvested).toBe(1000);

    // Search matches stock name, code, broker, holder, and asset type
    component.searchQuery = 'apple';
    component.applyFilters();
    expect(component.filteredHoldings().map((h) => h.stockCode)).toEqual([
      'AAPL',
    ]);
    component.searchQuery = '';

    // Server-side broker filter sends snake_case broker_name with isDateField: false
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
          {
            stockCode: 'FULLY_SOLD',
            stockName: 'Fully Sold Corp',
            assetType: 'EQUITY',
            brokerName: 'ZERODHA',
            quantity: 0,
            totalValue: 0,
            price: 50,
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
    expect(component.filteredHoldings().map((h) => h.stockCode)).toEqual([
      'AAPL',
    ]);
  });

  it('refines a server result locally and cancels a pending search on reset without reloading the snapshot', () => {
    component.userEmail = 'user@example.com';
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({ holdings: [], heldTradesCount: 3 }),
    );
    component.loadHoldings();
    mockTransactionService.searchAssetsWithMeta.mockReturnValue(
      of({ holdings: [], heldTradesCount: 1 }),
    );
    component.filterBroker = 'ZERODHA';
    component.applyFilters();
    component.searchQuery = 'INFY';
    component.applyFilters();
    expect(mockTransactionService.searchAssetsWithMeta).toHaveBeenCalledTimes(
      1,
    );
    const slow = new Subject<HoldingsWithMeta>();
    mockTransactionService.searchAssetsWithMeta.mockReturnValueOnce(slow);
    component.filterBroker = 'UPSTOX';
    component.applyFilters();
    expect(slow.observed).toBe(true);
    component.resetFilters();
    expect(slow.observed).toBe(false);
    expect(component.heldTradesHeaderCount()).toBe(3);
    expect(component.loading()).toBe(false);
    expect(mockTransactionService.getAllHoldingsWithMeta).toHaveBeenCalledTimes(
      1,
    );
  });

  it('cancels stale in-flight filter responses via switchMap', () => {
    const first$ = new Subject<HoldingsWithMeta>();
    const second$ = new Subject<HoldingsWithMeta>();
    mockTransactionService.searchAssetsWithMeta
      .mockReturnValueOnce(first$)
      .mockReturnValueOnce(second$);

    component.userEmail = 'user@example.com';
    component.filterBroker = 'ZERODHA';
    component.applyFilters();

    component.filterBroker = 'UPSTOX';
    component.applyFilters();

    // Emit newer response first, then older stale response
    second$.next({
      holdings: [
        {
          stockCode: 'TCS',
          stockName: 'TCS Ltd',
          assetType: 'EQUITY',
          brokerName: 'UPSTOX',
          quantity: 4,
          totalValue: 16000,
          price: 4000,
        },
      ],
      heldTradesCount: 0,
    });
    first$.next({
      holdings: [
        {
          stockCode: 'STALE',
          stockName: 'Stale Ltd',
          assetType: 'EQUITY',
          brokerName: 'ZERODHA',
          quantity: 1,
          totalValue: 100,
          price: 100,
        },
      ],
      heldTradesCount: 0,
    });

    expect(component.filteredHoldings().map((h) => h.stockCode)).toEqual([
      'TCS',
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
    expect(component.filterError).toContain('From date');

    component.filterStartDate = '2025-04-01';
    component.filterEndDate = '2026-03-31';
    component.applyFilters();
    expect(
      mockTransactionService.searchStocksByDateRangeWithMeta,
    ).toHaveBeenCalledWith('user@example.com', '2025-04-01', '2026-03-31');
    expect(component.filteredHoldings().map((h) => h.stockCode)).toEqual([
      'INFY',
    ]);
  });

  it('keys expanded rows by composite rowKey and scopes transactions to that row broker', () => {
    const zerodhaRow: PortfolioStockRow = {
      rowKey: 'AAPL::ZERODHA::h-1',
      stockCode: 'AAPL',
      stockName: 'Apple Inc',
      assetType: 'EQUITY',
      brokerName: 'ZERODHA',
      accountHolder: 'Own',
      accountHolderId: 'h-1',
      quantity: 10,
      totalInvested: 1000,
      avgPrice: 100,
      lots: [],
    };
    const upstoxRow: PortfolioStockRow = {
      ...zerodhaRow,
      rowKey: 'AAPL::UPSTOX::h-1',
      brokerName: 'UPSTOX',
    };
    component.userEmail = 'user@example.com';
    component.holdings.set([zerodhaRow, upstoxRow]);
    component.expandedRows = { [zerodhaRow.rowKey]: true };
    mockTransactionService.searchTransactionsPage.mockReturnValue(
      of({
        page: { number: 0, totalPages: 3, totalElements: 51, size: 25 },
        content: [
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
          {
            stockCode: 'AAPL',
            transactionType: 'BUY',
            quantity: 5,
            price: 110,
            totalValue: 550,
            transactionDate: '2024-02-01',
            brokerName: 'UPSTOX',
            brokerCharges: 0,
            miscCharges: 0,
          },
        ] as unknown as TransactionsResponse[],
      }),
    );
    mockTransactionService.getAllHoldingsWithMeta.mockReturnValue(
      of({ holdings: [], heldTradesCount: 0 }),
    );

    component.onRowExpand({ data: zerodhaRow });
    expect(component.stockTransactions()[zerodhaRow.rowKey]).toHaveLength(1);
    expect(component.stockTransactions()[zerodhaRow.rowKey][0].brokerName).toBe(
      'ZERODHA',
    );
    expect(component.stockTransactions()[upstoxRow.rowKey]).toBeUndefined();

    expect(
      mockTransactionService.getTransactionsByStock,
    ).not.toHaveBeenCalled();
    expect(component.tradePages()[zerodhaRow.rowKey].totalPages).toBe(3);
    const slow = new Subject<never>();
    mockTransactionService.searchTransactionsPage.mockReturnValueOnce(slow);
    component.loadTrades(zerodhaRow, 1);
    expect(
      mockTransactionService.searchTransactionsPage,
    ).toHaveBeenLastCalledWith(
      [
        expect.objectContaining({ filterKey: 'stock_code', value: 'AAPL' }),
        expect.objectContaining({ filterKey: 'broker_name', value: 'ZERODHA' }),
      ],
      1,
      25,
    );
    component.setExpandedTxnTypeFilter(zerodhaRow, 'SELL');
    expect(slow.observed).toBe(false);
    expect(
      mockTransactionService.searchTransactionsPage,
    ).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          filterKey: 'transaction_type',
          value: 'SELL',
        }),
      ]),
      0,
      25,
    );
    component.refresh();
    expect(component.tradePages()).toEqual({});
    expect(component.stockTransactions()).toEqual({});
    expect(component.expandedRows).toEqual({});
  });

  it('calls exportPortfolioStocks with active server filters', () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock');
    const revokeObjectUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined);

    mockTransactionService.exportPortfolioStocks.mockReturnValue(
      of({
        blob: new Blob(['xlsx']),
        filename: 'portfolio-2026.xlsx',
      }),
    );

    component.userEmail = 'user@example.com';
    component.filterBroker = 'ZERODHA';
    component.exportHoldings();

    expect(mockTransactionService.exportPortfolioStocks).toHaveBeenCalledWith(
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
    expect(component.exporting()).toBe(false);

    createObjectUrlSpy.mockRestore();
    revokeObjectUrlSpy.mockRestore();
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

    expect(component.loadError()).toBe('Holdings service unavailable');
    expect(component.loading()).toBe(false);
  });
});

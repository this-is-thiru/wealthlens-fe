import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@services/auth.service';
import { TransactionService } from '@services/transaction.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { TradeAmendmentsPanelComponent } from './trade-amendments-panel.component';

describe('TradeAmendmentsPanelComponent', () => {
  let fixture: ComponentFixture<TradeAmendmentsPanelComponent>;
  let component: TradeAmendmentsPanelComponent;
  let txMock: {
    getTradeAmendments: ReturnType<typeof vi.fn>;
    amendTrade: ReturnType<typeof vi.fn>;
    getUserTransactionsPage: ReturnType<typeof vi.fn>;
  };
  let confirmMock: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    txMock = {
      getTradeAmendments: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
        }),
      ),
      amendTrade: vi.fn().mockReturnValue(
        of({
          id: 'am-1',
          transactionId: 'tx-1',
          kind: 'VOID',
          before: '{}',
          after: '{}',
          reason: 'Duplicate trade',
          at: '2026-12-14T10:00:00Z',
        }),
      ),
      getUserTransactionsPage: vi.fn().mockReturnValue(
        of({
          page: { number: 0, totalPages: 1 },
          content: [
            {
              id: 'tx-1',
              email: 'user@example.com',
              stockCode: 'SUZLON',
              stockName: 'Suzlon Energy',
              assetType: 'EQUITY',
              exchangeName: 'NSE',
              brokerName: 'FYERS',
              transactionType: 'BUY',
              quantity: 10,
              price: 52.45,
              totalValue: 524.5,
              transactionDate: '2025-02-12',
              voidedAt: null,
            },
            {
              id: 'tx-voided',
              email: 'user@example.com',
              stockCode: 'OLD',
              stockName: 'Voided Trade',
              assetType: 'EQUITY',
              exchangeName: 'NSE',
              brokerName: 'FYERS',
              transactionType: 'BUY',
              quantity: 1,
              price: 10,
              totalValue: 10,
              transactionDate: '2024-01-01',
              voidedAt: '2025-01-01T00:00:00Z',
            },
          ],
        }),
      ),
    };
    confirmMock = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [TradeAmendmentsPanelComponent],
      providers: [
        { provide: TransactionService, useValue: txMock },
        {
          provide: AuthService,
          useValue: {
            isDemo: () => false,
            getUserEmail: () => 'user@example.com',
          },
        },
        { provide: ConfirmDialogService, useValue: confirmMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TradeAmendmentsPanelComponent);
    component = fixture.componentInstance;
    component.userEmail = 'user@example.com';
    fixture.detectChanges();
  });

  it('stops after the first 50 usable trades, then searches more pages only when needed', () => {
    const first = component.recordedTrades()[0];
    const rows = Array.from({ length: 50 }, (_, i) => ({
      ...first,
      id: String(i),
    }));
    txMock.getUserTransactionsPage
      .mockClear()
      .mockReturnValueOnce(
        of({ content: rows, page: { number: 0, totalPages: 3 } }),
      );
    component.loadRecordedTrades();
    expect(txMock.getUserTransactionsPage).toHaveBeenCalledTimes(1);
    expect(component.filteredRecordedTrades()).toHaveLength(50);
    const slow = new Subject();
    txMock.getUserTransactionsPage.mockReturnValueOnce(slow);
    component.showMoreTrades();
    expect(slow.observed).toBe(true);
    component.onTradeSearch('suzlon');
    expect(slow.observed).toBe(false);
    txMock.getUserTransactionsPage
      .mockReturnValueOnce(
        of({
          content: [{ ...first, voidedAt: 'today' }],
          page: { number: 1, totalPages: 3 },
        }),
      )
      .mockReturnValueOnce(
        of({
          content: [{ ...first, stockCode: 'INFY' }],
          page: { number: 2, totalPages: 3 },
        }),
      );
    component.tradeSearch.set('infy');
    component.fillPicker();
    expect(txMock.getUserTransactionsPage).toHaveBeenLastCalledWith(2, 200);
    expect(component.filteredRecordedTrades().map((t) => t.stockCode)).toEqual([
      'INFY',
    ]);
    expect(component.recordedTrades()).toHaveLength(51);
  });

  it('requires danger confirmation before VOID and emits amendmentApplied on success', async () => {
    const emitted = vi.fn();
    component.amendmentApplied.subscribe(emitted);

    component.kind = 'VOID';
    component.transactionId.set('tx-1');
    component.reason.set('Duplicate trade');
    expect(component.canSubmit).toBe(true);

    await component.submit();

    expect(confirmMock.confirm).toHaveBeenCalled();
    expect(txMock.amendTrade).toHaveBeenCalledWith('user@example.com', 'tx-1', {
      kind: 'VOID',
      reason: 'Duplicate trade',
    });
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(component.outcome()?.tone).toBe('success');
  });

  it('loads non-voided recorded trades into the searchable picker and auto-fills transactionId', () => {
    expect(component.recordedTrades().map((t) => t.id)).toEqual(['tx-1']);

    component.tradeSearch.set('suzlon');
    expect(component.filteredRecordedTrades().length).toBe(1);

    component.selectRecordedTrade(component.filteredRecordedTrades()[0]);
    expect(component.transactionId()).toBe('tx-1');
    expect(component.selectedTrade()?.stockCode).toBe('SUZLON');

    component.clearSelectedTrade();
    expect(component.transactionId()).toBe('');
    expect(component.selectedTrade()).toBeNull();
  });
});

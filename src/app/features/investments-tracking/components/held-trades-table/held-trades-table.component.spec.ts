import type { MockedObject } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { HeldTradesTableComponent } from './held-trades-table.component';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { HeldTradeResponse } from '@models/asset-request.model';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';

const SAMPLE_HELD: HeldTradeResponse = {
  id: 'ht-1',
  status: 'HELD',
  source: 'BROKER_IMPORT',
  reason: 'Resembles a hand-entered trade on 2026-03-10',
  fileName: 'zerodha.xlsx',
  fileRow: 14,
  stockCode: 'INFY',
  stockName: 'Infosys',
  brokerName: 'ZERODHA',
  accountHolder: 'Thiru',
  transactionType: 'BUY',
  transactionDate: '2026-03-10',
  quantity: 10,
  price: 1500,
};

const SAMPLE_WAITING: HeldTradeResponse = {
  ...SAMPLE_HELD,
  id: 'ht-2',
  status: 'WAITING',
  transactionType: 'SELL',
  reason: 'Waiting behind earlier held trade',
};

describe('HeldTradesTableComponent', () => {
  let component: HeldTradesTableComponent;
  let fixture: ComponentFixture<HeldTradesTableComponent>;
  let mockTransactionService: MockedObject<TransactionService>;
  let mockAuthService: MockedObject<AuthService>;
  let mockConfirm: MockedObject<ConfirmDialogService>;

  beforeEach(async () => {
    mockTransactionService = {
      getHeldTradesPage: vi.fn(),
      answerHeldTrade: vi.fn(),
    } as unknown as MockedObject<TransactionService>;
    mockTransactionService.getHeldTradesPage.mockReturnValue(
      of({
        content: [SAMPLE_HELD, SAMPLE_WAITING],
        page: { number: 0, size: 20, totalElements: 2, totalPages: 1 },
      }),
    );
    mockTransactionService.answerHeldTrade.mockReturnValue(
      of('INFY dropped as a trade already recorded; 1 waiting rows recorded'),
    );

    mockAuthService = {
      getUserEmail: vi.fn().mockReturnValue('user@example.com'),
    } as unknown as MockedObject<AuthService>;

    mockConfirm = {
      confirm: vi.fn().mockResolvedValue(true),
    } as unknown as MockedObject<ConfirmDialogService>;

    await TestBed.configureTestingModule({
      imports: [
        HeldTradesTableComponent,
        CommonModule,
        DecimalPipe,
        LucideIconsModule,
        PrimeNgModule,
      ],
      providers: [
        { provide: TransactionService, useValue: mockTransactionService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: ConfirmDialogService, useValue: mockConfirm },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(HeldTradesTableComponent);
    component = fixture.componentInstance;
    component.userEmail = 'user@example.com';
  });

  it('loads paginated held trades on init and emits open count', () => {
    const countSpy = vi.fn();
    component.countChange.subscribe(countSpy);

    component.ngOnInit();

    expect(mockTransactionService.getHeldTradesPage).toHaveBeenCalledWith(
      'user@example.com',
      0,
      20,
    );
    expect(component.heldTrades).toHaveLength(2);
    expect(component.totalElements).toBe(2);
    expect(countSpy).toHaveBeenCalledWith(2);
  });

  it('answers HELD row with SAME_TRADE after confirmation and emits tradeResolved', async () => {
    const resolvedSpy = vi.fn();
    component.tradeResolved.subscribe(resolvedSpy);

    await component.answerTrade(SAMPLE_HELD, 'SAME_TRADE');

    expect(mockConfirm.confirm).toHaveBeenCalled();
    expect(mockTransactionService.answerHeldTrade).toHaveBeenCalledWith(
      'user@example.com',
      'ht-1',
      'SAME_TRADE',
    );
    expect(component.answerOutcome?.tone).toBe('success');
    expect(resolvedSpy).toHaveBeenCalledTimes(1);
  });

  it('ignores answer attempts on WAITING rows or cancelled confirmations', async () => {
    await component.answerTrade(SAMPLE_WAITING, 'SAME_TRADE');
    expect(mockTransactionService.answerHeldTrade).not.toHaveBeenCalled();

    mockConfirm.confirm.mockResolvedValueOnce(false);
    await component.answerTrade(SAMPLE_HELD, 'DIFFERENT_TRADE');
    expect(mockTransactionService.answerHeldTrade).not.toHaveBeenCalled();
  });

  it('surfaces 409 collision and load errors cleanly', async () => {
    mockTransactionService.answerHeldTrade.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { detail: 'Concurrent trade collision' },
          }),
      ),
    );
    await component.answerTrade(SAMPLE_HELD, 'DIFFERENT_TRADE');
    expect(component.answerOutcome?.tone).toBe('danger');
    expect(component.answerOutcome?.title).toBe('Concurrent trade collision');

    mockTransactionService.getHeldTradesPage.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { detail: 'Server down' },
          }),
      ),
    );
    component.refresh();
    expect(component.loadError).toBe('Server down');
  });
});

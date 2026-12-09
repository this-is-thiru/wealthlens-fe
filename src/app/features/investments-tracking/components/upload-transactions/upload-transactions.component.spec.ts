import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { TransactionService } from '@services/transaction.service';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { UploadTransactionsComponent } from './upload-transactions.component';

describe('UploadTransactionsComponent (Broker Tradebook shell)', () => {
  let component: UploadTransactionsComponent;
  let fixture: ComponentFixture<UploadTransactionsComponent>;
  let mockTransactionService: {
    getTemporaryTransactions: ReturnType<typeof vi.fn>;
    getOpenHeldTradesCount: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockTransactionService = {
      getTemporaryTransactions: vi.fn().mockReturnValue(of([])),
      getOpenHeldTradesCount: vi.fn().mockReturnValue(of(0)),
    };

    await TestBed.configureTestingModule({
      imports: [UploadTransactionsComponent],
      providers: [
        { provide: TransactionService, useValue: mockTransactionService },
        {
          provide: AccountHolderService,
          useValue: { getAccountHolders: vi.fn().mockReturnValue(of([])) },
        },
        {
          provide: AuthService,
          useValue: { getUserEmail: () => 'user@example.com' },
        },
        {
          provide: NotificationService,
          useValue: { addNotification: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UploadTransactionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders only the unified BrokerTradebookUploadComponent (no Excel template or duplicate panel)', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-broker-tradebook-upload')).toBeTruthy();
    expect(el.querySelector('app-excel-template-upload')).toBeNull();
    expect(el.querySelector('app-broker-import-panel')).toBeNull();
  });

  it('flags hasUploadBlockers when pending temporary transactions or open held trades exist', () => {
    mockTransactionService.getTemporaryTransactions.mockReturnValueOnce(
      of([{ id: 't1' }, { id: 't2' }]),
    );
    mockTransactionService.getOpenHeldTradesCount.mockReturnValueOnce(of(3));

    component.checkPreUploadBlockers();
    expect(component.pendingTempCount).toBe(2);
    expect(component.openHeldTradesCount).toBe(3);
    expect(component.hasUploadBlockers).toBe(true);
  });

  it('bubbles uploadComplete and refreshes pre-upload blockers when broker import finishes', () => {
    const emitted = vi.fn();
    component.uploadComplete.subscribe(emitted);

    component.onBrokerImportComplete();
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(
      mockTransactionService.getTemporaryTransactions,
    ).toHaveBeenCalledTimes(2);
    expect(mockTransactionService.getOpenHeldTradesCount).toHaveBeenCalledTimes(
      2,
    );
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { PendingTradeService } from '../../services/pending-trade.service';
import { UploadTransactionsComponent } from './upload-transactions.component';

describe('UploadTransactionsComponent (Broker Tradebook shell)', () => {
  let component: UploadTransactionsComponent;
  let fixture: ComponentFixture<UploadTransactionsComponent>;
  let mockPendingTradeService: {
    getOpenPendingCount: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockPendingTradeService = {
      getOpenPendingCount: vi.fn().mockReturnValue(of(0)),
    };

    await TestBed.configureTestingModule({
      imports: [UploadTransactionsComponent],
      providers: [
        { provide: PendingTradeService, useValue: mockPendingTradeService },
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

  it('flags hasUploadBlockers when pending trades exist', () => {
    mockPendingTradeService.getOpenPendingCount.mockReturnValueOnce(of(2));

    component.checkPreUploadBlockers();
    expect(component.pendingTradeCount()).toBe(2);
    expect(component.hasUploadBlockers).toBe(true);
  });

  it('bubbles uploadComplete and refreshes pre-upload blockers when broker import finishes', () => {
    const emitted = vi.fn();
    component.uploadComplete.subscribe(emitted);

    component.onBrokerImportComplete();
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(mockPendingTradeService.getOpenPendingCount).toHaveBeenCalledTimes(
      2,
    );
  });
});

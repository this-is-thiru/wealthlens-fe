import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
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

  it('requires danger confirmation before VOID and emits amendmentApplied on success', async () => {
    const emitted = vi.fn();
    component.amendmentApplied.subscribe(emitted);

    component.kind = 'VOID';
    component.transactionId = 'tx-1';
    component.reason = 'Duplicate trade';
    expect(component.canSubmit).toBe(true);

    await component.submit();

    expect(confirmMock.confirm).toHaveBeenCalled();
    expect(txMock.amendTrade).toHaveBeenCalledWith('user@example.com', 'tx-1', {
      kind: 'VOID',
      reason: 'Duplicate trade',
    });
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(component.outcome?.tone).toBe('success');
  });
});

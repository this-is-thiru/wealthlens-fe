import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import { SecurityMovementService } from '../../services/security-movement.service';
import { SecurityMovementsPanelComponent } from './security-movements-panel.component';

describe('SecurityMovementsPanelComponent', () => {
  let fixture: ComponentFixture<SecurityMovementsPanelComponent>;
  let component: SecurityMovementsPanelComponent;
  let serviceMock: {
    list: ReturnType<typeof vi.fn>;
    record: ReturnType<typeof vi.fn>;
    voidMovement: ReturnType<typeof vi.fn>;
  };
  let confirmMock: { confirm: ReturnType<typeof vi.fn> };
  const suggestion = {
    stockCode: 'TCS',
    brokerName: 'ZERODHA' as const,
    accountHolderId: 'h-own',
    openOn: '2024-03-31',
    atLeast: 12,
    pendingTradeIds: ['p-1'],
  };

  beforeEach(async () => {
    serviceMock = {
      list: vi.fn().mockReturnValue(of([])),
      record: vi.fn().mockReturnValue(
        of({
          id: 'mov-1',
          accountHolderId: null,
          brokerName: 'ZERODHA',
          assetType: 'EQUITY',
          stockCode: 'INFY',
          stockName: null,
          isin: null,
          direction: 'CREDIT',
          reasonCode: 'GIFT',
          depositoryCode: 92,
          quantity: 10,
          movementDate: '2025-03-01',
          unitCost: 1500,
          totalCost: null,
          charges: 0,
          notes: null,
          voided: false,
          createdAt: '2025-03-01T10:00:00',
          allotmentOrTransferDate: null,
          previousOwnerAcquisitionDate: '2020-01-15',
          counterpartyHolderId: null,
        }),
      ),
      voidMovement: vi.fn().mockReturnValue(
        of({
          id: 'mov-1',
          stockCode: 'INFY',
          voided: true,
        }),
      ),
    };
    confirmMock = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [SecurityMovementsPanelComponent],
      providers: [
        { provide: SecurityMovementService, useValue: serviceMock },
        {
          provide: AccountHolderService,
          useValue: {
            getAccountHolders: () =>
              of([{ id: 'h-own', name: 'Asha', own: true }]),
          },
        },
        {
          provide: PortfolioWorkflowsService,
          useValue: { getOpeningSuggestions: () => of([suggestion]) },
        },
        { provide: AuthService, useValue: { isDemo: () => false } },
        { provide: ConfirmDialogService, useValue: confirmMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SecurityMovementsPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('records a GIFT movement with prior-owner acquisition date and emits movementRecorded', () => {
    const emitted = vi.fn();
    component.movementRecorded.subscribe(emitted);

    component.reasonCode = 'GIFT';
    component.stockCode = 'infy';
    component.quantity = 10;
    component.movementDate = '2025-03-01';
    component.previousOwnerAcquisitionDate = '2020-01-15';
    component.isin = 'INE009A01021';
    component.unitCost = 1500;
    expect(component.isGiftOrFamily).toBe(true);
    expect(component.canSubmit).toBe(true);

    component.submit();

    expect(serviceMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        stockCode: 'INFY',
        reasonCode: 'GIFT',
        previousOwnerAcquisitionDate: '2020-01-15',
      }),
    );
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(component.outcome()?.tone).toBe('success');
  });

  it('requires danger confirmation before voiding a movement (W-574)', async () => {
    await component.voidMovement({
      id: 'mov-1',
      accountHolderId: null,
      brokerName: 'ZERODHA',
      assetType: 'EQUITY',
      stockCode: 'INFY',
      stockName: null,
      isin: null,
      direction: 'CREDIT',
      reasonCode: 'IPO_CREDIT',
      depositoryCode: null,
      quantity: 10,
      movementDate: '2025-03-01',
      unitCost: 1500,
      totalCost: null,
      charges: 0,
      notes: null,
      voided: false,
      createdAt: '2025-03-01T10:00:00',
      allotmentOrTransferDate: null,
      previousOwnerAcquisitionDate: null,
      counterpartyHolderId: null,
    });

    expect(confirmMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(serviceMock.voidMovement).toHaveBeenCalledWith('mov-1');
  });

  it('fills the form from a suggestion and records the opening with only its own fields', () => {
    component.useSuggestion(suggestion);
    expect(component.accountHolderId).toBe('');
    expect(component.quantity).toBe(12);

    component.isin = 'INE467B01029';
    component.submit();
    expect(serviceMock.record).not.toHaveBeenCalled();
    expect(component.outcome()?.message).toContain('acquired');

    component.acquisitionDate = '2022-01-10';
    component.onCostUnknownChange(true);
    component.submit();

    const sent = serviceMock.record.mock.calls[0][0];
    expect(sent).toMatchObject({
      stockCode: 'TCS',
      reasonCode: 'OPENING_POSITION',
      direction: 'CREDIT',
      movementDate: '2024-03-31',
      acquisitionDate: '2022-01-10',
      acquisitionDateBound: 'EXACT',
      acquisitionMode: 'PURCHASE',
      openingSource: 'HAND',
      costUnknown: true,
    });
    expect(sent).not.toHaveProperty('previousOwnerAcquisition');
  });

  it('never sends opening fields with another reason', () => {
    component.reasonCode = 'IPO_CREDIT';
    component.stockCode = 'INFY';
    component.isin = 'INE009A01021';
    component.quantity = 5;
    component.movementDate = '2025-03-01';
    component.unitCost = 100;
    component.submit();

    const sent = serviceMock.record.mock.calls[0][0];
    expect(sent).not.toHaveProperty('acquisitionDate');
    expect(sent).not.toHaveProperty('openingSource');
    expect(sent).not.toHaveProperty('costUnknown');
  });
});

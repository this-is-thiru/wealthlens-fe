import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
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
          useValue: { getAccountHolders: () => of([]) },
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
});

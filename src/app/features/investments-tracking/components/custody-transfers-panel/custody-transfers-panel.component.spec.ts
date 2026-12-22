import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { CustodyTransferService } from '../../services/custody-transfer.service';
import { CustodyTransfersPanelComponent } from './custody-transfers-panel.component';

describe('CustodyTransfersPanelComponent', () => {
  let fixture: ComponentFixture<CustodyTransfersPanelComponent>;
  let component: CustodyTransfersPanelComponent;
  let serviceMock: {
    list: ReturnType<typeof vi.fn>;
    record: ReturnType<typeof vi.fn>;
    undo: ReturnType<typeof vi.fn>;
  };
  let confirmMock: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    serviceMock = {
      list: vi.fn().mockReturnValue(of([])),
      record: vi.fn().mockReturnValue(
        of({
          id: 'ct-1',
          accountHolderId: null,
          fromBroker: 'ZERODHA',
          toBroker: 'FYERS',
          assetType: 'EQUITY',
          stockCode: 'INFY',
          stockName: null,
          isin: null,
          quantity: 10,
          transferDate: '2025-03-10',
          dpCharge: 15.93,
          notes: null,
          voided: false,
          createdAt: '2025-03-10T10:00:00',
          lots: [],
        }),
      ),
      undo: vi.fn().mockReturnValue(of({ id: 'ct-1', voided: true, lots: [] })),
    };
    confirmMock = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [CustodyTransfersPanelComponent],
      providers: [
        { provide: CustodyTransferService, useValue: serviceMock },
        {
          provide: AccountHolderService,
          useValue: { getAccountHolders: () => of([]) },
        },
        { provide: AuthService, useValue: { isDemo: () => false } },
        { provide: ConfirmDialogService, useValue: confirmMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CustodyTransfersPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('prevents submitting when fromBroker equals toBroker and records valid transfer', () => {
    component.stockCode.set('INFY');
    component.quantity.set(10);
    component.transferDate.set('2025-03-10');
    component.fromBroker = 'ZERODHA';
    component.toBroker = 'ZERODHA';
    expect(component.canSubmit).toBe(false);

    component.toBroker = 'FYERS';
    expect(component.canSubmit).toBe(true);

    component.submit();
    expect(serviceMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        fromBroker: 'ZERODHA',
        toBroker: 'FYERS',
        stockCode: 'INFY',
      }),
    );
  });

  it('requires danger confirmation before undoing a transfer', async () => {
    await component.undoTransfer({
      id: 'ct-1',
      accountHolderId: null,
      fromBroker: 'ZERODHA',
      toBroker: 'FYERS',
      assetType: 'EQUITY',
      stockCode: 'INFY',
      stockName: null,
      isin: null,
      quantity: 10,
      transferDate: '2025-03-10',
      dpCharge: 0,
      notes: null,
      voided: false,
      createdAt: null,
      lots: [],
    });

    expect(confirmMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(serviceMock.undo).toHaveBeenCalledWith('ct-1');
  });

  it('renders recorded transfers as soon as the API responds, with no further interaction', async () => {
    const transfers$ = new Subject<unknown[]>();
    serviceMock.list.mockReturnValue(transfers$);
    const fresh = TestBed.createComponent(CustodyTransfersPanelComponent);
    fresh.detectChanges();

    transfers$.next([
      {
        id: 'ct-9',
        accountHolderId: null,
        fromBroker: 'ZERODHA',
        toBroker: 'FYERS',
        assetType: 'EQUITY',
        stockCode: 'TCS',
        stockName: null,
        isin: null,
        quantity: 5,
        transferDate: '2025-03-10',
        dpCharge: 15.93,
        notes: null,
        voided: false,
        createdAt: '2025-03-10T10:00:00',
        lots: [],
      },
    ]);
    await fresh.whenStable();

    const text = (fresh.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toMatch(/Recorded Transfers \(1\)/);
    expect(text).toContain('TCS');
  });
});

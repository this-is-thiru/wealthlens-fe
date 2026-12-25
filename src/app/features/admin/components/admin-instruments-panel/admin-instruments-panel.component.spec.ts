import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { AdminInstrumentsPanelComponent } from './admin-instruments-panel.component';

describe('AdminInstrumentsPanelComponent', () => {
  let component: AdminInstrumentsPanelComponent;
  let fixture: ComponentFixture<AdminInstrumentsPanelComponent>;
  let instrumentsServiceMock: {
    getInstruments: ReturnType<typeof vi.fn>;
    countInstruments: ReturnType<typeof vi.fn>;
    getUserStocks: ReturnType<typeof vi.fn>;
    getUserMutualFunds: ReturnType<typeof vi.fn>;
    foldStockCode: ReturnType<typeof vi.fn>;
    getFundShares: ReturnType<typeof vi.fn>;
    registerFundShares: ReturnType<typeof vi.fn>;
  };
  let confirmDialogMock: { confirm: ReturnType<typeof vi.fn> };

  const emptyPage = {
    content: [],
    page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
  };

  beforeEach(async () => {
    instrumentsServiceMock = {
      getInstruments: vi.fn().mockReturnValue(of(emptyPage)),
      countInstruments: vi.fn().mockReturnValue(of(0)),
      getUserStocks: vi
        .fn()
        .mockReturnValue(
          of([{ stockCode: 'INFY', quantity: 10, price: 1500 }]),
        ),
      getUserMutualFunds: vi.fn().mockReturnValue(of([])),
      foldStockCode: vi.fn().mockReturnValue(
        of({
          lots: 2,
          transactions: 5,
          heldTrades: 0,
          saleOutcomes: 1,
          aliases: 1,
          fundShares: 0,
          chargeProfiles: 0,
          recordedCharges: 5,
          corporateActions: 1,
          guards: 1,
        }),
      ),
      getFundShares: vi.fn().mockReturnValue(of(emptyPage)),
      registerFundShares: vi
        .fn()
        .mockReturnValue(
          of({ created: ['PARAG_FLEXI 2025-2026'], skipped: [] }),
        ),
    };
    confirmDialogMock = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [AdminInstrumentsPanelComponent],
      providers: [
        { provide: AdminInstrumentsService, useValue: instrumentsServiceMock },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminInstrumentsPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads the registry on first use and keeps it across tab changes', () => {
    expect(instrumentsServiceMock.getInstruments).not.toHaveBeenCalled();
    for (const tab of ['instruments', 'holdings', 'instruments']) {
      component.onSubTabChange(tab);
      fixture.detectChanges();
    }
    expect(instrumentsServiceMock.getInstruments).toHaveBeenCalledTimes(1);
  });

  it('loads user stocks and mutual funds after email validation', () => {
    component.holdingsEmail = 'bad-email';
    component.loadHoldings('stocks');
    expect(instrumentsServiceMock.getUserStocks).not.toHaveBeenCalled();

    component.holdingsEmail = 'investor@test.com';
    component.loadHoldings('stocks');
    expect(instrumentsServiceMock.getUserStocks).toHaveBeenCalledWith(
      'investor@test.com',
    );
    expect(component.holdingsRows()).toHaveLength(1);
  });

  it('rejects self-fold, requires Danger confirmation, and displays the fold receipt', async () => {
    component.onSubTabChange('fold');
    component.foldForm.set({
      stockCode: 'INFY',
      toStockCode: 'INFY',
      toStockName: 'Infosys',
    });
    await component.foldStockCode();
    expect(instrumentsServiceMock.foldStockCode).not.toHaveBeenCalled();
    expect(component.foldError()).toContain('itself');

    component.foldForm.set({
      stockCode: 'INFY_OLD',
      toStockCode: 'INFY',
      toStockName: 'Infosys Limited',
    });
    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    await component.foldStockCode();
    expect(instrumentsServiceMock.foldStockCode).not.toHaveBeenCalled();

    confirmDialogMock.confirm.mockResolvedValueOnce(true);
    await component.foldStockCode();
    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(instrumentsServiceMock.foldStockCode).toHaveBeenCalledWith(
      'INFY_OLD',
      { toStockCode: 'INFY', toStockName: 'Infosys Limited' },
    );
    expect(component.foldResult()?.counts.lots).toBe(2);
  });

  it('validates consecutive taxYear and 0-10000 integer basis points before registering fund shares', async () => {
    component.onSubTabChange('funds');
    component.fundForm.set({
      stockCode: 'PARAG_FLEXI',
      taxYear: '2025-2027',
      listedEquityBasisPoints: 6500,
      debtAndMoneyMarketBasisPoints: 2000,
      exchangeTradedFundUnitsBasisPoints: 0,
      exchangeTradedFundEquityBasisPoints: 0,
      debtFundUnitsBasisPoints: 0,
    });

    await component.registerFundShares();
    expect(instrumentsServiceMock.registerFundShares).not.toHaveBeenCalled();
    expect(component.fundSubmitError()).toContain('YYYY-YYYY');

    component.fundForm().taxYear = '2025-2026';
    await component.registerFundShares();
    expect(instrumentsServiceMock.registerFundShares).toHaveBeenCalledWith({
      funds: [
        {
          stockCode: 'PARAG_FLEXI',
          taxYear: '2025-2026',
          listedEquityBasisPoints: 6500,
          debtAndMoneyMarketBasisPoints: 2000,
          exchangeTradedFundUnitsBasisPoints: 0,
          exchangeTradedFundEquityBasisPoints: 0,
          debtFundUnitsBasisPoints: 0,
        },
      ],
    });
  });
});

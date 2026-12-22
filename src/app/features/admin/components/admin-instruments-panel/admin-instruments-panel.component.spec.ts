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
    getUserStocks: ReturnType<typeof vi.fn>;
    getUserMutualFunds: ReturnType<typeof vi.fn>;
    getAliases: ReturnType<typeof vi.fn>;
    registerAliases: ReturnType<typeof vi.fn>;
    setIsinValidity: ReturnType<typeof vi.fn>;
    foldStockCode: ReturnType<typeof vi.fn>;
    getBondFacts: ReturnType<typeof vi.fn>;
    registerBondFacts: ReturnType<typeof vi.fn>;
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
      getUserStocks: vi
        .fn()
        .mockReturnValue(
          of([{ stockCode: 'INFY', quantity: 10, price: 1500 }]),
        ),
      getUserMutualFunds: vi.fn().mockReturnValue(of([])),
      getAliases: vi.fn().mockReturnValue(of(emptyPage)),
      registerAliases: vi
        .fn()
        .mockReturnValue(
          of({ created: ['ISIN INE009A01021 -> INFY'], skipped: [] }),
        ),
      setIsinValidity: vi.fn().mockReturnValue(
        of({
          kind: 'ISIN',
          brokerName: null,
          value: 'INE009A01021',
          stockCode: 'INFY',
          validFrom: '2024-01-01',
          validTo: null,
        }),
      ),
      foldStockCode: vi.fn().mockReturnValue(
        of({
          lots: 2,
          transactions: 5,
          heldTrades: 0,
          saleOutcomes: 1,
          aliases: 1,
          fundShares: 0,
          bondFacts: 0,
          chargeProfiles: 0,
          recordedCharges: 5,
          corporateActions: 1,
          guards: 1,
        }),
      ),
      getBondFacts: vi.fn().mockReturnValue(of(emptyPage)),
      registerBondFacts: vi
        .fn()
        .mockReturnValue(of({ created: ['BOND1'], skipped: [] })),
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

  it('sends brokerName: null for ISIN aliases and confirms before registering', async () => {
    component.onSubTabChange('aliases');
    expect(instrumentsServiceMock.getAliases).toHaveBeenCalledWith(0, 10);

    component.aliasForm.set({
      kind: 'ISIN',
      brokerName: 'ZERODHA',
      value: 'INE009A01021',
      stockCode: 'INFY',
      validFrom: '2024-01-01',
      validTo: '',
    });

    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    await component.registerAlias();
    expect(instrumentsServiceMock.registerAliases).not.toHaveBeenCalled();

    confirmDialogMock.confirm.mockResolvedValueOnce(true);
    await component.registerAlias();
    expect(instrumentsServiceMock.registerAliases).toHaveBeenCalledWith({
      aliases: [
        {
          kind: 'ISIN',
          brokerName: null,
          value: 'INE009A01021',
          stockCode: 'INFY',
          validFrom: '2024-01-01',
          validTo: null,
        },
      ],
    });
    expect(component.aliasReport()?.created).toHaveLength(1);
  });

  it('validates date order and updates ISIN validity via PUT /isins/{isin}/validity', () => {
    component.startEditIsinValidity({
      kind: 'ISIN',
      brokerName: null,
      value: 'INE009A01021',
      stockCode: 'INFY',
      validFrom: null,
      validTo: null,
    });
    component.editValidFrom = '2025-05-01';
    component.editValidTo = '2024-01-01';
    component.saveIsinValidity('INE009A01021');
    expect(instrumentsServiceMock.setIsinValidity).not.toHaveBeenCalled();
    expect(component.validityError()).toContain('after Valid To');

    component.editValidFrom = '2024-01-01';
    component.editValidTo = '';
    component.saveIsinValidity('INE009A01021');
    expect(instrumentsServiceMock.setIsinValidity).toHaveBeenCalledWith(
      'INE009A01021',
      { validFrom: '2024-01-01', validTo: null },
    );
  });

  it('rejects self-fold, requires Danger confirmation, and displays 11-table fold receipt', async () => {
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

  it('registers bond facts after confirmation', async () => {
    component.onSubTabChange('bonds');
    component.bondForm.set({
      stockCode: 'BOND1',
      listed: true,
      marketLinked: false,
    });
    await component.registerBondFacts();
    expect(instrumentsServiceMock.registerBondFacts).toHaveBeenCalledWith({
      bonds: [{ stockCode: 'BOND1', listed: true, marketLinked: false }],
    });
    expect(component.bondReport()?.created).toEqual(['BOND1']);
  });
});

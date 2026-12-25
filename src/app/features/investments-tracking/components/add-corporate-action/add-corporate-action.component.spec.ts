import type { MockedObject } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';

import { AddCorporateActionComponent } from './add-corporate-action.component';
import { CorporateActionService } from '../../services/corporate-action.service';
import { AdminCorporateActionService } from '@features/admin/services/admin-corporate-action.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';

describe('AddCorporateActionComponent', () => {
  let component: AddCorporateActionComponent;
  let fixture: ComponentFixture<AddCorporateActionComponent>;
  let mockCorporateActionService: MockedObject<
    Pick<CorporateActionService, keyof CorporateActionService> &
      Pick<AdminCorporateActionService, keyof AdminCorporateActionService>
  >;

  beforeEach(async () => {
    mockCorporateActionService = {
      addCorporateAction: vi
        .fn()
        .mockName('CorporateActionService.addCorporateAction'),
      getAllCorporateActions: vi
        .fn()
        .mockName('CorporateActionService.getAllCorporateActions'),
    } as unknown as MockedObject<
      Pick<CorporateActionService, keyof CorporateActionService> &
        Pick<AdminCorporateActionService, keyof AdminCorporateActionService>
    >;
    mockCorporateActionService.addCorporateAction.mockReturnValue(of('ok'));
    mockCorporateActionService.getAllCorporateActions.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [
        AddCorporateActionComponent,
        CommonModule,
        FormsModule,
        LucideIconsModule,
        ExpansionPanelComponent,
        PrimeNgModule,
      ],
      providers: [
        {
          provide: CorporateActionService,
          useValue: mockCorporateActionService,
        },
        {
          provide: AdminCorporateActionService,
          useValue: mockCorporateActionService,
        },
        MessageService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(AddCorporateActionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('reuses the parent registry including an empty result', () => {
    mockCorporateActionService.getAllCorporateActions.mockClear();
    const form = TestBed.createComponent(AddCorporateActionComponent);
    form.componentRef.setInput('initialActions', []);
    form.detectChanges();
    expect(form.componentInstance.registryStatus()).toBe('ready');
    expect(
      mockCorporateActionService.getAllCorporateActions,
    ).not.toHaveBeenCalled();
  });

  it('does not claim there are no duplicates on a failed check', () => {
    mockCorporateActionService.getAllCorporateActions.mockReturnValueOnce(
      throwError(() => new Error('incomplete')),
    );
    component.stockCode = 'INFY';
    component.recordDate = '2025-06-01';
    component.loadExistingActions();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Duplicate check unavailable',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'Nothing else is registered',
    );
    component.loadExistingActions();
    expect(component.registryStatus()).toBe('ready');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should sync recordDate and allotmentDate when exDate changes (C1)', () => {
    component.onExDateChange('2026-05-28');
    expect(component.recordDate).toBe('2026-05-28');
    expect(component.allotmentDate).toBe('2026-05-28');
  });

  it('should validate required fields before submitting', () => {
    component.stockCode = '';
    component.submitForm();
    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();
  });

  it('should call addCorporateAction API with allotmentDate (not date) on BONUS submit (C1)', async () => {
    vi.spyOn(component.actionAdded, 'emit');
    component.stockCode = 'RELIANCE';
    component.stockName = 'Reliance Industries Ltd';
    component.type = 'BONUS';
    component.ratio = '1:1';
    component.onExDateChange('2026-05-28');

    component.submitForm();

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mockCorporateActionService.addCorporateAction).toHaveBeenCalledWith({
      stockCode: 'RELIANCE',
      stockName: 'Reliance Industries Ltd',
      type: 'BONUS',
      assetType: 'EQUITY',
      description: '',
      priority: 0,
      exDate: '2026-05-28',
      recordDate: '2026-05-28',
      allotmentDate: '2026-05-28',
      ratio: '1:1',
    });
    expect(component.actionAdded.emit).toHaveBeenCalled();
    expect(
      mockCorporateActionService.getAllCorporateActions,
    ).toHaveBeenCalledTimes(1);
  });

  it('should send actionPrice (not dividendAmount) for DIVIDEND and enforce whole ratios / demerger sum=100 (C1, C2, C3)', () => {
    component.stockCode = 'ITC';
    component.stockName = 'ITC Ltd';
    component.type = 'DIVIDEND';
    component.dividendAmount = 8.5;
    component.exDate = '2026-05-28';
    component.submitForm();

    expect(mockCorporateActionService.addCorporateAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'DIVIDEND',
        actionPrice: '8.5',
      }),
    );

    mockCorporateActionService.addCorporateAction.mockClear();
    component.type = 'STOCK_SPLIT';
    component.stockCode = 'INFY';
    component.stockName = 'Infosys';
    component.exDate = '2026-05-28';
    component.ratio = '1.5:1';
    component.submitForm();
    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();
    expect(component.validationError()).toContain('new:old');

    component.onTypeChange('DEMERGER');
    component.demergerRatio = '1:10';
    component.demergerPriceRatio = '80:10'; // sums to 90, not 100
    component.demergerStocks = [
      { stockCode: 'ITCHOTELS', stockName: 'ITC Hotels' },
    ];
    component.submitForm();
    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();
    expect(component.validationError()).toContain('100');
  });

  it('should reject a malformed ratio', () => {
    component.stockCode = 'RELIANCE';
    component.stockName = 'Reliance Industries Ltd';
    component.type = 'BONUS';
    component.ratio = 'one to one';
    component.onExDateChange('2026-05-28');

    component.submitForm();

    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();
    expect(component.validationError()).toContain('ratio');
  });

  it('should reject a record date before the ex-date', () => {
    component.stockCode = 'RELIANCE';
    component.stockName = 'Reliance Industries Ltd';
    component.ratio = '1:1';
    component.exDate = '2026-05-28';
    component.recordDate = '2026-05-20';

    component.submitForm();

    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();
  });

  it('should open a resulting-company row when switching to demerger', () => {
    component.onTypeChange('DEMERGER');
    expect(component.demergerStocks.length).toBe(1);
  });

  it('should keep the demerger parent in sync with the stock code until edited', () => {
    component.onStockCodeChange('rel');
    expect(component.mainStockCode).toBe('REL');
    component.onStockCodeChange('reliance');
    expect(component.mainStockCode).toBe('RELIANCE');

    component.mainStockCode = 'PARENT';
    component.onStockCodeChange('relianc');
    expect(component.mainStockCode).toBe('PARENT');
  });

  it('should require valid 12-char toIsin for ISIN_CHANGE and omit blank toIsin on STOCK_SPLIT', () => {
    component.stockCode = 'INFY';
    component.stockName = 'Infosys Limited';
    component.type = 'ISIN_CHANGE';
    component.onExDateChange('2026-06-15');
    component.toIsin = 'BAD';
    component.submitForm();
    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();

    component.toIsin = ' ine009a01021 ';
    component.submitForm();
    expect(mockCorporateActionService.addCorporateAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ISIN_CHANGE',
        toIsin: 'INE009A01021',
      }),
    );

    mockCorporateActionService.addCorporateAction.mockClear();
    component.stockCode = 'TCS';
    component.stockName = 'TCS Ltd';
    component.type = 'STOCK_SPLIT';
    component.ratio = '2:1';
    component.toIsin = '   ';
    component.onExDateChange('2026-07-01');
    component.submitForm();
    const sent = mockCorporateActionService.addCorporateAction.mock.calls[0][0];
    expect(sent.toIsin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(sent, 'toIsin')).toBe(false);
  });

  it('requires buyback offer price, windowOpens, and windowSettles while keeping ratio and windowCloses optional (W-564)', () => {
    component.stockCode = 'BAJAJ-AUTO';
    component.stockName = 'Bajaj Auto Ltd';
    component.type = 'BUYBACK';
    component.recordDate = '2024-02-29';
    component.ratio = '';
    component.actionPrice = '10000';
    component.windowOpens = '2024-03-06';
    component.windowCloses = '';
    component.windowSettles = '';

    component.submitForm();
    expect(
      mockCorporateActionService.addCorporateAction,
    ).not.toHaveBeenCalled();

    component.windowSettles = '2024-03-20';
    component.submitForm();

    expect(mockCorporateActionService.addCorporateAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'BUYBACK',
        actionPrice: '10000',
        windowOpens: '2024-03-06',
        windowSettles: '2024-03-20',
      }),
    );
  });
});

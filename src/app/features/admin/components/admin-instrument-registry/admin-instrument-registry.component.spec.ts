import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import {
  Instrument,
  InstrumentConfirmation,
} from '../../models/admin-instruments.model';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { AdminInstrumentRegistryComponent } from './admin-instrument-registry.component';

const instrument = (over: Partial<Instrument>): Instrument => ({
  stockCode: 'INFY',
  name: 'Infosys Limited',
  assetType: 'EQUITY',
  kind: 'COMPANY_SHARE',
  category: null,
  bondFacts: null,
  maturesOn: null,
  confirmedAt: '2026-12-24T10:00:00',
  aliases: [],
  ...over,
});

const proposal = (stockCode: string): InstrumentConfirmation => ({
  stockCode,
  name: stockCode + ' Limited',
  kind: 'COMPANY_SHARE',
  category: null,
  identifiers: [
    {
      kind: 'NSE_SYMBOL',
      brokerName: null,
      value: stockCode,
      validFrom: null,
      validTo: null,
    },
  ],
  bondFacts: null,
  maturesOn: null,
});

describe('AdminInstrumentRegistryComponent', () => {
  let fixture: ComponentFixture<AdminInstrumentRegistryComponent>;
  let component: AdminInstrumentRegistryComponent;
  const service = {
    getInstruments: vi.fn(),
    proposeInstruments: vi.fn(),
    confirmInstruments: vi.fn(),
  };
  const confirm = vi.fn();
  const gold = instrument({
    stockCode: 'SGB',
    assetType: 'GOLD_BOND',
    kind: null,
    confirmedAt: null,
    aliases: [
      {
        kind: 'ISIN',
        brokerName: null,
        value: 'IN0020200070',
        stockCode: 'SGB',
        validFrom: '2020-05-01',
        validTo: null,
      },
    ],
  });
  const deposit = instrument({
    stockCode: 'FD1',
    assetType: 'FD',
    kind: null,
    confirmedAt: null,
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    service.getInstruments.mockImplementation((page: number) =>
      of({
        content: page === 0 ? [deposit, instrument({})] : [gold],
        page: { size: 200, number: page, totalElements: 3, totalPages: 2 },
      }),
    );
    service.confirmInstruments.mockReturnValue(of([instrument({})]));
    confirm.mockResolvedValue(true);
    await TestBed.configureTestingModule({
      imports: [AdminInstrumentRegistryComponent],
      providers: [
        { provide: AdminInstrumentsService, useValue: service },
        { provide: ConfirmDialogService, useValue: { confirm } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminInstrumentRegistryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('rejects a truncated refresh and keeps the previous complete registry', () => {
    const original = component.instruments();
    service.getInstruments.mockReturnValueOnce(
      of({
        content: [gold],
        page: { number: 0, totalPages: 1, totalElements: 2, size: 200 },
      }),
    );
    component.load();
    expect(component.loadError()).toBeTruthy();
    expect(component.instruments()).toBe(original);
  });

  it('reads every page and lists the unconfirmed first, leaving deposits out of them', () => {
    expect(service.getInstruments).toHaveBeenCalledTimes(2);
    expect(component.visible().map((row) => row.stockCode)).toEqual([
      'SGB',
      'FD1',
      'INFY',
    ]);
    expect(component.unconfirmedCount()).toBe(1);

    component.onSearch('in00202');
    expect(component.visible().map((row) => row.stockCode)).toEqual(['SGB']);
  });

  it('sends back only the ticked proposals, unchanged, and keeps them if refused', async () => {
    const infy = proposal('INFY');
    const tcs = proposal('TCS');
    service.proposeInstruments.mockReturnValue(
      of({
        proposals: [infy, tcs],
        unsettled: [{ stockCode: 'ABC', reason: 'None of its ISINs' }],
        unchanged: 4,
      }),
    );
    component.files.set([new File(['x'], 'nse.csv')]);
    component.readLists();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'None of its ISINs',
    );

    await component.confirmTicked();
    expect(service.confirmInstruments).not.toHaveBeenCalled();

    component.toggle('INFY');
    service.confirmInstruments.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'INFY is refused' } })),
    );
    await component.confirmTicked();
    expect(component.proposalError()).toBe('INFY is refused');
    expect(component.ticked().has('INFY')).toBe(true);

    await component.confirmTicked();
    expect(service.confirmInstruments).toHaveBeenLastCalledWith([infy]);
    expect(component.answer()?.proposals).toEqual([tcs]);
    expect(component.ticked().size).toBe(0);
  });

  it('sends only what the form changed, and offers only kinds its trades can be', async () => {
    component.openEdit(gold);
    fixture.detectChanges();
    const form = component.form()!;
    expect(component.kindOptionsFor(gold).map((o) => o.value)).toEqual([
      'GOLD_BOND',
    ]);

    form.kind = 'GOLD_BOND';
    form.isins[0].validFrom = '';
    await component.saveForm();
    expect(component.formError()).toContain('at least one of its days');

    form.isins[0].validFrom = '2020-05-01';
    form.maturesOn = '2028-05-01';
    form.added = [
      {
        kind: 'BROKER_SYMBOL',
        brokerName: 'UPSTOX',
        value: ' SGBMAY28 ',
        validFrom: '2020-01-01',
        validTo: '',
      },
    ];
    await component.saveForm();
    expect(service.confirmInstruments).toHaveBeenCalledWith([
      {
        stockCode: 'SGB',
        name: 'Infosys Limited',
        kind: 'GOLD_BOND',
        category: null,
        identifiers: [
          {
            kind: 'BROKER_SYMBOL',
            brokerName: 'UPSTOX',
            value: 'SGBMAY28',
            validFrom: null,
            validTo: null,
          },
        ],
        bondFacts: null,
        maturesOn: '2028-05-01',
      },
    ]);
    expect(component.form()).toBeNull();
  });

  it("asks for a new instrument's ISIN and both of a bond's facts", async () => {
    component.openNew();
    const form = component.form()!;
    Object.assign(form, { stockCode: 'BOND1', name: 'A bond', kind: 'BOND' });
    form.added[0].kind = 'NSE_SYMBOL';
    form.added[0].value = 'BOND1';
    await component.saveForm();
    expect(component.formError()).toContain('needs its ISIN');

    form.added[0].kind = 'ISIN';
    form.added[0].value = 'INE009A07010';
    form.listed = 'yes';
    await component.saveForm();
    expect(component.formError()).toContain('State both');
    expect(service.confirmInstruments).not.toHaveBeenCalled();

    form.marketLinked = 'no';
    await component.saveForm();
    expect(service.confirmInstruments).toHaveBeenCalledWith([
      expect.objectContaining({
        bondFacts: { listed: true, marketLinked: false },
      }),
    ]);
  });
});

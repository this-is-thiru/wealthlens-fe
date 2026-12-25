import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const pageOf = (content: Instrument[], number = 0, totalPages = 1) => ({
  content,
  page: { size: 25, number, totalElements: content.length, totalPages },
});

describe('AdminInstrumentRegistryComponent', () => {
  let fixture: ComponentFixture<AdminInstrumentRegistryComponent>;
  let component: AdminInstrumentRegistryComponent;
  const service = {
    getInstruments: vi.fn(),
    getInstrumentsByCode: vi.fn(),
    countInstruments: vi.fn(),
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
      of(pageOf(page === 0 ? [gold, deposit] : [instrument({})], page, 2)),
    );
    service.getInstrumentsByCode.mockReturnValue(
      of([gold, deposit, instrument({})]),
    );
    service.countInstruments.mockImplementation((unconfirmedOnly = false) =>
      of(unconfirmedOnly ? 1 : 3),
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

  afterEach(() => vi.useRealTimers());

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const codes = () => component.instruments().map((row) => row.stockCode);

  it("reads one page in the server's order and counts over the whole registry", () => {
    expect(service.getInstruments).toHaveBeenCalledTimes(1);
    expect(service.getInstruments).toHaveBeenCalledWith(0, 25, '', false);
    expect(service.getInstrumentsByCode).not.toHaveBeenCalled();
    expect(codes()).toEqual(['SGB', 'FD1']);
    expect(component.counts()).toEqual({ onFile: 3, unconfirmed: 1 });
    expect(text()).toMatch(/3 on file, 1 not confirmed\s+yet/);
    // A deposit has no kind to confirm
    expect(text().match(/Not confirmed/g)).toHaveLength(1);

    component.readPage(1);
    expect(service.getInstruments).toHaveBeenLastCalledWith(1, 25, '', false);
    expect(codes()).toEqual(['INFY']);
  });

  it('waits for the typing to stop, then searches from the first page', () => {
    vi.useFakeTimers();
    component.readPage(1);
    service.getInstruments
      .mockClear()
      .mockReturnValue(of(pageOf([gold], 0, 1)));

    component.onSearch('in0');
    vi.advanceTimersByTime(249);
    component.onSearch(' in00202 ');
    vi.advanceTimersByTime(249);
    expect(service.getInstruments).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(service.getInstruments).toHaveBeenCalledTimes(1);
    expect(service.getInstruments).toHaveBeenCalledWith(
      0,
      25,
      'in00202',
      false,
    );
    expect(component.page()).toBe(0);
    expect(codes()).toEqual(['SGB']);
    // The counts stay those of the whole registry
    expect(component.counts()).toEqual({ onFile: 3, unconfirmed: 1 });
  });

  it('cancels the older request when the search or the choice changes', () => {
    vi.useFakeTimers();
    const older = new Subject();
    service.getInstruments.mockReturnValueOnce(older);
    component.onSearch('sgb');
    vi.advanceTimersByTime(250);
    expect(older.observed).toBe(true);

    component.onSearch('infy');
    expect(older.observed).toBe(false);

    component.onUnconfirmedOnly(true);
    expect(service.getInstruments).toHaveBeenLastCalledWith(
      0,
      25,
      'infy',
      true,
    );
    const calls = service.getInstruments.mock.calls.length;
    vi.advanceTimersByTime(250);
    expect(service.getInstruments).toHaveBeenCalledTimes(calls);
  });

  it('says when nothing matches and when the list or the counts cannot be read', () => {
    service.getInstruments.mockReturnValueOnce(of(pageOf([], 0, 0)));
    component.onUnconfirmedOnly(true);
    fixture.detectChanges();
    expect(text()).toContain('No instrument matches');

    service.getInstruments.mockReturnValueOnce(of(pageOf([], 0, 0)));
    component.onUnconfirmedOnly(false);
    fixture.detectChanges();
    expect(text()).toContain('No instruments on file');

    service.getInstruments.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'The list is down' } })),
    );
    service.countInstruments.mockReturnValueOnce(throwError(() => new Error()));
    component.load();
    fixture.detectChanges();
    expect(text()).toContain('The list is down');
    expect(text()).toContain('Could not count the instruments');
    expect(component.loading()).toBe(false);

    component.load();
    fixture.detectChanges();
    expect(component.loadError()).toBeNull();
    expect(text()).toContain('3 on file');
  });

  it('reads the list and counts again after a confirmation, stepping back from a page now past the end', async () => {
    component.onUnconfirmedOnly(true);
    component.readPage(1);
    component.openEdit(gold);
    component.form()!.kind = 'GOLD_BOND';
    service.getInstruments
      .mockClear()
      .mockReturnValueOnce(of(pageOf([], 1, 1)))
      .mockReturnValueOnce(of(pageOf([gold], 0, 1)));
    service.countInstruments.mockClear().mockReturnValue(of(0));

    await component.saveForm();

    expect(service.getInstruments.mock.calls).toEqual([
      [1, 25, '', true],
      [0, 25, '', true],
    ]);
    expect(component.page()).toBe(0);
    expect(codes()).toEqual(['SGB']);
    expect(component.counts()?.unconfirmed).toBe(0);
  });

  it('compares proposals with the name of any instrument on file, or says it cannot', () => {
    component.files.set([new File(['x'], 'nse.csv')]);
    service.proposeInstruments.mockReturnValue(
      of({ proposals: [proposal('INFY')], unsettled: [], unchanged: 0 }),
    );
    service.getInstrumentsByCode.mockReturnValueOnce(
      throwError(() => new Error('incomplete')),
    );
    component.readLists();
    fixture.detectChanges();
    expect(text()).toContain('Could not read the names on file');

    component.readNamesOnFile();
    fixture.detectChanges();
    expect(service.getInstrumentsByCode.mock.calls).toEqual([
      [['INFY']],
      [['INFY']],
    ]);
    // INFY is not on the page shown
    expect(codes()).not.toContain('INFY');
    expect(text()).toMatch(/Now:\s+Infosys Limited/);
    expect(text()).not.toContain('Could not read the names on file');
  });

  it('refuses a new instrument whose code is on file on any page, or when that cannot be checked', async () => {
    component.openNew();
    const form = component.form()!;
    Object.assign(form, {
      stockCode: 'INFY',
      name: 'Infosys',
      kind: 'COMPANY_SHARE',
    });
    form.added[0].value = 'INE009A01021';
    await component.saveForm();
    expect(service.getInstrumentsByCode).toHaveBeenLastCalledWith(['INFY']);
    expect(component.formError()).toContain('INFY is already on file');

    service.getInstrumentsByCode.mockReturnValueOnce(
      throwError(() => ({ status: 500 })),
    );
    await component.saveForm();
    expect(component.formError()).toBeTruthy();
    expect(component.formError()).not.toContain('already on file. Edit');
    expect(component.checkingCode()).toBe(false);
    expect(service.confirmInstruments).not.toHaveBeenCalled();

    // Another code that only contains the one typed is no clash
    service.getInstrumentsByCode.mockReturnValueOnce(
      of([instrument({ stockCode: 'INFYBEES' })]),
    );
    await component.saveForm();
    expect(service.confirmInstruments).toHaveBeenCalledTimes(1);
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

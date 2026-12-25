import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpResponse,
} from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TransactionService } from '@services/transaction.service';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { BrokerImportStartStateService } from '@services/broker-import-start-state.service';
import { BrokerTradebookUploadComponent } from './broker-tradebook-upload.component';

interface WithFyersCheck {
  checkFyersResaveSignatures(file: File): Promise<void>;
}

function fyersCheck(component: BrokerTradebookUploadComponent): WithFyersCheck {
  return component as unknown as WithFyersCheck;
}

describe('BrokerTradebookUploadComponent', () => {
  let component: BrokerTradebookUploadComponent;
  let fixture: ComponentFixture<BrokerTradebookUploadComponent>;
  let transactionMock: {
    importBrokerTradebook: ReturnType<typeof vi.fn>;
    setBrokerImportStart: ReturnType<typeof vi.fn>;
    interpretUploadResponse: ReturnType<typeof vi.fn>;
    classifyUploadError: ReturnType<typeof vi.fn>;
  };
  let holderMock: { getAccountHolders: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    transactionMock = {
      importBrokerTradebook: vi
        .fn()
        .mockReturnValue(
          of(new HttpResponse({ body: 'From zerodha.xlsx: 3 recorded' })),
        ),
      setBrokerImportStart: vi
        .fn()
        .mockReturnValue(of('Imports from ZERODHA start on 2025-04-01')),
      interpretUploadResponse: vi
        .fn()
        .mockImplementation((body) =>
          TransactionService.prototype.interpretUploadResponse.call(
            TransactionService.prototype,
            body,
          ),
        ),
      classifyUploadError: vi
        .fn()
        .mockImplementation((err) =>
          TransactionService.prototype.classifyUploadError.call(
            TransactionService.prototype,
            err,
          ),
        ),
    };
    holderMock = {
      getAccountHolders: vi.fn().mockReturnValue(
        of([
          { id: 'holder-own', name: 'Self', own: true },
          { id: 'holder-spouse', name: 'Priya', own: false },
        ]),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [BrokerTradebookUploadComponent],
      providers: [
        { provide: TransactionService, useValue: transactionMock },
        { provide: AccountHolderService, useValue: holderMock },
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

    TestBed.inject(BrokerImportStartStateService).clearSession();
    fixture = TestBed.createComponent(BrokerTradebookUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('ignores a preview cleared while the parser is loading', async () => {
    component.onBrokerChange('FYERS');
    const file = new File(['test'], 'test.xlsx');
    component.brokerFile = file;
    const preview = component.parsePreview(file, 'FYERS');
    component.clearBrokerFile();
    await preview;
    expect(component.isParsingPreview()).toBe(false);
    expect(component.brokerFileError()).toBeNull();
  });

  it('sends Upstox IPO dates keyed by scrip code', () => {
    component.onBrokerChange('UPSTOX');
    component.confirmStep1();
    vi.spyOn(component, 'parsePreview').mockResolvedValue(undefined);
    component.onBrokerFilePicked(new File(['xlsx'], 'upstox.xlsx'));
    component.ipoCreditRows = [
      { symbol: ' 543210 ', creditDate: '2026-01-02' },
    ];
    component.startBrokerImport();
    expect(transactionMock.importBrokerTradebook).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({ ipoCreditDates: ['543210:2026-01-02'] }),
    );
  });

  it('starts with no broker selected, defaults account holder to Self, and locks Step 2 until Step 1 is confirmed', () => {
    expect(component.brokerName).toBeNull();
    expect(component.step1Confirmed()).toBe(false);
    expect(component.canConfirmStep1).toBe(false);
    expect(component.canSubmitBrokerImport).toBe(false);
    expect(component.brokerAccountHolderId()).toBe('holder-own');
    expect(component.accountHolderOptions).toEqual([
      { label: 'Self', value: 'holder-own' },
      { label: 'Priya', value: 'holder-spouse' },
    ]);

    component.onBrokerChange('ZERODHA');
    expect(component.canConfirmStep1).toBe(true);
    expect(component.step1Summary).toBe('ZERODHA · Self');

    component.confirmStep1();
    expect(component.step1Confirmed()).toBe(true);

    component.editStep1(true);
    expect(component.step1Confirmed()).toBe(false);
    expect(component.showImportStartPanel()).toBe(true);
  });

  it('parses a Fyers CSV tradebook preview, filters preview rows, submits selected accountHolderId, and locks duplicate re-submit', async () => {
    component.onBrokerChange('FYERS');
    component.brokerExchangeName = 'BSE';
    component.brokerAccountHolderId.set('holder-spouse');
    component.confirmStep1();

    const csvContent = [
      'Client Name,Test User',
      'Symbol name,Symbol code,Date & time,Side,Product type,Qty,Traded price,Total value,Segment,Exchange order ID,OMS order ID',
      'Infosys,INFY,"02 Apr 2025, 12:38:01 PM",SELL,CNC,5,"1,500.00","7,500.00",EQ,"=""1100001""","=""2200002"""',
      'TCS,TCS,"03 Apr 2025, 11:10:00 AM",SELL,CNC,2,"3,800.00","7,600.00",EQ,"=""1100003""","=""2200004"""',
    ].join('\n');
    const file = new File([csvContent], 'fyers.csv', { type: 'text/csv' });

    component.brokerFile = file;
    await component.parsePreview(file, 'FYERS');
    expect(component.preview()?.totalRows).toBe(2);
    expect(component.preview()?.detectedHeaderMatched).toBe(true);

    component.previewSearch = 'INFY';
    expect(component.visiblePreviewRows).toHaveLength(1);
    expect(component.visiblePreviewRows[0]['Symbol code']).toBe('INFY');

    const emitted = vi.fn();
    component.importComplete.subscribe(emitted);
    component.startBrokerImport();
    expect(transactionMock.importBrokerTradebook).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({
        brokerName: 'FYERS',
        accountHolderId: 'holder-spouse',
        exchangeName: 'BSE',
        file,
      }),
    );
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(component.hasCompletedImportForCurrentFile()).toBe(true);
    expect(component.canSubmitBrokerImport).toBe(false);

    component.importAnotherFile();
    expect(component.brokerFile).toBeNull();
    expect(component.hasCompletedImportForCurrentFile()).toBe(false);
    expect(component.step1Confirmed()).toBe(true);
  });

  it('falls back to Self (null accountHolderId) and stays usable when getAccountHolders() fails', () => {
    holderMock.getAccountHolders.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    component.ngOnInit();
    expect(component.accountHoldersError()).toContain('Self');
    expect(component.brokerAccountHolderId()).toBe('');
    expect(component.accountHolderOptions).toEqual([
      { label: 'Self', value: '' },
    ]);

    component.onBrokerChange('ZERODHA');
    component.confirmStep1();
    const file = new File(['xlsx'], 'zerodha.xlsx');
    vi.spyOn(component, 'parsePreview').mockResolvedValue(undefined);
    component.onBrokerFilePicked(file);
    component.startBrokerImport();
    expect(transactionMock.importBrokerTradebook).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({
        brokerName: 'ZERODHA',
        accountHolderId: null,
        file,
      }),
    );

    component.brokerImportStartDate = '2025-04-01';
    component.saveBrokerImportStart();
    expect(transactionMock.setBrokerImportStart).toHaveBeenCalledWith(
      'user@example.com',
      {
        brokerName: 'ZERODHA',
        accountHolderId: null,
        startsOn: '2025-04-01',
      },
    );
  });

  it('clears mismatched file when switching brokers and blocks import when hasUploadBlockers is true', () => {
    component.onBrokerChange('ZERODHA');
    component.confirmStep1();
    const zFile = new File(['xlsx'], 'zerodha.xlsx');
    vi.spyOn(component, 'parsePreview').mockResolvedValue(undefined);
    component.onBrokerFilePicked(zFile);
    expect(component.brokerFile).toBe(zFile);

    component.hasUploadBlockers = true;
    expect(component.canSubmitBrokerImport).toBe(false);

    component.onBrokerChange('FYERS');
    expect(component.brokerFile).toBeNull();
  });

  describe('Fyers Excel-resave advisory (W-540e)', () => {
    const header =
      'Symbol name,Symbol code,Date & time,Side,Product type,Qty,Traded price,Total value,Segment,Exchange order ID,OMS order ID';
    const resavedCsv = [
      header,
      'Infosys,INFY,"02 Apr 2025, 12:38:01",SELL,CNC,5,"1,500.00","7,500.00",EQ,1100001,2200002',
    ].join('\r\n');

    beforeEach(() => {
      component.onBrokerChange('FYERS');
      component.confirmStep1();
      vi.spyOn(component, 'parsePreview').mockResolvedValue(undefined);
    });

    it('flags resave signatures for a Fyers file picked through onBrokerFilePicked()', async () => {
      const file = new File([resavedCsv], 'fyers.csv', { type: 'text/csv' });
      component.onBrokerFilePicked(file);
      await fyersCheck(component).checkFyersResaveSignatures(file);

      const codes = component.fyersResaveWarnings().map((w) => w.code);
      expect(codes).toContain('CRLF_LINE_ENDINGS');
      expect(codes).toContain('MISSING_AMPM');
      expect(codes).toContain('MISSING_DECIMALS');
      expect(codes).toContain('EVALUATED_ORDER_ID');
    });

    it('never blocks submission — canSubmitBrokerImport is unaffected by resave warnings', async () => {
      const file = new File([resavedCsv], 'fyers.csv', { type: 'text/csv' });
      component.onBrokerFilePicked(file);
      await fyersCheck(component).checkFyersResaveSignatures(file);

      expect(component.fyersResaveWarnings().length).toBeGreaterThan(0);
      expect(component.canSubmitBrokerImport).toBe(true);
    });

    it('dismissFyersResaveWarnings() clears the advisory', async () => {
      const file = new File([resavedCsv], 'fyers.csv', { type: 'text/csv' });
      component.onBrokerFilePicked(file);
      await fyersCheck(component).checkFyersResaveSignatures(file);
      expect(component.fyersResaveWarnings().length).toBeGreaterThan(0);

      component.dismissFyersResaveWarnings();
      expect(component.fyersResaveWarnings()).toEqual([]);
    });

    it('clears the advisory when a new file is picked, and reports none for a clean file', async () => {
      const resaved = new File([resavedCsv], 'fyers.csv', {
        type: 'text/csv',
      });
      component.onBrokerFilePicked(resaved);
      await fyersCheck(component).checkFyersResaveSignatures(resaved);
      expect(component.fyersResaveWarnings().length).toBeGreaterThan(0);

      const cleanCsv = [
        header,
        'Infosys,INFY,"02 Apr 2025, 12:38:01 PM",SELL,CNC,5.00,"1,500.00","7,500.00",EQ,="1100001",="2200002"',
      ].join('\n');
      const clean = new File([cleanCsv], 'fyers.csv', { type: 'text/csv' });
      component.onBrokerFilePicked(clean);
      expect(component.fyersResaveWarnings()).toEqual([]);
      await fyersCheck(component).checkFyersResaveSignatures(clean);
      expect(component.fyersResaveWarnings()).toEqual([]);
    });

    it('clears the advisory when switching away from FYERS', async () => {
      const file = new File([resavedCsv], 'fyers.csv', { type: 'text/csv' });
      component.onBrokerFilePicked(file);
      await fyersCheck(component).checkFyersResaveSignatures(file);
      expect(component.fyersResaveWarnings().length).toBeGreaterThan(0);

      component.onBrokerChange('ZERODHA');
      expect(component.fyersResaveWarnings()).toEqual([]);
    });
  });

  it('classifies preview side and numeric columns for visual table formatting', () => {
    expect(component.isSideColumn('Side')).toBe(true);
    expect(component.isSideColumn('Trade Type')).toBe(true);
    expect(component.isSideColumn('Symbol')).toBe(false);

    expect(component.isNumericColumn('Qty')).toBe(true);
    expect(component.isNumericColumn('Traded price')).toBe(true);
    expect(component.isNumericColumn('Total value')).toBe(true);
    expect(component.isNumericColumn('Symbol name')).toBe(false);

    expect(component.sideTone('BUY')).toBe('success');
    expect(component.sideTone('sell')).toBe('danger');
    expect(component.sideTone('other')).toBe('neutral');
  });

  it('shows warning alert and warning notification when 0 rows are recorded because all were already imported', () => {
    const duplicateSummary =
      'From FYERS_tradebook_YM00915_2025-04-21_to_2025-04-21.csv: 0 recorded, 4 already recorded by an earlier import or upload';
    transactionMock.importBrokerTradebook.mockReturnValueOnce(
      of(new HttpResponse({ body: duplicateSummary })),
    );
    const notifService = TestBed.inject(NotificationService);

    component.onBrokerChange('FYERS');
    component.confirmStep1();
    component.brokerFile = new File(['csv'], 'fyers.csv', { type: 'text/csv' });
    component.startBrokerImport();

    expect(component.brokerResult()?.tone).toBe('warn');
    expect(component.brokerResult()?.title).toBe('Already imported');
    expect(component.brokerResultTone).toBe('warning');
    expect(component.hasCompletedImportForCurrentFile()).toBe(true);
    expect(notifService.addNotification).toHaveBeenCalledWith(
      'Already imported',
      duplicateSummary,
      'warning',
    );
  });

  it('automatically guides to Set Import Start Date on missing-import-start 400 and returns directly to Step 2 after saving', () => {
    transactionMock.importBrokerTradebook.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: JSON.stringify({
              detail:
                'No import start is set for FYERS and this account holder: set it at PUT /api/v1/me/portfolio/broker-import-starts first',
            }),
          }),
      ),
    );
    component.onBrokerChange('FYERS');
    component.confirmStep1();
    const fyersFile = new File(['csv'], 'fyers.csv', { type: 'text/csv' });
    component.brokerFile = fyersFile;
    component.startBrokerImport();

    // Automatically guided straight into Step 1 Start Date form
    expect(component.step1Confirmed()).toBe(false);
    expect(component.showImportStartPanel()).toBe(true);
    expect(component.returnToUploadAfterStartSave()).toBe(true);
    expect(component.brokerFile).toBe(fyersFile);
    expect(component.hasCompletedImportForCurrentFile()).toBe(false);

    // Saving start date automatically returns to Step 2 with file preserved
    component.brokerImportStartDate = '2025-04-01';
    component.saveBrokerImportStart();
    expect(component.hasConfiguredStartDate).toBe(true);
    expect(component.showImportStartPanel()).toBe(false);
    expect(component.returnToUploadAfterStartSave()).toBe(false);
    expect(component.step1Confirmed()).toBe(true);
    expect(component.brokerFile).toBe(fyersFile);
  });

  it('does not render Set Import Start Date in Step 1 until triggered from a missing-start-date error', () => {
    component.onBrokerChange('ZERODHA');
    fixture.detectChanges();
    const textBeforeError =
      (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(textBeforeError).not.toContain('Set Import Start Date');
    expect(component.showImportStartPanel()).toBe(false);

    // Triggered from error alert shortcut
    component.editStep1(true);
    fixture.detectChanges();
    expect(component.showImportStartPanel()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'Save Start Date',
    );
  });

  it('does not render Set Import Start Date in Step 1 until triggered from a missing-start-date error', () => {
    component.onBrokerChange('ZERODHA');
    fixture.detectChanges();
    const textBeforeError =
      (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(textBeforeError).not.toContain('Set Import Start Date');
    expect(component.showImportStartPanel()).toBe(false);

    // Triggered from error alert shortcut
    component.editStep1(true);
    fixture.detectChanges();
    expect(component.showImportStartPanel()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'Save Start Date',
    );
  });

  it('auto-hides Set Import Start Date after PUT 200, PUT 400 already-set, or POST 200, and clears stale flag on missing-start-date 400', () => {
    component.onBrokerChange('ZERODHA');
    expect(component.hasConfiguredStartDate).toBe(false);

    // PUT 200 marks configured and closes panel
    component.showImportStartPanel.set(true);
    component.brokerImportStartDate = '2025-04-01';
    component.saveBrokerImportStart();
    expect(component.hasConfiguredStartDate).toBe(true);
    expect(component.showImportStartPanel()).toBe(false);

    // Switching holder re-evaluates configured state and resets panel
    component.showImportStartPanel.set(true);
    component.onAccountHolderChange('holder-spouse');
    expect(component.showImportStartPanel()).toBe(false);
    expect(component.hasConfiguredStartDate).toBe(false);

    // PUT 400 "already set" also marks configured
    transactionMock.setBrokerImportStart.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: JSON.stringify({
              detail: 'Import start date is already set for ZERODHA.',
            }),
          }),
      ),
    );
    component.brokerImportStartDate = '2025-05-01';
    component.saveBrokerImportStart();
    expect(component.hasConfiguredStartDate).toBe(true);

    // Missing start-date 400 on POST clears stale flag
    transactionMock.importBrokerTradebook.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: JSON.stringify({
              detail: 'Set an import start date for ZERODHA first.',
            }),
          }),
      ),
    );
    component.confirmStep1();
    component.brokerFile = new File(['xlsx'], 'zerodha.xlsx');
    component.startBrokerImport();
    expect(component.hasConfiguredStartDate).toBe(false);
  });

  it('hides Account Holder dropdown when only Self exists and supports 1-click switchToSuggestedBroker()', () => {
    expect(component.hasMultipleAccountHolders).toBe(true);

    holderMock.getAccountHolders.mockReturnValueOnce(
      of([{ id: 'holder-own', name: 'Self', own: true }]),
    );
    component.ngOnInit();
    expect(component.hasMultipleAccountHolders).toBe(false);

    component.onBrokerChange('UPSTOX');
    component.confirmStep1();
    const xlsxFile = new File(['xlsx'], 'tradebook.xlsx');
    component.brokerFile = xlsxFile;
    component.preview.set({
      headers: ['Symbol'],
      rows: [],
      totalRows: 0,
      buyCount: 0,
      sellCount: 0,
      sheetName: 'Sheet1',
      detectedHeaderMatched: false,
      suggestedBroker: 'ZERODHA',
      warning: 'Mismatch',
    });
    const parseSpy = vi
      .spyOn(component, 'parsePreview')
      .mockResolvedValue(undefined);

    expect(component.canSwitchToSuggestedBroker).toBe(true);
    component.switchToSuggestedBroker();
    expect(component.brokerName).toBe('ZERODHA');
    expect(parseSpy).toHaveBeenCalledWith(xlsxFile, 'ZERODHA');
  });

  it('transitions from uploading (capped at 99%) to processing when bytes finish and stops spinner only on Response', () => {
    const events$ = new Subject<HttpEvent<string>>();
    transactionMock.importBrokerTradebook.mockReturnValueOnce(events$);
    component.onBrokerChange('FYERS');
    component.confirmStep1();
    component.brokerFile = new File(['csv'], 'fyers.csv');

    component.startBrokerImport();
    expect(component.isBrokerImporting()).toBe(true);
    expect(component.brokerUploadPhase()).toBe('uploading');

    events$.next({
      type: HttpEventType.UploadProgress,
      loaded: 50,
      total: 100,
    });
    expect(component.brokerUploadPhase()).toBe('uploading');
    expect(component.brokerProgress()).toBe(50);

    // Bytes uploaded (100/100), still waiting for backend response -> processing phase, never 100%
    events$.next({
      type: HttpEventType.UploadProgress,
      loaded: 100,
      total: 100,
    });
    expect(component.isBrokerImporting()).toBe(true);
    expect(component.brokerUploadPhase()).toBe('processing');
    expect(component.brokerProgress()).toBe(0);

    events$.next(
      new HttpResponse({
        status: 200,
        body: 'From fyers.csv: 5 recorded, 0 already recorded',
      }),
    );
    expect(component.isBrokerImporting()).toBe(false);
    expect(component.brokerUploadPhase()).toBe('idle');
    expect(component.brokerProgress()).toBe(0);
  });

  it('needs a date for each Upstox IPO scrip code and both ends of a covered period', () => {
    component.onBrokerChange('UPSTOX');
    component.confirmStep1();
    component.brokerFile = new File(['x'], 'upstox.xlsx');
    component.ipoCreditRows = [{ symbol: '543210', creditDate: '' }];
    expect(component.ipoDatesProblem).toContain('543210');
    expect(component.canSubmitBrokerImport).toBe(false);

    component.ipoCreditRows = [{ symbol: '543210', creditDate: '2025-05-02' }];
    component.coversFrom = '2025-04-01';
    expect(component.coveredPeriodProblem).toContain('both dates');
    component.coversTo = '2025-03-01';
    expect(component.coveredPeriodProblem).toContain('on or before');
    component.coversTo = '2026-03-31';
    expect(component.coveredPeriodProblem).toBeNull();
    expect(component.ipoDatesProblem).toBeNull();
  });

  it('fills in the broker, holder and dates of a missing period', () => {
    fixture.componentRef.setInput('importPeriod', {
      brokerName: 'UPSTOX',
      accountHolderId: 'holder-spouse',
      coversFrom: '2024-04-01',
      coversTo: '2024-06-30',
    });
    expect(component.brokerName).toBe('UPSTOX');
    expect(component.brokerAccountHolderId()).toBe('holder-spouse');
    expect([component.coversFrom, component.coversTo]).toEqual([
      '2024-04-01',
      '2024-06-30',
    ]);
  });
});

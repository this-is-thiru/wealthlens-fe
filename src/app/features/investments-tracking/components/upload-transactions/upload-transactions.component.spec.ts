import type { MockedObject } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  HttpErrorResponse,
  HttpEventType,
  HttpResponse,
} from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';

import { UploadTransactionsComponent } from './upload-transactions.component';
import { TransactionService } from '@services/transaction.service';
import { AccountHolderService } from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';

describe('UploadTransactionsComponent', () => {
  let component: UploadTransactionsComponent;
  let fixture: ComponentFixture<UploadTransactionsComponent>;
  let mockTransactionService: MockedObject<TransactionService>;
  let mockAccountHolderService: MockedObject<AccountHolderService>;
  let mockAuthService: MockedObject<AuthService>;
  let mockNotificationService: MockedObject<NotificationService>;

  beforeEach(async () => {
    mockTransactionService = {
      downloadTemplate: vi.fn().mockName('TransactionService.downloadTemplate'),
      getTemplateFields: vi
        .fn()
        .mockName('TransactionService.getTemplateFields'),
      getTemporaryTransactions: vi
        .fn()
        .mockName('TransactionService.getTemporaryTransactions'),
      getOpenHeldTradesCount: vi
        .fn()
        .mockName('TransactionService.getOpenHeldTradesCount'),
      uploadTransactions: vi
        .fn()
        .mockName('TransactionService.uploadTransactions'),
      importBrokerTradebook: vi
        .fn()
        .mockName('TransactionService.importBrokerTradebook'),
      setBrokerImportStart: vi
        .fn()
        .mockName('TransactionService.setBrokerImportStart'),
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
    } as unknown as MockedObject<TransactionService>;
    mockTransactionService.downloadTemplate.mockReturnValue(
      of({ blob: new Blob(['']), filename: 'transactions-template.xlsx' }),
    );
    mockTransactionService.getTemplateFields.mockReturnValue(
      of(['Stock Name', 'Stock Code', 'Asset Type']),
    );
    mockTransactionService.getTemporaryTransactions.mockReturnValue(of([]));
    mockTransactionService.getOpenHeldTradesCount.mockReturnValue(of(0));

    mockAccountHolderService = {
      getAccountHolders: vi
        .fn()
        .mockName('AccountHolderService.getAccountHolders')
        .mockReturnValue(
          of([
            { id: 'holder-own', name: 'Thiru', own: true },
            { id: 'holder-spouse', name: 'Priya', own: false },
          ]),
        ),
    } as unknown as MockedObject<AccountHolderService>;

    mockAuthService = {
      getUserEmail: vi.fn().mockName('AuthService.getUserEmail'),
    } as unknown as MockedObject<AuthService>;

    mockNotificationService = {
      addNotification: vi.fn().mockName('NotificationService.addNotification'),
    } as unknown as MockedObject<NotificationService>;

    await TestBed.configureTestingModule({
      imports: [
        UploadTransactionsComponent,
        CommonModule,
        FormsModule,
        LucideIconsModule,
        ExpansionPanelComponent,
        PrimeNgModule,
      ],
      providers: [
        { provide: TransactionService, useValue: mockTransactionService },
        { provide: AccountHolderService, useValue: mockAccountHolderService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: NotificationService, useValue: mockNotificationService },
        MessageService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(UploadTransactionsComponent);
    component = fixture.componentInstance;
  });

  function makeFile(name: string, sizeBytes: number): File {
    const blob = new Blob([new ArrayBuffer(sizeBytes)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    return new File([blob], name);
  }

  it('should create with default template mode and Q1 quarter', () => {
    expect(component).toBeTruthy();
    expect(component.activeMode).toBe('template');
    expect(component.quarter).toBe('Q1');
  });

  it('should check both temporary transactions and open held trades on init', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    mockTransactionService.getTemporaryTransactions.mockReturnValue(
      of([{} as never]),
    );
    mockTransactionService.getOpenHeldTradesCount.mockReturnValue(of(2));

    component.ngOnInit();

    expect(component.pendingTempCount).toBe(1);
    expect(component.openHeldTradesCount).toBe(2);
    expect(component.hasUploadBlockers).toBe(true);
  });

  it('should update quarter and map quarter N to sheet N', () => {
    component.onQuarterChange('Q3');
    expect(component.quarter).toBe('Q3');

    const c = component as unknown as {
      sheetNames: string[];
      buildQuarterOptions: () => void;
    };
    c.sheetNames = ['Jan-Mar', 'Apr-Jun', 'Notes'];
    c.buildQuarterOptions();

    expect(component.quarters.map((q) => q.sheet)).toEqual([
      'Jan-Mar',
      'Apr-Jun',
      'Notes',
      '',
    ]);
    expect(component.quarters.map((q) => q.disabled)).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it('should accept .xlsx up to 20 MB and reject > 20 MB or non-.xlsx in template mode', () => {
    vi.spyOn(component, 'parseFile').mockReturnValue(undefined);

    const okFile = makeFile('data.xlsx', 15 * 1024 * 1024);
    component.onFilePicked(okFile);
    expect(component.file).toBe(okFile);
    expect(component.fileError).toBeNull();

    component.clearFile();
    component.onFilePicked(makeFile('huge.xlsx', 21 * 1024 * 1024));
    expect(component.file).toBeNull();
    expect(component.fileError).toContain('20 MB');

    component.onFilePicked(makeFile('data.csv', 1024));
    expect(component.file).toBeNull();
    expect(component.fileError).toContain('.xlsx');
  });

  it('should block both template upload and broker import while open held trades exist (D2)', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    mockTransactionService.getOpenHeldTradesCount.mockReturnValue(of(3));
    vi.spyOn(component, 'parseFile').mockReturnValue(undefined);

    component.onFilePicked(makeFile('data.xlsx', 1024));
    expect(component.openHeldTradesCount).toBe(3);

    component.startUpload();
    expect(mockTransactionService.uploadTransactions).not.toHaveBeenCalled();

    component.onModeChange('broker');
    component.brokerAccountHolderId = 'holder-own';
    component.onBrokerFilePicked(makeFile('zerodha.xlsx', 1024));
    expect(component.canSubmitBrokerImport).toBe(false);
    component.startBrokerImport();
    expect(mockTransactionService.importBrokerTradebook).not.toHaveBeenCalled();
  });

  it('should guard against concurrent template downloads and reset loading state (G4)', () => {
    const subject = new Subject<{ blob: Blob; filename: string }>();
    mockTransactionService.downloadTemplate.mockReturnValue(subject);
    vi.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(window.URL, 'revokeObjectURL').mockReturnValue(undefined);

    component.handleDownloadTemplate();
    component.handleDownloadTemplate(); // ignored while in flight
    expect(mockTransactionService.downloadTemplate).toHaveBeenCalledTimes(1);
    expect(component.isDownloadingTemplate).toBe(true);

    subject.next({
      blob: new Blob(['xlsx']),
      filename: 'transactions-template.xlsx',
    });
    subject.complete();
    expect(component.isDownloadingTemplate).toBe(false);
  });

  it('should validate broker-specific extensions, clear mismatched file on broker switch, and submit Fyers exchange only for Fyers (D1)', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    component.onModeChange('broker');
    expect(component.activeMode).toBe('broker');

    const zFile = makeFile('zerodha.xlsx', 1024);
    component.onBrokerFilePicked(zFile);
    expect(component.brokerFile).toBe(zFile);

    // Switching to FYERS clears the .xlsx file because FYERS requires .csv
    component.onBrokerChange('FYERS');
    expect(component.brokerFile).toBeNull();

    // Reject .xlsx for FYERS
    component.onBrokerFilePicked(zFile);
    expect(component.brokerFile).toBeNull();
    expect(component.brokerFileError).toContain('.csv');

    // Accept .csv for FYERS and submit with exchangeName & selected accountHolderId
    const fFile = makeFile('fyers.csv', 1024);
    component.brokerAccountHolderId = 'holder-spouse';
    component.brokerExchangeName = 'BSE';
    component.onBrokerFilePicked(fFile);
    expect(component.canSubmitBrokerImport).toBe(true);

    mockTransactionService.importBrokerTradebook.mockReturnValue(
      of(
        new HttpResponse({
          body: 'From fyers.csv: 2 recorded, 0 already recorded by an earlier import or upload, 1 held for your answer at GET /api/v1/me/portfolio/held-trades',
        }),
      ),
    );

    const emitted = vi.fn();
    component.uploadComplete.subscribe(emitted);
    component.startBrokerImport();

    expect(mockTransactionService.importBrokerTradebook).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({
        brokerName: 'FYERS',
        accountHolderId: 'holder-spouse',
        exchangeName: 'BSE',
        file: fFile,
      }),
    );
    expect(component.brokerResult?.tone).toBe('warn');
    expect(emitted).toHaveBeenCalledTimes(1);
  });

  it('should default broker import and start date to own account (accountHolderId: null) when unselected and remain usable when holder list fails', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    mockAccountHolderService.getAccountHolders.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    mockTransactionService.importBrokerTradebook.mockReturnValue(
      of(new HttpResponse({ body: 'From zerodha.xlsx: 1 recorded' })),
    );
    mockTransactionService.setBrokerImportStart.mockReturnValue(
      of('Imports from ZERODHA start on 2025-04-01'),
    );

    component.ngOnInit();
    expect(component.accountHolders).toEqual([]);
    expect(component.accountHoldersError).toContain('own account');

    component.onModeChange('broker');
    expect(component.brokerAccountHolderId).toBe('');
    expect(component.selectedBrokerHolderLabel).toBe('My Own Account');

    const zFile = makeFile('zerodha.xlsx', 1024);
    component.onBrokerFilePicked(zFile);
    expect(component.canSubmitBrokerImport).toBe(true);
    component.startBrokerImport();
    expect(mockTransactionService.importBrokerTradebook).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({
        brokerName: 'ZERODHA',
        accountHolderId: null,
        file: zFile,
      }),
    );

    component.brokerImportStartDate = '2025-04-01';
    expect(component.canSaveImportStart).toBe(true);
    component.saveBrokerImportStart();
    expect(mockTransactionService.setBrokerImportStart).toHaveBeenCalledWith(
      'user@example.com',
      {
        brokerName: 'ZERODHA',
        accountHolderId: null,
        startsOn: '2025-04-01',
      },
    );
  });

  it('should save broker import start date via PUT /broker-import-starts with selected holder', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    mockTransactionService.setBrokerImportStart.mockReturnValue(
      of('Imports from ZERODHA start on 2025-04-01'),
    );

    component.onModeChange('broker');
    component.brokerAccountHolderId = 'holder-own';
    component.brokerImportStartDate = '2025-04-01';
    component.saveBrokerImportStart();

    expect(mockTransactionService.setBrokerImportStart).toHaveBeenCalledWith(
      'user@example.com',
      {
        brokerName: 'ZERODHA',
        accountHolderId: 'holder-own',
        startsOn: '2025-04-01',
      },
    );
    expect(component.importStartResult?.tone).toBe('success');
  });

  it('should unsubscribe active subscriptions and clear progress timer on ngOnDestroy (G3)', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    const uploadSubject = new Subject<HttpResponse<string>>();
    mockTransactionService.uploadTransactions.mockReturnValue(uploadSubject);
    vi.spyOn(component, 'parseFile').mockReturnValue(undefined);

    component.onFilePicked(makeFile('data.xlsx', 1024));
    component.startUpload();
    expect(uploadSubject.observed).toBe(true);

    component.ngOnDestroy();
    expect(uploadSubject.observed).toBe(false);
  });

  it('should track upload progress, emit uploadComplete on template success, and classify template/broker/start errors', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    vi.spyOn(component, 'parseFile').mockReturnValue(undefined);
    const emitted = vi.fn();
    component.uploadComplete.subscribe(emitted);

    const stream = new Subject<
      | { type: HttpEventType.UploadProgress; loaded: number; total: number }
      | HttpResponse<string>
    >();
    mockTransactionService.uploadTransactions.mockReturnValue(stream as never);

    component.onFilePicked(makeFile('data.xlsx', 1024));
    component.startUpload();
    stream.next({ type: HttpEventType.UploadProgress, loaded: 50, total: 100 });
    expect(component.progress).toBe(50);

    stream.next(
      new HttpResponse({
        body: 'From data.xlsx, quarter Q1: 5 recorded, 0 already recorded by an earlier upload',
      }),
    );
    expect(component.isUploading).toBe(false);
    expect(component.uploadResult?.tone).toBe('success');
    expect(component.uploadResultTone).toBe('success');
    expect(emitted).toHaveBeenCalledTimes(1);
    component.dismissUploadResult();
    expect(component.uploadResult).toBeNull();

    // Template upload 409 error
    mockTransactionService.uploadTransactions.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { detail: 'Concurrent trade collision' },
          }),
      ),
    );
    component.startUpload();
    expect(component.uploadResult?.tone).toBe('error');
    expect(component.uploadResultTone).toBe('danger');

    // Broker import error & start-date error
    component.onModeChange('broker');
    component.toggleImportStartPanel();
    expect(component.showImportStartPanel).toBe(true);
    component.brokerAccountHolderId = 'holder-own';
    component.brokerImportStartDate = '2025-01-01';
    mockTransactionService.setBrokerImportStart.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Already starts on 2025-04-01' },
          }),
      ),
    );
    component.saveBrokerImportStart();
    expect(component.importStartResult?.tone).toBe('danger');

    component.onBrokerFilePicked(makeFile('z.xlsx', 1024));
    mockTransactionService.importBrokerTradebook.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'ISIN not registered' },
          }),
      ),
    );
    component.startBrokerImport();
    expect(component.brokerResult?.tone).toBe('error');
    expect(component.brokerResultTone).toBe('danger');
    component.dismissBrokerResult();
    expect(component.brokerResult).toBeNull();
    component.clearBrokerFile();
    expect(component.brokerFile).toBeNull();
  });

  it('should filter preview rows, handle drag/drop in both modes, and dismiss file errors', () => {
    vi.spyOn(component, 'parseFile').mockReturnValue(undefined);
    component.previewRows = [
      { 'STOCK CODE': 'INFY', 'STOCK NAME': 'Infosys' },
      { 'STOCK CODE': 'TCS', 'STOCK NAME': 'Tata Consultancy' },
    ];
    component.searchQuery = 'infy';
    component.applyFilters();
    expect(component.filteredRows).toHaveLength(1);
    component.searchQuery = '';
    component.applyFilters();
    expect(component.filteredRows).toHaveLength(2);

    const preventDefault = vi.fn();
    component.handleDragOver({ preventDefault } as unknown as DragEvent);
    expect(preventDefault).toHaveBeenCalled();

    const xlsxFile = makeFile('drop.xlsx', 1024);
    component.handleDrop({
      preventDefault: vi.fn(),
      dataTransfer: { files: [xlsxFile] },
    } as unknown as DragEvent);
    expect(component.file).toBe(xlsxFile);

    component.onModeChange('broker');
    component.handleBrokerDrop({
      preventDefault: vi.fn(),
      dataTransfer: { files: [makeFile('bad.csv', 1024)] },
    } as unknown as DragEvent);
    expect(component.brokerFileError).toContain('.xlsx');
    component.dismissBrokerFileError();
    expect(component.brokerFileError).toBeNull();
  });

  it('loads official template columns on init and allows non-blocking retry on error', () => {
    mockAuthService.getUserEmail.mockReturnValue('user@example.com');
    component.ngOnInit();
    expect(mockTransactionService.getTemplateFields).toHaveBeenCalledTimes(1);
    expect(component.templateFields).toEqual([
      'Stock Name',
      'Stock Code',
      'Asset Type',
    ]);
    expect(component.templateFieldsError).toBeNull();

    mockTransactionService.getTemplateFields.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 503 })),
    );
    component.loadTemplateFields();
    expect(component.templateFieldsError).toContain('Could not load');
    expect(component.templateFieldsLoading).toBe(false);
  });
});

describe('TransactionService.interpretUploadResponse & classifyUploadError (regression)', () => {
  const service = Object.create(
    TransactionService.prototype,
  ) as TransactionService;

  it('treats row errors as error and legacy corporate holds as warn', () => {
    const err = service.interpretUploadResponse(
      'No transaction uploaded. Errors: [Row 2 invalid]',
    );
    expect(err.tone).toBe('error');

    const held = service.interpretUploadResponse(
      'Filtered out transactions: [a1, b2, c3]',
    );
    expect(held.tone).toBe('warn');
    expect(held.message).toContain('3 transactions');
  });

  it('rewrites Java enum errors cleanly', () => {
    const r = service.classifyUploadError({
      status: 400,
      error: {
        data: {
          status: 400,
          message:
            'No enum constant com.thiru.wealthlens.portfolio.dto.enums.AssetType.Equity',
        },
      },
    });
    expect(r.message).toContain('ASSET TYPE "Equity"');
  });
});

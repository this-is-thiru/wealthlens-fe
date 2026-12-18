import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { BrokerChargesService } from '@features/broker-charges/services/broker-charges.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { AdminOperationsService } from '../../services/admin-operations.service';
import { AdminPrivacyService } from '../../services/admin-privacy.service';
import { HoldingRebuildService } from '../../services/holding-rebuild.service';
import { AdminConsoleComponent } from './admin-console.component';

describe('AdminConsoleComponent', () => {
  let component: AdminConsoleComponent;
  let fixture: ComponentFixture<AdminConsoleComponent>;
  let adminServiceMock: {
    runTaxJob: ReturnType<typeof vi.fn>;
    getJobFailures: ReturnType<typeof vi.fn>;
    dismissJobFailure: ReturnType<typeof vi.fn>;
    getGazetteLeads: ReturnType<typeof vi.fn>;
    seedGazetteCursor: ReturnType<typeof vi.fn>;
  };
  let brokerChargesMock: {
    getScheduleDrift: ReturnType<typeof vi.fn>;
    applyShippedSchedule: ReturnType<typeof vi.fn>;
    getInstrumentProfileDrift: ReturnType<typeof vi.fn>;
    applyShippedInstrumentProfile: ReturnType<typeof vi.fn>;
    getAdminUserChargeReconciliation: ReturnType<typeof vi.fn>;
    getAdminUserChargeGaps: ReturnType<typeof vi.fn>;
    getAdminUserChargeContractNote: ReturnType<typeof vi.fn>;
  };
  let confirmDialogMock: { confirm: ReturnType<typeof vi.fn> };
  let holdingRebuildMock: {
    getDifferences: ReturnType<typeof vi.fn>;
    rebuild: ReturnType<typeof vi.fn>;
    amendUserTrade: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    adminServiceMock = {
      runTaxJob: vi.fn(),
      getJobFailures: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
        }),
      ),
      dismissJobFailure: vi.fn().mockReturnValue(of(void 0)),
      getGazetteLeads: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
        }),
      ),
      seedGazetteCursor: vi.fn(),
    };
    brokerChargesMock = {
      getScheduleDrift: vi.fn().mockReturnValue(of([])),
      applyShippedSchedule: vi.fn(),
      getInstrumentProfileDrift: vi.fn().mockReturnValue(of([])),
      applyShippedInstrumentProfile: vi.fn(),
      getAdminUserChargeReconciliation: vi.fn(),
      getAdminUserChargeGaps: vi.fn(),
      getAdminUserChargeContractNote: vi.fn(),
    };
    confirmDialogMock = {
      confirm: vi.fn().mockResolvedValue(true),
    };
    holdingRebuildMock = {
      getDifferences: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { size: 50, number: 0, totalElements: 0, totalPages: 0 },
        }),
      ),
      rebuild: vi.fn(),
      amendUserTrade: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AdminConsoleComponent],
      providers: [
        { provide: AdminOperationsService, useValue: adminServiceMock },
        {
          provide: AdminPrivacyService,
          useValue: {
            getUnansweredGrievances: vi.fn().mockReturnValue(of([])),
          },
        },
        {
          provide: AdminInstrumentsService,
          useValue: {
            getUserStocks: vi.fn().mockReturnValue(of([])),
          },
        },
        { provide: BrokerChargesService, useValue: brokerChargesMock },
        { provide: HoldingRebuildService, useValue: holdingRebuildMock },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
        { provide: ActivatedRoute, useValue: { snapshot: {} } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminConsoleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('defaults to Tax Jobs tab and confirms before running a Tax Job', async () => {
    expect(component.activeTab()).toBe('tax-jobs');
    adminServiceMock.runTaxJob.mockReturnValue(
      of({ job: 'staleness-sweep', ran: false }),
    );

    await component.runSelectedTaxJob();
    expect(confirmDialogMock.confirm).toHaveBeenCalledTimes(1);
    expect(adminServiceMock.runTaxJob).toHaveBeenCalledWith('staleness-sweep');
    expect(component.jobReceipt()).toEqual({
      job: 'staleness-sweep',
      ran: false,
    });
  });

  it('loads open job failures on init and requires Danger confirmation before dismissing', async () => {
    const failure = {
      id: 'fail-1',
      job: 'parse-documents',
      subject: 'doc-42',
      reason: 'Truncated PDF',
      failedAt: '2026-12-08T10:00:00',
    };
    expect(adminServiceMock.getJobFailures).toHaveBeenCalledWith(0, 10);

    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    await component.dismissJobFailure(failure);
    expect(adminServiceMock.dismissJobFailure).not.toHaveBeenCalled();

    confirmDialogMock.confirm.mockResolvedValueOnce(true);
    await component.dismissJobFailure(failure);
    expect(adminServiceMock.dismissJobFailure).toHaveBeenCalledWith('fail-1');
    expect(adminServiceMock.getJobFailures).toHaveBeenCalledTimes(2);
  });

  it('loads Gazette leads on tab activation and seeds Gazette cursor', () => {
    adminServiceMock.seedGazetteCursor.mockReturnValue(
      of({
        id: 'c1',
        year: 2026,
        lastNumber: 42,
        updatedAt: '2026-12-06T12:00:00',
        updatedBy: 'admin@wealthlens.com',
      }),
    );

    component.onTabChange('gazette-watch');
    expect(adminServiceMock.getGazetteLeads).toHaveBeenCalledWith(0, 10);

    component.cursorYear = 2026;
    component.cursorLastNumber = 42;
    component.seedGazetteCursor();
    expect(adminServiceMock.seedGazetteCursor).toHaveBeenCalledWith({
      year: 2026,
      lastNumber: 42,
    });
    expect(component.cursorResult()?.lastNumber).toBe(42);
  });

  it('loads schedule drift, confirms before applyShipped, and inspects user charges', async () => {
    brokerChargesMock.applyShippedSchedule.mockReturnValue(
      of({
        scheduleCode: 'ZERODHA_EQ',
        fileName: 'zerodha.json',
        differingFields: ['sttRate'],
      }),
    );
    brokerChargesMock.getAdminUserChargeReconciliation.mockReturnValue(
      of({
        rows: [],
        totalComputed: 100,
        totalEntered: 95,
        totalDelta: 5,
        comparableCount: 2,
        unresolvedCount: 0,
        transactionsWithoutComputation: 0,
      }),
    );

    component.onTabChange('charges-admin');
    expect(brokerChargesMock.getScheduleDrift).toHaveBeenCalledTimes(1);

    await component.applyShippedSchedule('ZERODHA_EQ');
    expect(confirmDialogMock.confirm).toHaveBeenCalledTimes(1);
    expect(brokerChargesMock.applyShippedSchedule).toHaveBeenCalledWith(
      'ZERODHA_EQ',
    );

    component.chargesUserEmail = 'investor@example.com';
    component.loadAdminReconciliation();
    expect(
      brokerChargesMock.getAdminUserChargeReconciliation,
    ).toHaveBeenCalledWith('investor@example.com');
    expect(component.reconciliationResult()?.totalDelta).toBe(5);
  });

  it('exposes the 6 active admin tabs and switches cleanly to DPDP Privacy and Holdings & Instruments', () => {
    expect(component.tabs.map((t) => t.value)).toEqual([
      'tax-jobs',
      'gazette-watch',
      'charges-admin',
      'dpdp-privacy',
      'holdings-instruments',
      'holding-rebuild',
    ]);
    component.onTabChange('dpdp-privacy');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('dpdp-privacy');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        'app-admin-privacy-panel',
      ),
    ).toBeTruthy();

    component.onTabChange('holdings-instruments');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('holdings-instruments');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        'app-admin-instruments-panel',
      ),
    ).toBeTruthy();
  });

  it('rejects an invalid Holding Rebuild email without calling the service', () => {
    component.holdingRebuildEmail = 'not-an-email';
    component.lookupHoldingRebuild();
    expect(component.holdingRebuildLookupError()).toBe(
      'Enter a valid user email address.',
    );
    expect(holdingRebuildMock.getDifferences).not.toHaveBeenCalled();
  });

  it('normalizes (trim + lowercase) the Holding Rebuild email before looking up', () => {
    component.holdingRebuildEmail = '  Investor@Example.com  ';
    component.lookupHoldingRebuild();
    expect(component.holdingRebuildEmail).toBe('investor@example.com');
    expect(holdingRebuildMock.getDifferences).toHaveBeenCalledWith(
      'investor@example.com',
      0,
      50,
    );
  });

  it('confirms before calling the mutating rebuild endpoint, and shows the result', async () => {
    component.holdingRebuildEmail = 'investor@example.com';
    component.lookupHoldingRebuild();

    holdingRebuildMock.rebuild.mockReturnValue(
      of({
        status: 'REBUILT',
        differences: [],
        before: { lots: [], realisedGainByYear: {} },
        after: {
          lots: [
            {
              stockCode: 'INFY',
              brokerName: 'ZERODHA',
              quantity: 10,
              price: 100,
            },
          ],
          realisedGainByYear: {},
        },
      }),
    );

    await component.confirmRebuild({
      stockCode: 'INFY',
      brokerName: 'ZERODHA',
      accountHolderId: '',
      differences: [],
    });

    expect(confirmDialogMock.confirm).toHaveBeenCalled();
    expect(holdingRebuildMock.rebuild).toHaveBeenCalledWith(
      'investor@example.com',
      { stockCode: 'INFY', brokerName: 'ZERODHA', accountHolderId: '' },
    );
    expect(component.rebuildResult()?.result.status).toBe('REBUILT');
  });

  it('does not call rebuild when the confirm dialog is cancelled', async () => {
    component.holdingRebuildEmail = 'investor@example.com';
    component.lookupHoldingRebuild();
    confirmDialogMock.confirm.mockResolvedValueOnce(false);

    await component.confirmRebuild({
      stockCode: 'INFY',
      brokerName: 'ZERODHA',
      accountHolderId: '',
      differences: [],
    });

    expect(holdingRebuildMock.rebuild).not.toHaveBeenCalled();
  });

  it('validates and submits an admin VOID trade amendment after danger confirmation', async () => {
    component.adminAmendEmail = 'investor@example.com';
    component.adminAmendTxId = 'tx-99';
    component.adminAmendKind = 'VOID';
    component.adminAmendReason = 'Duplicate import';
    holdingRebuildMock.amendUserTrade.mockReturnValue(
      of({
        id: 'am-1',
        transactionId: 'tx-99',
        kind: 'VOID',
        before: '{}',
        after: '{}',
        reason: 'Duplicate import',
        at: '2026-12-14T10:00:00Z',
      }),
    );

    await component.submitAdminTradeAmendment();

    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(holdingRebuildMock.amendUserTrade).toHaveBeenCalledWith(
      'investor@example.com',
      'tx-99',
      { kind: 'VOID', reason: 'Duplicate import' },
    );
    expect(component.adminAmendReceipt()?.id).toBe('am-1');
  });

  it('blocks AMEND submission if no updated field is provided', async () => {
    component.adminAmendEmail = 'investor@example.com';
    component.adminAmendTxId = 'tx-99';
    component.adminAmendKind = 'AMEND';
    component.adminAmendReason = 'Fix price';

    await component.submitAdminTradeAmendment();

    expect(component.adminAmendError()).toContain('Provide at least one');
    expect(holdingRebuildMock.amendUserTrade).not.toHaveBeenCalled();
  });

  it('does not call amendUserTrade when confirmation dialog is cancelled', async () => {
    component.adminAmendEmail = 'investor@example.com';
    component.adminAmendTxId = 'tx-99';
    component.adminAmendKind = 'VOID';
    component.adminAmendReason = 'Duplicate';
    confirmDialogMock.confirm.mockResolvedValueOnce(false);

    await component.submitAdminTradeAmendment();

    expect(holdingRebuildMock.amendUserTrade).not.toHaveBeenCalled();
  });

  it('loads instrument profile drift on charges-admin tab and confirms before applying shipped profile (W-221a)', async () => {
    const row = {
      stockCode: 'NIFTYBEES',
      startDate: '2025-04-01',
      fileName: 'niftybees-2025-04-01.json',
      differingFields: ['sttRate'],
    };
    brokerChargesMock.getInstrumentProfileDrift.mockReturnValue(of([row]));
    brokerChargesMock.applyShippedInstrumentProfile.mockReturnValue(
      of({ ...row, differingFields: ['sttRate'] }),
    );

    component.onTabChange('charges-admin');
    expect(brokerChargesMock.getInstrumentProfileDrift).toHaveBeenCalled();
    expect(component.instrumentDriftList()).toEqual([row]);

    await component.applyShippedInstrumentProfile(row);
    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(
      brokerChargesMock.applyShippedInstrumentProfile,
    ).toHaveBeenCalledWith('NIFTYBEES', '2025-04-01');
  });
});

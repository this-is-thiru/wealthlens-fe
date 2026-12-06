import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { BrokerChargesService } from '@features/broker-charges/services/broker-charges.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { AdminOperationsService } from '../../services/admin-operations.service';
import { AdminPrivacyService } from '../../services/admin-privacy.service';
import { AdminConsoleComponent } from './admin-console.component';

describe('AdminConsoleComponent', () => {
  let component: AdminConsoleComponent;
  let fixture: ComponentFixture<AdminConsoleComponent>;
  let adminServiceMock: {
    rebuildProfitAndLoss: ReturnType<typeof vi.fn>;
    runTaxJob: ReturnType<typeof vi.fn>;
    getGazetteLeads: ReturnType<typeof vi.fn>;
    seedGazetteCursor: ReturnType<typeof vi.fn>;
  };
  let brokerChargesMock: {
    getScheduleDrift: ReturnType<typeof vi.fn>;
    applyShippedSchedule: ReturnType<typeof vi.fn>;
    getAdminUserChargeReconciliation: ReturnType<typeof vi.fn>;
    getAdminUserChargeGaps: ReturnType<typeof vi.fn>;
    getAdminUserChargeContractNote: ReturnType<typeof vi.fn>;
  };
  let confirmDialogMock: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    adminServiceMock = {
      rebuildProfitAndLoss: vi.fn(),
      runTaxJob: vi.fn(),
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
      getAdminUserChargeReconciliation: vi.fn(),
      getAdminUserChargeGaps: vi.fn(),
      getAdminUserChargeContractNote: vi.fn(),
    };
    confirmDialogMock = {
      confirm: vi.fn().mockResolvedValue(true),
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
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
        { provide: ActivatedRoute, useValue: { snapshot: {} } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminConsoleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('runs dry-run P&L rebuild without confirmation and requires Danger confirmation for live rebuild', async () => {
    adminServiceMock.rebuildProfitAndLoss.mockReturnValue(
      of({ written: false, legacyRows: 10, rebuiltRows: 12, differences: [] }),
    );
    component.pnlEmail = 'investor@example.com';

    await component.runPnlRebuild(true);
    expect(confirmDialogMock.confirm).not.toHaveBeenCalled();
    expect(adminServiceMock.rebuildProfitAndLoss).toHaveBeenCalledWith(
      'investor@example.com',
      true,
    );

    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    await component.runPnlRebuild(false);
    expect(confirmDialogMock.confirm).toHaveBeenCalledTimes(1);
    expect(adminServiceMock.rebuildProfitAndLoss).toHaveBeenCalledTimes(1);

    confirmDialogMock.confirm.mockResolvedValueOnce(true);
    await component.runPnlRebuild(false);
    expect(adminServiceMock.rebuildProfitAndLoss).toHaveBeenCalledWith(
      'investor@example.com',
      false,
    );
  });

  it('confirms before running a Tax Job and surfaces lease-held receipt', async () => {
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

  it('switches to the 5th DPDP Privacy and 6th Holdings & Instruments tabs without regressing earlier tabs', () => {
    expect(component.tabs.map((t) => t.value)).toEqual([
      'pnl-rebuild',
      'tax-jobs',
      'gazette-watch',
      'charges-admin',
      'dpdp-privacy',
      'holdings-instruments',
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
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrokerChargesService } from '@features/broker-charges/services/broker-charges.service';
import { AdminChargesService } from '@features/admin/services/admin-charges.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminChargesPanelComponent } from './admin-charges-panel.component';

describe('AdminChargesPanelComponent', () => {
  let component: AdminChargesPanelComponent;
  let fixture: ComponentFixture<AdminChargesPanelComponent>;
  let brokerChargesMock: Record<string, ReturnType<typeof vi.fn>>;
  let confirmDialogMock: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    brokerChargesMock = {
      getChargeSchedulesByBroker: vi.fn().mockReturnValue(
        of([
          {
            scheduleCode: 'ZERODHA-EQ-DEL-2025-04-01',
            brokerName: 'ZERODHA',
            assetType: 'EQUITY',
            segment: 'DELIVERY',
            startDate: '2025-04-01',
            rules: [],
          },
        ]),
      ),
      getUnverifiedSchedules: vi.fn().mockReturnValue(of([])),
      getChargeCatalogue: vi.fn().mockReturnValue(of([])),
      seedCharges: vi.fn().mockReturnValue(
        of({
          seededBy: 'admin@wealthlens.com',
          catalogueCreated: ['STT'],
          schedulesCreated: ['ZRD-1'],
          schedulesSkipped: [],
          instrumentsCreated: [],
          instrumentsSkipped: [],
          drift: [],
          instrumentDrift: [],
        }),
      ),
      closeSchedule: vi.fn().mockReturnValue(of({})),
      publishSchedule: vi.fn().mockReturnValue(
        of({
          scheduleCode: 'ZERODHA-EQ-DEL-2026-07-01',
          brokerName: 'ZERODHA',
          startDate: '2026-07-01',
          rules: [],
        }),
      ),
      getScheduleDrift: vi.fn().mockReturnValue(of([])),
      applyShippedSchedule: vi.fn().mockReturnValue(
        of({
          scheduleCode: 'ZERODHA_EQ',
          fileName: 'zerodha.json',
          differingFields: ['sttRate'],
        }),
      ),
      getInstrumentProfileDrift: vi.fn().mockReturnValue(of([])),
      applyShippedInstrumentProfile: vi.fn().mockReturnValue(
        of({
          stockCode: 'NIFTYBEES',
          startDate: '2025-04-01',
          fileName: 'niftybees-2025-04-01.json',
          differingFields: ['sttRate'],
        }),
      ),
      getAmcDue: vi.fn().mockReturnValue(
        of([
          {
            email: 'investor@example.com',
            brokerName: 'ZERODHA',
            dematAccountId: '1208160012345678',
            amcFrequency: 'QUARTERLY',
          },
        ]),
      ),
      imposeAmc: vi.fn().mockReturnValue(
        of([
          {
            email: 'investor@example.com',
            brokerName: 'ZERODHA',
            dematAccountId: '1208160012345678',
            amcFrequency: 'QUARTERLY',
            lastBilledThrough: '2026-12-22',
          },
        ]),
      ),
      getAdminUserChargeReconciliation: vi.fn().mockReturnValue(
        of({
          rows: [
            {
              transactionId: 'TXN-1',
              stockCode: 'RELIANCE',
              transactionDate: '2026-03-20',
              brokerName: 'ZERODHA',
              assetType: 'EQUITY',
              event: 'BUY',
              resolution: 'RESOLVED',
              computed: 100,
              entered: 95,
              delta: 5,
              comparable: true,
              note: 'Diff',
            },
          ],
          totalComputed: 100,
          totalEntered: 95,
          totalDelta: 5,
          comparableCount: 1,
          unresolvedCount: 0,
          transactionsWithoutComputation: 0,
        }),
      ),
      getAdminUserChargeGaps: vi.fn().mockReturnValue(of([])),
      getAdminUserChargeContractNote: vi.fn().mockReturnValue(
        of({
          scheduleCode: 'ZERODHA-EQ-DEL-2025-04-01',
          resolution: 'RESOLVED',
          totalCharges: 100,
          lines: [],
        }),
      ),
    };

    confirmDialogMock = {
      confirm: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [AdminChargesPanelComponent],
      providers: [
        { provide: BrokerChargesService, useValue: brokerChargesMock },
        { provide: AdminChargesService, useValue: brokerChargesMock },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminChargesPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads broker schedules, unverified schedules, and catalogue on init', () => {
    expect(
      brokerChargesMock['getChargeSchedulesByBroker'],
    ).toHaveBeenCalledWith('ZERODHA');
    expect(brokerChargesMock['getUnverifiedSchedules']).toHaveBeenCalledTimes(
      1,
    );
    expect(brokerChargesMock['getChargeCatalogue']).toHaveBeenCalledTimes(1);
    expect(component.rateCards().length).toBe(1);
  });

  it('confirms before seeding reference pricing and stores full seed report', async () => {
    await component.triggerSeed();

    expect(confirmDialogMock.confirm).toHaveBeenCalledTimes(1);
    expect(brokerChargesMock['seedCharges']).toHaveBeenCalledTimes(1);
    expect(component.seedReport()?.seededBy).toBe('admin@wealthlens.com');
  });

  it('requires confirmation and explicit end date when retiring a schedule', async () => {
    component.openRetireModal('ZERODHA-EQ-DEL-2025-04-01');
    component.retireEndDate.set('2026-06-30');
    await component.confirmRetireSchedule();

    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(brokerChargesMock['closeSchedule']).toHaveBeenCalledWith(
      'ZERODHA-EQ-DEL-2025-04-01',
      '2026-06-30',
    );
  });

  it('validates and publishes a new rate card after danger confirmation', async () => {
    component.openPublishModal();
    component.publishForm.update((form) => ({
      ...form,
      scheduleCode: 'ZERODHA-EQ-DEL-2026-07-01',
      startDate: '2026-07-01',
    }));
    await component.submitPublishSchedule();

    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(brokerChargesMock['publishSchedule']).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduleCode: 'ZERODHA-EQ-DEL-2026-07-01',
        brokerName: 'ZERODHA',
        startDate: '2026-07-01',
      }),
    );
  });

  it('loads schedule and instrument drift on drift tab and confirms before applying shipped', async () => {
    component.onSubTabChange('drift');
    expect(brokerChargesMock['getScheduleDrift']).toHaveBeenCalledTimes(1);
    expect(
      brokerChargesMock['getInstrumentProfileDrift'],
    ).toHaveBeenCalledTimes(1);

    await component.applyShippedSchedule('ZERODHA_EQ');
    expect(brokerChargesMock['applyShippedSchedule']).toHaveBeenCalledWith(
      'ZERODHA_EQ',
    );

    await component.applyShippedInstrumentProfile({
      stockCode: 'NIFTYBEES',
      startDate: '2025-04-01',
      fileName: 'niftybees-2025-04-01.json',
      differingFields: ['sttRate'],
    });
    expect(
      brokerChargesMock['applyShippedInstrumentProfile'],
    ).toHaveBeenCalledWith('NIFTYBEES', '2025-04-01');
  });

  it('previews due AMC accounts and requires danger confirmation before imposing AMC', async () => {
    component.amcBilledThrough.set('2026-12-22');
    component.previewAmcDue();
    expect(brokerChargesMock['getAmcDue']).toHaveBeenCalledWith(
      'QUARTERLY',
      '2026-12-22',
    );
    expect(component.amcDueAccounts()?.length).toBe(1);

    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    await component.imposeAmcBilling();
    expect(brokerChargesMock['imposeAmc']).not.toHaveBeenCalled();

    confirmDialogMock.confirm.mockResolvedValueOnce(true);
    await component.imposeAmcBilling();
    expect(brokerChargesMock['imposeAmc']).toHaveBeenCalledWith(
      'QUARTERLY',
      '2026-12-22',
    );
    expect(component.amcBilledResult()?.length).toBe(1);
  });

  it('inspects user reconciliation rows and drills into contract notes', () => {
    component.chargesUserEmail = 'investor@example.com';
    component.loadAdminReconciliation();

    expect(
      brokerChargesMock['getAdminUserChargeReconciliation'],
    ).toHaveBeenCalledWith('investor@example.com');
    expect(component.reconciliationResult()?.totalDelta).toBe(5);
    expect(component.filteredReconRows().length).toBe(1);

    component.loadAdminContractNote('TXN-1');
    expect(
      brokerChargesMock['getAdminUserChargeContractNote'],
    ).toHaveBeenCalledWith('investor@example.com', 'TXN-1');
    expect(component.contractNoteResult()?.totalCharges).toBe(100);
  });
});

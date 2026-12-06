import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { BrokerChargesService } from '../../services/broker-charges.service';
import { BrokerChargesComponent } from './broker-charges.component';

describe('BrokerChargesComponent (aligned)', () => {
  let component: BrokerChargesComponent;
  let fixture: ComponentFixture<BrokerChargesComponent>;

  const isDemoSignal = signal(false);
  const isSuperUserSignal = signal(false);
  const userEmailSignal = signal<string | null>('investor@wealthlens.com');

  let chargesServiceMock: Record<string, ReturnType<typeof vi.fn>>;
  let holderServiceMock: { getAccountHolders: ReturnType<typeof vi.fn> };

  function createComponent(): void {
    fixture = TestBed.createComponent(BrokerChargesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    isDemoSignal.set(false);
    isSuperUserSignal.set(false);
    userEmailSignal.set('investor@wealthlens.com');

    chargesServiceMock = {
      simulateCharges: vi.fn().mockReturnValue(
        of({
          scheduleCode: 'ZRD-EQ-DEL',
          resolution: 'RESOLVED',
          totalCharges: 170,
          lines: [
            {
              code: 'STT',
              displayName: 'STT',
              category: 'STATUTORY',
              amount: 150,
              taxable: false,
            },
            {
              code: 'BROKERAGE',
              displayName: 'Brokerage',
              category: 'BROKERAGE',
              amount: 20,
              taxable: true,
            },
          ],
        }),
      ),
      getUserChargeHistory: vi.fn().mockReturnValue(
        of([
          {
            email: 'investor@wealthlens.com',
            brokerName: 'ZERODHA',
            assetType: 'EQUITY',
            transactionId: 'TXN-1',
            event: 'BUY',
            transactionDate: '2026-03-20',
            resolution: 'RESOLVED',
            scheduleCode: 'ZRD-EQ-DEL',
            totalCharges: 170,
            amountByCode: {},
            lines: [
              {
                code: 'STT',
                displayName: 'STT',
                category: 'STATUTORY',
                amount: 150,
                taxable: false,
              },
              {
                code: 'BROKERAGE',
                displayName: 'Brokerage',
                category: 'BROKERAGE',
                amount: 20,
                taxable: true,
              },
            ],
          },
        ]),
      ),
      getUserChargeGaps: vi.fn().mockReturnValue(of([])),
      getUserDematAccounts: vi.fn().mockReturnValue(of([])),
      registerDematAccount: vi.fn().mockReturnValue(
        of({
          email: 'investor@wealthlens.com',
          accountHolderId: 'holder-1',
          accountHolder: 'Thiru',
          brokerName: 'ZERODHA',
          dematAccountId: '1208160012345678',
          amcFrequency: 'QUARTERLY',
        }),
      ),
      getChargeCatalogue: vi.fn().mockReturnValue(
        of([
          {
            code: 'STT',
            displayName: 'STT',
            category: 'STATUTORY',
            status: 'ACTIVE',
          },
          {
            code: 'BROKERAGE',
            displayName: 'Brokerage',
            category: 'BROKERAGE',
            status: 'ACTIVE',
          },
        ]),
      ),
      getContractNote: vi.fn().mockReturnValue(
        of({
          scheduleCode: 'ZRD-EQ-DEL',
          resolution: 'RESOLVED',
          totalCharges: 170,
          lines: [],
        }),
      ),
      getChargeSchedulesByBroker: vi.fn().mockReturnValue(of([])),
      getUnverifiedSchedules: vi.fn().mockReturnValue(of([])),
      getScheduleDrift: vi.fn().mockReturnValue(of([])),
      seedCharges: vi.fn().mockReturnValue(
        of({
          seededBy: 'admin@wealthlens.com',
          catalogueCreated: ['STT'],
          schedulesCreated: ['ZRD-1'],
          schedulesSkipped: [],
          instrumentsCreated: [],
          instrumentsSkipped: [],
          drift: [],
        }),
      ),
      closeSchedule: vi.fn().mockReturnValue(of({})),
      getAmcDue: vi.fn().mockReturnValue(of([])),
      imposeAmc: vi.fn().mockReturnValue(of([])),
      getAdminUserChargeReconciliation: vi.fn().mockReturnValue(
        of({
          rows: [],
          totalComputed: 0,
          totalEntered: 0,
          totalDelta: 0,
          comparableCount: 0,
          unresolvedCount: 0,
          transactionsWithoutComputation: 0,
        }),
      ),
    };

    const holders: AccountHolderResponse[] = [
      { id: 'holder-1', name: 'Thiru', own: true },
      { id: 'holder-2', name: 'Priya', own: false },
    ];
    holderServiceMock = {
      getAccountHolders: vi.fn().mockReturnValue(of(holders)),
    };

    await TestBed.configureTestingModule({
      imports: [BrokerChargesComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        providePrimeNG(),
        {
          provide: AuthService,
          useValue: {
            isDemo: isDemoSignal,
            isSuperUser: isSuperUserSignal,
            userEmail: userEmailSignal,
          },
        },
        { provide: BrokerChargesService, useValue: chargesServiceMock },
        { provide: AccountHolderService, useValue: holderServiceMock },
      ],
    }).compileComponents();
  });

  it('hides Admin toggle, blocks admin mode, and fires ZERO @AdminApi calls on init for non-SUPER_USER', () => {
    createComponent();

    expect(component.viewMode()).toBe('investor');
    expect(chargesServiceMock['getScheduleDrift']).not.toHaveBeenCalled();
    expect(
      chargesServiceMock['getAdminUserChargeReconciliation'],
    ).not.toHaveBeenCalled();
    expect(chargesServiceMock['getAmcDue']).not.toHaveBeenCalled();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Admin & Operations Console');

    component.setViewMode('admin');
    expect(component.viewMode()).toBe('investor');
    expect(chargesServiceMock['getScheduleDrift']).not.toHaveBeenCalled();
  });

  it('lazily loads Admin endpoints ONLY when a SUPER_USER switches to admin mode', () => {
    isSuperUserSignal.set(true);
    createComponent();

    expect(chargesServiceMock['getScheduleDrift']).not.toHaveBeenCalled();
    expect(
      chargesServiceMock['getAdminUserChargeReconciliation'],
    ).not.toHaveBeenCalled();

    component.setViewMode('admin');
    fixture.detectChanges();

    expect(component.viewMode()).toBe('admin');
    expect(chargesServiceMock['getScheduleDrift']).toHaveBeenCalledTimes(1);
    expect(
      chargesServiceMock['getAdminUserChargeReconciliation'],
    ).toHaveBeenCalledWith('investor@wealthlens.com');
  });

  it('computes honest ChargeCategory breakdown (STATUTORY vs other charges)', () => {
    createComponent();

    expect(component.ledgerTotalFees()).toBe(170);
    expect(component.ledgerStatutoryFees()).toBe(150);
    expect(component.ledgerOtherFees()).toBe(20);
  });

  it('blocks half-open date ranges (from XOR to) without calling getUserChargeHistory', () => {
    createComponent();
    chargesServiceMock['getUserChargeHistory'].mockClear();

    component.filterFromDate.set('2026-01-01');
    component.filterToDate.set('');
    expect(component.hasHalfOpenDateRange()).toBe(true);

    component.loadLedger();
    expect(chargesServiceMock['getUserChargeHistory']).not.toHaveBeenCalled();

    component.filterToDate.set('2026-03-31');
    expect(component.hasHalfOpenDateRange()).toBe(false);
    component.loadLedger();
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(1);
  });

  it('loads AccountHolderService in Link Demat modal and submits accountHolderId', () => {
    createComponent();

    component.openAddDematModal();
    fixture.detectChanges();

    expect(holderServiceMock.getAccountHolders).toHaveBeenCalledTimes(1);
    expect(component.newDematHolderId()).toBe('holder-1');

    component.newDematId.set('1208160012345678');
    component.saveDematAccount();

    expect(chargesServiceMock['registerDematAccount']).toHaveBeenCalledWith(
      'investor@wealthlens.com',
      expect.objectContaining({
        dematAccountId: '1208160012345678',
        accountHolderId: 'holder-1',
      }),
    );
  });

  it('surfaces error state when AccountHolderService fails in Link Demat modal', () => {
    holderServiceMock.getAccountHolders.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Account holders unavailable' } })),
    );
    createComponent();

    component.openAddDematModal();
    fixture.detectChanges();

    expect(component.holdersError()).toBe('Account holders unavailable');
    expect(component.holdersLoading()).toBe(false);
  });

  it('blocks all Demo-mode mutations without calling service endpoints', () => {
    isDemoSignal.set(true);
    isSuperUserSignal.set(true);
    createComponent();

    component.newDematId.set('1208160012345678');
    component.newDematHolderId.set('holder-1');
    component.saveDematAccount();
    component.triggerSeed();
    component.retireSchedule('ZRD-1');
    component.imposeAmcBilling();

    expect(chargesServiceMock['registerDematAccount']).not.toHaveBeenCalled();
    expect(chargesServiceMock['seedCharges']).not.toHaveBeenCalled();
    expect(chargesServiceMock['closeSchedule']).not.toHaveBeenCalled();
    expect(chargesServiceMock['imposeAmc']).not.toHaveBeenCalled();
    expect(component.toastType()).toBe('warning');
  });

  it('closes active modals on Escape key', () => {
    createComponent();
    component.isAddDematModalOpen.set(true);
    component.onEscapeKey();
    expect(component.isAddDematModalOpen()).toBe(false);
  });
});

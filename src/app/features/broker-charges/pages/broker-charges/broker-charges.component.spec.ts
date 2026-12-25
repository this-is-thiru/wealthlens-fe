import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { BrokerChargesService } from '../../services/broker-charges.service';
import { BrokerChargesComponent } from './broker-charges.component';

describe('BrokerChargesComponent (user-only & aligned)', () => {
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
          statutoryScheduleCode: 'STAT-EQ-2025',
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
      getUserChargeTotals: vi
        .fn()
        .mockReturnValue(throwError(() => ({ status: 404 }))),
      getUserChargeHistoryPage: vi
        .fn()
        .mockReturnValue(
          of({ content: [], page: { number: 0, totalPages: 0 } }),
        ),
      getUserChargeHistory: vi.fn().mockReturnValue(
        of([
          {
            email: 'investor@wealthlens.com',
            brokerName: 'ZERODHA',
            assetType: 'EQUITY',
            transactionId: 'TXN-1',
            stockCode: 'RELIANCE',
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
      getUserChargeGaps: vi.fn().mockReturnValue(
        of([
          {
            email: 'investor@wealthlens.com',
            brokerName: 'ZERODHA',
            assetType: 'EQUITY',
            transactionId: 'TXN-GAP-1',
            stockCode: 'INFY',
            event: 'BUY',
            transactionDate: '2022-01-10',
            resolution: 'NO_SCHEDULE',
            scheduleCode: '',
            totalCharges: 0,
            amountByCode: {},
            lines: [],
          },
        ]),
      ),
      getUserChargeReconciliation: vi.fn().mockReturnValue(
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
              computed: 170,
              entered: 165,
              delta: 5,
              comparable: true,
              note: 'Brokerage diff',
            },
          ],
          totalComputed: 170,
          totalEntered: 165,
          totalDelta: 5,
          comparableCount: 1,
          unresolvedCount: 0,
          transactionsWithoutComputation: 0,
        }),
      ),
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
      getChargeSchedulesByBroker: vi.fn().mockReturnValue(
        of([
          {
            scheduleCode: 'ZERODHA-EQUITY-DELIVERY-2025-04-01',
            brokerName: 'ZERODHA',
            assetType: 'EQUITY',
            segment: 'DELIVERY',
            startDate: '2025-04-01',
            rules: [],
          },
        ]),
      ),
      // Admin endpoints (must NEVER be called by BrokerChargesComponent)
      getScheduleDrift: vi.fn().mockReturnValue(of([])),
      seedCharges: vi.fn(),
      closeSchedule: vi.fn(),
      getAmcDue: vi.fn(),
      imposeAmc: vi.fn(),
      getAdminUserChargeReconciliation: vi.fn(),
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

  function usePagedLedger() {
    chargesServiceMock['getUserChargeTotals'].mockReturnValue(
      of({
        totalCharges: 440,
        charges: 26,
        withoutFigure: 2,
        byCode: [
          { code: 'STT', category: 'STATUTORY', amount: 400 },
          { code: 'BROKERAGE', category: 'BROKERAGE', amount: 40 },
        ],
      }),
    );
    chargesServiceMock['getUserChargeHistoryPage'].mockImplementation(
      (number: number) =>
        of({
          content: [
            {
              transactionId: 'ROW-' + number,
              totalCharges: 1,
              transactionDate: '2026-01-01',
              resolution: 'RESOLVED',
              lines: [],
            },
          ],
          page: { number, totalPages: 2, totalElements: 26, size: 25 },
        }),
    );
    createComponent();
  }

  it('paginates ledger rows without computing totals from a page or reloading totals', () => {
    usePagedLedger();
    expect(component.ledgerTotalFees()).toBe(440);
    expect(component.ledgerStatutoryFees()).toBe(400);
    expect(component.ledgerOtherFees()).toBe(40);
    expect(fixture.nativeElement.textContent).toContain(
      '2 without a charge figure',
    );
    component.changePage(1);
    expect(component.displayedLedgerRows()[0].transactionId).toBe('ROW-1');
    expect(component.ledgerTotalFees()).toBe(440);
    expect(chargesServiceMock['getUserChargeTotals']).toHaveBeenCalledTimes(1);
    expect(chargesServiceMock['getUserChargeHistory']).not.toHaveBeenCalled();
    component.onFilterAssetChange('BOND');
    expect(component.pageNumber()).toBe(0);
    expect(chargesServiceMock['getUserChargeTotals']).toHaveBeenLastCalledWith(
      undefined,
      undefined,
      'BOND',
    );
    expect(
      chargesServiceMock['getUserChargeHistoryPage'],
    ).toHaveBeenLastCalledWith(0, 25, undefined, undefined, 'BOND');
    expect(chargesServiceMock['getUserChargeGaps']).toHaveBeenCalledTimes(1);
  });

  it('debounces server search, pages matches and restores the selected ledger page', () => {
    usePagedLedger();
    component.changePage(1);
    const pages = chargesServiceMock['getUserChargeHistoryPage'];
    const slow = new Subject<unknown>();
    pages.mockReturnValueOnce(slow);
    vi.useFakeTimers();
    try {
      component.onLedgerSearch('rel');
      component.onLedgerSearch('reli');
      vi.advanceTimersByTime(250);
      expect(pages).toHaveBeenCalledTimes(3);
      expect(slow.observed).toBe(true);
      pages.mockImplementation((number: number) =>
        of({
          content: [{ stockCode: 'RELIANCE', transactionId: 'TX-' + number }],
          page: { number, totalPages: 3 },
        }),
      );
      component.onLedgerSearch('reliance');
      expect(slow.observed).toBe(false);
      vi.advanceTimersByTime(250);
      expect(component.visiblePages()).toBe(3);
      component.changePage(1);
      expect(pages).toHaveBeenLastCalledWith(
        1,
        25,
        undefined,
        undefined,
        undefined,
        'reliance',
      );
      expect(component.displayedLedgerRows()[0].transactionId).toBe('TX-1');
      expect(component.ledgerTotalFees()).toBe(440);
      expect(chargesServiceMock['getUserChargeHistory']).not.toHaveBeenCalled();
      component.onLedgerSearch('');
      expect(component.displayedLedgerRows()[0].transactionId).toBe('ROW-1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps local search available if a legacy server ignores the query', () => {
    usePagedLedger();
    component.ledgerSearchQuery.set('reliance');
    component.ensureSearchRows();
    expect(component.displayedLedgerRows()[0].transactionId).toBe('TXN-1');
    component.onLedgerSearch('no matches');
    expect(component.displayedLedgerRows()).toEqual([]);
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(1);
  });

  it('retries coverage independently and shares a pending reconciliation across reopenings', () => {
    chargesServiceMock['getUserChargeGaps'].mockReturnValueOnce(
      throwError(() => new Error('offline')),
    );
    const slow = new Subject<unknown>();
    chargesServiceMock['getUserChargeReconciliation'].mockReturnValueOnce(slow);
    usePagedLedger();
    expect(component.gapsError()).toBe(true);
    component.retryGaps();
    expect(component.gapsError()).toBe(false);
    expect(
      chargesServiceMock['getUserChargeHistoryPage'],
    ).toHaveBeenCalledTimes(1);
    component.onReconExpandedChange(true);
    component.onReconExpandedChange(false);
    component.onReconExpandedChange(true);
    expect(
      chargesServiceMock['getUserChargeReconciliation'],
    ).toHaveBeenCalledTimes(1);
    slow.error(new Error('offline'));
    component.onReconExpandedChange(false);
    component.onReconExpandedChange(true);
    expect(
      chargesServiceMock['getUserChargeReconciliation'],
    ).toHaveBeenCalledTimes(2);
  });

  it('shows the page before totals arrive and cancels both when the filters change', () => {
    const totals = new Subject<unknown>();
    chargesServiceMock['getUserChargeTotals'].mockReturnValueOnce(totals);
    chargesServiceMock['getUserChargeHistoryPage'].mockReturnValueOnce(
      of({
        content: [{ transactionId: 'ID', totalCharges: 1 }],
        page: { number: 0, totalPages: 1 },
      }),
    );
    createComponent();
    expect(component.displayedLedgerRows()[0].transactionId).toBe('ID');
    expect(component.totalsUnavailable).toBe(true);
    expect(component.ledgerTotalFees()).toBeNull();
    component.onFilterAssetChange('BOND');
    expect(totals.observed).toBe(false);
  });

  it('does not replace failed totals with partial or automatically downloaded history', () => {
    chargesServiceMock['getUserChargeTotals'].mockReturnValue(
      throwError(() => ({ status: 500 })),
    );
    createComponent();
    expect(component.totalsError()).toBeTruthy();
    expect(component.totalsUnavailable).toBe(true);
    expect(chargesServiceMock['getUserChargeHistory']).not.toHaveBeenCalled();
  });

  it('never renders Admin controls or fires @AdminApi calls even when logged in as SUPER_USER', () => {
    isSuperUserSignal.set(true);
    createComponent();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Admin & Operations Console');
    expect(text).not.toContain('Workspace Mode');
    expect(text).not.toContain('Seed Reference Pricing');
    expect(text).not.toContain('Impose Charges');

    expect(chargesServiceMock['getScheduleDrift']).not.toHaveBeenCalled();
    expect(chargesServiceMock['seedCharges']).not.toHaveBeenCalled();
    expect(chargesServiceMock['getAmcDue']).not.toHaveBeenCalled();
    expect(chargesServiceMock['imposeAmc']).not.toHaveBeenCalled();
    expect(
      chargesServiceMock['getAdminUserChargeReconciliation'],
    ).not.toHaveBeenCalled();
  });

  it('safely updates writable signals on simulator dropdown changes and auto-syncs segment (#27)', () => {
    createComponent();
    chargesServiceMock['simulateCharges'].mockClear();

    component.onSimBrokerChange('UPSTOX');
    expect(component.simBroker()).toBe('UPSTOX');

    component.onSimAssetTypeChange('MUTUAL_FUND');
    expect(component.simAssetType()).toBe('MUTUAL_FUND');
    expect(component.simSegment()).toBe('NA');

    component.onSimAssetTypeChange('EQUITY');
    expect(component.simSegment()).toBe('DELIVERY');

    component.onSimExchangeChange('BSE');
    expect(component.simExchange()).toBe('BSE');
    expect(chargesServiceMock['simulateCharges']).toHaveBeenCalledTimes(4);
  });

  it('computes honest ChargeCategory breakdown (STATUTORY vs other charges)', () => {
    createComponent();

    expect(component.ledgerTotalFees()).toBe(170);
    expect(component.ledgerStatutoryFees()).toBe(150);
    expect(component.ledgerOtherFees()).toBe(20);
  });

  it('reuses complete history for inclusive date and asset filters, and reloads on Refresh', () => {
    createComponent();
    component.onFilterDateChange('from', '2026-03-20');
    component.onFilterDateChange('to', '2026-03-20');
    expect(component.ledgerTotalFees()).toBe(170);
    component.onFilterAssetChange('BOND');
    expect(component.ledgerTotalFees()).toBe(0);
    component.onFilterAssetChange('ALL');
    component.onFilterDateChange('to', '2026-03-21');
    component.onFilterDateChange('from', '2026-03-21');
    expect(component.ledgerCharges()).toEqual([]);
    component.resetLedgerFilters();
    expect(component.ledgerTotalFees()).toBe(170);
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(1);
    expect(chargesServiceMock['getUserChargeGaps']).toHaveBeenCalledTimes(1);
    component.loadLedger();
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(2);
    expect(chargesServiceMock['getUserChargeGaps']).toHaveBeenCalledTimes(2);
  });

  it('cancels stale history requests and never treats a filtered response as the whole ledger', () => {
    const slow = new Subject<unknown>();
    chargesServiceMock['getUserChargeHistory'].mockReturnValueOnce(slow);
    createComponent();
    component.onFilterAssetChange('EQUITY');
    expect(slow.observed).toBe(false);
    component.resetLedgerFilters();
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(3);
    expect(chargesServiceMock['getUserChargeGaps']).toHaveBeenCalledTimes(1);
  });

  it('invalidates previous totals on a failed refresh and retries on a new filter', () => {
    createComponent();
    chargesServiceMock['getUserChargeHistory'].mockReturnValueOnce(
      throwError(() => new Error('History is incomplete')),
    );
    component.loadLedger();
    expect(component.ledgerError()).toContain('incomplete');
    expect(component.ledgerCharges()).toEqual([]);
    component.onFilterAssetChange('EQUITY');
    expect(component.ledgerError()).toBeNull();
    expect(component.ledgerTotalFees()).toBe(170);
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(3);
  });

  it('blocks half-open and reversed date ranges without calling getUserChargeHistory', () => {
    createComponent();
    chargesServiceMock['getUserChargeHistory'].mockClear();

    component.filterFromDate.set('2026-01-01');
    component.filterToDate.set('');
    expect(component.hasHalfOpenDateRange()).toBe(true);
    component.loadLedger();
    expect(chargesServiceMock['getUserChargeHistory']).not.toHaveBeenCalled();

    component.filterToDate.set('2025-12-31');
    expect(component.hasInvalidDateOrder()).toBe(true);
    component.loadLedger();
    expect(chargesServiceMock['getUserChargeHistory']).not.toHaveBeenCalled();

    component.filterToDate.set('2026-03-31');
    expect(component.hasHalfOpenDateRange()).toBe(false);
    expect(component.hasInvalidDateOrder()).toBe(false);
    component.loadLedger();
    expect(chargesServiceMock['getUserChargeHistory']).toHaveBeenCalledTimes(1);
  });

  it('toggles Gaps Only view and filters ledger rows by search query', () => {
    createComponent();

    expect(component.displayedLedgerRows().length).toBe(1);
    expect(component.displayedLedgerRows()[0].transactionId).toBe('TXN-1');

    component.toggleGapsOnly();
    expect(component.showGapsOnly()).toBe(true);
    expect(component.displayedLedgerRows().length).toBe(1);
    expect(component.displayedLedgerRows()[0].transactionId).toBe('TXN-GAP-1');

    component.ledgerSearchQuery.set('nonexistent');
    expect(component.displayedLedgerRows().length).toBe(0);

    component.filterAssetType.set('EQUITY');
    component.applyDatePreset('90D');
    expect(component.hasActiveLedgerFilters()).toBe(true);

    component.resetLedgerFilters();
    expect(component.hasActiveLedgerFilters()).toBe(false);
    expect(component.filterAssetType()).toBe('ALL');
    expect(component.filterFromDate()).toBe('');
    expect(component.filterToDate()).toBe('');
    expect(component.activeDatePreset()).toBeNull();
    expect(component.ledgerSearchQuery()).toBe('');
    expect(component.showGapsOnly()).toBe(false);
  });

  it('lazy-loads My Charge Reconciliation (@MeApi) when expanded and filters discrepancies', () => {
    createComponent();
    expect(
      chargesServiceMock['getUserChargeReconciliation'],
    ).not.toHaveBeenCalled();

    component.onReconExpandedChange(true);
    expect(
      chargesServiceMock['getUserChargeReconciliation'],
    ).toHaveBeenCalledTimes(1);
    expect(component.reconciliationData()?.totalDelta).toBe(5);
    expect(component.filteredReconRows().length).toBe(1);

    component.reconFilter.set('UNRESOLVED');
    expect(component.filteredReconRows().length).toBe(0);
  });

  it('cancels superseded and invalid simulations and deduplicates pending requests', () => {
    const first = new Subject<unknown>();
    const second = new Subject<unknown>();
    const simulate = chargesServiceMock['simulateCharges'];
    simulate.mockReturnValueOnce(first).mockReturnValueOnce(second);
    createComponent();
    component.runSimulation();
    expect(simulate).toHaveBeenCalledTimes(1);
    component.onSimBrokerChange('UPSTOX');
    expect(first.observed).toBe(false);
    expect(second.observed).toBe(true);
    component.simQuantity.set(0);
    component.runSimulation();
    expect(second.observed).toBe(false);
    expect(component.isSimulating()).toBe(false);
  });

  it('shares a pending contract note and never opens a superseded note', () => {
    createComponent();
    const first = new Subject<unknown>();
    const note = chargesServiceMock['getContractNote'];
    note.mockReturnValueOnce(first);
    component.openContractNote('a');
    component.openContractNote('a');
    expect(note).toHaveBeenCalledTimes(1);
    component.openContractNote('b');
    expect(first.observed).toBe(false);
    expect(component.selectedTxnId()).toBe('b');
    expect(component.isContractNoteModalOpen()).toBe(true);
  });

  it('shares pending rate cards across reopenings, cancels on change and retries failed lookups', () => {
    createComponent();
    const cards = chargesServiceMock['getChargeSchedulesByBroker'];
    const first = new Subject<unknown>();
    cards
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(throwError(() => new Error('offline')));
    component.onReferenceExpandedChange(true);
    component.onReferenceExpandedChange(false);
    component.onReferenceExpandedChange(true);
    expect(cards).toHaveBeenCalledTimes(1);
    component.onReferenceBrokerChange('FYERS');
    expect(first.observed).toBe(false);
    component.onReferenceExpandedChange(false);
    component.onReferenceExpandedChange(true);
    expect(cards).toHaveBeenCalledTimes(3);
    expect(cards).toHaveBeenLastCalledWith('FYERS');
  });

  it('lazy-loads read-only Broker Rate Cards (@MeApi) when reference panel expands', () => {
    createComponent();
    expect(
      chargesServiceMock['getChargeSchedulesByBroker'],
    ).not.toHaveBeenCalled();

    component.onReferenceExpandedChange(true);
    expect(
      chargesServiceMock['getChargeSchedulesByBroker'],
    ).toHaveBeenCalledWith('ZERODHA');
    expect(component.rateCards().length).toBe(1);

    component.onReferenceBrokerChange('FYERS');
    expect(
      chargesServiceMock['getChargeSchedulesByBroker'],
    ).toHaveBeenCalledWith('FYERS');
  });

  it('loads AccountHolderService in Link Demat modal and submits accountHolderId', () => {
    createComponent();

    component.openAddDematModal();
    fixture.detectChanges();

    expect(holderServiceMock.getAccountHolders).toHaveBeenCalledTimes(1);
    expect(component.newDematHolderId()).toBe('holder-1');

    component.newDematId.set('1208160012345678');
    component.newDematPlanCode.set('BSDA');
    component.saveDematAccount();

    expect(chargesServiceMock['registerDematAccount']).toHaveBeenCalledWith(
      'investor@wealthlens.com',
      expect.objectContaining({
        dematAccountId: '1208160012345678',
        accountHolderId: 'holder-1',
        planCode: 'BSDA',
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

  it('blocks Demo-mode Demat registration without calling registerDematAccount', () => {
    isDemoSignal.set(true);
    createComponent();

    component.newDematId.set('1208160012345678');
    component.newDematHolderId.set('holder-1');
    component.saveDematAccount();

    expect(chargesServiceMock['registerDematAccount']).not.toHaveBeenCalled();
    expect(component.toastType()).toBe('warning');
  });

  it('closes active modals on Escape key', () => {
    createComponent();
    component.isAddDematModalOpen.set(true);
    component.onEscapeKey();
    expect(component.isAddDematModalOpen()).toBe(false);
  });

  it('sends a fund sale lot dated back from the trade date', () => {
    createComponent();
    component.simAssetType.set('MUTUAL_FUND');
    component.simEvent.set('SELL');
    component.simQuantity.set(10);
    component.simPrice.set(50);
    component.simTransactionDate.set('2026-03-31');
    component.simHoldingDays.set(30);
    chargesServiceMock['simulateCharges'].mockClear();

    component.runSimulation();

    expect(chargesServiceMock['simulateCharges']).toHaveBeenCalledWith(
      expect.objectContaining({
        quantity: 10,
        transactionDate: '2026-03-31',
        lots: [{ quantity: 10, price: 50, acquisitionDate: '2026-03-01' }],
      }),
    );
  });

  it('does not simulate with a zero quantity or a part-day holding period', () => {
    createComponent();
    component.simAssetType.set('MUTUAL_FUND');
    component.simEvent.set('SELL');
    chargesServiceMock['simulateCharges'].mockClear();

    component.simQuantity.set(0);
    component.runSimulation();
    component.simQuantity.set(10);
    component.simHoldingDays.set(1.5);
    component.runSimulation();

    expect(chargesServiceMock['simulateCharges']).not.toHaveBeenCalled();
  });
});

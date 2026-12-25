import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, timer, switchMap, of, map } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';

import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { AuthService } from '@core/services/auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { BrokerChargesService } from '@features/broker-charges/services/broker-charges.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import {
  summarizeChargeBreakdown,
  summarizeLedgerByCategory,
} from '../../utils/charge-deductibility.util';
import {
  AmcChargeFrequency,
  AssetType,
  BrokerName,
  CHARGE_RESOLUTION_DESCRIPTIONS,
  ChargeAccount,
  ChargeBreakdownResponse,
  ChargeCatalogueEntry,
  ChargeEvent,
  ChargeReconciliationResponse,
  ChargeResolution,
  ChargeSchedule,
  ChargeSimulationRequest,
  ChargeTotalsResponse,
  ExchangeName,
  TradeSegment,
  UserCharge,
  isUnresolvedResolution,
} from '../../models/broker-charges.model';

const DEMO_MUTATION_BLOCK_MSG =
  'Changes cannot be saved in Demo mode. Sign in with your account to perform this action.';

/** The `yyyy-MM-dd` date a number of days before another, with no time-zone shift. */
function daysBefore(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().split('T')[0];
}

@Component({
  selector: 'app-broker-charges',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,

    ExpansionPanelComponent,
    FooterComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './broker-charges.component.html',
  styleUrls: ['./broker-charges.component.css'],
  host: {
    '(document:keydown.escape)': 'onEscapeKey()',
  },
})
export class BrokerChargesComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly accountHolderService = inject(AccountHolderService);
  private readonly chargesService = inject(BrokerChargesService);
  private readonly destroyRef = inject(DestroyRef);

  userEmail = this.authService.userEmail;
  isDemo = this.authService.isDemo;

  // Expansion Panel States (Strictly User-Facing)
  simulatorExpanded = signal<boolean>(true);
  ledgerExpanded = signal<boolean>(true);
  reconExpanded = signal<boolean>(false);
  dematExpanded = signal<boolean>(false);
  referenceExpanded = signal<boolean>(false);

  private reconLoadedOnce = false;
  private referenceLoadedOnce = false;
  private simDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  // Global Notification / Toast
  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'info' | 'warning'>('success');
  private toastTimerId: ReturnType<typeof setTimeout> | null = null;

  // ==========================================
  // 1. PRE-TRADE SIMULATOR STATE
  // ==========================================
  simBroker = signal<BrokerName>('ZERODHA');
  readonly brokerOptions: SelectOption<BrokerName>[] = [
    { label: 'Zerodha', value: 'ZERODHA' },
    { label: 'Upstox', value: 'UPSTOX' },
    { label: 'Fyers', value: 'FYERS' },
  ];
  simAssetType = signal<AssetType>('EQUITY');
  readonly simAssetTypeOptions: SelectOption<AssetType>[] = [
    { label: 'Equity Share', value: 'EQUITY' },
    { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
    { label: 'Bond', value: 'BOND' },
    { label: 'Sovereign Gold Bond', value: 'GOLD_BOND' },
  ];
  simSegment = signal<TradeSegment>('DELIVERY');
  readonly segmentOptions: SelectOption<TradeSegment>[] = [
    { label: 'Delivery (CNC)', value: 'DELIVERY' },
    { label: 'Intraday (MIS)', value: 'INTRADAY' },
    { label: 'Futures', value: 'FUTURES' },
    { label: 'Options', value: 'OPTIONS' },
    { label: 'N/A (MF / Bond / SGB)', value: 'NA' },
  ];
  simExchange = signal<ExchangeName>('NSE');
  readonly exchangeOptions: SelectOption<ExchangeName>[] = [
    { label: 'NSE', value: 'NSE' },
    { label: 'BSE', value: 'BSE' },
  ];
  simEvent = signal<ChargeEvent>('BUY');
  simStockCode = signal<string>('RELIANCE');
  simTransactionDate = signal<string>(new Date().toISOString().split('T')[0]);
  simQuantity = signal<number>(100);
  simPrice = signal<number>(1500.0);
  simHoldingDays = signal<number>(180);

  // Optional advanced simulator inputs
  showAdvancedSim = signal<boolean>(false);
  simAccountHolderId = signal<string>('');
  simPlanCode = signal<string>('');
  simLotSize = signal<number>(1);

  isSimulating = signal<boolean>(false);
  simulationResult = signal<ChargeBreakdownResponse | null>(null);

  readonly simHolderOptions = computed<SelectOption<string>[]>(() => [
    { label: 'None (price as first sale of day)', value: '' },
    ...this.accountHolders().map((h) => ({
      label: `${h.name}${h.own ? ' (Primary)' : ''}`,
      value: h.id,
    })),
  ]);

  simCategorySummary = computed(() =>
    summarizeChargeBreakdown(
      this.simulationResult()?.lines,
      this.catalogueEntries(),
      {
        quantity: Number(this.simQuantity()) || 0,
        price: Number(this.simPrice()) || 0,
      },
    ),
  );

  contractNoteCategorySummary = computed(() =>
    summarizeChargeBreakdown(
      this.selectedContractNote()?.lines,
      this.catalogueEntries(),
    ),
  );

  simGrossTurnover = computed(() => {
    const lot =
      this.simSegment() === 'FUTURES' || this.simSegment() === 'OPTIONS'
        ? Math.max(1, Number(this.simLotSize()) || 1)
        : 1;
    return (
      (Number(this.simQuantity()) || 0) * (Number(this.simPrice()) || 0) * lot
    );
  });

  simNetTotal = computed(() => {
    const gross = this.simGrossTurnover();
    const charges = this.simulationResult()?.totalCharges || 0;
    return this.simEvent() === 'BUY' ? gross + charges : gross - charges;
  });

  simBreakEven = computed(() => {
    const qty = Math.max(1, Number(this.simQuantity()) || 1);
    const charges = this.simulationResult()?.totalCharges || 0;
    return charges / qty;
  });

  // ==========================================
  // 2. CHARGES LEDGER & COVERAGE GAPS
  // ==========================================
  ledgerLoading = signal<boolean>(false);
  readonly ledgerError = signal<string | null>(null);
  readonly ledgerTotals = signal<ChargeTotalsResponse | null>(null);
  readonly totalsError = signal('');
  readonly totalsLoading = signal(false);
  private totalsRequest?: Subscription;
  readonly pageNumber = signal(0);
  readonly pageCount = signal(0);
  readonly pageLoading = signal(false);
  readonly searchLoading = signal(false);
  readonly searchError = signal('');
  private readonly searchRows = signal<UserCharge[] | null>(null);
  private searchRequest?: Subscription;
  private legacySearchRows?: UserCharge[];
  private readonly searchPage = signal(0);
  private readonly searchPages = signal(0);
  readonly visiblePage = computed(() =>
    this.ledgerSearchQuery().trim() ? this.searchPage() : this.pageNumber(),
  );
  readonly visiblePages = computed(() =>
    this.ledgerSearchQuery().trim() ? this.searchPages() : this.pageCount(),
  );
  readonly gapsError = signal(false);
  private readonly pageSize = 25;
  ledgerCharges = signal<UserCharge[]>([]);
  ledgerGaps = signal<UserCharge[]>([]);
  filterAssetType = signal<string>('ALL');
  readonly ledgerAssetFilterOptions: SelectOption<string>[] = [
    { label: 'All Assets', value: 'ALL' },
    { label: 'Equity', value: 'EQUITY' },
    { label: 'Mutual Funds', value: 'MUTUAL_FUND' },
    { label: 'Bonds', value: 'BOND' },
    { label: 'Gold Bonds', value: 'GOLD_BOND' },
  ];
  filterFromDate = signal<string>('');
  filterToDate = signal<string>('');
  activeDatePreset = signal<'FY' | '90D' | null>(null);
  ledgerSearchQuery = signal<string>('');
  showGapsOnly = signal<boolean>(false);

  hasActiveLedgerFilters = computed(
    () =>
      this.filterAssetType() !== 'ALL' ||
      Boolean(this.filterFromDate()) ||
      Boolean(this.filterToDate()) ||
      Boolean(this.ledgerSearchQuery().trim()) ||
      this.showGapsOnly(),
  );

  hasHalfOpenDateRange = computed(
    () => Boolean(this.filterFromDate()) !== Boolean(this.filterToDate()),
  );

  hasInvalidDateOrder = computed(() => {
    const from = this.filterFromDate();
    const to = this.filterToDate();
    return Boolean(from && to && from > to);
  });

  displayedLedgerRows = computed<UserCharge[]>(() => {
    const source = this.showGapsOnly()
      ? this.ledgerGaps()
      : this.ledgerSearchQuery().trim() && this.pageCount() > 1
        ? (this.searchRows() ?? [])
        : this.ledgerCharges();
    const asset = this.filterAssetType();
    const q = this.ledgerSearchQuery().trim().toLowerCase();

    return source.filter((row) => {
      if (this.showGapsOnly() && asset !== 'ALL' && row.assetType !== asset) {
        return false;
      }
      return this.matchesSearch(row, q);
    });
  });

  selectedContractNote = signal<ChargeBreakdownResponse | null>(null);
  selectedTxnId = signal<string>('');
  isContractNoteModalOpen = signal<boolean>(false);

  ledgerTotalFees = computed(() => {
    if (this.totalsUnavailable) return null;
    return (
      this.ledgerTotals()?.totalCharges ??
      this.ledgerCharges().reduce(
        (sum, item) => sum + (item.totalCharges || 0),
        0,
      )
    );
  });

  ledgerCategorySummary = computed(() => {
    if (this.totalsUnavailable)
      return { statutory: null, other: null, classified: false };
    const totals = this.ledgerTotals();
    if (!totals)
      return summarizeLedgerByCategory(
        this.ledgerCharges(),
        this.catalogueEntries(),
      );
    const summary = summarizeChargeBreakdown(
      totals.byCode,
      this.catalogueEntries(),
    );
    return {
      statutory: summary.statutoryCharges,
      other: summary.otherCharges,
      classified: summary.classified,
    };
  });

  ledgerOtherFees = computed(() => this.ledgerCategorySummary().other);
  ledgerStatutoryFees = computed(() => this.ledgerCategorySummary().statutory);

  // ==========================================
  // 3. MY CHARGE RECONCILIATION (@MeApi)
  // ==========================================
  reconLoading = signal<boolean>(false);
  reconError = signal<string | null>(null);
  reconciliationData = signal<ChargeReconciliationResponse | null>(null);
  reconFilter = signal<'ALL' | 'DISCREPANCIES' | 'UNRESOLVED'>('ALL');

  filteredReconRows = computed(() => {
    const data = this.reconciliationData();
    if (!data) return [];
    if (this.reconFilter() === 'DISCREPANCIES') {
      return data.rows.filter(
        (r) =>
          r.delta !== null &&
          r.delta !== undefined &&
          Math.abs(r.delta) > 0.001,
      );
    }
    if (this.reconFilter() === 'UNRESOLVED') {
      return data.rows.filter((r) => isUnresolvedResolution(r.resolution));
    }
    return data.rows;
  });

  // ==========================================
  // 4. DEMAT ACCOUNTS STATE
  // ==========================================
  dematAccounts = signal<ChargeAccount[]>([]);
  dematLoading = signal<boolean>(false);
  isAddDematModalOpen = signal<boolean>(false);

  accountHolders = signal<AccountHolderResponse[]>([]);
  holdersLoading = signal<boolean>(false);
  holdersError = signal<string | null>(null);

  newDematId = signal<string>('');
  newDematBroker = signal<BrokerName>('ZERODHA');
  newDematHolderId = signal<string>('');
  newDematOpenedOn = signal<string>(new Date().toISOString().split('T')[0]);
  newDematFrequency = signal<AmcChargeFrequency>('QUARTERLY');
  readonly newDematFrequencyOptions: SelectOption<AmcChargeFrequency>[] = [
    { label: 'Quarterly', value: 'QUARTERLY' },
    { label: 'Annual', value: 'ANNUALLY' },
  ];
  newDematPlanCode = signal<string>('');

  readonly newDematHolderOptions = computed<SelectOption<string>[]>(() => [
    { label: 'Select account holder', value: '', disabled: true },
    ...this.accountHolders().map((h) => ({
      label: `${h.name}${h.own ? ' (Primary)' : ''}`,
      value: h.id,
    })),
  ]);

  // ==========================================
  // 5. READ-ONLY RATE CARDS & FEE CATALOGUE (@MeApi)
  // ==========================================
  referenceSubTab = signal<'cards' | 'catalogue'>('cards');
  referenceBroker = signal<BrokerName>('ZERODHA');
  rateCardsLoading = signal<boolean>(false);
  rateCards = signal<ChargeSchedule[]>([]);
  catalogueEntries = signal<ChargeCatalogueEntry[]>([]);
  catalogueSearch = signal<string>('');
  selectedScheduleForView = signal<ChargeSchedule | null>(null);
  isViewRulesModalOpen = signal<boolean>(false);

  filteredCatalogueEntries = computed(() => {
    const q = this.catalogueSearch().trim().toLowerCase();
    if (!q) return this.catalogueEntries();
    return this.catalogueEntries().filter(
      (e) =>
        e.code.toLowerCase().includes(q) ||
        e.displayName.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.description || '').toLowerCase().includes(q),
    );
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.toastTimerId !== null) {
        clearTimeout(this.toastTimerId);
        this.toastTimerId = null;
      }
      if (this.simDebounceTimer !== null) {
        clearTimeout(this.simDebounceTimer);
        this.simDebounceTimer = null;
      }
    });
  }

  ngOnInit(): void {
    // Strictly investor-facing @MeApi calls on init (zero @AdminApi calls)
    this.runSimulation();
    this.loadLedger();
    this.loadDematAccounts();
    this.loadCatalogue();
  }

  resolutionDescription(resolution?: ChargeResolution): string {
    if (!resolution) return '';
    return CHARGE_RESOLUTION_DESCRIPTIONS[resolution] ?? resolution;
  }

  isUnresolved(resolution?: ChargeResolution): boolean {
    return isUnresolvedResolution(resolution);
  }

  onEscapeKey(): void {
    if (this.isContractNoteModalOpen()) {
      this.closeContractNote();
    } else if (this.isAddDematModalOpen()) {
      this.closeAddDematModal();
    } else if (this.isViewRulesModalOpen()) {
      this.closeViewRulesModal();
    }
  }

  showToast(
    msg: string,
    type: 'success' | 'info' | 'warning' = 'success',
  ): void {
    if (this.toastTimerId !== null) {
      clearTimeout(this.toastTimerId);
    }
    this.toastMessage.set(msg);
    this.toastType.set(type);
    this.toastTimerId = setTimeout(() => {
      this.toastMessage.set(null);
      this.toastTimerId = null;
    }, 4000);
  }

  // --- 1. SIMULATOR METHODS ---
  onSimBrokerChange(broker: BrokerName): void {
    this.simBroker.set(broker);
    this.runSimulation();
  }

  onSimAssetTypeChange(assetType: AssetType): void {
    this.simAssetType.set(assetType);
    if (
      assetType === 'MUTUAL_FUND' ||
      assetType === 'BOND' ||
      assetType === 'GOLD_BOND'
    ) {
      this.simSegment.set('NA');
    } else if (assetType === 'EQUITY' && this.simSegment() === 'NA') {
      this.simSegment.set('DELIVERY');
    }
    this.runSimulation();
  }

  onSimSegmentChange(segment: TradeSegment): void {
    this.simSegment.set(segment);
    this.runSimulation();
  }

  onSimExchangeChange(exchange: ExchangeName): void {
    this.simExchange.set(exchange);
    this.runSimulation();
  }

  toggleAdvancedSim(): void {
    const next = !this.showAdvancedSim();
    this.showAdvancedSim.set(next);
    if (next && this.accountHolders().length === 0 && !this.holdersLoading()) {
      this.loadAccountHolders();
    }
  }

  private simulationRequest?: Subscription;
  private simulationKey = '';

  private cancelSimulation(): void {
    this.simulationRequest?.unsubscribe();
    this.isSimulating.set(false);
  }

  scheduleSimulation(): void {
    this.cancelSimulation();
    if (this.simDebounceTimer !== null) {
      clearTimeout(this.simDebounceTimer);
    }
    this.simDebounceTimer = setTimeout(() => {
      this.simDebounceTimer = null;
      this.runSimulation();
    }, 300);
  }

  runSimulation(): void {
    if (this.simDebounceTimer !== null) {
      clearTimeout(this.simDebounceTimer);
      this.simDebounceTimer = null;
    }

    const trimmedCode = this.simStockCode().trim();
    const quantity = Number(this.simQuantity());
    const isFundSale =
      this.simAssetType() === 'MUTUAL_FUND' && this.simEvent() === 'SELL';
    const holdingDays = Number(this.simHoldingDays());
    if (
      (this.simEvent() === 'BUY' || this.simEvent() === 'SELL') &&
      !trimmedCode
    ) {
      this.cancelSimulation();
      this.showToast(
        'Please enter a stock symbol for BUY/SELL simulation.',
        'warning',
      );
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      this.cancelSimulation();
      this.showToast('Enter a quantity above zero.', 'warning');
      return;
    }
    const price = Math.max(0, Number(this.simPrice()) || 0);
    if (isFundSale && (!Number.isInteger(holdingDays) || holdingDays < 0)) {
      this.cancelSimulation();
      this.showToast(
        'Enter the holding days as a whole number, 0 or more.',
        'warning',
      );
      return;
    }

    const txDate =
      this.simTransactionDate() || new Date().toISOString().split('T')[0];

    const isDerivative =
      this.simSegment() === 'FUTURES' || this.simSegment() === 'OPTIONS';
    const holderId = this.simAccountHolderId().trim();
    const planCode = this.simPlanCode().trim();

    const req: ChargeSimulationRequest = {
      brokerName: this.simBroker(),
      assetType: this.simAssetType(),
      segment: this.simSegment(),
      exchange: this.simExchange(),
      event: this.simEvent(),
      stockCode: trimmedCode || undefined,
      quantity,
      price,
      transactionDate: txDate,
      ...(holderId ? { accountHolderId: holderId } : {}),
      ...(planCode ? { planCode } : {}),
      ...(isDerivative
        ? { lotSize: Math.max(1, Number(this.simLotSize()) || 1) }
        : {}),
      ...(isFundSale
        ? {
            lots: [
              {
                quantity,
                price,
                acquisitionDate: daysBefore(txDate, holdingDays),
              },
            ],
          }
        : {}),
    };

    const key = JSON.stringify(req);
    if (
      this.simulationKey === key &&
      this.simulationRequest &&
      !this.simulationRequest.closed
    )
      return;
    this.simulationRequest?.unsubscribe();
    this.simulationKey = key;
    this.isSimulating.set(true);
    this.simulationRequest = this.chargesService
      .simulateCharges(req)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.simulationResult.set(res);
          this.isSimulating.set(false);
        },
        error: (err) => {
          this.isSimulating.set(false);
          this.showToast(
            extractErrorMessage(
              err,
              'Could not simulate charges. Please check inputs.',
            ),
            'warning',
          );
        },
      });
  }

  // --- 2. LEDGER & GAPS METHODS ---
  onFilterAssetChange(assetType: string): void {
    this.filterAssetType.set(assetType);
    this.loadLedger(false);
  }

  onFilterDateChange(bound: 'from' | 'to', value: string): void {
    this.activeDatePreset.set(null);
    if (bound === 'from') {
      this.filterFromDate.set(value);
    } else {
      this.filterToDate.set(value);
    }
    this.loadLedger(false);
  }

  applyDatePreset(preset: 'FY' | '90D'): void {
    const today = new Date();
    const toStr = today.toISOString().split('T')[0];

    if (preset === '90D') {
      const from = new Date(today.getTime() - 90 * 86400000);
      this.filterFromDate.set(from.toISOString().split('T')[0]);
      this.filterToDate.set(toStr);
    } else {
      // Indian Financial Year: April 1 of current or previous year
      const fyStartYear =
        today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
      this.filterFromDate.set(`${fyStartYear}-04-01`);
      this.filterToDate.set(toStr);
    }
    this.activeDatePreset.set(preset);
    this.loadLedger(false);
  }

  resetLedgerFilters(): void {
    this.filterAssetType.set('ALL');
    this.filterFromDate.set('');
    this.filterToDate.set('');
    this.activeDatePreset.set(null);
    this.ledgerSearchQuery.set('');
    this.showGapsOnly.set(false);
    this.loadLedger(false);
  }

  toggleGapsOnly(): void {
    this.showGapsOnly.update((v) => !v);
    this.ensureSearchRows();
  }

  private ledgerRequest?: Subscription;
  private gapsRequest?: Subscription;
  private gapsOwner?: string;
  private fullLedger?: { email: string; rows: UserCharge[] };

  loadLedger(refresh = true): void {
    this.legacySearchRows = undefined;
    this.totalsRequest?.unsubscribe();
    this.totalsLoading.set(false);
    this.ledgerRequest?.unsubscribe();
    this.searchRequest?.unsubscribe();
    this.searchPages.set(0);
    this.searchRows.set(null);
    this.searchError.set('');
    this.searchLoading.set(false);
    this.pageLoading.set(false);
    this.ledgerLoading.set(false);
    if (this.hasHalfOpenDateRange() || this.hasInvalidDateOrder()) {
      return;
    }

    const { email, from, to, asset } = this.ledgerFilters();
    this.ledgerTotals.set(null);
    this.totalsError.set('');
    this.pageNumber.set(0);
    this.pageCount.set(0);
    this.ledgerCharges.set([]);
    this.ledgerError.set(null);
    if (refresh || this.gapsOwner !== email) this.loadGaps(email);
    if (refresh || this.fullLedger?.email !== email)
      this.fullLedger = undefined;

    // The server uses inclusive LocalDate bounds. Reuse only a complete, unfiltered
    // result from this page visit, preserving the server's row order.
    if (this.fullLedger) {
      const rows = this.fullLedger.rows;
      this.ledgerCharges.set(
        !asset && !from
          ? rows
          : rows.filter(
              (row) =>
                (!asset || row.assetType === asset) &&
                (!from || row.transactionDate >= from) &&
                (!to || row.transactionDate <= to),
            ),
      );
      return;
    }

    this.ledgerLoading.set(true);
    if (this.isDemo() || this.legacyLedger()) {
      this.loadLegacyLedger();
      return;
    }
    this.totalsLoading.set(true);
    this.fetchPage(0);
    this.totalsRequest = this.chargesService
      .getUserChargeTotals(from, to, asset)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (totals) => {
          this.ledgerTotals.set(totals);
          this.totalsLoading.set(false);
        },
        error: (err) => {
          this.totalsLoading.set(false);
          if (err.status !== 404) {
            this.totalsError.set(
              extractErrorMessage(err, 'Could not load charge totals.'),
            );
            return;
          }
          // An older backend has history but no totals route.
          this.legacyLedger.set(true);
          this.loadLedger(false);
        },
      });
  }

  get totalsUnavailable(): boolean {
    if (this.isDemo() || this.legacyLedger())
      return this.ledgerLoading() || !!this.ledgerError();
    return !this.ledgerTotals();
  }

  private readonly legacyLedger = signal(false);

  private ledgerFilters() {
    return {
      email: this.userEmail() || 'demo@wealthlens.com',
      from: this.filterFromDate() || undefined,
      to: this.filterToDate() || undefined,
      asset:
        this.filterAssetType() === 'ALL' ? undefined : this.filterAssetType(),
    };
  }

  private loadLegacyLedger(): void {
    const { email, from, to, asset } = this.ledgerFilters();
    this.ledgerRequest = this.chargesService
      .getUserChargeHistory(email, from, to, asset)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          if (!from && !asset) this.fullLedger = { email, rows: data };
          this.ledgerCharges.set(data);
          this.ledgerLoading.set(false);
        },
        error: (err) => this.ledgerFailed(err),
      });
  }

  private ledgerFailed(err: unknown): void {
    this.ledgerLoading.set(false);
    this.ledgerError.set(
      extractErrorMessage(err, 'Could not load charges ledger.'),
    );
  }

  changePage(index: number): void {
    if (
      index < 0 ||
      index >= this.visiblePages() ||
      this.searchLoading() ||
      this.pageLoading() ||
      this.hasHalfOpenDateRange() ||
      this.hasInvalidDateOrder()
    )
      return;
    if (this.ledgerSearchQuery().trim()) {
      this.ensureSearchRows(index);
      return;
    }
    this.pageLoading.set(true);
    this.fetchPage(index);
  }

  private fetchPage(index: number): void {
    const { from, to, asset } = this.ledgerFilters();
    this.ledgerRequest = this.chargesService
      .getUserChargeHistoryPage(index, this.pageSize, from, to, asset)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.pageNumber.set(page.page.number);
          this.pageCount.set(page.page.totalPages);
          this.ledgerCharges.set(page.content);
          this.ledgerLoading.set(false);
          this.pageLoading.set(false);
          this.ensureSearchRows();
        },
        error: (err) => {
          this.pageLoading.set(false);
          if (this.ledgerLoading()) {
            this.ledgerFailed(err);
            return;
          }
          this.showToast(
            extractErrorMessage(err, 'Could not load this page.'),
            'warning',
          );
        },
      });
  }

  private matchesSearch(row: UserCharge, q: string): boolean {
    return (
      !q ||
      [row.stockCode, row.transactionId, row.brokerName, row.scheduleCode].some(
        (value) => value?.toLowerCase().includes(q),
      )
    );
  }

  onLedgerSearch(query: string): void {
    if (query.trim() === this.ledgerSearchQuery().trim()) {
      this.ledgerSearchQuery.set(query);
      return;
    }
    this.ledgerSearchQuery.set(query);
    this.ensureSearchRows(0, 250);
  }

  // Keep the selected unsearched page and totals intact while paging through matches.
  ensureSearchRows(index = 0, delay = 0): void {
    this.searchRequest?.unsubscribe();
    this.searchLoading.set(false);
    this.searchError.set('');
    this.searchRows.set(null);
    this.searchPages.set(0);
    const query = this.ledgerSearchQuery().trim();
    if (
      this.showGapsOnly() ||
      !query ||
      this.pageCount() <= 1 ||
      this.hasHalfOpenDateRange() ||
      this.hasInvalidDateOrder()
    )
      return;
    const { email, from, to, asset } = this.ledgerFilters();
    if (this.legacySearchRows) {
      this.searchRows.set(this.legacySearchRows);
      return;
    }
    this.searchLoading.set(true);
    this.searchRequest = (delay ? timer(delay) : of(0))
      .pipe(
        switchMap(() =>
          this.chargesService.getUserChargeHistoryPage(
            index,
            this.pageSize,
            from,
            to,
            asset,
            query,
          ),
        ),
        switchMap((page) => {
          // Pre-W-660 servers ignore the query parameter and return unrelated rows.
          const q = query.toLowerCase();
          if (page.content.some((row) => !this.matchesSearch(row, q))) {
            return this.chargesService
              .getUserChargeHistory(email, from, to, asset)
              .pipe(
                map((rows) => {
                  this.legacySearchRows = rows;
                  return { rows, number: 0, pages: 1 };
                }),
              );
          }
          return of({
            rows: page.content,
            number: page.page.number,
            pages: page.page.totalPages,
          });
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => {
          this.searchRows.set(result.rows);
          this.searchPage.set(result.number);
          this.searchPages.set(result.pages);
          this.searchLoading.set(false);
        },
        error: (err) => {
          this.searchLoading.set(false);
          this.searchError.set(
            extractErrorMessage(err, 'Could not search the ledger.'),
          );
        },
      });
  }

  retryGaps(): void {
    this.loadGaps(this.ledgerFilters().email);
  }

  private loadGaps(email: string): void {
    this.gapsRequest?.unsubscribe();
    this.gapsError.set(false);
    if (this.gapsOwner !== email) this.ledgerGaps.set([]);
    this.gapsOwner = email;
    this.gapsRequest = this.chargesService
      .getUserChargeGaps(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (gaps) => {
          this.ledgerGaps.set(gaps);
          if (!gaps.length && this.showGapsOnly()) this.toggleGapsOnly();
        },
        error: () => {
          this.gapsError.set(true);
          if (this.showGapsOnly()) this.toggleGapsOnly();
          this.ledgerGaps.set([]);
        },
      });
  }

  private noteRequest?: Subscription;
  openContractNote(txnId: string): void {
    if (
      this.selectedTxnId() === txnId &&
      this.noteRequest &&
      !this.noteRequest.closed
    )
      return;
    this.noteRequest?.unsubscribe();
    this.selectedTxnId.set(txnId);
    const email = this.userEmail() || 'demo@wealthlens.com';
    this.noteRequest = this.chargesService
      .getContractNote(email, txnId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (note) => {
          this.selectedContractNote.set(note);
          this.isContractNoteModalOpen.set(true);
        },
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, 'Could not load contract note.'),
            'warning',
          ),
      });
  }

  closeContractNote(): void {
    this.noteRequest?.unsubscribe();
    this.isContractNoteModalOpen.set(false);
    this.selectedContractNote.set(null);
  }

  // --- 3. MY CHARGE RECONCILIATION METHODS (@MeApi) ---
  onReconExpandedChange(expanded: boolean): void {
    this.reconExpanded.set(expanded);
    if (expanded && !this.reconLoadedOnce) {
      this.loadMyReconciliation();
    }
  }

  loadMyReconciliation(): void {
    if (this.reconLoading()) return;
    this.reconLoading.set(true);
    this.reconError.set(null);

    this.chargesService
      .getUserChargeReconciliation()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.reconLoadedOnce = true;
          this.reconciliationData.set(res);
          this.reconLoading.set(false);
        },
        error: (err) => {
          this.reconLoading.set(false);
          this.reconError.set(
            extractErrorMessage(
              err,
              'Could not load your charge reconciliation.',
            ),
          );
        },
      });
  }

  // --- 4. DEMAT ACCOUNTS METHODS ---
  loadDematAccounts(): void {
    this.dematLoading.set(true);
    const email = this.userEmail() || 'demo@wealthlens.com';
    this.chargesService
      .getUserDematAccounts(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (accounts) => {
          this.dematAccounts.set(accounts);
          this.dematLoading.set(false);
        },
        error: (err) => {
          this.dematLoading.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not load linked demat accounts.'),
            'warning',
          );
        },
      });
  }

  loadAccountHolders(): void {
    if (this.holdersLoading()) return;
    this.holdersLoading.set(true);
    this.holdersError.set(null);
    this.accountHolderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (holders) => {
          this.accountHolders.set(holders);
          this.holdersLoading.set(false);
          if (!this.newDematHolderId() && holders.length > 0) {
            const ownHolder = holders.find((h) => h.own) ?? holders[0];
            this.newDematHolderId.set(ownHolder.id);
          }
        },
        error: (err) => {
          this.holdersLoading.set(false);
          this.holdersError.set(
            extractErrorMessage(err, 'Could not load account holders.'),
          );
        },
      });
  }

  openAddDematModal(): void {
    this.isAddDematModalOpen.set(true);
    this.loadAccountHolders();
  }

  closeAddDematModal(): void {
    this.isAddDematModalOpen.set(false);
  }

  saveDematAccount(): void {
    if (this.isDemo()) {
      this.showToast(DEMO_MUTATION_BLOCK_MSG, 'warning');
      return;
    }
    const dematId = this.newDematId().trim();
    if (!dematId) {
      this.showToast('Please enter a Demat Account ID / BOID', 'warning');
      return;
    }
    const holderId = this.newDematHolderId().trim();
    if (!holderId) {
      this.showToast('Please select an Account Holder.', 'warning');
      return;
    }

    const email = this.userEmail() || '';
    const selectedHolder = this.accountHolders().find((h) => h.id === holderId);
    const planCode = this.newDematPlanCode().trim();
    const acc: Partial<ChargeAccount> = {
      dematAccountId: dematId,
      brokerName: this.newDematBroker(),
      accountHolderId: holderId,
      accountHolder: selectedHolder?.name,
      openedOn: this.newDematOpenedOn(),
      amcFrequency: this.newDematFrequency(),
      ...(planCode ? { planCode } : {}),
    };

    this.chargesService
      .registerDematAccount(email, acc)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.dematAccounts.update((list) => [saved, ...list]);
          this.closeAddDematModal();
          this.showToast(
            `Demat account ${saved.dematAccountId} linked successfully!`,
            'success',
          );
          this.newDematId.set('');
          this.newDematPlanCode.set('');
        },
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, 'Could not save demat account.'),
            'warning',
          ),
      });
  }

  // --- 5. READ-ONLY RATE CARDS & CATALOGUE METHODS (@MeApi) ---
  onReferenceExpandedChange(expanded: boolean): void {
    this.referenceExpanded.set(expanded);
    if (expanded && !this.referenceLoadedOnce && !this.rateCardsLoading()) {
      this.loadReferenceRateCards();
    }
  }

  private cardsRequest?: Subscription;
  onReferenceBrokerChange(broker: BrokerName): void {
    if (
      broker === this.referenceBroker() &&
      (this.referenceLoadedOnce || this.rateCardsLoading())
    )
      return;
    this.referenceBroker.set(broker);
    this.loadReferenceRateCards();
  }

  loadReferenceRateCards(): void {
    this.cardsRequest?.unsubscribe();
    this.referenceLoadedOnce = false;
    this.rateCards.set([]);
    this.rateCardsLoading.set(true);
    this.cardsRequest = this.chargesService
      .getChargeSchedulesByBroker(this.referenceBroker())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cards) => {
          this.referenceLoadedOnce = true;
          this.rateCards.set(cards);
          this.rateCardsLoading.set(false);
        },
        error: (err) => {
          this.rateCardsLoading.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not load broker rate cards.'),
            'warning',
          );
        },
      });
  }

  loadCatalogue(): void {
    this.chargesService
      .getChargeCatalogue()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cat) => this.catalogueEntries.set(cat),
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, 'Could not load charge catalogue.'),
            'warning',
          ),
      });
  }

  viewScheduleRules(schedule: ChargeSchedule): void {
    this.selectedScheduleForView.set(schedule);
    this.isViewRulesModalOpen.set(true);
  }

  closeViewRulesModal(): void {
    this.isViewRulesModalOpen.set(false);
    this.selectedScheduleForView.set(null);
  }
}

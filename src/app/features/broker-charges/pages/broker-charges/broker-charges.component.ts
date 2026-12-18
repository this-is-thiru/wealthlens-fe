import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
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
  ChargeAccount,
  ChargeBreakdownResponse,
  ChargeCatalogueEntry,
  ChargeEvent,
  ChargeReconciliationResponse,
  ChargeSchedule,
  ChargeScheduleDrift,
  ChargeSimulationRequest,
  ExchangeName,
  TradeSegment,
  UserCharge,
} from '../../models/broker-charges.model';

const DEMO_MUTATION_BLOCK_MSG =
  'Changes cannot be saved in Demo mode. Sign in with your account to perform this action.';

@Component({
  selector: 'app-broker-charges',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    PrimeNgModule,
    ExpansionPanelComponent,
    FooterComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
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
  isSuperUser = this.authService.isSuperUser;

  // View Mode: 'investor' (default) or 'admin' (SUPER_USER only)
  viewMode = signal<'investor' | 'admin'>('investor');
  private adminDataLoaded = false;

  // Expansion Panel States (Expand / Collapse)
  simulatorExpanded = signal<boolean>(true);
  ledgerExpanded = signal<boolean>(true);
  dematExpanded = signal<boolean>(false);

  rateCardsExpanded = signal<boolean>(true);
  amcExpanded = signal<boolean>(false);
  reconExpanded = signal<boolean>(false);

  // Global Notification / Toast
  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'info' | 'warning'>('success');
  private toastTimerId: ReturnType<typeof setTimeout> | null = null;

  // ==========================================
  // 1. PRE-TRADE SIMULATOR STATE
  // ==========================================
  simBroker = signal<string>('ZERODHA');
  readonly brokerOptions: SelectOption<string>[] = [
    { label: 'Zerodha', value: 'ZERODHA' },
    { label: 'Upstox', value: 'UPSTOX' },
    { label: 'Fyers', value: 'FYERS' },
  ];
  simAssetType = signal<AssetType>('EQUITY');
  readonly simAssetTypeOptions: SelectOption<AssetType>[] = [
    { label: 'Equity Share', value: 'EQUITY' },
    { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
  ];
  simSegment = signal<TradeSegment>('DELIVERY');
  readonly segmentOptions: SelectOption<TradeSegment>[] = [
    { label: 'Delivery (CNC)', value: 'DELIVERY' },
    { label: 'Intraday (MIS)', value: 'INTRADAY' },
    { label: 'Futures', value: 'FUTURES' },
    { label: 'Options', value: 'OPTIONS' },
    { label: 'N/A (MF / Other)', value: 'NA' },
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
  isSimulating = signal<boolean>(false);
  simulationResult = signal<ChargeBreakdownResponse | null>(null);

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
    return (this.simQuantity() || 0) * (this.simPrice() || 0);
  });

  simNetTotal = computed(() => {
    const gross = this.simGrossTurnover();
    const charges = this.simulationResult()?.totalCharges || 0;
    return this.simEvent() === 'BUY' ? gross + charges : gross - charges;
  });

  simBreakEven = computed(() => {
    const qty = this.simQuantity() || 1;
    const charges = this.simulationResult()?.totalCharges || 0;
    return charges / qty;
  });

  // ==========================================
  // 2. CHARGES LEDGER & CONTRACT NOTES
  // ==========================================
  ledgerLoading = signal<boolean>(false);
  ledgerCharges = signal<UserCharge[]>([]);
  ledgerGaps = signal<UserCharge[]>([]);
  filterAssetType = signal<string>('ALL');
  filterFromDate = signal<string>('');
  filterToDate = signal<string>('');

  hasHalfOpenDateRange = computed(
    () => Boolean(this.filterFromDate()) !== Boolean(this.filterToDate()),
  );

  selectedContractNote = signal<ChargeBreakdownResponse | null>(null);
  selectedTxnId = signal<string>('');
  isContractNoteModalOpen = signal<boolean>(false);

  ledgerTotalFees = computed(() => {
    return this.ledgerCharges().reduce(
      (sum, item) => sum + (item.totalCharges || 0),
      0,
    );
  });

  ledgerCategorySummary = computed(() =>
    summarizeLedgerByCategory(this.ledgerCharges(), this.catalogueEntries()),
  );

  ledgerOtherFees = computed(() => this.ledgerCategorySummary().other);

  ledgerStatutoryFees = computed(() => this.ledgerCategorySummary().statutory);

  // ==========================================
  // 3. DEMAT ACCOUNTS STATE
  // ==========================================
  dematAccounts = signal<ChargeAccount[]>([]);
  dematLoading = signal<boolean>(false);
  isAddDematModalOpen = signal<boolean>(false);

  accountHolders = signal<AccountHolderResponse[]>([]);
  holdersLoading = signal<boolean>(false);
  holdersError = signal<string | null>(null);

  newDematId = signal<string>('');
  newDematBroker = signal<string>('ZERODHA');
  newDematHolderId = signal<string>('');
  newDematOpenedOn = signal<string>(new Date().toISOString().split('T')[0]);
  newDematFrequency = signal<AmcChargeFrequency>('QUARTERLY');
  readonly newDematFrequencyOptions: SelectOption<AmcChargeFrequency>[] = [
    { label: 'Quarterly', value: 'QUARTERLY' },
    { label: 'Annual', value: 'ANNUALLY' },
  ];
  newDematPlanCode = signal<string>('STANDARD');

  get newDematHolderOptions(): SelectOption<string>[] {
    return [
      { label: 'Select account holder', value: '', disabled: true },
      ...this.accountHolders().map((h) => ({
        label: `${h.name}${h.own ? ' (Primary)' : ''}`,
        value: h.id,
      })),
    ];
  }

  // ==========================================
  // 4. RATE CARDS & CATALOGUE (ADMIN)
  // ==========================================
  adminBrokerFilter = signal<string>('ZERODHA');
  rateCards = signal<ChargeSchedule[]>([]);
  unverifiedCards = signal<ChargeSchedule[]>([]);
  driftItems = signal<ChargeScheduleDrift[]>([]);
  catalogueEntries = signal<ChargeCatalogueEntry[]>([]);
  rateCardSubTab = signal<'cards' | 'unverified' | 'drift' | 'catalogue'>(
    'cards',
  );
  selectedScheduleForView = signal<ChargeSchedule | null>(null);
  isViewRulesModalOpen = signal<boolean>(false);
  isSeeding = signal<boolean>(false);

  // ==========================================
  // 5. AMC BILLING CONSOLE (ADMIN)
  // ==========================================
  amcFrequency = signal<AmcChargeFrequency>('QUARTERLY');
  readonly amcFrequencyOptions: SelectOption<AmcChargeFrequency>[] = [
    { label: 'Quarterly AMC', value: 'QUARTERLY' },
    { label: 'Annual AMC', value: 'ANNUALLY' },
  ];
  amcBilledThrough = signal<string>(new Date().toISOString().split('T')[0]);
  amcDueAccounts = signal<ChargeAccount[]>([]);
  amcBilledResult = signal<ChargeAccount[]>([]);
  amcPreviewLoading = signal<boolean>(false);
  isImposingAmc = signal<boolean>(false);

  // ==========================================
  // 6. AUDIT & RECONCILIATION (ADMIN)
  // ==========================================
  reconEmail = signal<string>('');
  reconLoading = signal<boolean>(false);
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
      return data.rows.filter((r) => r.resolution !== 'RESOLVED');
    }
    return data.rows;
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.toastTimerId !== null) {
        clearTimeout(this.toastTimerId);
        this.toastTimerId = null;
      }
    });
  }

  ngOnInit(): void {
    const email = this.userEmail() || 'demo@wealthlens.com';
    this.reconEmail.set(email);

    // Strictly investor-facing @MeApi calls on init (zero @AdminApi calls)
    this.runSimulation();
    this.loadLedger();
    this.loadDematAccounts();
    this.loadCatalogue();
  }

  setViewMode(mode: 'investor' | 'admin'): void {
    if (mode === 'admin' && !this.isSuperUser()) {
      this.viewMode.set('investor');
      return;
    }
    this.viewMode.set(mode);
    if (mode === 'admin' && !this.adminDataLoaded) {
      this.adminDataLoaded = true;
      this.loadRateCards();
      this.loadReconciliation();
    }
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
  runSimulation(): void {
    const trimmedCode = this.simStockCode().trim();
    if (
      (this.simEvent() === 'BUY' || this.simEvent() === 'SELL') &&
      !trimmedCode
    ) {
      this.showToast(
        'Please enter a stock symbol for BUY/SELL simulation.',
        'warning',
      );
      return;
    }

    const txDate =
      this.simTransactionDate() || new Date().toISOString().split('T')[0];
    this.isSimulating.set(true);
    const req: ChargeSimulationRequest = {
      brokerName: this.simBroker(),
      assetType: this.simAssetType(),
      segment: this.simSegment(),
      exchange: this.simExchange(),
      event: this.simEvent(),
      stockCode: trimmedCode || undefined,
      quantity: Math.max(1, Number(this.simQuantity()) || 1),
      price: Math.max(0, Number(this.simPrice()) || 0),
      transactionDate: txDate,
      lots:
        this.simAssetType() === 'MUTUAL_FUND'
          ? [
              {
                quantity: Math.max(1, Number(this.simQuantity()) || 1),
                price: Math.max(0, Number(this.simPrice()) || 0),
                date: new Date(Date.now() - this.simHoldingDays() * 86400000)
                  .toISOString()
                  .split('T')[0],
              },
            ]
          : undefined,
    };

    this.chargesService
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

  // --- 2. LEDGER METHODS ---
  loadLedger(): void {
    if (this.hasHalfOpenDateRange()) {
      return;
    }

    this.ledgerLoading.set(true);
    const email = this.userEmail() || 'demo@wealthlens.com';
    const asset =
      this.filterAssetType() === 'ALL' ? undefined : this.filterAssetType();

    this.chargesService
      .getUserChargeHistory(
        email,
        this.filterFromDate() || undefined,
        this.filterToDate() || undefined,
        asset,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.ledgerCharges.set(data);
          this.ledgerLoading.set(false);
        },
        error: (err) => {
          this.ledgerLoading.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not load charges ledger.'),
            'warning',
          );
        },
      });

    this.chargesService
      .getUserChargeGaps(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (gaps) => this.ledgerGaps.set(gaps),
        error: () => this.ledgerGaps.set([]),
      });
  }

  openContractNote(txnId: string): void {
    this.selectedTxnId.set(txnId);
    const email = this.userEmail() || 'demo@wealthlens.com';
    this.chargesService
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
    this.isContractNoteModalOpen.set(false);
    this.selectedContractNote.set(null);
  }

  // --- 3. DEMAT ACCOUNTS METHODS ---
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
    const acc: Partial<ChargeAccount> = {
      dematAccountId: dematId,
      brokerName: this.newDematBroker(),
      accountHolderId: holderId,
      accountHolder: selectedHolder?.name,
      openedOn: this.newDematOpenedOn(),
      amcFrequency: this.newDematFrequency(),
      planCode: this.newDematPlanCode(),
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
        },
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, 'Could not save demat account.'),
            'warning',
          ),
      });
  }

  // --- 4. RATE CARDS METHODS (ADMIN) ---
  loadRateCards(): void {
    if (!this.isSuperUser()) {
      return;
    }
    this.chargesService
      .getChargeSchedulesByBroker(this.adminBrokerFilter())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cards) => this.rateCards.set(cards),
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, 'Could not load broker rate cards.'),
            'warning',
          ),
      });
    this.chargesService
      .getUnverifiedSchedules()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (unv) => this.unverifiedCards.set(unv),
        error: () => this.unverifiedCards.set([]),
      });
    this.chargesService
      .getScheduleDrift()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (drift) => this.driftItems.set(drift),
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, 'Could not load schedule drift audit.'),
            'warning',
          ),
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

  triggerSeed(): void {
    if (!this.isSuperUser()) {
      return;
    }
    if (this.isDemo()) {
      this.showToast(DEMO_MUTATION_BLOCK_MSG, 'warning');
      return;
    }
    this.isSeeding.set(true);
    this.chargesService
      .seedCharges()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.isSeeding.set(false);
          const createdSchedules = report.schedulesCreated?.length ?? 0;
          const createdCatalogue = report.catalogueCreated?.length ?? 0;
          const skippedSchedules = report.schedulesSkipped?.length ?? 0;
          this.showToast(
            `Pricing Seeded: ${createdSchedules} rate cards created (${skippedSchedules} skipped), ${createdCatalogue} catalogue entries created.`,
            'success',
          );
          this.loadRateCards();
        },
        error: (err) => {
          this.isSeeding.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not seed pricing schedules.'),
            'warning',
          );
        },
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

  retireSchedule(code: string): void {
    if (!this.isSuperUser()) {
      return;
    }
    if (this.isDemo()) {
      this.showToast(DEMO_MUTATION_BLOCK_MSG, 'warning');
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    this.chargesService
      .closeSchedule(code, today)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.showToast(
            `Schedule ${code} retired with end date ${today}.`,
            'info',
          );
          this.loadRateCards();
        },
        error: (err) =>
          this.showToast(
            extractErrorMessage(err, `Could not retire schedule ${code}.`),
            'warning',
          ),
      });
  }

  // --- 5. AMC BILLING METHODS (ADMIN) ---
  previewAmcDue(): void {
    if (!this.isSuperUser()) {
      return;
    }
    this.amcPreviewLoading.set(true);
    this.chargesService
      .getAmcDue(this.amcFrequency(), this.amcBilledThrough())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (accounts) => {
          this.amcDueAccounts.set(accounts);
          this.amcPreviewLoading.set(false);
          this.showToast(
            `Found ${accounts.length} demat accounts due for ${this.amcFrequency()} AMC.`,
            'info',
          );
        },
        error: (err) => {
          this.amcPreviewLoading.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not preview due AMC accounts.'),
            'warning',
          );
        },
      });
  }

  imposeAmcBilling(): void {
    if (!this.isSuperUser()) {
      return;
    }
    if (this.isDemo()) {
      this.showToast(DEMO_MUTATION_BLOCK_MSG, 'warning');
      return;
    }
    this.isImposingAmc.set(true);
    this.chargesService
      .imposeAmc(this.amcFrequency(), this.amcBilledThrough())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (billed) => {
          this.amcBilledResult.set(billed);
          this.isImposingAmc.set(false);
          this.showToast(
            `AMC Billing Cycle Executed! ${billed.length} accounts billed.`,
            'success',
          );
          this.amcDueAccounts.set([]);
        },
        error: (err) => {
          this.isImposingAmc.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not impose AMC billing.'),
            'warning',
          );
        },
      });
  }

  // --- 6. RECONCILIATION METHODS (ADMIN) ---
  loadReconciliation(): void {
    if (!this.isSuperUser()) {
      return;
    }
    const email = this.reconEmail().trim();
    if (!email) {
      this.showToast('Please enter a target user email to audit.', 'warning');
      return;
    }
    this.reconLoading.set(true);
    this.chargesService
      .getAdminUserChargeReconciliation(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.reconciliationData.set(res);
          this.reconLoading.set(false);
        },
        error: (err) => {
          this.reconLoading.set(false);
          this.showToast(
            extractErrorMessage(err, 'Could not load reconciliation audit.'),
            'warning',
          );
        },
      });
  }
}

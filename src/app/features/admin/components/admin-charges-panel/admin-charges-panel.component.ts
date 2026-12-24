import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import {
  AmcChargeFrequency,
  AssetType,
  BrokerName,
  CHARGE_RESOLUTION_DESCRIPTIONS,
  ChargeAccount,
  ChargeBreakdownResponse,
  ChargeCatalogueEntry,
  ChargeInstrumentDrift,
  ChargeReconciliationResponse,
  ChargeResolution,
  ChargeRule,
  ChargeSchedule,
  ChargeScheduleDrift,
  ChargeScheduleRequest,
  ChargeSeedReport,
  EntityStatus,
  ExchangeName,
  TradeSegment,
  UserCharge,
  isUnresolvedResolution,
} from '@features/broker-charges/models/broker-charges.model';
import { BrokerChargesService } from '@features/broker-charges/services/broker-charges.service';
import { AdminChargesService } from '../../services/admin-charges.service';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';

export type AdminChargesTab = 'schedules' | 'drift' | 'amc' | 'inspector';

const DEFAULT_PUBLISH_RULES_JSON = `[
  {
    "code": "BROKERAGE",
    "displayName": "Brokerage",
    "category": "BROKERAGE",
    "basis": "FLAT",
    "events": ["BUY", "SELL"],
    "flatAmount": 20,
    "taxable": true,
    "active": true,
    "order": 1
  }
]`;

@Component({
  selector: 'app-admin-charges-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    DatePickerComponent,
    TabsComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './admin-charges-panel.component.html',
  host: {
    '(document:keydown.escape)': 'onEscapeKey()',
  },
})
export class AdminChargesPanelComponent implements OnInit {
  private readonly brokerChargesService = inject(BrokerChargesService);
  private readonly adminChargesService = inject(AdminChargesService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly subTabs: TabItem[] = [
    { label: 'Rate Cards & Seeding', value: 'schedules', icon: 'Database' },
    { label: 'Drift Governance', value: 'drift', icon: 'AlertTriangle' },
    { label: 'AMC Billing', value: 'amc', icon: 'Clock' },
    { label: 'User Inspector', value: 'inspector', icon: 'Search' },
  ];

  readonly brokerOptions: SelectOption<BrokerName>[] = [
    { label: 'Zerodha', value: 'ZERODHA' },
    { label: 'Upstox', value: 'UPSTOX' },
    { label: 'Fyers', value: 'FYERS' },
  ];

  readonly assetTypeOptions: SelectOption<AssetType | ''>[] = [
    { label: 'All / Unscoped', value: '' },
    { label: 'Equity', value: 'EQUITY' },
    { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
    { label: 'Bond', value: 'BOND' },
    { label: 'Gold Bond', value: 'GOLD_BOND' },
  ];

  readonly segmentOptions: SelectOption<TradeSegment | ''>[] = [
    { label: 'All / Unscoped', value: '' },
    { label: 'Delivery', value: 'DELIVERY' },
    { label: 'Intraday', value: 'INTRADAY' },
    { label: 'Futures', value: 'FUTURES' },
    { label: 'Options', value: 'OPTIONS' },
    { label: 'N/A', value: 'NA' },
  ];

  readonly exchangeOptions: SelectOption<ExchangeName | ''>[] = [
    { label: 'All / Unscoped', value: '' },
    { label: 'NSE', value: 'NSE' },
    { label: 'BSE', value: 'BSE' },
  ];

  readonly amcFrequencyOptions: SelectOption<AmcChargeFrequency>[] = [
    { label: 'Quarterly AMC', value: 'QUARTERLY' },
    { label: 'Annual AMC', value: 'ANNUALLY' },
  ];

  activeSubTab = signal<AdminChargesTab>('schedules');

  // --- Tab 1: Rate Cards, Seeding, Unverified, Catalogue ---
  selectedBroker = signal<BrokerName>('ZERODHA');
  scheduleSubView = signal<'cards' | 'unverified' | 'catalogue'>('cards');
  schedulesLoading = signal(false);
  schedulesError = signal<string | null>(null);
  rateCards = signal<ChargeSchedule[]>([]);
  unverifiedCards = signal<ChargeSchedule[]>([]);
  catalogueEntries = signal<ChargeCatalogueEntry[]>([]);

  isSeeding = signal(false);
  seedError = signal<string | null>(null);
  seedReport = signal<ChargeSeedReport | null>(null);

  // View Rules modal
  selectedScheduleForView = signal<ChargeSchedule | null>(null);
  isViewRulesModalOpen = signal(false);

  // Retire / Close Schedule modal
  retireTargetCode = signal<string | null>(null);
  retireEndDate = signal<string>(new Date().toISOString().split('T')[0]);
  retireLoading = signal(false);
  retireError = signal<string | null>(null);
  retireSuccess = signal<string | null>(null);

  // Publish Schedule modal
  isPublishModalOpen = signal(false);
  publishLoading = signal(false);
  publishError = signal<string | null>(null);
  publishSuccess = signal<string | null>(null);
  readonly publishForm = signal<{
    scheduleCode: string;
    brokerName: BrokerName;
    assetType: AssetType | '';
    segment: TradeSegment | '';
    exchange: ExchangeName | '';
    planCode: string;
    startDate: string;
    endDate: string;
    verifiedOn: string;
    sourceUrl: string;
    status: EntityStatus;
    requiresInstrumentProfile: boolean;
    rulesJson: string;
  }>({
    scheduleCode: '',
    brokerName: 'ZERODHA' as BrokerName,
    assetType: 'EQUITY' as AssetType | '',
    segment: 'DELIVERY' as TradeSegment | '',
    exchange: '' as ExchangeName | '',
    planCode: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    verifiedOn: '',
    sourceUrl: '',
    status: 'ACTIVE' as EntityStatus,
    requiresInstrumentProfile: false,
    rulesJson: DEFAULT_PUBLISH_RULES_JSON,
  });

  // --- Tab 2: Drift Governance ---
  driftList = signal<ChargeScheduleDrift[]>([]);
  driftLoading = signal(false);
  driftError = signal<string | null>(null);
  applyingScheduleCode = signal<string | null>(null);
  appliedDriftResult = signal<ChargeScheduleDrift | null>(null);
  private driftLoadedOnce = false;

  instrumentDriftList = signal<ChargeInstrumentDrift[]>([]);
  instrumentDriftLoading = signal(false);
  instrumentDriftError = signal<string | null>(null);
  applyingInstrumentKey = signal<string | null>(null);
  appliedInstrumentDriftResult = signal<ChargeInstrumentDrift | null>(null);

  // --- Tab 3: AMC Periodic Billing ---
  amcFrequency = signal<AmcChargeFrequency>('QUARTERLY');
  amcBilledThrough = signal<string>(new Date().toISOString().split('T')[0]);
  amcDueAccounts = signal<ChargeAccount[] | null>(null);
  amcBilledResult = signal<ChargeAccount[] | null>(null);
  amcPreviewLoading = signal(false);
  isImposingAmc = signal(false);
  amcError = signal<string | null>(null);

  // --- Tab 4: User Charges Inspector ---
  chargesUserEmail = '';
  chargesTxId = '';
  chargesLookupLoading = signal(false);
  chargesLookupError = signal<string | null>(null);
  reconciliationResult = signal<ChargeReconciliationResponse | null>(null);
  reconFilter = signal<'ALL' | 'DISCREPANCIES' | 'UNRESOLVED'>('ALL');
  gapsResult = signal<UserCharge[] | null>(null);
  contractNoteResult = signal<ChargeBreakdownResponse | null>(null);
  contractNoteTxId = signal<string>('');

  filteredReconRows = computed(() => {
    const data = this.reconciliationResult();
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

  ngOnInit(): void {
    this.loadRateCardsAndTaxonomy();
  }

  onSubTabChange(tab: string): void {
    if (
      tab === 'schedules' ||
      tab === 'drift' ||
      tab === 'amc' ||
      tab === 'inspector'
    ) {
      this.activeSubTab.set(tab);
      if (tab === 'drift' && !this.driftLoadedOnce) {
        this.loadScheduleDrift();
        this.loadInstrumentProfileDrift();
      }
    }
  }

  onEscapeKey(): void {
    if (this.isViewRulesModalOpen()) {
      this.closeViewRulesModal();
    } else if (this.retireTargetCode()) {
      this.closeRetireModal();
    } else if (this.isPublishModalOpen()) {
      this.closePublishModal();
    }
  }

  resolutionDescription(resolution?: ChargeResolution): string {
    if (!resolution) return '';
    return CHARGE_RESOLUTION_DESCRIPTIONS[resolution] ?? resolution;
  }

  // ==================== Tab 1: Rate Cards & Seeding ====================

  onBrokerChange(broker: BrokerName): void {
    this.selectedBroker.set(broker);
    this.loadBrokerSchedules();
  }

  loadRateCardsAndTaxonomy(): void {
    this.loadBrokerSchedules();
    this.brokerChargesService
      .getUnverifiedSchedules()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) =>
          this.unverifiedCards.set(Array.isArray(rows) ? rows : []),
        error: () => this.unverifiedCards.set([]),
      });
    this.brokerChargesService
      .getChargeCatalogue()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) =>
          this.catalogueEntries.set(Array.isArray(rows) ? rows : []),
        error: () => this.catalogueEntries.set([]),
      });
  }

  loadBrokerSchedules(): void {
    this.schedulesLoading.set(true);
    this.schedulesError.set(null);
    this.brokerChargesService
      .getChargeSchedulesByBroker(this.selectedBroker())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cards) => {
          this.rateCards.set(Array.isArray(cards) ? cards : []);
          this.schedulesLoading.set(false);
        },
        error: (err: unknown) => {
          this.schedulesError.set(
            extractErrorMessage(err, 'Failed to load broker rate cards.'),
          );
          this.schedulesLoading.set(false);
        },
      });
  }

  async triggerSeed(): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Run Reference Pricing Seed?',
      message:
        'Idempotently seed missing catalogue entries, broker rate cards, and instrument profiles from shipped files. Existing records are not overwritten.',
      confirmLabel: 'Run Seed',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.isSeeding.set(true);
    this.seedError.set(null);

    this.adminChargesService
      .seedCharges()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.seedReport.set(report);
          this.isSeeding.set(false);
          this.loadRateCardsAndTaxonomy();
          if (this.driftLoadedOnce) {
            this.loadScheduleDrift();
            this.loadInstrumentProfileDrift();
          }
        },
        error: (err: unknown) => {
          this.seedError.set(
            extractErrorMessage(err, 'Could not seed reference pricing.'),
          );
          this.isSeeding.set(false);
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

  openRetireModal(scheduleCode: string): void {
    this.retireTargetCode.set(scheduleCode);
    this.retireEndDate.set(new Date().toISOString().split('T')[0]);
    this.retireError.set(null);
  }

  closeRetireModal(): void {
    this.retireTargetCode.set(null);
    this.retireError.set(null);
  }

  async confirmRetireSchedule(): Promise<void> {
    const code = this.retireTargetCode();
    const endDate = this.retireEndDate().trim();
    if (!code) return;
    if (!endDate) {
      this.retireError.set('Select an end date for retiring this schedule.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Retire Schedule "${code}"?`,
      message: `Close rate card "${code}" effective ${endDate}. Past dates will still resolve against it; future trades after ${endDate} will not.`,
      tone: 'danger',
      confirmLabel: 'Retire Schedule',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.retireLoading.set(true);
    this.retireError.set(null);

    this.adminChargesService
      .closeSchedule(code, endDate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.retireLoading.set(false);
          this.retireSuccess.set(
            `Schedule ${code} retired with end date ${endDate}.`,
          );
          this.closeRetireModal();
          this.loadRateCardsAndTaxonomy();
        },
        error: (err: unknown) => {
          this.retireLoading.set(false);
          this.retireError.set(
            extractErrorMessage(err, `Could not retire schedule ${code}.`),
          );
        },
      });
  }

  openPublishModal(): void {
    this.publishError.set(null);
    this.publishSuccess.set(null);
    this.publishForm.update((form) => ({
      ...form,
      brokerName: this.selectedBroker(),
    }));
    this.isPublishModalOpen.set(true);
  }

  closePublishModal(): void {
    this.isPublishModalOpen.set(false);
    this.publishError.set(null);
  }

  async submitPublishSchedule(): Promise<void> {
    const form = this.publishForm();
    const code = form.scheduleCode.trim();
    const startDate = form.startDate.trim();
    if (!code) {
      this.publishError.set('Schedule code is required.');
      return;
    }
    if (!startDate) {
      this.publishError.set('Start date is required.');
      return;
    }

    let parsedRules: ChargeRule[];
    try {
      const raw = JSON.parse(form.rulesJson);
      if (!Array.isArray(raw) || raw.length === 0) {
        this.publishError.set('Rules must be a non-empty JSON array.');
        return;
      }
      parsedRules = raw as ChargeRule[];
    } catch {
      this.publishError.set(
        'Invalid JSON in Rules payload. Check syntax and try again.',
      );
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Publish Rate Card "${code}"?`,
      message: `Publish "${code}" for ${form.brokerName} starting ${startDate}. Any incumbent schedule for the same scope will be superseded.`,
      tone: 'danger',
      confirmLabel: 'Publish Schedule',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    const payload: ChargeScheduleRequest = {
      scheduleCode: code,
      brokerName: form.brokerName,
      startDate,
      rules: parsedRules,
      status: form.status,
      requiresInstrumentProfile: form.requiresInstrumentProfile,
      ...(form.assetType ? { assetType: form.assetType } : {}),
      ...(form.segment ? { segment: form.segment } : {}),
      ...(form.exchange ? { exchange: form.exchange } : {}),
      ...(form.planCode.trim() ? { planCode: form.planCode.trim() } : {}),
      ...(form.endDate.trim() ? { endDate: form.endDate.trim() } : {}),
      ...(form.verifiedOn.trim() ? { verifiedOn: form.verifiedOn.trim() } : {}),
      ...(form.sourceUrl.trim() ? { sourceUrl: form.sourceUrl.trim() } : {}),
    };

    this.publishLoading.set(true);
    this.publishError.set(null);

    this.adminChargesService
      .publishSchedule(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.publishLoading.set(false);
          this.publishSuccess.set(
            `Published rate card ${created.scheduleCode} successfully.`,
          );
          this.publishForm.update((form) => ({ ...form, scheduleCode: '' }));
          this.closePublishModal();
          this.selectedBroker.set(payload.brokerName as BrokerName);
          this.loadRateCardsAndTaxonomy();
        },
        error: (err: unknown) => {
          this.publishLoading.set(false);
          this.publishError.set(
            extractErrorMessage(err, `Could not publish schedule ${code}.`),
          );
        },
      });
  }

  // ==================== Tab 2: Drift Governance ====================

  loadScheduleDrift(): void {
    this.driftLoadedOnce = true;
    this.driftLoading.set(true);
    this.driftError.set(null);

    this.adminChargesService
      .getScheduleDrift()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.driftList.set(Array.isArray(rows) ? rows : []);
          this.driftLoading.set(false);
        },
        error: (err: unknown) => {
          this.driftError.set(
            extractErrorMessage(err, 'Failed to load charge schedule drift.'),
          );
          this.driftLoading.set(false);
        },
      });
  }

  async applyShippedSchedule(scheduleCode: string): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: `Apply Shipped Rate Card "${scheduleCode}"?`,
      message: `Overwrite the stored database rate card for "${scheduleCode}" with the shipped repository definition. This affects broker charge calculations.`,
      tone: 'danger',
      confirmLabel: 'Apply Shipped',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.applyingScheduleCode.set(scheduleCode);
    this.driftError.set(null);

    this.adminChargesService
      .applyShippedSchedule(scheduleCode)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.appliedDriftResult.set(result);
          this.applyingScheduleCode.set(null);
          this.loadScheduleDrift();
        },
        error: (err: unknown) => {
          this.driftError.set(
            extractErrorMessage(
              err,
              `Failed to apply shipped rate card "${scheduleCode}".`,
            ),
          );
          this.applyingScheduleCode.set(null);
        },
      });
  }

  loadInstrumentProfileDrift(): void {
    this.instrumentDriftLoading.set(true);
    this.instrumentDriftError.set(null);

    this.adminChargesService
      .getInstrumentProfileDrift()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.instrumentDriftList.set(Array.isArray(rows) ? rows : []);
          this.instrumentDriftLoading.set(false);
        },
        error: (err: unknown) => {
          this.instrumentDriftError.set(
            extractErrorMessage(
              err,
              'Failed to load instrument profile drift.',
            ),
          );
          this.instrumentDriftLoading.set(false);
        },
      });
  }

  instrumentDriftKey(row: ChargeInstrumentDrift): string {
    return `${row.stockCode}::${row.startDate}`;
  }

  async applyShippedInstrumentProfile(
    row: ChargeInstrumentDrift,
  ): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: `Apply Shipped Instrument Profile "${row.stockCode}" (${row.startDate})?`,
      message: `Overwrite the stored instrument charge profile for "${row.stockCode}" effective ${row.startDate} with the shipped repository definition (${row.fileName}).`,
      tone: 'danger',
      confirmLabel: 'Apply Shipped',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    const key = this.instrumentDriftKey(row);
    this.applyingInstrumentKey.set(key);
    this.instrumentDriftError.set(null);

    this.adminChargesService
      .applyShippedInstrumentProfile(row.stockCode, row.startDate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.appliedInstrumentDriftResult.set(result);
          this.applyingInstrumentKey.set(null);
          this.loadInstrumentProfileDrift();
        },
        error: (err: unknown) => {
          this.instrumentDriftError.set(
            extractErrorMessage(
              err,
              `Failed to apply shipped instrument profile "${row.stockCode}".`,
            ),
          );
          this.applyingInstrumentKey.set(null);
        },
      });
  }

  // ==================== Tab 3: AMC Periodic Billing ====================

  previewAmcDue(): void {
    const billedThrough = this.amcBilledThrough().trim();
    if (!billedThrough) {
      this.amcError.set('Select a target billing date.');
      return;
    }

    this.amcPreviewLoading.set(true);
    this.amcError.set(null);
    this.amcBilledResult.set(null);

    this.adminChargesService
      .getAmcDue(this.amcFrequency(), billedThrough)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (accounts) => {
          this.amcDueAccounts.set(Array.isArray(accounts) ? accounts : []);
          this.amcPreviewLoading.set(false);
        },
        error: (err: unknown) => {
          this.amcError.set(
            extractErrorMessage(err, 'Could not preview due AMC accounts.'),
          );
          this.amcPreviewLoading.set(false);
        },
      });
  }

  async imposeAmcBilling(): Promise<void> {
    const billedThrough = this.amcBilledThrough().trim();
    if (!billedThrough) {
      this.amcError.set('Select a target billing date.');
      return;
    }

    const dueCount = this.amcDueAccounts()?.length;
    const countNote =
      dueCount !== undefined
        ? ` (${dueCount} account(s) currently previewed as due)`
        : '';

    const confirmed = await this.confirmDialog.confirm({
      title: `Impose ${this.amcFrequency()} AMC Billing?`,
      message: `Bill every ${this.amcFrequency()} Demat account not yet covered through ${billedThrough}${countNote}. This writes real charges across all affected users.`,
      tone: 'danger',
      confirmLabel: 'Impose Charges',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.isImposingAmc.set(true);
    this.amcError.set(null);

    this.adminChargesService
      .imposeAmc(this.amcFrequency(), billedThrough)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (billed) => {
          this.amcBilledResult.set(Array.isArray(billed) ? billed : []);
          this.amcDueAccounts.set(null);
          this.isImposingAmc.set(false);
        },
        error: (err: unknown) => {
          this.amcError.set(
            extractErrorMessage(err, 'Could not impose AMC billing cycle.'),
          );
          this.isImposingAmc.set(false);
        },
      });
  }

  // ==================== Tab 4: User Charges Inspector ====================

  loadAdminReconciliation(): void {
    const email = this.chargesUserEmail.trim();
    if (!email || !email.includes('@')) {
      this.chargesLookupError.set('Enter a valid user email address.');
      return;
    }

    this.chargesLookupLoading.set(true);
    this.chargesLookupError.set(null);
    this.gapsResult.set(null);
    this.contractNoteResult.set(null);

    this.adminChargesService
      .getAdminUserChargeReconciliation(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.reconciliationResult.set(res);
          this.chargesLookupLoading.set(false);
        },
        error: (err: unknown) => {
          this.chargesLookupError.set(
            extractErrorMessage(err, 'Failed to load charge reconciliation.'),
          );
          this.chargesLookupLoading.set(false);
        },
      });
  }

  loadAdminGaps(): void {
    const email = this.chargesUserEmail.trim();
    if (!email || !email.includes('@')) {
      this.chargesLookupError.set('Enter a valid user email address.');
      return;
    }

    this.chargesLookupLoading.set(true);
    this.chargesLookupError.set(null);
    this.reconciliationResult.set(null);
    this.contractNoteResult.set(null);

    this.adminChargesService
      .getAdminUserChargeGaps(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.gapsResult.set(Array.isArray(rows) ? rows : []);
          this.chargesLookupLoading.set(false);
        },
        error: (err: unknown) => {
          this.chargesLookupError.set(
            extractErrorMessage(err, 'Failed to load user charge gaps.'),
          );
          this.chargesLookupLoading.set(false);
        },
      });
  }

  loadAdminContractNote(txIdOverride?: string): void {
    const email = this.chargesUserEmail.trim();
    const txId = (txIdOverride ?? this.chargesTxId).trim();
    if (!email || !email.includes('@')) {
      this.chargesLookupError.set('Enter a valid user email address.');
      return;
    }
    if (!txId) {
      this.chargesLookupError.set(
        'Enter a transaction ID for contract-note lookup.',
      );
      return;
    }

    this.chargesTxId = txId;
    this.contractNoteTxId.set(txId);
    this.chargesLookupLoading.set(true);
    this.chargesLookupError.set(null);
    this.reconciliationResult.set(null);
    this.gapsResult.set(null);

    this.adminChargesService
      .getAdminUserChargeContractNote(email, txId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (note) => {
          this.contractNoteResult.set(note);
          this.chargesLookupLoading.set(false);
        },
        error: (err: unknown) => {
          this.chargesLookupError.set(
            extractErrorMessage(
              err,
              'Failed to load transaction contract note.',
            ),
          );
          this.chargesLookupLoading.set(false);
        },
      });
  }
}

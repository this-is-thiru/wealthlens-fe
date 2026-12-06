import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import {
  ChargeBreakdownResponse,
  ChargeReconciliationResponse,
  ChargeScheduleDrift,
  UserCharge,
} from '@features/broker-charges/models/broker-charges.model';
import { BrokerChargesService } from '@features/broker-charges/services/broker-charges.service';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import { AdminInstrumentsPanelComponent } from '../../components/admin-instruments-panel/admin-instruments-panel.component';
import { AdminPrivacyPanelComponent } from '../../components/admin-privacy-panel/admin-privacy-panel.component';
import {
  GazetteCursorResponse,
  GazetteLeadResponse,
  JobRunReceipt,
  KNOWN_TAX_JOBS,
  KnownTaxJobName,
  ProfitAndLossRebuildResponse,
} from '../../models/admin-operations.model';
import { AdminOperationsService } from '../../services/admin-operations.service';

export type AdminTab =
  | 'pnl-rebuild'
  | 'tax-jobs'
  | 'gazette-watch'
  | 'charges-admin'
  | 'dpdp-privacy'
  | 'holdings-instruments';

@Component({
  selector: 'app-admin-console',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    LucideIconsModule,
    FooterComponent,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    TabsComponent,
    EmptyStateComponent,
    AdminPrivacyPanelComponent,
    AdminInstrumentsPanelComponent,
  ],
  templateUrl: './admin-console.component.html',
})
export class AdminConsoleComponent {
  private readonly adminService = inject(AdminOperationsService);
  private readonly brokerChargesService = inject(BrokerChargesService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tabs: TabItem[] = [
    { label: 'P&L Rebuild', value: 'pnl-rebuild', icon: 'Database' },
    { label: 'Tax Jobs', value: 'tax-jobs', icon: 'PlayCircle' },
    { label: 'Gazette Watch', value: 'gazette-watch', icon: 'Globe' },
    { label: 'Charges Admin', value: 'charges-admin', icon: 'CreditCard' },
    { label: 'DPDP Privacy', value: 'dpdp-privacy', icon: 'Lock' },
    {
      label: 'Holdings & Instruments',
      value: 'holdings-instruments',
      icon: 'Layers',
    },
  ];

  readonly knownTaxJobs: readonly KnownTaxJobName[] = KNOWN_TAX_JOBS;

  activeTab = signal<AdminTab>('pnl-rebuild');

  // --- Tab 1: P&L Rebuild ---
  pnlEmail = '';
  pnlLoading = signal(false);
  pnlError = signal<string | null>(null);
  pnlResult = signal<ProfitAndLossRebuildResponse | null>(null);
  pnlLastWasDryRun = signal(true);

  // --- Tab 2: Tax Jobs ---
  selectedJob: KnownTaxJobName = 'staleness-sweep';
  jobLoading = signal(false);
  jobError = signal<string | null>(null);
  jobReceipt = signal<JobRunReceipt | null>(null);

  // --- Tab 3: Gazette Watch ---
  cursorYear: number | null = new Date().getFullYear();
  cursorLastNumber: number | null = 0;
  cursorLoading = signal(false);
  cursorError = signal<string | null>(null);
  cursorResult = signal<GazetteCursorResponse | null>(null);

  gazetteLeads = signal<GazetteLeadResponse[]>([]);
  gazettePage = signal(0);
  gazetteSize = 10;
  gazetteTotalPages = signal(0);
  gazetteTotalElements = signal(0);
  gazetteLoading = signal(false);
  gazetteError = signal<string | null>(null);
  private gazetteLoadedOnce = false;

  // --- Tab 4: Charges Admin ---
  driftList = signal<ChargeScheduleDrift[]>([]);
  driftLoading = signal(false);
  driftError = signal<string | null>(null);
  applyingScheduleCode = signal<string | null>(null);
  appliedDriftResult = signal<ChargeScheduleDrift | null>(null);
  private driftLoadedOnce = false;

  chargesUserEmail = '';
  chargesTxId = '';
  chargesLookupLoading = signal(false);
  chargesLookupError = signal<string | null>(null);
  reconciliationResult = signal<ChargeReconciliationResponse | null>(null);
  gapsResult = signal<UserCharge[] | null>(null);
  contractNoteResult = signal<ChargeBreakdownResponse | null>(null);

  onTabChange(tab: string): void {
    if (
      tab === 'pnl-rebuild' ||
      tab === 'tax-jobs' ||
      tab === 'gazette-watch' ||
      tab === 'charges-admin' ||
      tab === 'dpdp-privacy' ||
      tab === 'holdings-instruments'
    ) {
      this.activeTab.set(tab);
      if (tab === 'gazette-watch' && !this.gazetteLoadedOnce) {
        this.loadGazetteLeads(0);
      }
      if (tab === 'charges-admin' && !this.driftLoadedOnce) {
        this.loadScheduleDrift();
      }
    }
  }

  // ==================== Tab 1: P&L Rebuild ====================

  async runPnlRebuild(dryRun: boolean): Promise<void> {
    const email = this.pnlEmail.trim();
    if (!email || !email.includes('@')) {
      this.pnlError.set('Enter a valid target user email address.');
      return;
    }

    if (!dryRun) {
      const confirmed = await this.confirmDialog.confirm({
        title: 'Confirm Live P&L Rebuild',
        message: `This will replace stored per-holder Profit & Loss rows for ${email}. Run a Dry Run first and verify zero unexpected differences before proceeding.`,
        tone: 'danger',
        confirmLabel: 'Run Live Rebuild',
        cancelLabel: 'Cancel',
      });
      if (!confirmed) {
        return;
      }
    }

    this.pnlLoading.set(true);
    this.pnlError.set(null);
    this.pnlLastWasDryRun.set(dryRun);

    this.adminService
      .rebuildProfitAndLoss(email, dryRun)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.pnlResult.set(response);
          this.pnlLoading.set(false);
        },
        error: (err: unknown) => {
          this.pnlError.set(
            extractErrorMessage(
              err,
              'Profit & Loss rebuild failed. Verify the user email and try again.',
            ),
          );
          this.pnlLoading.set(false);
        },
      });
  }

  // ==================== Tab 2: Tax Jobs ====================

  async runSelectedTaxJob(): Promise<void> {
    const jobName = this.selectedJob;
    const confirmed = await this.confirmDialog.confirm({
      title: `Run Tax Job "${jobName}"?`,
      message: `Execute backend maintenance job "${jobName}" immediately under its lease lock. Jobs such as account-erasure or retention-purge mutate or purge records.`,
      tone: 'danger',
      confirmLabel: 'Run Job',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) {
      return;
    }

    this.jobLoading.set(true);
    this.jobError.set(null);

    this.adminService
      .runTaxJob(jobName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (receipt) => {
          this.jobReceipt.set(receipt);
          this.jobLoading.set(false);
        },
        error: (err: unknown) => {
          this.jobError.set(
            extractErrorMessage(err, `Could not run tax job "${jobName}".`),
          );
          this.jobLoading.set(false);
        },
      });
  }

  // ==================== Tab 3: Gazette Watch ====================

  loadGazetteLeads(page = this.gazettePage()): void {
    this.gazetteLoadedOnce = true;
    this.gazetteLoading.set(true);
    this.gazetteError.set(null);

    this.adminService
      .getGazetteLeads(page, this.gazetteSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.gazetteLeads.set(res.content ?? []);
          this.gazettePage.set(res.page?.number ?? page);
          this.gazetteTotalPages.set(res.page?.totalPages ?? 0);
          this.gazetteTotalElements.set(res.page?.totalElements ?? 0);
          this.gazetteLoading.set(false);
        },
        error: (err: unknown) => {
          this.gazetteError.set(
            extractErrorMessage(err, 'Failed to load Gazette leads.'),
          );
          this.gazetteLoading.set(false);
        },
      });
  }

  seedGazetteCursor(): void {
    const year = Number(this.cursorYear);
    const lastNumber = Number(this.cursorLastNumber);
    if (!Number.isInteger(year) || year < 2000) {
      this.cursorError.set('Enter a valid year (2000 or later).');
      return;
    }
    if (!Number.isInteger(lastNumber) || lastNumber < 0) {
      this.cursorError.set('Last number must be a non-negative integer.');
      return;
    }

    this.cursorLoading.set(true);
    this.cursorError.set(null);

    this.adminService
      .seedGazetteCursor({ year, lastNumber })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.cursorResult.set(res);
          this.cursorLoading.set(false);
        },
        error: (err: unknown) => {
          this.cursorError.set(
            extractErrorMessage(err, 'Failed to seed Gazette cursor.'),
          );
          this.cursorLoading.set(false);
        },
      });
  }

  // ==================== Tab 4: Charges Admin ====================

  loadScheduleDrift(): void {
    this.driftLoadedOnce = true;
    this.driftLoading.set(true);
    this.driftError.set(null);

    this.brokerChargesService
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
    if (!confirmed) {
      return;
    }

    this.applyingScheduleCode.set(scheduleCode);
    this.driftError.set(null);

    this.brokerChargesService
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

    this.brokerChargesService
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

    this.brokerChargesService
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

  loadAdminContractNote(): void {
    const email = this.chargesUserEmail.trim();
    const txId = this.chargesTxId.trim();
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

    this.chargesLookupLoading.set(true);
    this.chargesLookupError.set(null);
    this.reconciliationResult.set(null);
    this.gapsResult.set(null);

    this.brokerChargesService
      .getAdminUserChargeContractNote(email, txId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.contractNoteResult.set(res);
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

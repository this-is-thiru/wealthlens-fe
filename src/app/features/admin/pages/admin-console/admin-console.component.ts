import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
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
  JobFailureResponse,
  JobRunReceipt,
  KNOWN_TAX_JOBS,
  KnownTaxJobName,
} from '../../models/admin-operations.model';
import { AdminOperationsService } from '../../services/admin-operations.service';

export type AdminTab =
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
export class AdminConsoleComponent implements OnInit {
  private readonly adminService = inject(AdminOperationsService);
  private readonly brokerChargesService = inject(BrokerChargesService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tabs: TabItem[] = [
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

  activeTab = signal<AdminTab>('tax-jobs');

  // --- Tab 1: Tax Jobs ---
  selectedJob: KnownTaxJobName = 'staleness-sweep';
  jobLoading = signal(false);
  jobError = signal<string | null>(null);
  jobReceipt = signal<JobRunReceipt | null>(null);

  jobFailures = signal<JobFailureResponse[]>([]);
  jobFailuresPage = signal(0);
  jobFailuresSize = 10;
  jobFailuresTotalPages = signal(0);
  jobFailuresTotalElements = signal(0);
  jobFailuresLoading = signal(false);
  jobFailuresError = signal<string | null>(null);
  dismissingFailureId = signal<string | null>(null);

  ngOnInit(): void {
    this.loadJobFailures(0);
  }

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

  // ==================== Tab 1: Tax Jobs ====================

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

  loadJobFailures(page = this.jobFailuresPage()): void {
    this.jobFailuresLoading.set(true);
    this.jobFailuresError.set(null);

    this.adminService
      .getJobFailures(page, this.jobFailuresSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.jobFailures.set(res.content ?? []);
          this.jobFailuresPage.set(res.page?.number ?? page);
          this.jobFailuresTotalPages.set(res.page?.totalPages ?? 0);
          this.jobFailuresTotalElements.set(res.page?.totalElements ?? 0);
          this.jobFailuresLoading.set(false);
        },
        error: (err: unknown) => {
          this.jobFailuresError.set(
            extractErrorMessage(err, 'Failed to load open job failures.'),
          );
          this.jobFailuresLoading.set(false);
        },
      });
  }

  async dismissJobFailure(failure: JobFailureResponse): Promise<void> {
    if (this.dismissingFailureId()) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Dismiss job failure for "${failure.job}"?`,
      message: `Dismiss dead-letter failure on "${failure.subject}"? Only dismiss after you have investigated or resolved the refusal.`,
      tone: 'danger',
      confirmLabel: 'Dismiss Failure',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) {
      return;
    }

    this.dismissingFailureId.set(failure.id);
    this.jobFailuresError.set(null);

    this.adminService
      .dismissJobFailure(failure.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.dismissingFailureId.set(null);
          const nextPage =
            this.jobFailures().length <= 1 && this.jobFailuresPage() > 0
              ? this.jobFailuresPage() - 1
              : this.jobFailuresPage();
          this.loadJobFailures(nextPage);
        },
        error: (err: unknown) => {
          this.jobFailuresError.set(
            extractErrorMessage(err, 'Could not dismiss job failure.'),
          );
          this.dismissingFailureId.set(null);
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

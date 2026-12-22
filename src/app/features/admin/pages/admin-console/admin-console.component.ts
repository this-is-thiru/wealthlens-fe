import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { FooterComponent } from '@shared/components/footer/footer.component';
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
import { AdminChargesPanelComponent } from '../../components/admin-charges-panel/admin-charges-panel.component';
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
import {
  HoldingDifference,
  HoldingRebuildResult,
} from '../../models/holding-rebuild.model';
import { HoldingRebuildService } from '../../services/holding-rebuild.service';
import {
  AmendmentKind,
  TradeAmendmentRequest,
  TradeAmendmentResponse,
} from '@models/trade-amendment.model';

export type AdminTab =
  | 'tax-jobs'
  | 'gazette-watch'
  | 'charges-admin'
  | 'dpdp-privacy'
  | 'holdings-instruments'
  | 'holding-rebuild';

export interface HoldingRebuildKey {
  stockCode: string;
  brokerName: string;
  accountHolderId: string;
  differences: HoldingDifference[];
}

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
    DatePickerComponent,
    TabsComponent,
    EmptyStateComponent,
    SelectComponent,
    AdminChargesPanelComponent,
    AdminPrivacyPanelComponent,
    AdminInstrumentsPanelComponent,
  ],
  templateUrl: './admin-console.component.html',
})
export class AdminConsoleComponent implements OnInit {
  private readonly adminService = inject(AdminOperationsService);
  private readonly holdingRebuildService = inject(HoldingRebuildService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute, { optional: true });

  readonly portalMode = signal(false);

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
    { label: 'Holding Rebuild', value: 'holding-rebuild', icon: 'RefreshCw' },
  ];

  readonly knownTaxJobs: readonly KnownTaxJobName[] = KNOWN_TAX_JOBS;
  readonly knownTaxJobOptions: SelectOption<KnownTaxJobName>[] =
    KNOWN_TAX_JOBS.map((job) => ({ label: job, value: job }));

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
    const data = this.route?.snapshot?.data ?? {};
    if (data['portalMode']) {
      this.portalMode.set(true);
    }
    const section = data['section'] as string | undefined;
    if (section) {
      this.onTabChange(section);
      if (section === 'tax-jobs') {
        this.loadJobFailures(0);
      }
      return;
    }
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

  onTabChange(tab: string): void {
    if (
      tab === 'tax-jobs' ||
      tab === 'gazette-watch' ||
      tab === 'charges-admin' ||
      tab === 'dpdp-privacy' ||
      tab === 'holdings-instruments' ||
      tab === 'holding-rebuild'
    ) {
      this.activeTab.set(tab);
      if (tab === 'gazette-watch' && !this.gazetteLoadedOnce) {
        this.loadGazetteLeads(0);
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

  // ==================== Tab 6: Holding Rebuild (W-540) ====================

  holdingRebuildEmail = '';
  holdingRebuildLookupLoading = signal(false);
  holdingRebuildLookupError = signal<string | null>(null);
  holdingRebuildLookedUpEmail = signal<string | null>(null);

  holdingRebuildDifferences = signal<HoldingDifference[]>([]);
  holdingRebuildPage = signal(0);
  holdingRebuildSize = 50;
  holdingRebuildTotalPages = signal(0);
  holdingRebuildTotalElements = signal(0);

  rebuildingKey = signal<string | null>(null);
  rebuildError = signal<string | null>(null);
  rebuildResult = signal<{ key: string; result: HoldingRebuildResult } | null>(
    null,
  );

  /** Distinct `(stockCode, brokerName, accountHolderId)` keys from the current differences page. */
  get holdingRebuildKeys(): HoldingRebuildKey[] {
    const byKey = new Map<string, HoldingRebuildKey>();
    for (const diff of this.holdingRebuildDifferences()) {
      const key = this.rebuildKeyId(
        diff.stockCode,
        diff.brokerName,
        diff.accountHolderId ?? '',
      );
      const existing = byKey.get(key);
      if (existing) {
        existing.differences.push(diff);
      } else {
        byKey.set(key, {
          stockCode: diff.stockCode,
          brokerName: String(diff.brokerName),
          accountHolderId: diff.accountHolderId ?? '',
          differences: [diff],
        });
      }
    }
    return Array.from(byKey.values());
  }

  rebuildKeyId(
    stockCode: string,
    brokerName: string,
    accountHolderId: string,
  ): string {
    return `${stockCode}::${brokerName}::${accountHolderId}`;
  }

  lookupHoldingRebuild(): void {
    const email = this.holdingRebuildEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      this.holdingRebuildLookupError.set('Enter a valid user email address.');
      return;
    }
    this.holdingRebuildEmail = email;
    this.holdingRebuildLookupLoading.set(true);
    this.holdingRebuildLookupError.set(null);
    this.rebuildResult.set(null);
    this.rebuildError.set(null);
    this.loadHoldingRebuildDifferences(email, 0);
  }

  loadHoldingRebuildDifferences(email: string, page: number): void {
    this.holdingRebuildLookupLoading.set(true);
    this.holdingRebuildLookupError.set(null);

    this.holdingRebuildService
      .getDifferences(email, page, this.holdingRebuildSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.holdingRebuildDifferences.set(res.content ?? []);
          this.holdingRebuildPage.set(res.page?.number ?? page);
          this.holdingRebuildTotalPages.set(res.page?.totalPages ?? 0);
          this.holdingRebuildTotalElements.set(res.page?.totalElements ?? 0);
          this.holdingRebuildLookedUpEmail.set(email);
          this.holdingRebuildLookupLoading.set(false);
        },
        error: (err: unknown) => {
          this.holdingRebuildLookupError.set(
            extractErrorMessage(
              err,
              'Could not load holding differences for this user.',
            ),
          );
          this.holdingRebuildLookupLoading.set(false);
        },
      });
  }

  async confirmRebuild(key: HoldingRebuildKey): Promise<void> {
    const email = this.holdingRebuildLookedUpEmail();
    if (!email || this.rebuildingKey()) return;

    const confirmed = await this.confirmDialog.confirm({
      title: `Rebuild ${key.stockCode} / ${key.brokerName}?`,
      message: `Rebuild ${key.stockCode} / ${key.brokerName}${
        key.accountHolderId ? ' / ' + key.accountHolderId : ''
      } for ${email}? This mutates stored holdings data. ${key.differences.length} difference(s) will be corrected.`,
      tone: 'danger',
      confirmLabel: 'Rebuild',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    const keyId = this.rebuildKeyId(
      key.stockCode,
      key.brokerName,
      key.accountHolderId,
    );
    this.rebuildingKey.set(keyId);
    this.rebuildError.set(null);
    this.rebuildResult.set(null);

    this.holdingRebuildService
      .rebuild(email, {
        stockCode: key.stockCode,
        brokerName: key.brokerName,
        accountHolderId: key.accountHolderId,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.rebuildResult.set({ key: keyId, result });
          this.rebuildingKey.set(null);
          this.loadHoldingRebuildDifferences(email, this.holdingRebuildPage());
        },
        error: (err: unknown) => {
          this.rebuildError.set(
            extractErrorMessage(
              err,
              `Could not rebuild ${key.stockCode} / ${key.brokerName}.`,
            ),
          );
          this.rebuildingKey.set(null);
        },
      });
  }

  // --- Admin Trade Amendments (W-540k, inside Holding Rebuild section) ---
  readonly amendmentKindOptions: SelectOption<AmendmentKind>[] = [
    { label: 'VOID — Cancel recorded trade', value: 'VOID' },
    { label: 'AMEND — Correct quantity / price / date', value: 'AMEND' },
  ];
  adminAmendEmail = '';
  adminAmendTxId = '';
  adminAmendKind: AmendmentKind = 'VOID';
  readonly adminAmendReason = signal('');
  readonly adminAmendQuantity = signal<number | null>(null);
  readonly adminAmendPrice = signal<number | null>(null);
  readonly adminAmendDate = signal('');
  adminAmendSubmitting = signal(false);
  adminAmendError = signal<string | null>(null);
  adminAmendReceipt = signal<TradeAmendmentResponse | null>(null);

  async submitAdminTradeAmendment(): Promise<void> {
    const email = (
      this.adminAmendEmail ||
      this.holdingRebuildLookedUpEmail() ||
      ''
    ).trim();
    const txId = this.adminAmendTxId.trim();
    const reason = this.adminAmendReason().trim();

    if (!email || !email.includes('@')) {
      this.adminAmendError.set('Enter a valid target user email address.');
      return;
    }
    if (!txId) {
      this.adminAmendError.set('Enter the transaction ID to amend or void.');
      return;
    }
    if (!reason) {
      this.adminAmendError.set('Enter a reason for the amendment.');
      return;
    }

    const req: TradeAmendmentRequest = {
      kind: this.adminAmendKind,
      reason,
    };
    if (this.adminAmendKind === 'AMEND') {
      if (this.adminAmendQuantity() != null) {
        req.quantity = Number(this.adminAmendQuantity());
      }
      if (this.adminAmendPrice() != null) {
        req.price = Number(this.adminAmendPrice());
      }
      const date = this.adminAmendDate().trim();
      if (date) {
        req.transactionDate = date;
      }
      if (
        req.quantity === undefined &&
        req.price === undefined &&
        req.transactionDate === undefined
      ) {
        this.adminAmendError.set(
          'Provide at least one updated field (quantity, price, or transaction date) for AMEND.',
        );
        return;
      }
    }

    const confirmed = await this.confirmDialog.confirm({
      title:
        this.adminAmendKind === 'VOID'
          ? 'Void user trade?'
          : 'Amend user trade?',
      message: `This will ${this.adminAmendKind === 'VOID' ? 'permanently void' : 'amend'} transaction ${txId} for ${email} and trigger recalculation.`,
      tone: 'danger',
      confirmLabel:
        this.adminAmendKind === 'VOID' ? 'Void Trade' : 'Amend Trade',
    });
    if (!confirmed) return;

    this.adminAmendSubmitting.set(true);
    this.adminAmendError.set(null);
    this.adminAmendReceipt.set(null);

    this.holdingRebuildService
      .amendUserTrade(email, txId, req)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.adminAmendReceipt.set(res);
          this.adminAmendSubmitting.set(false);
          this.adminAmendReason.set('');
          this.adminAmendQuantity.set(null);
          this.adminAmendPrice.set(null);
          this.adminAmendDate.set('');
        },
        error: (err: unknown) => {
          this.adminAmendError.set(
            extractErrorMessage(err, 'Could not submit admin trade amendment.'),
          );
          this.adminAmendSubmitting.set(false);
        },
      });
  }
}

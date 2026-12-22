import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import {
  AccountErasureReceipt,
  AdminGrievanceReceipt,
  BreachReport,
  BreachScope,
  ReappliedErasures,
} from '../../models/admin-privacy.model';
import { AdminPrivacyService } from '../../services/admin-privacy.service';
import {
  UtcConversionResult,
  formatUtcDisplay,
  localDateTimeInputToBackendUtc,
} from '../../utils/admin-datetime.util';

export type PrivacySubTab = 'grievances' | 'erasure' | 'breaches';

@Component({
  selector: 'app-admin-privacy-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    TabsComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './admin-privacy-panel.component.html',
})
export class AdminPrivacyPanelComponent implements OnInit {
  private readonly privacyService = inject(AdminPrivacyService);
  readonly breachScopeOptions: SelectOption<BreachScope>[] = [
    { label: 'LISTED (Specific Emails)', value: 'LISTED' },
    { label: 'EVERY_REGISTERED_USER', value: 'EVERY_REGISTERED_USER' },
  ];
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly subTabs: TabItem[] = [
    { label: 'Grievance Queue', value: 'grievances', icon: 'Mail' },
    { label: 'Account Erasure', value: 'erasure', icon: 'Lock' },
    { label: 'Breach Notices', value: 'breaches', icon: 'Shield' },
  ];

  readonly formatUtc = formatUtcDisplay;

  activeSubTab = signal<PrivacySubTab>('grievances');

  // --- Sub-View 1: Grievance Queue ---
  grievances = signal<AdminGrievanceReceipt[]>([]);
  grievancesLoading = signal(false);
  grievancesError = signal<string | null>(null);
  grievanceSuccess = signal<string | null>(null);
  answerDrafts: Record<string, string> = {};
  answeringId = signal<string | null>(null);

  // --- Sub-View 2: Account Erasure ---
  erasureLookupEmail = '';
  erasureLookupLoading = signal(false);
  erasureLookupError = signal<string | null>(null);
  erasureReceipt = signal<AccountErasureReceipt | null>(null);

  snapshotTakenAtLocal = '';
  reapplyLoading = signal(false);
  reapplyError = signal<string | null>(null);
  reapplyResult = signal<ReappliedErasures | null>(null);

  // --- Sub-View 3: Breach Notices ---
  breachForm = {
    description: '',
    consequences: '',
    mitigation: '',
    safetyMeasures: '',
    becameAwareAtLocal: '',
    scope: 'LISTED' as BreachScope,
    emailsText: '',
  };
  breachPostLoading = signal(false);
  breachPostError = signal<string | null>(null);
  breachActionStatus = signal<string | null>(null);

  readonly lookupNoticeId = signal('');
  reportLoading = signal(false);
  reportError = signal<string | null>(null);
  breachReport = signal<BreachReport | null>(null);

  milestoneLoading = signal(false);
  milestoneError = signal<string | null>(null);
  readonly extensionDueAtLocal = signal('');
  readonly extensionReference = signal('');
  readonly emailedAddressesText = signal('');

  ngOnInit(): void {
    this.loadGrievances();
  }

  onSubTabChange(tab: string): void {
    if (tab === 'grievances' || tab === 'erasure' || tab === 'breaches') {
      this.activeSubTab.set(tab);
    }
  }

  previewUtc(localValue: string): UtcConversionResult | null {
    if (!localValue.trim()) {
      return null;
    }
    return localDateTimeInputToBackendUtc(localValue);
  }

  // ==================== 1. Grievance Queue ====================

  loadGrievances(): void {
    this.grievancesLoading.set(true);
    this.grievancesError.set(null);

    this.privacyService
      .getUnansweredGrievances()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.grievances.set(Array.isArray(rows) ? rows : []);
          this.grievancesLoading.set(false);
        },
        error: (err: unknown) => {
          this.grievancesError.set(
            extractErrorMessage(err, 'Failed to load unanswered grievances.'),
          );
          this.grievancesLoading.set(false);
        },
      });
  }

  submitGrievanceAnswer(grievanceId: string): void {
    const answerText = (this.answerDrafts[grievanceId] ?? '').trim();
    if (!answerText) {
      this.grievancesError.set('Enter a non-blank answer before submitting.');
      return;
    }

    this.answeringId.set(grievanceId);
    this.grievancesError.set(null);
    this.grievanceSuccess.set(null);

    this.privacyService
      .answerGrievance(grievanceId, { text: answerText })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.grievances.update((list) =>
            list.filter((g) => g.id !== grievanceId),
          );
          delete this.answerDrafts[grievanceId];
          this.grievanceSuccess.set(
            `Grievance ${grievanceId} answered and removed from the queue.`,
          );
          this.answeringId.set(null);
        },
        error: (err: unknown) => {
          this.grievancesError.set(
            extractErrorMessage(
              err,
              `Failed to answer grievance ${grievanceId}.`,
            ),
          );
          this.answeringId.set(null);
        },
      });
  }

  // ==================== 2. Account Erasure ====================

  lookupErasureReceipt(): void {
    const email = this.erasureLookupEmail.trim();
    if (!email || !email.includes('@')) {
      this.erasureLookupError.set('Enter a valid user email address.');
      return;
    }

    this.erasureLookupLoading.set(true);
    this.erasureLookupError.set(null);

    this.privacyService
      .getErasureReceipt(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (receipt) => {
          this.erasureReceipt.set(receipt);
          this.erasureLookupLoading.set(false);
        },
        error: (err: unknown) => {
          this.erasureReceipt.set(null);
          this.erasureLookupError.set(
            extractErrorMessage(err, 'Could not load erasure receipt.'),
          );
          this.erasureLookupLoading.set(false);
        },
      });
  }

  async reapplyErasures(): Promise<void> {
    const converted = localDateTimeInputToBackendUtc(this.snapshotTakenAtLocal);
    if (!converted.ok) {
      this.reapplyError.set(converted.error);
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Confirm Post-Snapshot Erasure Reapplication',
      message: `Re-apply all account erasures, holds, and tax profile erasures recorded at or after UTC ${converted.utc}. This mutates restored user records.`,
      tone: 'danger',
      confirmLabel: 'Reapply Erasures',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) {
      return;
    }

    this.reapplyLoading.set(true);
    this.reapplyError.set(null);

    this.privacyService
      .reapplyErasures({ snapshotTakenAt: converted.utc })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.reapplyResult.set(res);
          this.reapplyLoading.set(false);
        },
        error: (err: unknown) => {
          this.reapplyError.set(
            extractErrorMessage(err, 'Failed to reapply erasures.'),
          );
          this.reapplyLoading.set(false);
        },
      });
  }

  // ==================== 3. Breach Notices ====================

  async postBreachNotice(): Promise<void> {
    const desc = this.breachForm.description.trim();
    const cons = this.breachForm.consequences.trim();
    const mit = this.breachForm.mitigation.trim();
    const safe = this.breachForm.safetyMeasures.trim();

    if (!desc || !cons || !mit || !safe) {
      this.breachPostError.set(
        'All four DPDP breach notice fields (description, consequences, mitigation, safety measures) are required.',
      );
      return;
    }

    const awareConverted = localDateTimeInputToBackendUtc(
      this.breachForm.becameAwareAtLocal,
    );
    if (!awareConverted.ok) {
      this.breachPostError.set(awareConverted.error);
      return;
    }

    const emails =
      this.breachForm.scope === 'LISTED'
        ? this.parseEmails(this.breachForm.emailsText)
        : [];
    if (this.breachForm.scope === 'LISTED' && emails.length === 0) {
      this.breachPostError.set(
        'Provide at least one affected user email when scope is LISTED.',
      );
      return;
    }

    const scopeSummary =
      this.breachForm.scope === 'EVERY_REGISTERED_USER'
        ? 'EVERY REGISTERED USER'
        : `${emails.length} listed user(s)`;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Confirm DPDP Breach Notice Posting',
      message: `Post a statutory breach notice to ${scopeSummary} with becameAwareAt UTC ${awareConverted.utc}. This starts the DPDP Board intimation clock and notifies affected users.`,
      tone: 'danger',
      confirmLabel: 'Post Breach Notice',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) {
      return;
    }

    this.breachPostLoading.set(true);
    this.breachPostError.set(null);
    this.breachActionStatus.set(null);

    this.privacyService
      .postBreachNotice({
        text: {
          description: desc,
          consequences: cons,
          mitigation: mit,
          safetyMeasures: safe,
        },
        becameAwareAt: awareConverted.utc,
        scope: this.breachForm.scope,
        emails,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.breachPostLoading.set(false);
          this.lookupNoticeId.set(created.id);
          this.breachActionStatus.set(
            `Breach notice ${created.id} posted (UTC ${created.postedAt}). Loading full intimation report…`,
          );
          this.loadBreachReport(created.id);
        },
        error: (err: unknown) => {
          this.breachPostError.set(
            extractErrorMessage(err, 'Failed to post breach notice.'),
          );
          this.breachPostLoading.set(false);
        },
      });
  }

  loadBreachReport(noticeId = this.lookupNoticeId()): void {
    const id = noticeId.trim();
    if (!id) {
      this.reportError.set('Enter a breach notice ID to load its report.');
      return;
    }

    this.lookupNoticeId.set(id);
    this.reportLoading.set(true);
    this.reportError.set(null);

    this.privacyService
      .getBreachReport(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.breachReport.set(report);
          this.reportLoading.set(false);
        },
        error: (err: unknown) => {
          this.breachReport.set(null);
          this.reportError.set(
            extractErrorMessage(err, `Could not load breach report for ${id}.`),
          );
          this.reportLoading.set(false);
        },
      });
  }

  async markBoardIntimated(): Promise<void> {
    const noticeId = this.breachReport()?.breach.id;
    if (!noticeId) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Record Board First Intimation',
      message: `Mark Data Protection Board first-intimated for breach notice ${noticeId}?`,
      tone: 'danger',
      confirmLabel: 'Mark Intimated',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.milestoneLoading.set(true);
    this.milestoneError.set(null);

    this.privacyService
      .markBoardFirstIntimated(noticeId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.milestoneLoading.set(false);
          this.breachActionStatus.set(
            `Recorded Board first intimation for ${noticeId}.`,
          );
          this.loadBreachReport(noticeId);
        },
        error: (err: unknown) => {
          this.milestoneError.set(
            extractErrorMessage(
              err,
              'Failed to record Board first intimation.',
            ),
          );
          this.milestoneLoading.set(false);
        },
      });
  }

  async markBoardReportSent(): Promise<void> {
    const noticeId = this.breachReport()?.breach.id;
    if (!noticeId) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Record Detailed Board Report Sent',
      message: `Mark detailed DPDP Board report as sent for breach notice ${noticeId}?`,
      tone: 'danger',
      confirmLabel: 'Mark Report Sent',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.milestoneLoading.set(true);
    this.milestoneError.set(null);

    this.privacyService
      .markBoardReportSent(noticeId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.milestoneLoading.set(false);
          this.breachActionStatus.set(
            `Recorded detailed Board report sent for ${noticeId}.`,
          );
          this.loadBreachReport(noticeId);
        },
        error: (err: unknown) => {
          this.milestoneError.set(
            extractErrorMessage(err, 'Failed to record Board report sent.'),
          );
          this.milestoneLoading.set(false);
        },
      });
  }

  async recordBoardExtension(): Promise<void> {
    const noticeId = this.breachReport()?.breach.id;
    if (!noticeId) return;

    const dueConverted = localDateTimeInputToBackendUtc(
      this.extensionDueAtLocal(),
    );
    if (!dueConverted.ok) {
      this.milestoneError.set(dueConverted.error);
      return;
    }
    const ref = this.extensionReference().trim();
    if (!ref) {
      this.milestoneError.set('Enter the Board extension reference.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Record Board Deadline Extension',
      message: `Extend detailed report deadline for breach ${noticeId} to UTC ${dueConverted.utc} (Reference: ${ref})?`,
      tone: 'danger',
      confirmLabel: 'Record Extension',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.milestoneLoading.set(true);
    this.milestoneError.set(null);

    this.privacyService
      .recordBoardExtension(noticeId, {
        reportDueAt: dueConverted.utc,
        reference: ref,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.milestoneLoading.set(false);
          this.extensionReference.set('');
          this.extensionDueAtLocal.set('');
          this.breachActionStatus.set(
            `Recorded Board extension (${ref}) to UTC ${dueConverted.utc}.`,
          );
          this.loadBreachReport(noticeId);
        },
        error: (err: unknown) => {
          this.milestoneError.set(
            extractErrorMessage(err, 'Failed to record Board extension.'),
          );
          this.milestoneLoading.set(false);
        },
      });
  }

  async recordBreachEmailed(): Promise<void> {
    const noticeId = this.breachReport()?.breach.id;
    if (!noticeId) return;

    const emails = this.parseEmails(this.emailedAddressesText());
    if (emails.length === 0) {
      this.milestoneError.set(
        'Enter at least one affected user email address to record as emailed.',
      );
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Record Affected Users Emailed',
      message: `Record ${emails.length} user(s) as emailed for breach notice ${noticeId}?`,
      tone: 'danger',
      confirmLabel: 'Record Emailed',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.milestoneLoading.set(true);
    this.milestoneError.set(null);

    this.privacyService
      .recordBreachEmailed(noticeId, { emails })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updatedReport) => {
          this.breachReport.set(updatedReport);
          this.emailedAddressesText.set('');
          this.milestoneLoading.set(false);
          this.breachActionStatus.set(
            `Recorded ${emails.length} emailed intimation(s) for ${noticeId}.`,
          );
        },
        error: (err: unknown) => {
          this.milestoneError.set(
            extractErrorMessage(err, 'Failed to record emailed users.'),
          );
          this.milestoneLoading.set(false);
        },
      });
  }

  private parseEmails(raw: string): string[] {
    return raw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
}

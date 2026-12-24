import {
  Component,
  DestroyRef,
  Input,
  OnChanges,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  formatRupees,
  moneyOrNull,
  TaxMoney,
} from '../../models/tax-filing.model';
import {
  humanizeCode,
  regimeLabel,
  TaxYearCodes,
  taxYearCodes,
} from '../../models/tax-year-codes.model';
import {
  regimeStandingLabel,
  regimeStandingTone,
} from '../../models/regime-standing.model';
import { NotIncludedListComponent } from '../not-included-list/not-included-list.component';
import {
  ChecklistDocumentState,
  ComputationListing,
  DraftCompleteness,
  DraftComputationView,
  DraftDocumentChecklist,
  DraftRegimeComparison,
  ItrFormChoice,
  ItrFormStanding,
  RegimeStanding,
} from '../../models/itr-workspace.model';
import {
  ITR_DEMO_MUTATION_ERROR,
  ItrWorkspaceService,
} from '../../services/itr-workspace.service';

export type ComputationSubView =
  | 'compute'
  | 'regimes'
  | 'itr-form'
  | 'completeness'
  | 'checklist'
  | 'history';

@Component({
  selector: 'app-itr-computation-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    SelectComponent,
    NotIncludedListComponent,
  ],
  templateUrl: './itr-computation-panel.component.html',
})
export class ItrComputationPanelComponent implements OnChanges {
  private readonly yearCodes = signal<TaxYearCodes>(taxYearCodes(2025));

  /** Regimes the last comparison said cannot be chosen for this draft. */
  private readonly barredRegimes = computed(
    () =>
      new Set(
        (this.regimeComparison()?.standings ?? [])
          .filter((s) => s.standing === 'BARRED')
          .map((s) => s.regime),
      ),
  );

  readonly itrFormRegimeOptions = computed(() =>
    this.yearCodes().regimes.filter((r) => !this.barredRegimes().has(r.value)),
  );
  readonly computeRegimeOptions = computed<SelectOption<string>[]>(() => [
    { label: 'Draft Default', value: '' },
    ...this.itrFormRegimeOptions(),
  ]);
  readonly itrReturnKindOptions = computed(() => this.yearCodes().returnKinds);
  readonly returnKindNote = computed(() => this.yearCodes().returnKindNote);

  private readonly workspaceService = inject(ItrWorkspaceService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() profileId = '';
  @Input() taxYear = 2025;
  @Input() draftId: string | null = null;
  @Input() draftLabel = '';
  @Input() draftRevision = 0;

  readonly isDemo = this.authService.isDemo;
  readonly activeView = signal<ComputationSubView>('compute');

  // Compute state
  readonly computeRegime = signal<string>('');
  readonly computing = signal<boolean>(false);
  readonly computation = signal<DraftComputationView | null>(null);
  readonly computeError = signal<string | null>(null);

  // Regime comparison state
  readonly comparingRegimes = signal<boolean>(false);
  readonly regimeComparison = signal<DraftRegimeComparison | null>(null);
  readonly regimeError = signal<string | null>(null);

  // ITR form state
  readonly itrFormRegime = signal<string>('NEW_TAX_REGIME');
  readonly itrReturnKind = signal<string>('S139_1');
  readonly determiningForm = signal<boolean>(false);
  readonly itrFormChoice = signal<ItrFormChoice | null>(null);
  readonly itrFormError = signal<string | null>(null);

  // Completeness state
  readonly loadingCompleteness = signal<boolean>(false);
  readonly completeness = signal<DraftCompleteness | null>(null);
  readonly completenessError = signal<string | null>(null);

  // Document checklist state
  readonly loadingChecklist = signal<boolean>(false);
  readonly checklist = signal<DraftDocumentChecklist | null>(null);
  readonly checklistError = signal<string | null>(null);

  // Computation history & PDF state
  readonly loadingHistory = signal<boolean>(false);
  readonly history = signal<ComputationListing[]>([]);
  readonly historyPage = signal<number>(0);
  readonly historyTotalPages = signal<number>(1);
  readonly historyError = signal<string | null>(null);
  readonly downloadingReceipt = signal<string | null>(null);
  readonly viewedReceiptId = signal<string | null>(null);

  readonly subViews: { id: ComputationSubView; label: string }[] = [
    { id: 'compute', label: 'Compute Tax' },
    { id: 'regimes', label: 'Compare Regimes' },
    { id: 'itr-form', label: 'ITR Form' },
    { id: 'completeness', label: 'Completeness' },
    { id: 'checklist', label: 'Document Checklist' },
    { id: 'history', label: 'Computation History & PDF' },
  ];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['taxYear']) {
      const codes = taxYearCodes(this.taxYear);
      this.yearCodes.set(codes);
      this.computeRegime.set('');
      this.itrFormRegime.set(codes.regimes[0]?.value ?? '');
      this.itrReturnKind.set(codes.returnKinds[0]?.value ?? '');
      this.itrFormChoice.set(null);
    }
    if (changes['profileId']) {
      this.history.set([]);
      this.historyPage.set(0);
      this.viewedReceiptId.set(null);
      if (this.profileId) {
        this.loadHistory(0);
      }
    }
    if (changes['draftId']) {
      this.computation.set(null);
      this.regimeComparison.set(null);
      this.itrFormChoice.set(null);
      this.completeness.set(null);
      this.checklist.set(null);
      this.computeError.set(null);
      this.regimeError.set(null);
      this.itrFormError.set(null);
      this.completenessError.set(null);
      this.checklistError.set(null);
    }
  }

  selectSubView(view: ComputationSubView): void {
    this.activeView.set(view);
    if (view === 'completeness' && this.draftId && !this.completeness()) {
      this.loadCompleteness();
    } else if (view === 'checklist' && this.draftId && !this.checklist()) {
      this.loadChecklist();
    } else if (view === 'history' && this.profileId) {
      this.loadHistory(this.historyPage());
    }
  }

  openHistoryView(): void {
    this.activeView.set('history');
    if (this.profileId) {
      this.loadHistory(0);
    }
  }

  runCompute(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (!this.draftId) {
      return;
    }
    this.computing.set(true);
    this.computeError.set(null);
    const regime = this.computeRegime().trim() || null;

    this.workspaceService
      .computeDraft(this.draftId, regime ? { regime } : {})
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.computing.set(false);
          this.computation.set(res);
          this.viewedReceiptId.set(null);
          if (this.profileId) {
            this.loadHistory(0);
          }
          this.notifications.addNotification(
            'Computation complete',
            `Tax computed for rev-${res.revision}.`,
            'success',
          );
        },
        error: (err) => {
          this.computing.set(false);
          this.computeError.set(
            extractErrorMessage(err, 'Could not compute tax for this draft.'),
          );
        },
      });
  }

  runCompareRegimes(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (!this.draftId) {
      return;
    }
    this.comparingRegimes.set(true);
    this.regimeError.set(null);

    this.workspaceService
      .compareRegimes(this.draftId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.comparingRegimes.set(false);
          this.regimeComparison.set(res);
          this.dropBarredChoices();
        },
        error: (err) => {
          this.comparingRegimes.set(false);
          this.regimeError.set(
            extractErrorMessage(err, 'Could not compare tax regimes.'),
          );
        },
      });
  }

  runDetermineItrForm(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (!this.draftId) {
      return;
    }
    const regime = this.itrFormRegime();
    const returnKind = this.itrReturnKind();
    if (!regime || !returnKind) {
      this.itrFormError.set(
        this.returnKindNote() ?? 'Choose a regime and a return kind.',
      );
      return;
    }
    this.determiningForm.set(true);
    this.itrFormError.set(null);

    this.workspaceService
      .determineItrForm(this.draftId, { regime, returnKind })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.determiningForm.set(false);
          this.itrFormChoice.set(res);
        },
        error: (err) => {
          this.determiningForm.set(false);
          this.itrFormError.set(
            extractErrorMessage(err, 'Could not determine eligible ITR form.'),
          );
        },
      });
  }

  /** A regime picked before the comparison may turn out to be barred. */
  private dropBarredChoices(): void {
    const barred = this.barredRegimes();
    if (barred.has(this.computeRegime())) {
      this.computeRegime.set('');
    }
    if (barred.has(this.itrFormRegime())) {
      this.itrFormRegime.set(this.itrFormRegimeOptions()[0]?.value ?? '');
    }
  }

  loadCompleteness(): void {
    if (!this.draftId) {
      return;
    }
    this.loadingCompleteness.set(true);
    this.completenessError.set(null);

    this.workspaceService
      .getCompleteness(this.draftId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingCompleteness.set(false);
          this.completeness.set(res);
        },
        error: (err) => {
          this.loadingCompleteness.set(false);
          this.completenessError.set(
            extractErrorMessage(err, 'Could not load draft completeness.'),
          );
        },
      });
  }

  loadChecklist(): void {
    if (!this.draftId) {
      return;
    }
    this.loadingChecklist.set(true);
    this.checklistError.set(null);

    this.workspaceService
      .getDocumentChecklist(this.draftId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingChecklist.set(false);
          this.checklist.set(res);
        },
        error: (err) => {
          this.loadingChecklist.set(false);
          this.checklistError.set(
            extractErrorMessage(err, 'Could not load document checklist.'),
          );
        },
      });
  }

  loadHistory(page: number): void {
    if (!this.profileId) {
      return;
    }
    this.loadingHistory.set(true);
    this.historyError.set(null);

    this.workspaceService
      .listComputations(this.profileId, page, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingHistory.set(false);
          this.history.set(res.content ?? []);
          this.historyPage.set(res.page?.number ?? res.number ?? page);
          this.historyTotalPages.set(
            Math.max(1, res.page?.totalPages ?? res.totalPages ?? 1),
          );
        },
        error: (err) => {
          this.loadingHistory.set(false);
          this.history.set([]);
          this.historyError.set(
            extractErrorMessage(err, 'Could not load computation history.'),
          );
        },
      });
  }

  viewReceipt(receipt: string): void {
    this.computing.set(true);
    this.computeError.set(null);
    this.activeView.set('compute');

    this.workspaceService
      .getComputationByReceipt(receipt)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.computing.set(false);
          this.computation.set(view);
          this.viewedReceiptId.set(receipt);
        },
        error: (err) => {
          this.computing.set(false);
          this.computeError.set(
            extractErrorMessage(err, `Could not load receipt ${receipt}.`),
          );
        },
      });
  }

  downloadPdf(receipt: string): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    this.downloadingReceipt.set(receipt);

    this.workspaceService
      .downloadComputationReportPdf(receipt)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.downloadingReceipt.set(null);
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `${receipt}.pdf`;
          anchor.click();
          URL.revokeObjectURL(url);
          this.notifications.addNotification(
            'PDF downloaded',
            `Saved computation report ${receipt}.pdf.`,
            'success',
          );
        },
        error: (err) => {
          this.downloadingReceipt.set(null);
          this.notifications.addNotification(
            'Download failed',
            extractErrorMessage(err, `Could not download ${receipt}.pdf.`),
            'error',
          );
        },
      });
  }

  readonly rupees = formatRupees;
  readonly regimeLabel = regimeLabel;
  readonly humanizeCode = humanizeCode;
  readonly standingLabel = regimeStandingLabel;
  readonly standingTone = regimeStandingTone;

  /** The headline: what is still payable, or coming back, after credits. */
  finalAmountLabel(amount: TaxMoney | null | undefined): string {
    const value = moneyOrNull(amount);
    return value !== null && value < 0 ? 'Refund due' : 'Tax payable';
  }

  /** The amount without its sign, since the label already says payable or refund. */
  finalAmountText(amount: TaxMoney | null | undefined): string {
    const value = moneyOrNull(amount);
    return formatRupees(value === null ? null : Math.abs(value));
  }

  standingOf(regime: string): RegimeStanding | null {
    return (
      this.regimeComparison()?.standings?.find((s) => s.regime === regime) ??
      null
    );
  }

  getStandingTone(
    standing: ItrFormStanding,
  ): 'success' | 'danger' | 'warning' | 'neutral' {
    switch (standing) {
      case 'ELIGIBLE':
        return 'success';
      case 'INELIGIBLE':
        return 'danger';
      case 'UNDETERMINED':
        return 'warning';
      case 'EXCLUDED':
        return 'neutral';
    }
  }

  getChecklistTone(
    state: ChecklistDocumentState,
  ): 'success' | 'danger' | 'warning' | 'neutral' {
    switch (state) {
      case 'HELD':
        return 'success';
      case 'NOT_HELD':
        return 'danger';
      case 'NOT_RECORDED':
        return 'warning';
      case 'NOT_ASKED':
        return 'neutral';
    }
  }
}

import {
  computed,
  Component,
  DestroyRef,
  Input,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { taxYearCodes } from '../../models/tax-year-codes.model';
import { Subject, takeUntil } from 'rxjs';
import { FilingInputs, REGIMES, returnKind } from '../../models/filing-inputs';
import { CommonModule, DecimalPipe } from '@angular/common';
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
import { SelectComponent } from '@shared/ui/select/select.component';
import { moneyToNumber, TaxMoney } from '../../models/tax-filing.model';
import {
  ChecklistDocumentState,
  ComputationListing,
  DraftCompleteness,
  DraftComputationView,
  DraftDocumentChecklist,
  DraftRegimeComparison,
  ItrFormChoice,
  ItrFormStanding,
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
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './itr-computation-panel.component.html',
})
export class ItrComputationPanelComponent implements OnChanges {
  @Input() taxYear = 2025;
  @Input() filing?: FilingInputs;
  @Input() election?: string | null;
  private readonly draftChanged = new Subject<void>();
  get itrReturnKindOptions() {
    return taxYearCodes(this.taxYear).returnKinds;
  }
  get returnKindNote() {
    return taxYearCodes(this.taxYear).returnKindNote;
  }
  get formSupported() {
    return this.itrReturnKindOptions.some(
      (option) => option.value === this.itrReturnKind(),
    );
  }
  readonly regimeOptions = computed(() =>
    REGIMES.filter(
      (option) =>
        !this.regimeComparison()?.standings?.some(
          (s) => s.regime === option.value && s.standing === 'BARRED',
        ),
    ),
  );
  private readonly workspaceService = inject(ItrWorkspaceService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() guidedView: ComputationSubView | null = 'compute';

  @Input() profileId = '';
  @Input() draftId: string | null = null;
  @Input() draftLabel = '';
  @Input() draftRevision = 0;

  readonly isDemo = this.authService.isDemo;
  readonly activeView = signal<ComputationSubView>('compute');

  // Compute state
  readonly computeRegime = signal<string>('NEW_TAX_REGIME');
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

  readonly reviewViews = this.subViews.filter(
    (v) => v.id === 'completeness' || v.id === 'checklist',
  );
  readonly viewTitle = computed(
    () => this.subViews.find((v) => v.id === this.activeView())?.label,
  );
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['profileId']) {
      this.history.set([]);
      this.historyPage.set(0);
      this.viewedReceiptId.set(null);
    }
    if (
      changes['draftId'] ||
      changes['draftRevision'] ||
      changes['taxYear'] ||
      changes['filing'] ||
      changes['election'] ||
      changes['profileId']
    ) {
      this.draftChanged.next();
      this.computing.set(false);
      this.comparingRegimes.set(false);
      this.determiningForm.set(false);
      this.loadingCompleteness.set(false);
      this.loadingChecklist.set(false);
      this.viewedReceiptId.set(null);
      this.itrReturnKind.set(returnKind(this.taxYear, this.filing));
      const regime =
        this.filing?.revisedReturn?.firstReturnRegime.value ||
        this.election ||
        REGIMES[0].value;
      this.computeRegime.set(regime);
      this.itrFormRegime.set(regime);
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
    if (
      this.guidedView &&
      (changes['guidedView'] ||
        changes['profileId'] ||
        changes['draftRevision'] ||
        changes['draftId'])
    )
      this.selectSubView(this.guidedView);
  }
  chooseRegime(regime: string) {
    if (this.computeRegime() !== regime) {
      this.computeRegime.set(regime);
      this.computation.set(null);
      this.viewedReceiptId.set(null);
    }
    this.itrFormRegime.set(regime);
    this.itrFormChoice.set(null);
  }

  selectSubView(view: ComputationSubView): void {
    if (this.viewedReceiptId()) {
      this.computation.set(null);
      this.computeError.set(null);
      this.viewedReceiptId.set(null);
    }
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
    this.historyPage.set(0);
    this.selectSubView('history');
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
    this.computation.set(null);
    const regime = this.computeRegime();

    this.workspaceService
      .computeDraft(this.draftId, { regime })
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.computing.set(false);
          this.computation.set(res);
          this.itrFormRegime.set(regime);
          this.itrFormChoice.set(null);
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
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.comparingRegimes.set(false);
          this.regimeComparison.set(res);
          if (
            !this.regimeOptions().some((o) => o.value === this.computeRegime())
          ) {
            this.computeRegime.set(res.chosen);
            this.computation.set(null);
          }
          if (
            !this.regimeOptions().some((o) => o.value === this.itrFormRegime())
          ) {
            this.itrFormRegime.set(res.chosen);
            this.itrFormChoice.set(null);
          }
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
    if (!this.formSupported) return;
    this.itrFormChoice.set(null);
    this.determiningForm.set(true);
    this.itrFormError.set(null);

    this.workspaceService
      .determineItrForm(this.draftId, {
        regime: this.itrFormRegime().trim() || null,
        returnKind: this.itrReturnKind().trim() || null,
      })
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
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

  loadCompleteness(): void {
    if (!this.draftId) {
      return;
    }
    this.loadingCompleteness.set(true);
    this.completenessError.set(null);

    this.workspaceService
      .getCompleteness(this.draftId)
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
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
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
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
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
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
    this.computation.set(null);
    this.activeView.set('compute');
    this.viewedReceiptId.set(receipt);

    this.workspaceService
      .getComputationByReceipt(receipt)
      .pipe(takeUntil(this.draftChanged), takeUntilDestroyed(this.destroyRef))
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

  toNumber(value: TaxMoney | number | string | null | undefined): number {
    return moneyToNumber(value);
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

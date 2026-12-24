import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { formatRupees, moneyOrNull } from '../../models/tax-filing.model';
import { humanizeCode, regimeLabel } from '../../models/tax-year-codes.model';
import {
  regimeStandingLabel,
  regimeStandingTone,
} from '../../models/regime-standing.model';
import { NotIncludedListComponent } from '../not-included-list/not-included-list.component';
import { DraftView } from '../../models/itr-workspace.model';
import {
  DeclarationQuestion,
  DepartmentFigures,
  DraftCalendar,
  DraftClaimIntegrity,
  DraftClaims,
  DraftElectionComparison,
  DraftFirstFigure,
  DraftForecast,
  DraftOnboarding,
  DraftOptimisation,
  DraftReconciliation,
  EmployerEstimate,
  isValidRupeeAmountString,
  TdsProjection,
} from '../../models/itr-workspace-m3.model';
import { ItrDiagnosticsService } from '../../services/itr-diagnostics.service';
import { ITR_DEMO_MUTATION_ERROR } from '../../services/itr-workspace.service';

export type DiagnosticToolTab =
  | 'planning'
  | 'forecast-tds'
  | 'reconciliation'
  | 'compliance-claims';

const ELECTION_LABELS: Record<string, string> = {
  REGIME: 'Tax regime',
  HOUSES: 'Which houses you live in',
  SET_OFF_ORDER: 'Order of setting off losses',
};

@Component({
  selector: 'app-itr-diagnostics-panel',
  standalone: true,
  imports: [
    CommonModule,
    JsonPipe,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    CardComponent,
    EmptyStateComponent,
    NotIncludedListComponent,
  ],
  templateUrl: './itr-diagnostics-panel.component.html',
})
export class ItrDiagnosticsPanelComponent implements OnChanges {
  private readonly diagnostics = inject(ItrDiagnosticsService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() profileId = '';
  @Input() taxYear = 2025;
  @Input() draft: DraftView | null = null;
  @Output() firstFigureCreated = new EventEmitter<void>();

  readonly isDemo = this.authService.isDemo;
  readonly activeTool = signal<DiagnosticToolTab>('planning');

  readonly toolTabs: { id: DiagnosticToolTab; label: string; icon: string }[] =
    [
      { id: 'planning', label: 'Planning & Optimiser', icon: 'Sliders' },
      { id: 'forecast-tds', label: 'Forecast & TDS', icon: 'TrendingUp' },
      {
        id: 'reconciliation',
        label: 'Reconciliation & Dept Figures',
        icon: 'Table',
      },
      {
        id: 'compliance-claims',
        label: 'Calendar, Onboarding & Claims',
        icon: 'Calendar',
      },
    ];

  // Tool 1: Declarations, First Figure, Compare Elections, Optimise
  readonly declarations = signal<DeclarationQuestion[]>([]);
  readonly loadingDeclarations = signal<boolean>(false);
  readonly declarationsError = signal<string | null>(null);

  firstFigureLabel = 'Quick Estimate';
  firstFigureGrossPay = 1500000;
  firstFigureDueDate = '';
  readonly runningFirstFigure = signal<boolean>(false);
  readonly firstFigure = signal<DraftFirstFigure | null>(null);
  readonly firstFigureError = signal<string | null>(null);

  readonly comparingElections = signal<boolean>(false);
  readonly electionComparison = signal<DraftElectionComparison | null>(null);
  readonly electionError = signal<string | null>(null);

  optimiseMovable = 'HRA, LTA';
  optimiseResidual = 'SPECIAL_ALLOWANCE';
  optimiseCashFloor = '0';
  optimiseMovableFunds = '';
  readonly optimising = signal<boolean>(false);
  readonly optimisation = signal<DraftOptimisation | null>(null);
  readonly optimiseError = signal<string | null>(null);

  // Tool 2: Forecast, Employer Estimate, TDS Projection
  employmentId = '';
  employerAsOf = '';
  readonly loadingForecast = signal<boolean>(false);
  readonly forecast = signal<DraftForecast | null>(null);
  readonly forecastError = signal<string | null>(null);

  readonly loadingEmployerEstimate = signal<boolean>(false);
  readonly employerEstimate = signal<EmployerEstimate | null>(null);
  readonly employerEstimateError = signal<string | null>(null);

  readonly loadingTdsProjection = signal<boolean>(false);
  readonly tdsProjection = signal<TdsProjection | null>(null);
  readonly tdsProjectionError = signal<string | null>(null);

  // Tool 3: Reconciliation & Department Figures
  readonly loadingReconciliation = signal<boolean>(false);
  readonly reconciliation = signal<DraftReconciliation | null>(null);
  readonly reconciliationError = signal<string | null>(null);

  readonly loadingDeptFigures = signal<boolean>(false);
  readonly departmentFigures = signal<DepartmentFigures | null>(null);
  readonly deptFiguresError = signal<string | null>(null);

  // Tool 4: Calendar, Onboarding, Claims, Claim Integrity
  readonly loadingCalendar = signal<boolean>(false);
  readonly calendar = signal<DraftCalendar | null>(null);
  readonly calendarError = signal<string | null>(null);

  readonly loadingOnboarding = signal<boolean>(false);
  readonly onboarding = signal<DraftOnboarding | null>(null);
  readonly onboardingError = signal<string | null>(null);

  readonly loadingClaims = signal<boolean>(false);
  readonly claims = signal<DraftClaims | null>(null);
  readonly claimsError = signal<string | null>(null);

  readonly loadingClaimIntegrity = signal<boolean>(false);
  readonly claimIntegrity = signal<DraftClaimIntegrity | null>(null);
  readonly claimIntegrityError = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['taxYear']) {
      this.loadDeclarations();
    }
    if (changes['draft']) {
      this.resetDraftScopedResults();
      if (this.draft) {
        this.loadActiveToolDefaults();
      }
    }
  }

  selectTool(tab: DiagnosticToolTab): void {
    this.activeTool.set(tab);
    this.loadActiveToolDefaults();
  }

  private loadActiveToolDefaults(): void {
    const tab = this.activeTool();
    if (tab === 'planning') {
      if (this.declarations().length === 0) {
        this.loadDeclarations();
      }
    } else if (tab === 'forecast-tds' && this.draft) {
      if (!this.forecast()) this.loadForecast();
    } else if (tab === 'reconciliation' && this.draft) {
      if (!this.reconciliation()) this.loadReconciliation();
      if (!this.departmentFigures()) this.loadDepartmentFigures();
    } else if (tab === 'compliance-claims' && this.draft) {
      if (!this.calendar()) this.loadCalendar();
      if (!this.onboarding()) this.loadOnboarding();
      if (!this.claims()) this.loadClaims();
      if (!this.claimIntegrity()) this.loadClaimIntegrity();
    }
  }

  // --- Tool 1 ---
  loadDeclarations(): void {
    this.loadingDeclarations.set(true);
    this.declarationsError.set(null);
    this.diagnostics
      .getDeclarations(this.taxYear)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.declarations.set(rows);
          this.loadingDeclarations.set(false);
        },
        error: (err) => {
          this.loadingDeclarations.set(false);
          this.declarationsError.set(
            extractErrorMessage(err, 'Could not load tax-year declarations.'),
          );
        },
      });
  }

  runFirstFigure(): void {
    if (this.guardDemoPost()) return;
    const label = this.firstFigureLabel.trim();
    const gross = Number(this.firstFigureGrossPay);
    if (!this.profileId || !label || !Number.isFinite(gross) || gross <= 0) {
      this.firstFigureError.set(
        'Provide a non-empty label and positive gross pay in rupees.',
      );
      return;
    }

    this.runningFirstFigure.set(true);
    this.firstFigureError.set(null);
    this.diagnostics
      .runFirstFigure(this.profileId, this.taxYear, {
        label,
        grossPay: { amountInRupees: gross },
        dueDate: this.firstFigureDueDate.trim() || null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.runningFirstFigure.set(false);
          this.firstFigure.set(res);
          this.firstFigureCreated.emit();
          this.notifications.addNotification(
            'First figure computed',
            `Draft ${res.draftId} created at rev-${res.revision}.`,
            'success',
          );
        },
        error: (err) => {
          this.runningFirstFigure.set(false);
          this.firstFigureError.set(
            extractErrorMessage(err, 'Could not compute first figure.'),
          );
        },
      });
  }

  runCompareElections(): void {
    if (this.guardDemoPost() || !this.draft) return;
    this.comparingElections.set(true);
    this.electionError.set(null);
    this.diagnostics
      .compareElections(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.comparingElections.set(false);
          this.electionComparison.set(res);
        },
        error: (err) => {
          this.comparingElections.set(false);
          this.electionError.set(
            extractErrorMessage(err, 'Could not compare elections.'),
          );
        },
      });
  }

  runOptimise(): void {
    if (this.guardDemoPost() || !this.draft) return;
    const movable = this.optimiseMovable
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const residual = this.optimiseResidual.trim();
    const cashFloor = this.optimiseCashFloor.trim();

    if (movable.length === 0) {
      this.optimiseError.set(
        'Enter at least one movable component code (comma-separated).',
      );
      return;
    }
    if (!residual) {
      this.optimiseError.set('Residual component code is required.');
      return;
    }
    if (!isValidRupeeAmountString(cashFloor)) {
      this.optimiseError.set(
        'Cash floor must be a valid non-negative rupee amount string (e.g. "0" or "900000").',
      );
      return;
    }

    const movableFunds = this.optimiseMovableFunds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.optimising.set(true);
    this.optimiseError.set(null);

    this.diagnostics
      .optimiseDraft(this.draft.id, {
        movable,
        residual,
        cashFloor,
        ...(movableFunds.length > 0 ? { movableFunds } : {}),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.optimising.set(false);
          this.optimisation.set(res);
        },
        error: (err) => {
          this.optimising.set(false);
          this.optimiseError.set(
            extractErrorMessage(err, 'Could not run draft optimisation.'),
          );
        },
      });
  }

  // --- Tool 2 ---
  loadForecast(): void {
    if (!this.draft) return;
    this.loadingForecast.set(true);
    this.forecastError.set(null);
    this.diagnostics
      .getForecast(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingForecast.set(false);
          this.forecast.set(res);
        },
        error: (err) => {
          this.loadingForecast.set(false);
          this.forecastError.set(
            extractErrorMessage(err, 'Could not load tax forecast.'),
          );
        },
      });
  }

  loadEmployerEstimate(): void {
    if (!this.draft) return;
    const empId = this.employmentId.trim();
    if (!empId) {
      this.employerEstimateError.set(
        'Enter the draft employment ID (from the draft entry).',
      );
      return;
    }
    this.loadingEmployerEstimate.set(true);
    this.employerEstimateError.set(null);
    this.diagnostics
      .getEmployerEstimate(
        this.draft.id,
        empId,
        this.employerAsOf.trim() || undefined,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingEmployerEstimate.set(false);
          this.employerEstimate.set(res);
        },
        error: (err) => {
          this.loadingEmployerEstimate.set(false);
          this.employerEstimateError.set(
            extractErrorMessage(err, 'Could not load employer estimate.'),
          );
        },
      });
  }

  loadTdsProjection(): void {
    if (!this.draft) return;
    const empId = this.employmentId.trim();
    if (!empId) {
      this.tdsProjectionError.set(
        'Enter the draft employment ID (from the draft entry).',
      );
      return;
    }
    this.loadingTdsProjection.set(true);
    this.tdsProjectionError.set(null);
    this.diagnostics
      .getTdsProjection(this.draft.id, empId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingTdsProjection.set(false);
          this.tdsProjection.set(res);
        },
        error: (err) => {
          this.loadingTdsProjection.set(false);
          this.tdsProjectionError.set(
            extractErrorMessage(err, 'Could not load TDS projection.'),
          );
        },
      });
  }

  // --- Tool 3 ---
  loadReconciliation(): void {
    if (!this.draft) return;
    this.loadingReconciliation.set(true);
    this.reconciliationError.set(null);
    this.diagnostics
      .getReconciliation(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingReconciliation.set(false);
          this.reconciliation.set(res);
        },
        error: (err) => {
          this.loadingReconciliation.set(false);
          this.reconciliationError.set(
            extractErrorMessage(err, 'Could not load draft reconciliation.'),
          );
        },
      });
  }

  loadDepartmentFigures(): void {
    if (!this.draft) return;
    this.loadingDeptFigures.set(true);
    this.deptFiguresError.set(null);
    this.diagnostics
      .getDepartmentFigures(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingDeptFigures.set(false);
          this.departmentFigures.set(res);
        },
        error: (err) => {
          this.loadingDeptFigures.set(false);
          this.deptFiguresError.set(
            extractErrorMessage(err, 'Could not load department figures.'),
          );
        },
      });
  }

  // --- Tool 4 ---
  loadCalendar(): void {
    if (!this.draft) return;
    this.loadingCalendar.set(true);
    this.calendarError.set(null);
    this.diagnostics
      .getCalendar(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingCalendar.set(false);
          this.calendar.set(res);
        },
        error: (err) => {
          this.loadingCalendar.set(false);
          this.calendarError.set(
            extractErrorMessage(err, 'Could not load compliance calendar.'),
          );
        },
      });
  }

  loadOnboarding(): void {
    if (!this.draft) return;
    this.loadingOnboarding.set(true);
    this.onboardingError.set(null);
    this.diagnostics
      .getOnboarding(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingOnboarding.set(false);
          this.onboarding.set(res);
        },
        error: (err) => {
          this.loadingOnboarding.set(false);
          this.onboardingError.set(
            extractErrorMessage(err, 'Could not load onboarding progress.'),
          );
        },
      });
  }

  loadClaims(): void {
    if (!this.draft) return;
    this.loadingClaims.set(true);
    this.claimsError.set(null);
    this.diagnostics
      .getClaims(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingClaims.set(false);
          this.claims.set(res);
        },
        error: (err) => {
          this.loadingClaims.set(false);
          this.claimsError.set(
            extractErrorMessage(err, 'Could not load draft claims.'),
          );
        },
      });
  }

  loadClaimIntegrity(): void {
    if (!this.draft) return;
    this.loadingClaimIntegrity.set(true);
    this.claimIntegrityError.set(null);
    this.diagnostics
      .getClaimIntegrity(this.draft.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loadingClaimIntegrity.set(false);
          this.claimIntegrity.set(res);
        },
        error: (err) => {
          this.loadingClaimIntegrity.set(false);
          this.claimIntegrityError.set(
            extractErrorMessage(err, 'Could not load claim integrity checks.'),
          );
        },
      });
  }

  readonly rupees = formatRupees;
  readonly regimeLabel = regimeLabel;
  readonly humanizeCode = humanizeCode;
  readonly standingLabel = regimeStandingLabel;
  readonly standingTone = regimeStandingTone;

  electionLabel(election: string): string {
    return ELECTION_LABELS[election] ?? humanizeCode(election);
  }

  settlementLabel(forecast: DraftForecast): string {
    const net = moneyOrNull(forecast.net);
    const amount = formatRupees(net === null ? null : Math.abs(net));
    switch (forecast.settlement) {
      case 'PAYABLE_NOW':
        return `Still to pay: ${amount}.`;
      case 'REFUND_AFTER_FILING':
        return `Refund after filing: ${amount}.`;
      case 'NIL':
        return 'Nothing to pay and no refund.';
      default:
        return '';
    }
  }

  private guardDemoPost(): boolean {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return true;
    }
    return false;
  }

  private resetDraftScopedResults(): void {
    this.electionComparison.set(null);
    this.optimisation.set(null);
    this.forecast.set(null);
    this.employerEstimate.set(null);
    this.tdsProjection.set(null);
    this.reconciliation.set(null);
    this.departmentFigures.set(null);
    this.calendar.set(null);
    this.onboarding.set(null);
    this.claims.set(null);
    this.claimIntegrity.set(null);
  }
}

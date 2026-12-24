import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { BrokerImportStartStateService } from '@core/services/broker-import-start-state.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { ModalComponent } from '@shared/ui/modal/modal.component';
import { ToggleComponent } from '@shared/ui/toggle/toggle.component';
import {
  BrokerName,
  BrokerResetResponse,
  CoverageRange,
  ImportPeriodRequest,
  CostEvidence,
  CoverageTimeline,
  HoldingsOpeningResponse,
  formatCostEvidence,
} from '../../models/portfolio-workflows.model';
import {
  PORTFOLIO_DEMO_MUTATION_ERROR,
  PortfolioWorkflowsService,
} from '../../services/portfolio-workflows.service';

@Component({
  selector: 'app-holdings-opening-panel',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    SelectComponent,
    ToggleComponent,
    ModalComponent,
  ],
  templateUrl: './holdings-opening-panel.component.html',
})
export class HoldingsOpeningPanelComponent implements OnInit {
  @Input() expanded = false;
  @Input() embedded = false;
  @Input() section: 'all' | 'openings' | 'coverage' = 'all';
  @Output() openingsConfirmed = new EventEmitter<void>();
  @Output() importRequested = new EventEmitter<ImportPeriodRequest>();
  @Output() brokerDataReset = new EventEmitter<void>();

  private readonly workflows = inject(PortfolioWorkflowsService);
  private readonly holderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly startState = inject(BrokerImportStartStateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isDemo = this.authService.isDemo;
  readonly brokerOptions: SelectOption<BrokerName>[] = [
    { label: 'Zerodha', value: 'ZERODHA' },
    { label: 'Upstox', value: 'UPSTOX' },
    { label: 'FYERS', value: 'FYERS' },
  ];

  readonly holders = signal<AccountHolderResponse[]>([]);
  get holderOptions(): SelectOption<string>[] {
    const list = this.holders();
    const sorted = [...list].sort((a, b) => Number(b.own) - Number(a.own));
    if (sorted.some((h) => h.own)) {
      return sorted.map((h) => ({ label: h.name, value: h.id }));
    }
    return [
      { label: 'Self (Default)', value: '' },
      ...sorted.map((h) => ({ label: h.name, value: h.id })),
    ];
  }

  brokerName: BrokerName = 'ZERODHA';
  readonly brokers: readonly BrokerName[] = ['ZERODHA', 'UPSTOX', 'FYERS'];
  readonly accountHolderId = signal('');
  acquiredOnOrBefore = '';
  allowUnknownCost = false;
  selectedFile: File | null = null;
  step1Confirmed = false;
  previewSearch = '';

  readonly previewing = signal(false);
  readonly confirming = signal(false);
  readonly openingError = signal<string | null>(null);
  readonly result = signal<HoldingsOpeningResponse | null>(null);

  get filteredOpenings(): HoldingsOpeningResponse['openings'] {
    const res = this.result();
    if (!res) return [];
    const q = this.previewSearch.trim().toLowerCase();
    if (!q) return res.openings;
    return res.openings.filter((l) => {
      const hay =
        `${l.stockName || ''} ${l.stockCode} ${l.isin || ''} ${this.formatEvidence(l.costEvidence)} ${l.acquisitionDateBound}`.toLowerCase();
      return hay.includes(q);
    });
  }

  readonly loadingCoverage = signal(false);
  readonly coverageError = signal<string | null>(null);
  readonly coverage = signal<CoverageTimeline | null>(null);

  /** Who the coverage on screen belongs to; the pickers may have moved on since. */
  private coverageFor: { brokerName: BrokerName; accountHolderId: string } = {
    brokerName: 'ZERODHA',
    accountHolderId: '',
  };

  // Broker reset: the target is fixed when the dialog opens.
  readonly resetTarget = signal<{
    holder: AccountHolderResponse;
    broker: BrokerName;
  } | null>(null);
  readonly resetName = signal('');
  readonly resetting = signal(false);
  readonly resetError = signal<string | null>(null);
  readonly resetResult = signal<BrokerResetResponse | null>(null);
  readonly canConfirmReset = computed(
    () =>
      !this.resetting() &&
      this.resetName() === (this.resetTarget()?.holder.name ?? null),
  );

  readonly formatEvidence = formatCostEvidence;

  get hasMultipleHolders(): boolean {
    return this.holders().length > 1;
  }

  get selectedHolderLabel(): string {
    const match = this.holders().find((h) => h.id === this.accountHolderId());
    if (match) return match.name;
    const own = this.holders().find((h) => h.own);
    return own?.name ?? 'Self';
  }

  get step1Summary(): string {
    const parts = [this.brokerName, this.selectedHolderLabel];
    if (this.acquiredOnOrBefore.trim()) {
      parts.push(`on or before ${this.acquiredOnOrBefore.trim()}`);
    }
    if (this.allowUnknownCost) {
      parts.push('unknown cost allowed');
    }
    return parts.join(' · ');
  }

  get canConfirmStep1(): boolean {
    return Boolean(this.brokerName && this.acquiredOnOrBefore.trim());
  }

  selectBroker(broker: BrokerName): void {
    this.brokerName = broker;
    this.result.set(null);
    this.openingError.set(null);
  }

  confirmStep1(): void {
    if (!this.acquiredOnOrBefore.trim()) {
      this.openingError.set(
        'Select the latest acquisition date (Acquired On or Before) to continue.',
      );
      return;
    }
    this.openingError.set(null);
    this.step1Confirmed = true;
  }

  editStep1(): void {
    this.step1Confirmed = false;
    this.openingError.set(null);
  }

  ngOnInit(): void {
    this.holderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.holders.set(list);
          const own = list.find((h) => h.own);
          if (own && !this.accountHolderId()) {
            this.accountHolderId.set(own.id);
          }
        },
        error: () => this.holders.set([]),
      });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;
    this.setFile(file);
  }

  handleDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  handleFileDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const file = event.dataTransfer?.files?.[0] ?? null;
    this.setFile(file);
  }

  private setFile(file: File | null): void {
    this.selectedFile = file;
    this.result.set(null);
    this.openingError.set(null);
    if (file && !this.isDemo()) {
      this.previewOpenings();
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  clearFile(): void {
    this.selectedFile = null;
    this.result.set(null);
    this.openingError.set(null);
  }

  evidenceTone(
    evidence: CostEvidence,
  ): 'success' | 'warning' | 'danger' | 'neutral' {
    if (evidence === 'COMPLETE') return 'success';
    if (evidence === 'STATED_OPENING') return 'warning';
    return 'danger';
  }

  previewOpenings(): void {
    this.runOpeningRequest(false);
  }

  confirmOpenings(): void {
    this.runOpeningRequest(true);
  }

  private runOpeningRequest(confirm: boolean): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (!this.selectedFile) {
      this.openingError.set('Select a broker holdings statement file first.');
      return;
    }
    if (!this.acquiredOnOrBefore.trim()) {
      this.openingError.set(
        'Select the latest acquisition date (Acquired on or before).',
      );
      return;
    }

    this.openingError.set(null);
    if (confirm) {
      this.confirming.set(true);
    } else {
      this.previewing.set(true);
      this.result.set(null);
    }

    this.workflows
      .openHoldingsFromStatement(
        this.selectedFile,
        this.brokerName,
        this.acquiredOnOrBefore.trim(),
        {
          accountHolderId: this.accountHolderId() || null,
          confirm,
          allowUnknownCost: this.allowUnknownCost,
        },
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.previewing.set(false);
          this.confirming.set(false);
          this.result.set(res);
          if (confirm) {
            this.notifications.addNotification(
              'Openings recorded',
              `Recorded ${res.openings.length} opening position(s).`,
              'success',
            );
            this.openingsConfirmed.emit();
          }
        },
        error: (err) => {
          this.previewing.set(false);
          this.confirming.set(false);
          this.openingError.set(
            extractErrorMessage(
              err,
              confirm
                ? 'Could not record opening positions.'
                : 'Could not preview holdings statement.',
            ),
          );
        },
      });
  }

  openReset(): void {
    const holder =
      this.holders().find((h) => h.id === this.accountHolderId()) ??
      this.holders().find((h) => h.own);
    if (this.isDemo() || !holder) return;
    this.resetName.set('');
    this.resetError.set(null);
    this.resetResult.set(null);
    this.resetTarget.set({ holder, broker: this.brokerName });
  }

  closeReset(): void {
    if (this.resetting()) return;
    this.resetTarget.set(null);
  }

  confirmReset(): void {
    const target = this.resetTarget();
    if (!target || !this.canConfirmReset()) return;
    this.resetting.set(true);
    this.resetError.set(null);
    this.workflows
      .resetBrokerData(target.holder.id, target.broker, this.resetName())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.resetting.set(false);
          this.resetTarget.set(null);
          this.resetResult.set(res);
          this.coverage.set(null);
          // The reset also deleted the import start date, so it must be asked for again.
          this.startState.clearEntry(
            this.authService.getUserEmail(),
            target.broker,
            target.holder.id,
          );
          this.brokerDataReset.emit();
        },
        error: (err) => {
          this.resetting.set(false);
          this.resetError.set(
            extractErrorMessage(err, 'Could not reset this broker.'),
          );
        },
      });
  }

  importPeriod(gap: CoverageRange): void {
    this.importRequested.emit({
      ...this.coverageFor,
      coversFrom: gap.coversFrom,
      coversTo: gap.coversTo,
    });
  }

  loadCoverage(): void {
    this.coverageFor = {
      brokerName: this.brokerName,
      accountHolderId: this.accountHolderId(),
    };
    this.loadingCoverage.set(true);
    this.coverageError.set(null);
    this.workflows
      .getCoveredPeriods(this.brokerName, this.accountHolderId() || null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (timeline) => {
          this.loadingCoverage.set(false);
          this.coverage.set(timeline);
        },
        error: (err) => {
          this.loadingCoverage.set(false);
          this.coverage.set(null);
          this.coverageError.set(
            extractErrorMessage(err, 'Could not load coverage timeline.'),
          );
        },
      });
  }
}

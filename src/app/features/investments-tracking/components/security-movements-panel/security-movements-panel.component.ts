import { CommonModule, DecimalPipe } from '@angular/common';
import {
  Component,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import {
  ALLOWED_BROKERS,
  AssetType,
  BrokerName,
} from '@models/asset-request.model';
import {
  AcquisitionDateBound,
  AcquisitionMode,
  MovementDirection,
  MovementReasonCode,
  OpeningSuggestion,
  PreviousOwnerAcquisition,
  SecurityMovementRequest,
  SecurityMovementResponse,
} from '@models/security-movement.model';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@services/account-holder.service';
import { AuthService } from '@services/auth.service';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { ToggleComponent } from '@shared/ui/toggle/toggle.component';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import { SecurityMovementService } from '../../services/security-movement.service';

const REASON_OPTIONS: SelectOption<MovementReasonCode>[] = [
  { label: 'Opening position (already owned)', value: 'OPENING_POSITION' },
  { label: 'IPO Allotment Credit', value: 'IPO_CREDIT' },
  { label: 'ESOP Credit (Code 95)', value: 'ESOP_CREDIT' },
  { label: 'Gift (Code 92)', value: 'GIFT' },
  { label: 'Family Transfer (Code 89)', value: 'FAMILY_TRANSFER' },
];

const DIRECTION_OPTIONS: SelectOption<MovementDirection>[] = [
  { label: 'Credit (Received)', value: 'CREDIT' },
  { label: 'Debit (Given / Out)', value: 'DEBIT' },
];

const ASSET_TYPE_OPTIONS: SelectOption<AssetType>[] = [
  { label: 'Equity', value: 'EQUITY' },
  { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
  { label: 'Bond', value: 'BOND' },
  { label: 'Gold Bond', value: 'GOLD_BOND' },
];

const ACQUISITION_MODE_OPTIONS: SelectOption<AcquisitionMode>[] = [
  { label: 'Bought', value: 'PURCHASE' },
  { label: 'IPO', value: 'IPO' },
  { label: 'Employee shares (ESOP)', value: 'ESOP' },
  {
    label: 'Bonus, split or other corporate action',
    value: 'CORPORATE_ACTION',
  },
  { label: 'Gift', value: 'GIFT' },
  { label: 'Under a will', value: 'WILL' },
  { label: 'Inherited', value: 'INHERITANCE' },
  { label: 'Family partition', value: 'PARTITION' },
  { label: 'Company liquidation', value: 'LIQUIDATION' },
  { label: 'Firm dissolution', value: 'DISSOLUTION' },
  { label: 'Not known', value: 'UNRECORDED' },
];

const DATE_BOUND_OPTIONS: SelectOption<AcquisitionDateBound>[] = [
  { label: 'Exactly on this date', value: 'EXACT' },
  { label: 'On or before this date', value: 'ON_OR_BEFORE' },
];

const PREVIOUS_OWNER_OPTIONS: SelectOption<PreviousOwnerAcquisition | ''>[] = [
  { label: 'Not answered', value: '' },
  { label: 'Bought on an exchange', value: 'ON_EXCHANGE' },
  { label: 'IPO or other allotment', value: 'ALLOTMENT' },
  { label: 'Preferential issue', value: 'PREFERENTIAL_ISSUE' },
  { label: 'Bought off market', value: 'OFF_MARKET' },
  { label: 'Got while the share was delisted', value: 'WHILE_DELISTED' },
  { label: 'I do not know', value: 'UNSTATED' },
];

/** Openings that came from an earlier owner, for which the backend asks how that owner got them. */
const PREVIOUS_OWNER_MODES: readonly AcquisitionMode[] = [
  'GIFT',
  'WILL',
  'INHERITANCE',
  'PARTITION',
];

@Component({
  selector: 'app-security-movements-panel',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SelectComponent,
    ToggleComponent,
  ],
  templateUrl: './security-movements-panel.component.html',
})
export class SecurityMovementsPanelComponent implements OnInit, OnDestroy {
  @Output() movementRecorded = new EventEmitter<void>();

  private readonly service = inject(SecurityMovementService);
  private readonly workflows = inject(PortfolioWorkflowsService);
  private readonly holderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly subscriptions = new Subscription();

  readonly voidingId = signal<string | null>(null);

  readonly reasonOptions = REASON_OPTIONS;
  readonly filterReasonOptions: SelectOption<MovementReasonCode | ''>[] = [
    { label: 'All reasons', value: '' },
    ...REASON_OPTIONS,
  ];
  readonly directionOptions = DIRECTION_OPTIONS;
  readonly assetTypeOptions = ASSET_TYPE_OPTIONS;
  readonly acquisitionModeOptions = ACQUISITION_MODE_OPTIONS;
  readonly dateBoundOptions = DATE_BOUND_OPTIONS;
  readonly previousOwnerOptions = PREVIOUS_OWNER_OPTIONS;
  readonly brokerOptions: SelectOption<BrokerName | ''>[] = [
    { label: 'Select broker (optional)', value: '' },
    ...ALLOWED_BROKERS.map((b) => ({ label: b, value: b })),
  ];
  readonly filterBrokerOptions: SelectOption<BrokerName | ''>[] = [
    { label: 'All brokers', value: '' },
    ...ALLOWED_BROKERS.map((b) => ({ label: b, value: b })),
  ];

  accountHolders: AccountHolderResponse[] = [];
  readonly holderOptions = signal<SelectOption<string>[]>([
    { label: 'Self', value: '' },
  ]);
  readonly filterHolderOptions = signal<SelectOption<string>[]>([
    { label: 'All holders', value: '' },
  ]);
  readonly counterpartyOptions = signal<SelectOption<string>[]>([
    { label: 'None / External', value: '' },
  ]);

  // Form state
  reasonCode: MovementReasonCode = 'IPO_CREDIT';
  direction: MovementDirection = 'CREDIT';
  brokerName: BrokerName | '' = '';
  assetType: AssetType = 'EQUITY';
  accountHolderId = '';
  stockCode = '';
  stockName = '';
  isin = '';
  quantity: number | null = null;
  movementDate = '';
  unitCost: number | null = null;
  totalCost: number | null = null;
  charges: number | null = null;
  allotmentOrTransferDate = '';
  previousOwnerAcquisitionDate = '';
  counterpartyHolderId = '';
  notes = '';
  acquisitionDate = '';
  acquisitionDateBound: AcquisitionDateBound = 'EXACT';
  acquisitionMode: AcquisitionMode = 'PURCHASE';
  costUnknown = false;
  previousOwnerAcquisition: PreviousOwnerAcquisition | '' = '';

  readonly suggestions = signal<OpeningSuggestion[]>([]);
  readonly suggestionsError = signal<string | null>(null);
  /** What the backend asked to check about the last opening it recorded. */
  readonly warnings = signal<string[]>([]);

  readonly submitting = signal(false);
  readonly outcome = signal<{
    tone: AlertTone;
    title: string;
    message: string;
  } | null>(null);

  // List state
  readonly movements = signal<SecurityMovementResponse[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  filterReason: MovementReasonCode | '' = '';
  filterStock = '';
  filterBroker: BrokerName | '' = '';
  filterAccountHolderId = '';

  ngOnInit(): void {
    this.loadAccountHolders();
    this.loadSuggestions();
    this.refresh();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get isDemo(): boolean {
    return this.authService.isDemo();
  }

  get isGiftOrFamily(): boolean {
    return this.reasonCode === 'GIFT' || this.reasonCode === 'FAMILY_TRANSFER';
  }

  get isOpening(): boolean {
    return this.reasonCode === 'OPENING_POSITION';
  }

  /** Only a gift can leave the account; every other reason is a credit. */
  get effectiveDirection(): MovementDirection {
    return this.isGiftOrFamily ? this.direction : 'CREDIT';
  }

  get asksPreviousOwnerRoute(): boolean {
    return (
      (this.isGiftOrFamily && this.effectiveDirection === 'CREDIT') ||
      (this.isOpening && PREVIOUS_OWNER_MODES.includes(this.acquisitionMode))
    );
  }

  /** The first rule of the backend's that the form breaks, or null. */
  get formProblem(): string | null {
    const hasCost = this.unitCost !== null || this.totalCost !== null;
    const zeroCostAllowed =
      this.isOpening && this.acquisitionMode === 'CORPORATE_ACTION';
    const badCost = [this.unitCost, this.totalCost].some(
      (c) => c !== null && (c < 0 || (c === 0 && !zeroCostAllowed)),
    );
    if (!this.isin.trim()) return 'Enter the ISIN.';
    if (badCost) return 'The cost must be above zero.';
    if (this.charges !== null && this.charges < 0) {
      return 'Charges cannot be negative.';
    }

    if (this.isOpening) {
      if (!this.acquisitionDate) return 'Enter when the shares were acquired.';
      if (this.acquisitionDate > this.movementDate) {
        return 'The acquired date must be on or before the opening date.';
      }
      if (!this.costUnknown && !hasCost) {
        return 'Enter the unit or total cost, or say the cost is not known.';
      }
      return null;
    }
    if (this.isGiftOrFamily) return this.giftProblem(hasCost);
    if (this.reasonCode === 'IPO_CREDIT' && !hasCost) {
      return 'Enter the unit or total cost of the IPO shares.';
    }
    if (this.reasonCode === 'ESOP_CREDIT') {
      if (this.unitCost === null) {
        return 'Enter the fair market value on exercise as the unit cost.';
      }
      if (!this.allotmentOrTransferDate) {
        return 'Enter the ESOP allotment date.';
      }
      if (this.allotmentOrTransferDate > this.movementDate) {
        return 'The ESOP allotment date must be on or before the credit date.';
      }
    }
    return null;
  }

  private giftProblem(hasCost: boolean): string | null {
    if (this.counterpartyHolderId) {
      // Between two holders of this login, the giver's own lots supply cost and dates.
      return this.brokerName ? null : 'Choose the broker for this gift.';
    }
    if (this.effectiveDirection === 'DEBIT') {
      return 'Choose the account holder who receives the shares.';
    }
    if (!hasCost) return "Enter the previous owner's unit or total cost.";
    if (!this.previousOwnerAcquisitionDate) {
      return 'Enter when the previous owner acquired the shares.';
    }
    if (this.previousOwnerAcquisitionDate > this.movementDate) {
      return "The previous owner's date must be on or before the movement date.";
    }
    return null;
  }

  get showAllotmentDate(): boolean {
    return this.reasonCode === 'ESOP_CREDIT' || this.isGiftOrFamily;
  }

  get canSubmit(): boolean {
    if (this.isDemo || this.submitting()) return false;
    return (
      this.stockCode.trim().length > 0 &&
      this.quantity !== null &&
      Number(this.quantity) > 0 &&
      this.movementDate.trim().length > 0
    );
  }

  loadAccountHolders(): void {
    if (this.isDemo) return;
    const sub = this.holderService.getAccountHolders().subscribe({
      next: (list) => {
        this.accountHolders = list ?? [];
        this.holderOptions.set([
          { label: 'Self', value: '' },
          ...this.accountHolders
            .filter((h) => !h.own)
            .map((h) => ({ label: h.name, value: h.id })),
        ]);
        this.filterHolderOptions.set([
          { label: 'All holders', value: '' },
          ...this.accountHolders.map((h) => ({ label: h.name, value: h.id })),
        ]);
        this.counterpartyOptions.set([
          { label: 'None / External', value: '' },
          ...this.accountHolders.map((h) => ({ label: h.name, value: h.id })),
        ]);
      },
      error: () => {
        // Holder filters are optional; keep the default options on failure.
      },
    });
    this.subscriptions.add(sub);
  }

  loadSuggestions(): void {
    if (this.isDemo) return;
    this.suggestionsError.set(null);
    const sub = this.workflows.getOpeningSuggestions().subscribe({
      next: (list) => this.suggestions.set(list ?? []),
      error: (err) => {
        this.suggestions.set([]);
        this.suggestionsError.set(
          extractErrorMessage(err, 'Could not load suggested openings.'),
        );
      },
    });
    this.subscriptions.add(sub);
  }

  holderName(id: string): string {
    return this.accountHolders.find((h) => h.id === id)?.name ?? 'Self';
  }

  /** Fills the form from a suggestion. Nothing is saved until the user records it. */
  useSuggestion(suggestion: OpeningSuggestion): void {
    this.resetForm();
    this.outcome.set(null);
    this.warnings.set([]);
    this.reasonCode = 'OPENING_POSITION';
    this.stockCode = suggestion.stockCode;
    this.brokerName = suggestion.brokerName;
    const holder = this.accountHolders.find(
      (h) => h.id === suggestion.accountHolderId,
    );
    // The form lists the login's own holder as "Self", with no id.
    this.accountHolderId = holder?.own ? '' : suggestion.accountHolderId;
    this.movementDate = suggestion.openOn;
    this.quantity = suggestion.atLeast ?? null;
  }

  onCostUnknownChange(unknown: boolean): void {
    this.costUnknown = unknown;
    if (unknown) {
      this.unitCost = null;
      this.totalCost = null;
    }
  }

  refresh(): void {
    if (this.isDemo) return;
    this.loading.set(true);
    this.loadError.set(null);
    const sub = this.service
      .list({
        reasonCode: this.filterReason,
        stockCode: this.filterStock,
        brokerName: this.filterBroker,
        accountHolderId: this.filterAccountHolderId,
      })
      .pipe(
        finalize(() => {
          this.loading.set(false);
        }),
      )
      .subscribe({
        next: (rows) => {
          this.movements.set(rows ?? []);
        },
        error: (err) => {
          this.loadError.set(
            extractErrorMessage(err, 'Could not load security movements.'),
          );
        },
      });
    this.subscriptions.add(sub);
  }

  submit(): void {
    if (!this.canSubmit) return;
    const problem = this.formProblem;
    if (problem) {
      this.outcome.set({
        tone: 'warning',
        title: 'Check the form',
        message: problem,
      });
      return;
    }
    const payload: SecurityMovementRequest = {
      accountHolderId: this.accountHolderId || null,
      brokerName: this.brokerName || null,
      assetType: this.assetType,
      stockCode: this.stockCode.trim().toUpperCase(),
      stockName: this.stockName.trim() || null,
      isin: this.isin.trim().toUpperCase() || null,
      direction: this.effectiveDirection,
      reasonCode: this.reasonCode,
      quantity: Number(this.quantity),
      movementDate: this.movementDate.trim(),
      unitCost: this.unitCost !== null ? Number(this.unitCost) : null,
      totalCost: this.totalCost !== null ? Number(this.totalCost) : null,
      charges: this.charges !== null ? Number(this.charges) : null,
      notes: this.notes.trim() || null,
      // Each reason sends only its own fields: the backend refuses the others.
      allotmentOrTransferDate: this.showAllotmentDate
        ? this.allotmentOrTransferDate.trim() || null
        : null,
      previousOwnerAcquisitionDate: this.isGiftOrFamily
        ? this.previousOwnerAcquisitionDate.trim() || null
        : null,
      counterpartyHolderId: this.isGiftOrFamily
        ? this.counterpartyHolderId || null
        : null,
      ...(this.isOpening
        ? {
            acquisitionDate: this.acquisitionDate,
            acquisitionDateBound: this.acquisitionDateBound,
            acquisitionMode: this.acquisitionMode,
            openingSource: 'HAND' as const,
            costUnknown: this.costUnknown,
          }
        : {}),
      ...(this.asksPreviousOwnerRoute && this.previousOwnerAcquisition
        ? { previousOwnerAcquisition: this.previousOwnerAcquisition }
        : {}),
    };

    this.submitting.set(true);
    this.outcome.set(null);
    this.warnings.set([]);
    const sub = this.service
      .record(payload)
      .pipe(
        finalize(() => {
          this.submitting.set(false);
        }),
      )
      .subscribe({
        next: (res) => {
          this.outcome.set({
            tone: 'success',
            title: 'Movement recorded',
            message: `${res.reasonCode} (${res.direction}) recorded for ${res.stockCode} — qty ${res.quantity}.`,
          });
          this.warnings.set(res.warnings ?? []);
          this.resetForm();
          this.loadSuggestions();
          this.refresh();
          this.movementRecorded.emit();
        },
        error: (err) => {
          this.outcome.set({
            tone: 'danger',
            title: 'Could not record movement',
            message: extractErrorMessage(
              err,
              'Failed to record security movement.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  resetForm(): void {
    this.stockCode = '';
    this.stockName = '';
    this.isin = '';
    this.quantity = null;
    this.movementDate = '';
    this.unitCost = null;
    this.totalCost = null;
    this.charges = null;
    this.allotmentOrTransferDate = '';
    this.previousOwnerAcquisitionDate = '';
    this.counterpartyHolderId = '';
    this.notes = '';
    this.acquisitionDate = '';
    this.acquisitionDateBound = 'EXACT';
    this.acquisitionMode = 'PURCHASE';
    this.costUnknown = false;
    this.previousOwnerAcquisition = '';
  }

  async voidMovement(movement: SecurityMovementResponse): Promise<void> {
    if (this.isDemo || this.voidingId() || movement.voided) return;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Void security movement?',
      message: `Void ${movement.reasonCode} (${movement.direction}) of ${movement.quantity} ${movement.stockCode} on ${movement.movementDate}?`,
      tone: 'danger',
      confirmLabel: 'Void Movement',
    });
    if (!confirmed) return;

    this.voidingId.set(movement.id);
    this.outcome.set(null);
    const sub = this.service
      .voidMovement(movement.id)
      .pipe(
        finalize(() => {
          this.voidingId.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.outcome.set({
            tone: 'success',
            title: 'Movement voided',
            message: `Security movement for ${movement.stockCode} was voided.`,
          });
          this.loadSuggestions();
          this.refresh();
          this.movementRecorded.emit();
        },
        error: (err) => {
          this.outcome.set({
            tone: 'danger',
            title: 'Could not void movement',
            message: extractErrorMessage(
              err,
              'Failed to void security movement.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }
}

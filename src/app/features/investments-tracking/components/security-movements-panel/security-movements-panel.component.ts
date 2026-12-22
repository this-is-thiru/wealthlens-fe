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
  MovementDirection,
  MovementReasonCode,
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
import { SecurityMovementService } from '../../services/security-movement.service';

const REASON_OPTIONS: SelectOption<MovementReasonCode>[] = [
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
  ],
  templateUrl: './security-movements-panel.component.html',
})
export class SecurityMovementsPanelComponent implements OnInit, OnDestroy {
  @Output() movementRecorded = new EventEmitter<void>();

  private readonly service = inject(SecurityMovementService);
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
    const payload: SecurityMovementRequest = {
      accountHolderId: this.accountHolderId || null,
      brokerName: this.brokerName || null,
      assetType: this.assetType,
      stockCode: this.stockCode.trim().toUpperCase(),
      stockName: this.stockName.trim() || null,
      isin: this.isin.trim().toUpperCase() || null,
      direction: this.direction,
      reasonCode: this.reasonCode,
      quantity: Number(this.quantity),
      movementDate: this.movementDate.trim(),
      unitCost: this.unitCost !== null ? Number(this.unitCost) : null,
      totalCost: this.totalCost !== null ? Number(this.totalCost) : null,
      charges: this.charges !== null ? Number(this.charges) : null,
      notes: this.notes.trim() || null,
      allotmentOrTransferDate: this.allotmentOrTransferDate.trim() || null,
      previousOwnerAcquisitionDate:
        this.previousOwnerAcquisitionDate.trim() || null,
      counterpartyHolderId: this.counterpartyHolderId || null,
    };

    this.submitting.set(true);
    this.outcome.set(null);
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
          this.resetForm();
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

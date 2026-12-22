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
  CustodyTransferRequest,
  CustodyTransferResponse,
} from '@models/custody-transfer.model';
import { AccountHolderService } from '@services/account-holder.service';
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
import { CustodyTransferService } from '../../services/custody-transfer.service';

const ASSET_TYPE_OPTIONS: SelectOption<AssetType>[] = [
  { label: 'Equity', value: 'EQUITY' },
  { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
  { label: 'Bond', value: 'BOND' },
  { label: 'Gold Bond', value: 'GOLD_BOND' },
];

@Component({
  selector: 'app-custody-transfers-panel',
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
  templateUrl: './custody-transfers-panel.component.html',
})
export class CustodyTransfersPanelComponent implements OnInit, OnDestroy {
  @Output() transferChanged = new EventEmitter<void>();

  private readonly service = inject(CustodyTransferService);
  private readonly holderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly subscriptions = new Subscription();

  readonly brokerOptions: SelectOption<BrokerName>[] = ALLOWED_BROKERS.map(
    (b) => ({ label: b, value: b }),
  );
  readonly assetTypeOptions = ASSET_TYPE_OPTIONS;
  readonly holderOptions = signal<SelectOption<string>[]>([
    { label: 'Self', value: '' },
  ]);

  // Form state
  accountHolderId = '';
  fromBroker: BrokerName = 'ZERODHA';
  toBroker: BrokerName = 'FYERS';
  assetType: AssetType = 'EQUITY';
  readonly stockCode = signal('');
  isin = '';
  readonly quantity = signal<number | null>(null);
  readonly transferDate = signal('');
  readonly dpCharge = signal<number | null>(null);
  readonly notes = signal('');
  readonly sourceLotIdsText = signal('');

  readonly submitting = signal(false);
  readonly undoingId = signal<string | null>(null);
  readonly outcome = signal<{
    tone: AlertTone;
    title: string;
    message: string;
  } | null>(null);

  // List state
  readonly transfers = signal<CustodyTransferResponse[]>([]);
  expandedTransferId: string | null = null;
  includeVoided = false;
  filterStock = '';
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);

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

  get canSubmit(): boolean {
    if (this.isDemo || this.submitting()) return false;
    return (
      this.fromBroker !== this.toBroker &&
      this.stockCode().trim().length > 0 &&
      this.quantity() !== null &&
      Number(this.quantity()) > 0 &&
      this.transferDate().trim().length > 0
    );
  }

  loadAccountHolders(): void {
    if (this.isDemo) return;
    const sub = this.holderService.getAccountHolders().subscribe({
      next: (list) => {
        this.holderOptions.set([
          { label: 'Self', value: '' },
          ...(list ?? [])
            .filter((h) => !h.own)
            .map((h) => ({ label: h.name, value: h.id })),
        ]);
      },
      error: () => {
        // Holder options are optional; keep the default "Self" option on failure.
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
        stockCode: this.filterStock,
        includeVoided: this.includeVoided,
      })
      .pipe(
        finalize(() => {
          this.loading.set(false);
        }),
      )
      .subscribe({
        next: (rows) => {
          this.transfers.set(rows ?? []);
        },
        error: (err) => {
          this.loadError.set(
            extractErrorMessage(err, 'Could not load custody transfers.'),
          );
        },
      });
    this.subscriptions.add(sub);
  }

  submit(): void {
    if (!this.canSubmit) return;
    const lotIds = this.sourceLotIdsText()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: CustodyTransferRequest = {
      accountHolderId: this.accountHolderId || null,
      fromBroker: this.fromBroker,
      toBroker: this.toBroker,
      assetType: this.assetType,
      stockCode: this.stockCode().trim().toUpperCase(),
      isin: this.isin.trim().toUpperCase() || null,
      quantity: Number(this.quantity()),
      transferDate: this.transferDate().trim(),
      dpCharge: this.dpCharge() !== null ? Number(this.dpCharge()) : null,
      notes: this.notes().trim() || null,
      sourceLotIds: lotIds.length > 0 ? lotIds : null,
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
            title: 'Custody transfer recorded',
            message: `Moved ${res.quantity} ${res.stockCode} from ${res.fromBroker} to ${res.toBroker} (${res.lots?.length ?? 0} lot link(s)).`,
          });
          this.stockCode.set('');
          this.isin = '';
          this.quantity.set(null);
          this.transferDate.set('');
          this.dpCharge.set(null);
          this.notes.set('');
          this.sourceLotIdsText.set('');
          this.refresh();
          this.transferChanged.emit();
        },
        error: (err) => {
          this.outcome.set({
            tone: 'danger',
            title: 'Transfer failed',
            message: extractErrorMessage(
              err,
              'Could not record custody transfer.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  toggleLots(id: string): void {
    this.expandedTransferId = this.expandedTransferId === id ? null : id;
  }

  async undoTransfer(transfer: CustodyTransferResponse): Promise<void> {
    if (this.isDemo || this.undoingId() || transfer.voided) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Undo custody transfer?',
      message: `This will void the transfer of ${transfer.quantity} ${transfer.stockCode} (${transfer.fromBroker} → ${transfer.toBroker}) and restore source lots.`,
      tone: 'danger',
      confirmLabel: 'Undo Transfer',
    });
    if (!ok) return;

    this.undoingId.set(transfer.id);
    this.outcome.set(null);
    const sub = this.service
      .undo(transfer.id)
      .pipe(
        finalize(() => {
          this.undoingId.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.outcome.set({
            tone: 'success',
            title: 'Transfer undone',
            message: `Custody transfer for ${transfer.stockCode} was voided.`,
          });
          this.refresh();
          this.transferChanged.emit();
        },
        error: (err) => {
          this.outcome.set({
            tone: 'danger',
            title: 'Could not undo transfer',
            message: extractErrorMessage(
              err,
              'Failed to undo custody transfer.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }
}

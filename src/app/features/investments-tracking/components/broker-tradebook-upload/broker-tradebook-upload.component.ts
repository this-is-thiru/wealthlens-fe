import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpEvent, HttpEventType } from '@angular/common/http';
import { Subscription } from 'rxjs';

import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';
import { ToastType } from '@models/toast.model';
import {
  ALLOWED_BROKERS,
  ALLOWED_FYERS_EXCHANGES,
  BrokerName,
  FyersExchange,
} from '@models/asset-request.model';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@services/account-holder.service';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { InputComponent } from '@shared/ui/input/input.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  BROKER_FORMAT_SPECS,
  BrokerFormatSpec,
  formatFileSize,
  validateBrokerFile,
} from '../upload-transactions/upload-validation.util';
import {
  ParsedBrokerTradebookPreview,
  parseBrokerTradebookFile,
} from '../upload-transactions/broker-tradebook-preview.util';

interface UploadResultState {
  tone: 'success' | 'warn' | 'error';
  title: string;
  message: string;
  details: string[];
}

const MAX_PREVIEW_ROWS = 100;

@Component({
  selector: 'app-broker-tradebook-upload',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    PrimeNgModule,
    ButtonComponent,
    BadgeComponent,
    AlertComponent,
    InputComponent,
    EmptyStateComponent,
  ],
  templateUrl: './broker-tradebook-upload.component.html',
})
export class BrokerTradebookUploadComponent implements OnInit, OnDestroy {
  @Input() hasUploadBlockers = false;
  @Input() showToast?: (message: string, type: ToastType) => void;
  @Output() importComplete = new EventEmitter<void>();
  @Output() blockersRefreshRequested = new EventEmitter<void>();
  @Output() fileSelectedChange = new EventEmitter<boolean>();

  private readonly transactionService = inject(TransactionService);
  private readonly accountHolderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  readonly brokerOptions: readonly BrokerName[] = ALLOWED_BROKERS;
  readonly fyersExchangeOptions: readonly FyersExchange[] =
    ALLOWED_FYERS_EXCHANGES;
  readonly maxPreviewRows = MAX_PREVIEW_ROWS;

  // Step 1 — Broker & Account Holder
  brokerName: BrokerName = 'ZERODHA';
  brokerAccountHolderId = '';
  accountHolders: AccountHolderResponse[] = [];
  accountHoldersError: string | null = null;
  brokerExchangeName: FyersExchange = 'NSE';

  // Collapsible one-time Import Start Date
  showImportStartPanel = false;
  brokerImportStartDate = '';
  isSavingImportStart = false;
  importStartResult: { tone: AlertTone; message: string } | null = null;

  // Step 2 — File & Live Preview
  brokerFile: File | null = null;
  brokerFileError: string | null = null;
  isParsingPreview = false;
  preview: ParsedBrokerTradebookPreview | null = null;
  previewSearch = '';

  // Step 3 — Import
  isBrokerImporting = false;
  brokerProgress = 0;
  brokerResult: UploadResultState | null = null;

  private progressResetTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.loadAccountHolders();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.clearProgressTimer();
  }

  get currentBrokerSpec(): BrokerFormatSpec {
    return BROKER_FORMAT_SPECS[this.brokerName];
  }

  get selectedBrokerHolderLabel(): string {
    if (!this.brokerAccountHolderId) return 'My Own Account';
    const match = this.accountHolders.find(
      (h) => h.id === this.brokerAccountHolderId,
    );
    return match ? match.name : 'Selected Holder';
  }

  get accountHolderOptions(): { label: string; value: string }[] {
    return [
      { label: 'My Own Account (Default)', value: '' },
      ...this.accountHolders.map((h) => ({
        label: h.own ? `${h.name} (Own)` : h.name,
        value: h.id,
      })),
    ];
  }

  get filteredPreviewRows(): Record<string, string>[] {
    if (!this.preview) return [];
    const q = this.previewSearch.trim().toLowerCase();
    if (!q) return this.preview.rows;
    return this.preview.rows.filter((row) =>
      Object.values(row).some((val) => val.toLowerCase().includes(q)),
    );
  }

  get visiblePreviewRows(): Record<string, string>[] {
    return this.filteredPreviewRows.slice(0, MAX_PREVIEW_ROWS);
  }

  get canSubmitBrokerImport(): boolean {
    if (
      this.isBrokerImporting ||
      this.isParsingPreview ||
      this.hasUploadBlockers
    ) {
      return false;
    }
    if (!this.brokerFile) return false;
    if (this.brokerName === 'FYERS' && !this.brokerExchangeName) return false;
    return true;
  }

  get canSaveImportStart(): boolean {
    return !this.isSavingImportStart && Boolean(this.brokerImportStartDate);
  }

  get brokerResultTone(): AlertTone {
    if (this.brokerResult?.tone === 'error') return 'danger';
    if (this.brokerResult?.tone === 'warn') return 'warning';
    return 'success';
  }

  formatSize(size: number): string {
    return formatFileSize(size);
  }

  isSideColumn(header: string): boolean {
    const h = header.trim().toLowerCase();
    return h === 'side' || h === 'trade type';
  }

  isNumericColumn(header: string): boolean {
    const h = header.trim().toLowerCase();
    return (
      h === 'qty' ||
      h === 'quantity' ||
      h === 'price' ||
      h === 'traded price' ||
      h === 'total value' ||
      h === 'amount'
    );
  }

  sideTone(value: string | undefined): 'success' | 'danger' | 'neutral' {
    const v = (value ?? '').trim().toLowerCase();
    if (v === 'buy') return 'success';
    if (v === 'sell') return 'danger';
    return 'neutral';
  }

  private loadAccountHolders(): void {
    const sub = this.accountHolderService.getAccountHolders().subscribe({
      next: (holders) => {
        this.accountHolders = holders ?? [];
        this.accountHoldersError = null;
        this.cdr.markForCheck();
      },
      error: () => {
        this.accountHolders = [];
        this.accountHoldersError =
          'Could not load additional account holders. You can still import for your own account.';
        this.cdr.markForCheck();
      },
    });
    this.subscriptions.add(sub);
  }

  onBrokerChange(broker: BrokerName): void {
    if (this.brokerName === broker) return;
    this.brokerName = broker;
    this.brokerResult = null;
    this.importStartResult = null;
    if (this.brokerFile) {
      const validationError = validateBrokerFile(this.brokerFile, broker);
      if (validationError) {
        this.clearBrokerFile();
      } else {
        void this.parsePreview(this.brokerFile, broker);
      }
    }
    this.cdr.markForCheck();
  }

  handleDragOver(e: DragEvent): void {
    e.preventDefault();
  }

  handleBrokerDrop(e: DragEvent): void {
    e.preventDefault();
    if (e.dataTransfer?.files.length) {
      this.onBrokerFilePicked(e.dataTransfer.files[0]);
    }
  }

  onBrokerFilePicked(input: Event | File): void {
    const file =
      input instanceof File
        ? input
        : (input.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const validationError = validateBrokerFile(file, this.brokerName);
    if (validationError) {
      this.brokerFileError = validationError;
      this.notify(validationError, 'error');
      return;
    }

    this.brokerFileError = null;
    this.brokerResult = null;
    this.previewSearch = '';
    this.brokerFile = file;
    this.fileSelectedChange.emit(true);
    this.blockersRefreshRequested.emit();
    void this.parsePreview(file, this.brokerName);
    this.cdr.markForCheck();
  }

  async parsePreview(file: File, broker: BrokerName): Promise<void> {
    this.isParsingPreview = true;
    this.preview = null;
    this.cdr.markForCheck();
    try {
      const parsed = await parseBrokerTradebookFile(file, broker);
      // Guard against stale async parse if user cleared or switched file
      if (this.brokerFile === file && this.brokerName === broker) {
        this.preview = parsed;
      }
    } catch {
      if (this.brokerFile === file) {
        this.brokerFileError =
          'Could not parse the selected file for preview. Verify it is a valid tradebook.';
      }
    } finally {
      this.isParsingPreview = false;
      this.cdr.markForCheck();
    }
  }

  clearBrokerFile(): void {
    this.clearProgressTimer();
    this.brokerFile = null;
    this.brokerFileError = null;
    this.preview = null;
    this.previewSearch = '';
    this.brokerProgress = 0;
    this.isBrokerImporting = false;
    this.brokerResult = null;
    this.fileSelectedChange.emit(false);
  }

  dismissBrokerFileError(): void {
    this.brokerFileError = null;
  }

  dismissBrokerResult(): void {
    this.brokerResult = null;
  }

  toggleImportStartPanel(): void {
    this.showImportStartPanel = !this.showImportStartPanel;
  }

  saveBrokerImportStart(): void {
    if (!this.canSaveImportStart) return;
    const email = this.authService.getUserEmail();
    if (!email) {
      this.notify(
        'You need to be signed in to save import start date.',
        'error',
      );
      return;
    }

    this.isSavingImportStart = true;
    this.importStartResult = null;
    this.cdr.markForCheck();

    const sub = this.transactionService
      .setBrokerImportStart(email, {
        brokerName: this.brokerName,
        accountHolderId: this.brokerAccountHolderId || null,
        startsOn: this.brokerImportStartDate,
      })
      .subscribe({
        next: (message) => {
          this.isSavingImportStart = false;
          this.importStartResult = {
            tone: 'success',
            message: message || 'Broker import start date saved.',
          };
          this.notify(this.importStartResult.message, 'success');
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isSavingImportStart = false;
          const classified = this.transactionService.classifyUploadError(err);
          this.importStartResult = {
            tone: 'danger',
            message: classified.message,
          };
          this.notify(classified.message, 'error');
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  startBrokerImport(): void {
    if (!this.canSubmitBrokerImport || !this.brokerFile) return;
    const email = this.authService.getUserEmail();
    if (!email) {
      this.notify(
        'You need to be signed in to import broker tradebooks.',
        'error',
      );
      return;
    }

    this.isBrokerImporting = true;
    this.brokerProgress = 0;
    this.brokerResult = null;
    this.clearProgressTimer();

    const sub = this.transactionService
      .importBrokerTradebook(email, {
        file: this.brokerFile,
        brokerName: this.brokerName,
        accountHolderId: this.brokerAccountHolderId || null,
        exchangeName:
          this.brokerName === 'FYERS' ? this.brokerExchangeName : undefined,
      })
      .subscribe({
        next: (event: HttpEvent<string>) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.brokerProgress = Math.round(
              (100 * event.loaded) / event.total,
            );
          } else if (event.type === HttpEventType.Response) {
            this.brokerProgress = 100;
            this.isBrokerImporting = false;
            const result = this.transactionService.interpretUploadResponse(
              event.body,
            );
            this.brokerResult = result;
            this.notify(result.message, result.tone, result.title);
            if (result.tone !== 'error') {
              this.importComplete.emit();
              this.blockersRefreshRequested.emit();
            }
            this.progressResetTimer = setTimeout(() => {
              this.brokerProgress = 0;
              this.progressResetTimer = null;
              this.cdr.markForCheck();
            }, 1500);
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isBrokerImporting = false;
          const classified = this.transactionService.classifyUploadError(err);
          this.brokerResult = {
            tone: 'error',
            title: classified.title,
            message: classified.message,
            details: [],
          };
          this.notify(classified.message, 'error');
          this.blockersRefreshRequested.emit();
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  private notify(message: string, type: ToastType, customTitle?: string): void {
    if (this.showToast) {
      this.showToast(message, type);
      return;
    }
    const title =
      customTitle ||
      (type === 'error'
        ? 'Error'
        : type === 'success'
          ? 'Success'
          : type === 'warn'
            ? 'Warning'
            : 'Info');
    this.notificationService.addNotification(
      title,
      message,
      type === 'warn' ? 'warning' : type,
    );
  }

  private clearProgressTimer(): void {
    if (this.progressResetTimer !== null) {
      clearTimeout(this.progressResetTimer);
      this.progressResetTimer = null;
    }
  }
}

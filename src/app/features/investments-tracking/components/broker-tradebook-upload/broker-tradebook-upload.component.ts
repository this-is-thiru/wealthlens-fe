import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpEvent, HttpEventType } from '@angular/common/http';
import { Subscription } from 'rxjs';

import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { SelectModule } from 'primeng/select';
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
import { BrokerImportStartStateService } from '@services/broker-import-start-state.service';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  BROKER_FORMAT_SPECS,
  BrokerFormatSpec,
  formatFileSize,
  validateBrokerFile,
} from '../upload-transactions/broker-file.util';
import type { ParsedBrokerTradebookPreview } from '../upload-transactions/broker-tradebook-preview.util';
import {
  detectFyersResaveSignatures,
  FyersResaveWarning,
} from '../../utils/fyers-resave-guard.util';

interface UploadResultState {
  tone: 'success' | 'warn' | 'error';
  title: string;
  message: string;
  details: string[];
}

const MAX_PREVIEW_ROWS = 100;

import { ImportPeriodRequest } from '../../models/portfolio-workflows.model';

@Component({
  selector: 'app-broker-tradebook-upload',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    SelectModule,
    ButtonComponent,
    BadgeComponent,
    AlertComponent,
    DatePickerComponent,
    EmptyStateComponent,
  ],
  templateUrl: './broker-tradebook-upload.component.html',
})
export class BrokerTradebookUploadComponent implements OnInit, OnDestroy {
  @Input() hasUploadBlockers = false;
  /** A missing period chosen in coverage: picks its broker and holder, and fills in the dates. */
  @Input() set importPeriod(period: ImportPeriodRequest | null) {
    if (!period || this.isBrokerImporting()) return;
    this.onBrokerChange(period.brokerName);
    if (period.accountHolderId) {
      this.onAccountHolderChange(period.accountHolderId);
    }
    this.coversFrom = period.coversFrom;
    this.coversTo = period.coversTo;
  }
  @Input() showToast?: (message: string, type: ToastType) => void;
  @Output() importComplete = new EventEmitter<void>();
  @Output() blockersRefreshRequested = new EventEmitter<void>();
  @Output() fileSelectedChange = new EventEmitter<boolean>();

  private readonly transactionService = inject(TransactionService);
  private readonly accountHolderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly startStateService = inject(BrokerImportStartStateService);
  private readonly subscriptions = new Subscription();

  readonly brokerOptions: readonly BrokerName[] = ALLOWED_BROKERS;
  readonly fyersExchangeOptions: readonly FyersExchange[] =
    ALLOWED_FYERS_EXCHANGES;
  readonly maxPreviewRows = MAX_PREVIEW_ROWS;

  // Step 1 — Broker & Account Holder (starts unselected to prevent wrong-broker uploads)
  brokerName: BrokerName | null = null;
  readonly brokerAccountHolderId = signal('');
  accountHolders: AccountHolderResponse[] = [];
  readonly accountHoldersError = signal<string | null>(null);
  brokerExchangeName: FyersExchange = 'NSE';
  readonly step1Confirmed = signal(false);

  // Collapsible one-time Import Start Date
  readonly showImportStartPanel = signal(false);
  readonly returnToUploadAfterStartSave = signal(false);
  brokerImportStartDate = '';
  readonly isSavingImportStart = signal(false);
  readonly importStartResult = signal<{
    tone: AlertTone;
    message: string;
  } | null>(null);

  // Step 2 — File & Live Preview
  brokerFile: File | null = null;
  readonly brokerFileError = signal<string | null>(null);
  readonly isParsingPreview = signal(false);
  readonly preview = signal<ParsedBrokerTradebookPreview | null>(null);
  previewSearch = '';
  /** `W-540e` — non-blocking Excel-resave warnings for FYERS; upload stays enabled regardless. */
  readonly fyersResaveWarnings = signal<FyersResaveWarning[]>([]);
  ipoCreditRows: { symbol: string; creditDate: string }[] = [];
  /** The period the file covers, when the user states it; both dates or neither. */
  coversFrom = '';
  coversTo = '';

  // Step 3 — Import
  readonly isBrokerImporting = signal(false);
  readonly brokerUploadPhase = signal<'idle' | 'uploading' | 'processing'>(
    'idle',
  );
  readonly brokerProgress = signal(0);
  readonly brokerResult = signal<UploadResultState | null>(null);
  readonly hasCompletedImportForCurrentFile = signal(false);

  ngOnInit(): void {
    this.loadAccountHolders();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get currentBrokerSpec(): BrokerFormatSpec | null {
    return this.brokerName ? BROKER_FORMAT_SPECS[this.brokerName] : null;
  }

  get canConfirmStep1(): boolean {
    if (!this.brokerName) return false;
    if (this.brokerName === 'FYERS' && !this.brokerExchangeName) return false;
    return true;
  }

  get step1Summary(): string {
    if (!this.brokerName) return '';
    const brokerPart =
      this.brokerName === 'FYERS'
        ? `${this.brokerName} (${this.brokerExchangeName})`
        : this.brokerName;
    return `${brokerPart} · ${this.selectedBrokerHolderLabel}`;
  }

  get isMissingStartDateError(): boolean {
    const result = this.brokerResult();
    return (
      result?.tone === 'error' &&
      this.isMissingImportStartMessage(result.message)
    );
  }

  private isMissingImportStartMessage(message: string): boolean {
    return /import\s*start|broker-import-starts|start\s*date/i.test(message);
  }

  get hasMultipleAccountHolders(): boolean {
    return this.accountHolders.length > 1;
  }

  get hasConfiguredStartDate(): boolean {
    return this.startStateService.isConfigured(
      this.authService.getUserEmail(),
      this.brokerName,
      this.brokerAccountHolderId(),
    );
  }

  get canSwitchToSuggestedBroker(): boolean {
    const suggested = this.preview()?.suggestedBroker;
    if (!suggested || !this.brokerFile) return false;
    return !validateBrokerFile(this.brokerFile, suggested);
  }

  get selectedBrokerHolderLabel(): string {
    if (!this.brokerAccountHolderId()) return 'Self';
    const match = this.accountHolders.find(
      (h) => h.id === this.brokerAccountHolderId(),
    );
    return match ? match.name : 'Self';
  }

  get accountHolderOptions(): { label: string; value: string }[] {
    if (this.accountHolders.length === 0) {
      return [{ label: 'Self', value: '' }];
    }
    return this.accountHolders.map((h) => ({
      label: h.name,
      value: h.id,
    }));
  }

  get filteredPreviewRows(): Record<string, string>[] {
    const preview = this.preview();
    if (!preview) return [];
    const q = this.previewSearch.trim().toLowerCase();
    if (!q) return preview.rows;
    return preview.rows.filter((row) =>
      Object.values(row).some((val) => val.toLowerCase().includes(q)),
    );
  }

  get visiblePreviewRows(): Record<string, string>[] {
    return this.filteredPreviewRows.slice(0, MAX_PREVIEW_ROWS);
  }

  get canSubmitBrokerImport(): boolean {
    if (
      !this.step1Confirmed() ||
      this.hasCompletedImportForCurrentFile() ||
      this.isBrokerImporting() ||
      this.isParsingPreview() ||
      this.hasUploadBlockers
    ) {
      return false;
    }
    if (!this.brokerFile || !this.brokerName) return false;
    if (this.brokerName === 'FYERS' && !this.brokerExchangeName) return false;
    return !this.coveredPeriodProblem && !this.ipoDatesProblem;
  }

  get acceptsIpoCreditDates(): boolean {
    return this.brokerName === 'ZERODHA' || this.brokerName === 'UPSTOX';
  }

  get coveredPeriodProblem(): string | null {
    if (Boolean(this.coversFrom) !== Boolean(this.coversTo)) {
      return 'Enter both dates of the period, or neither.';
    }
    if (this.coversFrom && this.coversFrom > this.coversTo) {
      return 'The period must start on or before the day it ends.';
    }
    return null;
  }

  get ipoDatesProblem(): string | null {
    if (this.brokerName !== 'UPSTOX') return null;
    const missing = this.ipoCreditRows
      .filter((r) => r.symbol.trim() && !r.creditDate.trim())
      .map((r) => r.symbol.trim());
    return missing.length
      ? `Enter the credit date for ${missing.join(', ')}.`
      : null;
  }

  get canSaveImportStart(): boolean {
    return (
      Boolean(this.brokerName) &&
      !this.isSavingImportStart() &&
      Boolean(this.brokerImportStartDate)
    );
  }

  get brokerResultTone(): AlertTone {
    if (this.brokerResult()?.tone === 'error') return 'danger';
    if (this.brokerResult()?.tone === 'warn') return 'warning';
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
        this.accountHoldersError.set(null);
        if (!this.brokerAccountHolderId()) {
          const ownHolder = this.accountHolders.find((h) => h.own);
          this.brokerAccountHolderId.set(
            ownHolder ? ownHolder.id : (this.accountHolders[0]?.id ?? ''),
          );
        }
      },
      error: () => {
        this.accountHolders = [];
        this.brokerAccountHolderId.set('');
        this.accountHoldersError.set(
          'Could not load additional account holders. Importing will default to Self.',
        );
      },
    });
    this.subscriptions.add(sub);
  }

  onBrokerChange(broker: BrokerName): void {
    if (this.brokerName === broker) return;
    this.brokerName = broker;
    this.brokerResult.set(null);
    this.importStartResult.set(null);
    this.showImportStartPanel.set(false);
    this.returnToUploadAfterStartSave.set(false);
    this.hasCompletedImportForCurrentFile.set(false);
    if (this.brokerFile) {
      const validationError = validateBrokerFile(this.brokerFile, broker);
      if (validationError) {
        this.clearBrokerFile();
      } else {
        void this.parsePreview(this.brokerFile, broker);
        this.fyersResaveWarnings.set(
          broker === 'FYERS' ? this.fyersResaveWarnings() : [],
        );
        if (broker === 'FYERS') {
          void this.checkFyersResaveSignatures(this.brokerFile);
        }
      }
    }
  }

  onAccountHolderChange(holderId: string): void {
    this.brokerAccountHolderId.set(holderId);
    this.showImportStartPanel.set(false);
    this.returnToUploadAfterStartSave.set(false);
    this.importStartResult.set(null);
  }

  switchToSuggestedBroker(): void {
    const suggested = this.preview()?.suggestedBroker;
    if (!suggested || !this.canSwitchToSuggestedBroker) return;
    this.onBrokerChange(suggested);
  }

  confirmStep1(): void {
    if (!this.canConfirmStep1) return;
    this.step1Confirmed.set(true);
    this.showImportStartPanel.set(false);
  }

  editStep1(openStartDate = false): void {
    if (this.isBrokerImporting()) return;
    this.step1Confirmed.set(false);
    if (openStartDate) {
      this.showImportStartPanel.set(true);
      this.returnToUploadAfterStartSave.set(Boolean(this.brokerFile));
      this.brokerResult.set(null);
    }
  }

  importAnotherFile(): void {
    this.clearBrokerFile();
  }

  handleDragOver(e: DragEvent): void {
    e.preventDefault();
  }

  handleBrokerDrop(e: DragEvent): void {
    e.preventDefault();
    if (!this.step1Confirmed() || !this.brokerName) return;
    if (e.dataTransfer?.files.length) {
      this.onBrokerFilePicked(e.dataTransfer.files[0]);
    }
  }

  onBrokerFilePicked(input: Event | File): void {
    if (!this.brokerName) return;
    const file =
      input instanceof File
        ? input
        : (input.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const validationError = validateBrokerFile(file, this.brokerName);
    if (validationError) {
      this.brokerFileError.set(validationError);
      this.notify(validationError, 'error');
      return;
    }

    this.brokerFileError.set(null);
    this.brokerResult.set(null);
    this.hasCompletedImportForCurrentFile.set(false);
    this.previewSearch = '';
    this.fyersResaveWarnings.set([]);
    this.brokerFile = file;
    this.fileSelectedChange.emit(true);
    this.blockersRefreshRequested.emit();
    void this.parsePreview(file, this.brokerName);
    if (this.brokerName === 'FYERS') {
      void this.checkFyersResaveSignatures(file);
    }
  }

  private async checkFyersResaveSignatures(file: File): Promise<void> {
    try {
      const text = await file.text();
      if (this.brokerFile !== file || this.brokerName !== 'FYERS') return;
      this.fyersResaveWarnings.set(detectFyersResaveSignatures(text));
    } catch {
      // Best-effort advisory only; parsePreview already surfaces real parse failures.
    }
  }

  async parsePreview(file: File, broker: BrokerName): Promise<void> {
    this.isParsingPreview.set(true);
    this.preview.set(null);
    try {
      const { parseBrokerTradebookFile, findUpstoxIpoScripCodes } =
        await import('../upload-transactions/broker-tradebook-preview.util');
      if (this.brokerFile !== file || this.brokerName !== broker) return;
      const parsed = await parseBrokerTradebookFile(file, broker);
      // Guard against stale async parse if user cleared or switched file
      if (this.brokerFile === file && this.brokerName === broker) {
        this.ipoCreditRows =
          broker === 'UPSTOX'
            ? findUpstoxIpoScripCodes(parsed).map((symbol) => ({
                symbol,
                creditDate: '',
              }))
            : [];
        this.preview.set(parsed);
      }
    } catch {
      if (this.brokerFile === file && this.brokerName === broker) {
        this.brokerFileError.set(
          'Could not parse the selected file for preview. Verify it is a valid tradebook.',
        );
      }
    } finally {
      if (this.brokerFile === file && this.brokerName === broker)
        this.isParsingPreview.set(false);
    }
  }

  clearBrokerFile(): void {
    this.brokerUploadPhase.set('idle');
    this.brokerFile = null;
    this.isParsingPreview.set(false);
    this.brokerFileError.set(null);
    this.preview.set(null);
    this.previewSearch = '';
    this.fyersResaveWarnings.set([]);
    this.ipoCreditRows = [];
    this.coversFrom = '';
    this.coversTo = '';
    this.brokerProgress.set(0);
    this.isBrokerImporting.set(false);
    this.brokerResult.set(null);
    this.hasCompletedImportForCurrentFile.set(false);
    this.fileSelectedChange.emit(false);
  }

  dismissBrokerFileError(): void {
    this.brokerFileError.set(null);
  }

  dismissBrokerResult(): void {
    this.brokerResult.set(null);
  }

  dismissFyersResaveWarnings(): void {
    this.fyersResaveWarnings.set([]);
  }

  addIpoCreditRow(): void {
    this.ipoCreditRows = [
      ...this.ipoCreditRows,
      { symbol: '', creditDate: '' },
    ];
  }

  removeIpoCreditRow(index: number): void {
    this.ipoCreditRows = this.ipoCreditRows.filter((_, i) => i !== index);
  }

  private buildIpoCreditDates(): string[] | undefined {
    if (!this.acceptsIpoCreditDates) return undefined;
    const isZerodha = this.brokerName === 'ZERODHA';
    const entries = this.ipoCreditRows
      .map((r) => ({
        // An Upstox scrip code must reach the backend exactly as the file writes it.
        symbol: isZerodha ? r.symbol.trim().toUpperCase() : r.symbol.trim(),
        creditDate: r.creditDate.trim(),
      }))
      .filter((r) => r.symbol && r.creditDate)
      .map((r) => `${r.symbol}:${r.creditDate}`);
    return entries.length ? entries : undefined;
  }

  toggleImportStartPanel(): void {
    this.showImportStartPanel.set(!this.showImportStartPanel());
    if (!this.showImportStartPanel()) {
      this.returnToUploadAfterStartSave.set(false);
    }
  }

  saveBrokerImportStart(): void {
    if (!this.canSaveImportStart || !this.brokerName) return;
    const email = this.authService.getUserEmail();
    if (!email) {
      this.notify(
        'You need to be signed in to save import start date.',
        'error',
      );
      return;
    }

    this.isSavingImportStart.set(true);
    this.importStartResult.set(null);

    const sub = this.transactionService
      .setBrokerImportStart(email, {
        brokerName: this.brokerName,
        accountHolderId: this.brokerAccountHolderId() || null,
        startsOn: this.brokerImportStartDate,
      })
      .subscribe({
        next: (message) => {
          this.isSavingImportStart.set(false);
          this.startStateService.markConfigured(
            email,
            this.brokerName,
            this.brokerAccountHolderId(),
            this.brokerImportStartDate,
          );
          this.showImportStartPanel.set(false);
          this.importStartResult.set(null);
          this.brokerResult.set(null);
          this.notify(message || 'Broker import start date saved.', 'success');
          if (this.returnToUploadAfterStartSave() && this.brokerFile) {
            this.returnToUploadAfterStartSave.set(false);
            this.step1Confirmed.set(true);
          }
        },
        error: (err) => {
          this.isSavingImportStart.set(false);
          const classified = this.transactionService.classifyUploadError(err);
          if (/already\s+(set|configured|exists)/i.test(classified.message)) {
            this.startStateService.markConfigured(
              email,
              this.brokerName,
              this.brokerAccountHolderId(),
            );
            this.showImportStartPanel.set(false);
            this.importStartResult.set(null);
            if (this.returnToUploadAfterStartSave() && this.brokerFile) {
              this.returnToUploadAfterStartSave.set(false);
              this.step1Confirmed.set(true);
            }
          } else {
            this.importStartResult.set({
              tone: 'danger',
              message: classified.message,
            });
          }
          this.notify(classified.message, 'error');
        },
      });
    this.subscriptions.add(sub);
  }

  startBrokerImport(): void {
    if (!this.canSubmitBrokerImport || !this.brokerFile || !this.brokerName) {
      return;
    }
    const email = this.authService.getUserEmail();
    if (!email) {
      this.notify(
        'You need to be signed in to import broker tradebooks.',
        'error',
      );
      return;
    }

    this.isBrokerImporting.set(true);
    this.brokerUploadPhase.set('uploading');
    this.brokerProgress.set(0);
    this.brokerResult.set(null);

    const sub = this.transactionService
      .importBrokerTradebook(email, {
        file: this.brokerFile,
        brokerName: this.brokerName,
        accountHolderId: this.brokerAccountHolderId() || null,
        exchangeName:
          this.brokerName === 'FYERS' ? this.brokerExchangeName : undefined,
        ipoCreditDates: this.buildIpoCreditDates(),
        ...(this.coversFrom && this.coversTo
          ? { coversFrom: this.coversFrom, coversTo: this.coversTo }
          : {}),
      })
      .subscribe({
        next: (event: HttpEvent<string>) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            if (event.loaded >= event.total) {
              this.brokerUploadPhase.set('processing');
              this.brokerProgress.set(0);
            } else {
              this.brokerUploadPhase.set('uploading');
              this.brokerProgress.set(
                Math.min(99, Math.round((100 * event.loaded) / event.total)),
              );
            }
          } else if (event.type === HttpEventType.Response) {
            this.brokerProgress.set(0);
            this.brokerUploadPhase.set('idle');
            this.isBrokerImporting.set(false);
            const result = this.transactionService.interpretUploadResponse(
              event.body,
            );
            this.brokerResult.set(result);
            this.notify(result.message, result.tone, result.title);
            if (result.tone !== 'error') {
              this.hasCompletedImportForCurrentFile.set(true);
              this.startStateService.markConfigured(
                email,
                this.brokerName,
                this.brokerAccountHolderId(),
              );
              this.importComplete.emit();
              this.blockersRefreshRequested.emit();
            }
          }
        },
        error: (err) => {
          this.isBrokerImporting.set(false);
          this.brokerUploadPhase.set('idle');
          this.brokerProgress.set(0);
          const classified = this.transactionService.classifyUploadError(err);
          if (this.isMissingImportStartMessage(classified.message)) {
            this.startStateService.clearEntry(
              email,
              this.brokerName,
              this.brokerAccountHolderId(),
            );
            this.brokerResult.set(null);
            this.importStartResult.set(null);
            this.step1Confirmed.set(false);
            this.showImportStartPanel.set(true);
            this.returnToUploadAfterStartSave.set(Boolean(this.brokerFile));
            this.notify(
              `Set an Import Start Date for ${this.step1Summary} first to continue importing.`,
              'warn',
              'Import start date required',
            );
          } else {
            this.brokerResult.set({
              tone: 'error',
              title: classified.title,
              message: classified.message,
              details: [],
            });
            this.notify(classified.message, 'error');
          }
          this.blockersRefreshRequested.emit();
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
}

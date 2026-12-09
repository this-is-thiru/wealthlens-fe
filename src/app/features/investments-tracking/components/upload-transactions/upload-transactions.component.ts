import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { CommonModule } from '@angular/common';
import { MessageService } from 'primeng/api';
import { Subscription } from 'rxjs';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { HttpEvent, HttpEventType } from '@angular/common/http';
import * as XLSX from 'xlsx';

import { FormsModule } from '@angular/forms';
import { PrimeNgModule } from '@core/prime-ng.module';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';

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
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { TabsComponent, TabItem } from '@shared/ui/tabs/tabs.component';
import { InputComponent } from '@shared/ui/input/input.component';
import { BrokerImportPanelComponent } from '../broker-import-panel/broker-import-panel.component';
import {
  BROKER_FORMAT_SPECS,
  BrokerFormatSpec,
  formatFileSize,
  isDateColumn,
  isPriceColumn,
  isQtyColumn,
  isTypeColumn,
  ParsedTemplateSheet,
  parseTemplateSheet,
  validateBrokerFile,
  validateTemplateFile,
} from './upload-validation.util';

export type ImportMode = 'template' | 'broker';

export interface UploadResultState {
  tone: 'success' | 'warn' | 'error';
  title: string;
  message: string;
  details: string[];
}

@Component({
  selector: 'app-upload-transactions',
  standalone: true,
  imports: [
    CommonModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    FormsModule,
    PrimeNgModule,
    TooltipDirective,
    ButtonComponent,
    BadgeComponent,
    EmptyStateComponent,
    AlertComponent,
    TabsComponent,
    InputComponent,
    BrokerImportPanelComponent,
  ],
  providers: [MessageService],
  templateUrl: './upload-transactions.component.html',
  styleUrls: ['./upload-transactions.component.css'],
})
export class UploadTransactionsComponent implements OnInit, OnDestroy {
  @Output() uploadComplete = new EventEmitter<void>();
  @Input() showToast?: (message: string, type: ToastType) => void;

  @Input() quarter = 'Q1';
  @Input() expanded = true;

  // ========== Unified Mode Switcher ==========
  activeMode: ImportMode = 'template';
  readonly importModeTabs: TabItem[] = [
    { label: 'Excel Template', value: 'template', icon: 'file-spreadsheet' },
    { label: 'Broker Tradebook', value: 'broker', icon: 'landmark' },
  ];

  // ========== Shared Pre-Upload Blockers ==========
  /** Pending temporary transactions the backend requires to be redriven before any upload/import. */
  pendingTempCount = 0;
  /** Open held trades (`HELD` / `WAITING`) the backend requires to be answered before any upload/import. */
  openHeldTradesCount = 0;

  // ========== Mode 1: Excel Template State ==========
  file: File | null = null;
  fileError: string | null = null;
  isDownloadingTemplate = false;
  templateFields: string[] = [];
  templateFieldsLoading = false;
  templateFieldsError: string | null = null;

  headers: string[] = [];
  previewRows: Record<string, unknown>[] = [];
  filteredRows: Record<string, unknown>[] = [];
  searchQuery = '';
  isUploading = false;
  progress = 0;

  private workbook: XLSX.WorkBook | null = null;
  private readonly sheetCache = new Map<string, ParsedTemplateSheet>();
  sheetNames: string[] = [];
  selectedSheet = '';

  private readonly baseQuarters = ['Q1', 'Q2', 'Q3', 'Q4'];
  private readonly quarterMonths = [
    'Jan – Mar',
    'Apr – Jun',
    'Jul – Sep',
    'Oct – Dec',
  ];

  quarters: {
    label: string;
    value: string;
    sheet: string;
    hint: string;
    disabled: boolean;
  }[] = this.baseQuarters.map((q) => ({
    label: q,
    value: q,
    sheet: '',
    hint: '',
    disabled: false,
  }));

  sheetNameMismatch: string | null = null;
  ignoredSheetCount = 0;
  textDateRows = 0;
  rowIssues: string[] = [];

  uploadResult: UploadResultState | null = null;

  // ========== Mode 2: Broker Tradebook State ==========
  readonly brokerOptions: readonly BrokerName[] = ALLOWED_BROKERS;
  readonly fyersExchangeOptions: readonly FyersExchange[] =
    ALLOWED_FYERS_EXCHANGES;

  brokerName: BrokerName = 'ZERODHA';
  brokerAccountHolderId = '';
  accountHolders: AccountHolderResponse[] = [];
  accountHoldersError: string | null = null;
  brokerExchangeName: FyersExchange = 'NSE';

  brokerFile: File | null = null;
  brokerFileError: string | null = null;
  isBrokerImporting = false;
  brokerProgress = 0;
  brokerResult: UploadResultState | null = null;

  // Import Start Date prerequisite (set-once via PUT /broker-import-starts)
  showImportStartPanel = false;
  brokerImportStartDate = '';
  isSavingImportStart = false;
  importStartResult: { tone: AlertTone; message: string } | null = null;

  // ========== Lifecycle Cleanup (G3) ==========
  private readonly subscriptions = new Subscription();
  private templateProgressResetTimer: ReturnType<typeof setTimeout> | null =
    null;
  private brokerProgressResetTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly accountHolderService = inject(AccountHolderService);

  constructor(
    private transactionService: TransactionService,
    private authService: AuthService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.checkPreUploadBlockers();
    this.loadTemplateFields();
    this.loadAccountHolders();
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

  loadTemplateFields(): void {
    this.templateFieldsLoading = true;
    this.templateFieldsError = null;
    const sub = this.transactionService.getTemplateFields().subscribe({
      next: (fields) => {
        this.templateFields = Array.isArray(fields) ? fields : [];
        this.templateFieldsLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.templateFieldsError =
          'Could not load official template columns. You can still download the template or upload your file.';
        this.templateFieldsLoading = false;
        this.cdr.markForCheck();
      },
    });
    this.subscriptions.add(sub);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.clearTemplateProgressTimer();
    this.clearBrokerProgressTimer();
  }

  // ========== Computed Helpers ==========
  get hasUploadBlockers(): boolean {
    return this.pendingTempCount > 0 || this.openHeldTradesCount > 0;
  }

  get uploadResultTone(): AlertTone {
    return this.mapResultTone(this.uploadResult?.tone);
  }

  get brokerResultTone(): AlertTone {
    return this.mapResultTone(this.brokerResult?.tone);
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

  get canSubmitBrokerImport(): boolean {
    if (this.isBrokerImporting || this.hasUploadBlockers) return false;
    if (!this.brokerFile) return false;
    if (this.brokerName === 'FYERS' && !this.brokerExchangeName) return false;
    return true;
  }

  get canSaveImportStart(): boolean {
    return !this.isSavingImportStart && Boolean(this.brokerImportStartDate);
  }

  private mapResultTone(
    tone: 'success' | 'warn' | 'error' | undefined,
  ): AlertTone {
    if (tone === 'error') return 'danger';
    if (tone === 'warn') return 'warning';
    return 'success';
  }

  // ========== Notifications ==========
  private notify(message: string, type: ToastType): void {
    if (this.showToast) {
      this.showToast(message, type);
      return;
    }
    const title =
      type === 'error'
        ? 'Error'
        : type === 'success'
          ? 'Success'
          : type === 'warn'
            ? 'Warning'
            : 'Info';
    const notificationType = type === 'warn' ? 'warning' : type;
    this.notificationService.addNotification(title, message, notificationType);
  }

  // ========== Mode Switching ==========
  onModeChange(mode: string): void {
    if (mode !== 'template' && mode !== 'broker') return;
    this.activeMode = mode;
    this.cdr.markForCheck();
  }

  // ========== Shared Pre-Upload Blockers ==========
  checkPreUploadBlockers(): void {
    this.checkPendingTemporary();
    this.checkOpenHeldTrades();
  }

  /** The backend rejects uploads/imports while temporary transactions exist, so check up front. */
  checkPendingTemporary(): void {
    const email = this.authService.getUserEmail();
    if (!email) return;
    const sub = this.transactionService
      .getTemporaryTransactions(email)
      .subscribe({
        next: (rows) => {
          this.pendingTempCount = rows?.length ?? 0;
          this.cdr.markForCheck();
        },
        error: () => {
          this.pendingTempCount = 0;
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  /** The backend rejects uploads/imports while open held trades exist (`heldTradeService.requireNoneOpen`). */
  checkOpenHeldTrades(): void {
    const email = this.authService.getUserEmail();
    if (!email) return;
    const sub = this.transactionService
      .getOpenHeldTradesCount(email)
      .subscribe({
        next: (count) => {
          this.openHeldTradesCount = count ?? 0;
          this.cdr.markForCheck();
        },
        error: () => {
          this.openHeldTradesCount = 0;
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  // ========== Mode 1: Quarter & Sheet Mapping ==========
  onQuarterChange(value: string): void {
    this.quarter = value;
    this.uploadResult = null;
    const sheet = this.quarters.find((q) => q.value === value)?.sheet;
    if (this.workbook && sheet && sheet !== this.selectedSheet) {
      this.selectedSheet = sheet;
      this.loadSheetData(sheet);
    }
    this.updateSheetNameMismatch();
  }

  private detectQuarter(sheetName: string): string | null {
    const name = sheetName.toLowerCase();
    const q = name.match(/(?<![a-z])q(?:uarter|tr)?[\s_.-]*([1-4])(?!\d)/);
    if (q) return `Q${q[1]}`;

    const range = name.match(
      /\b(jan|apr|jul|oct)[a-z]{0,6}(?:[\s_.-]+(?:to[\s_.-]+)?|[-–])(mar|jun|sep|dec)\b/,
    );
    if (range) {
      const starts = ['jan', 'apr', 'jul', 'oct'];
      const ends = ['mar', 'jun', 'sep', 'dec'];
      const i = starts.indexOf(range[1]);
      if (i === ends.indexOf(range[2])) return `Q${i + 1}`;
    }
    return null;
  }

  private buildQuarterOptions(): void {
    this.quarters = this.baseQuarters.map((q, i) => {
      const sheet = this.sheetNames[i] ?? '';
      return {
        value: q,
        label: q,
        sheet,
        disabled: !sheet,
        hint: `${q} (${this.quarterMonths[i]}) · ${sheet ? `uploads sheet ${i + 1}: ${sheet}` : `this file has no sheet ${i + 1}`}`,
      };
    });
    this.ignoredSheetCount = Math.max(
      0,
      this.sheetNames.length - this.baseQuarters.length,
    );
  }

  private updateSheetNameMismatch(): void {
    const named = this.selectedSheet
      ? this.detectQuarter(this.selectedSheet)
      : null;
    this.sheetNameMismatch = named && named !== this.quarter ? named : null;
  }

  private resetQuarterOptions(): void {
    this.quarters = this.baseQuarters.map((q) => ({
      label: q,
      value: q,
      sheet: '',
      hint: '',
      disabled: false,
    }));
    this.sheetNameMismatch = null;
    this.ignoredSheetCount = 0;
  }

  // ========== Mode 1: File Selection & Parsing ==========
  onFilePicked(fileInput: File | Event): void {
    const file =
      fileInput instanceof File
        ? fileInput
        : (fileInput.target as HTMLInputElement).files?.[0];

    if (!file) return;

    const validationError = validateTemplateFile(file);
    if (validationError) {
      this.fileError = validationError;
      this.notify(validationError, 'error');
      return;
    }

    this.fileError = null;
    this.uploadResult = null;
    this.file = file;
    this.parseFile(file);
    this.checkPreUploadBlockers();
  }

  dismissFileError(): void {
    this.fileError = null;
  }

  dismissUploadResult(): void {
    this.uploadResult = null;
  }

  clearFile(): void {
    this.clearTemplateProgressTimer();
    this.file = null;
    this.fileError = null;
    this.headers = [];
    this.previewRows = [];
    this.filteredRows = [];
    this.searchQuery = '';
    this.progress = 0;
    this.isUploading = false;
    this.workbook = null;
    this.sheetCache.clear();
    this.sheetNames = [];
    this.selectedSheet = '';
    this.rowIssues = [];
    this.textDateRows = 0;
    this.uploadResult = null;
    this.resetQuarterOptions();
  }

  handleDragOver(e: DragEvent): void {
    e.preventDefault();
  }

  handleDrop(e: DragEvent): void {
    e.preventDefault();
    if (e.dataTransfer?.files.length) {
      this.onFilePicked(e.dataTransfer.files[0]);
    }
  }

  formatFileSize(size: number): string {
    return formatFileSize(size);
  }

  // ========== Mode 1: Download Template ==========
  handleDownloadTemplate(): void {
    if (this.isDownloadingTemplate) return;
    this.isDownloadingTemplate = true;
    this.cdr.markForCheck();

    const sub = this.transactionService.downloadTemplate().subscribe({
      next: ({ blob, filename }) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
        this.isDownloadingTemplate = false;
        this.notify('Template download started', 'success');
        this.cdr.markForCheck();
      },
      error: () => {
        this.isDownloadingTemplate = false;
        this.notify('Failed to download template', 'error');
        this.cdr.markForCheck();
      },
    });
    this.subscriptions.add(sub);
  }

  // ========== Table Helpers ==========
  isTypeColumn(col: string): boolean {
    return isTypeColumn(col);
  }

  isBuy(val: unknown): boolean {
    if (!val) return false;
    const v = String(val).toLowerCase();
    return v === 'buy' || v === 'b';
  }

  isSell(val: unknown): boolean {
    if (!val) return false;
    const v = String(val).toLowerCase();
    return v === 'sell' || v === 's';
  }

  isPriceColumn(col: string): boolean {
    return isPriceColumn(col);
  }

  isQtyColumn(col: string): boolean {
    return isQtyColumn(col);
  }

  isDateColumn(col: string): boolean {
    return isDateColumn(col);
  }

  isNumber(val: unknown): boolean {
    return typeof val === 'number' && !Number.isNaN(val);
  }

  parseFile(file: File): void {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        this.workbook = XLSX.read(e.target?.result as ArrayBuffer, {
          type: 'array',
        });
      } catch {
        this.clearFile();
        this.fileError =
          'This file could not be read. Make sure it is a valid Excel workbook.';
        this.notify(this.fileError, 'error');
        this.cdr.markForCheck();
        return;
      }
      this.sheetCache.clear();
      this.sheetNames = this.workbook.SheetNames || [];
      this.buildQuarterOptions();

      const current = this.quarters.find(
        (q) => q.value === this.quarter && !q.disabled,
      );
      const target = current ?? this.quarters.find((q) => !q.disabled);
      this.quarter = target?.value ?? this.quarter;
      this.selectedSheet = target?.sheet ?? '';
      this.updateSheetNameMismatch();

      if (this.selectedSheet) {
        this.loadSheetData(this.selectedSheet);
      } else {
        this.headers = [];
        this.previewRows = [];
        this.textDateRows = 0;
        this.rowIssues = [];
        this.applyFilters();
        this.cdr.detectChanges();
      }
    };
    reader.readAsArrayBuffer(file);
  }

  loadSheetData(sheetName: string): void {
    if (!this.workbook || !sheetName) return;

    let parsed = this.sheetCache.get(sheetName);
    if (!parsed) {
      parsed = parseTemplateSheet(this.workbook.Sheets[sheetName]);
      this.sheetCache.set(sheetName, parsed);
    }
    this.headers = parsed.headers;
    this.previewRows = parsed.rows;
    this.textDateRows = parsed.textDateRows;
    this.rowIssues = parsed.rowIssues;
    this.applyFilters();
    this.cdr.detectChanges();
  }

  applyFilters(): void {
    const q = (this.searchQuery || '').toLowerCase().trim();
    if (!q) {
      this.filteredRows = [...this.previewRows];
      return;
    }
    this.filteredRows = this.previewRows.filter((row) =>
      Object.values(row).some((value) =>
        String(value).toLowerCase().includes(q),
      ),
    );
  }

  // ========== Mode 1: Start Upload Flow ==========
  startUpload(): void {
    if (!this.file || this.isUploading || this.hasUploadBlockers) return;

    const email = this.authService.getUserEmail();
    if (!email) {
      this.notify('You need to be signed in to upload transactions.', 'error');
      return;
    }

    this.isUploading = true;
    this.progress = 0;
    this.uploadResult = null;
    this.clearTemplateProgressTimer();

    const sub = this.transactionService
      .uploadTransactions(email, this.file, this.quarter)
      .subscribe({
        next: (event: HttpEvent<string>) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.progress = Math.round((100 * event.loaded) / event.total);
          } else if (event.type === HttpEventType.Response) {
            this.progress = 100;
            this.isUploading = false;
            const result = this.transactionService.interpretUploadResponse(
              event.body,
            );
            this.uploadResult = result;
            this.notify(result.message, result.tone);
            if (result.tone !== 'error') {
              this.uploadComplete.emit();
              this.checkPreUploadBlockers();
            }
            this.templateProgressResetTimer = setTimeout(() => {
              this.progress = 0;
              this.templateProgressResetTimer = null;
              this.cdr.markForCheck();
            }, 1500);
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isUploading = false;
          const classified = this.transactionService.classifyUploadError(err);
          this.uploadResult = {
            tone: 'error',
            title: classified.title,
            message: classified.message,
            details: [],
          };
          this.notify(classified.message, 'error');
          this.checkPreUploadBlockers();
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  // ========== Mode 2: Broker Tradebook Import ==========
  onBrokerChange(broker: BrokerName): void {
    if (this.brokerName === broker) return;
    this.brokerName = broker;
    this.brokerResult = null;
    this.importStartResult = null;
    if (broker !== 'FYERS') {
      this.brokerExchangeName = 'NSE';
    }
    // Clear selected file if its extension no longer matches the newly chosen broker.
    if (this.brokerFile && validateBrokerFile(this.brokerFile, broker)) {
      this.brokerFile = null;
      this.brokerFileError = null;
    }
    this.cdr.markForCheck();
  }

  onBrokerFilePicked(fileInput: File | Event): void {
    const file =
      fileInput instanceof File
        ? fileInput
        : (fileInput.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const validationError = validateBrokerFile(file, this.brokerName);
    if (validationError) {
      this.brokerFileError = validationError;
      this.notify(validationError, 'error');
      return;
    }

    this.brokerFileError = null;
    this.brokerResult = null;
    this.brokerFile = file;
    this.checkPreUploadBlockers();
    this.cdr.markForCheck();
  }

  handleBrokerDrop(e: DragEvent): void {
    e.preventDefault();
    if (e.dataTransfer?.files.length) {
      this.onBrokerFilePicked(e.dataTransfer.files[0]);
    }
  }

  clearBrokerFile(): void {
    this.clearBrokerProgressTimer();
    this.brokerFile = null;
    this.brokerFileError = null;
    this.brokerProgress = 0;
    this.isBrokerImporting = false;
    this.brokerResult = null;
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
    this.clearBrokerProgressTimer();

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
            this.notify(result.message, result.tone);
            if (result.tone !== 'error') {
              this.uploadComplete.emit();
              this.checkPreUploadBlockers();
            }
            this.brokerProgressResetTimer = setTimeout(() => {
              this.brokerProgress = 0;
              this.brokerProgressResetTimer = null;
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
          this.checkPreUploadBlockers();
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  private clearTemplateProgressTimer(): void {
    if (this.templateProgressResetTimer !== null) {
      clearTimeout(this.templateProgressResetTimer);
      this.templateProgressResetTimer = null;
    }
  }

  private clearBrokerProgressTimer(): void {
    if (this.brokerProgressResetTimer !== null) {
      clearTimeout(this.brokerProgressResetTimer);
      this.brokerProgressResetTimer = null;
    }
  }
}

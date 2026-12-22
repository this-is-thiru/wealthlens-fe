import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpEvent, HttpEventType } from '@angular/common/http';
import { Subscription } from 'rxjs';
import * as XLSX from 'xlsx';

import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { ToastType } from '@models/toast.model';
import { UploadQuarter } from '@models/asset-request.model';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import {
  formatFileSize,
  parseTemplateSheet,
  validateTemplateFile,
} from '../upload-transactions/upload-validation.util';

interface UploadResultState {
  tone: 'success' | 'warn' | 'error';
  title: string;
  message: string;
  details: string[];
}

/**
 * Archived standalone Excel template upload component.
 * Preserved intact per backend/product guidance, no longer rendered inside `UploadTransactionsComponent`.
 */
@Component({
  selector: 'app-excel-template-upload',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    ButtonComponent,
    AlertComponent,
  ],
  templateUrl: './excel-template-upload.component.html',
})
export class ExcelTemplateUploadComponent implements OnDestroy {
  @Input() hasUploadBlockers = false;
  @Input() showToast?: (message: string, type: ToastType) => void;
  @Output() uploadComplete = new EventEmitter<void>();
  @Output() blockersRefreshRequested = new EventEmitter<void>();

  private readonly transactionService = inject(TransactionService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly subscriptions = new Subscription();

  readonly baseQuarters: readonly UploadQuarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];

  file: File | null = null;
  readonly fileError = signal<string | null>(null);
  quarter: UploadQuarter = 'Q1';
  readonly isUploading = signal(false);
  uploadProgress = 0;
  readonly isDownloadingTemplate = signal(false);
  readonly uploadResult = signal<UploadResultState | null>(null);

  workbook: XLSX.WorkBook | null = null;
  readonly previewHeaders = signal<string[]>([]);
  readonly previewRows = signal<Record<string, unknown>[]>([]);
  readonly rowIssues = signal<string[]>([]);
  textDateRows = 0;

  private progressResetTimer: ReturnType<typeof setTimeout> | null = null;

  get canSubmitUpload(): boolean {
    return (
      !this.isUploading() &&
      !this.hasUploadBlockers &&
      Boolean(this.file) &&
      this.rowIssues().length === 0
    );
  }

  get uploadResultTone(): AlertTone {
    if (this.uploadResult()?.tone === 'error') return 'danger';
    if (this.uploadResult()?.tone === 'warn') return 'warning';
    return 'success';
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    if (this.progressResetTimer !== null) {
      clearTimeout(this.progressResetTimer);
      this.progressResetTimer = null;
    }
  }

  formatSize(size: number): string {
    return formatFileSize(size);
  }

  handleDownloadTemplate(): void {
    if (this.isDownloadingTemplate()) return;
    this.isDownloadingTemplate.set(true);
    const sub = this.transactionService.downloadTemplate().subscribe({
      next: ({ blob, filename }) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        window.URL.revokeObjectURL(url);
        this.isDownloadingTemplate.set(false);
      },
      error: () => {
        this.isDownloadingTemplate.set(false);
        this.notify('Could not download the Excel template.', 'error');
      },
    });
    this.subscriptions.add(sub);
  }

  onFilePicked(input: Event | File): void {
    const picked =
      input instanceof File
        ? input
        : (input.target as HTMLInputElement).files?.[0];
    if (!picked) return;

    const validationError = validateTemplateFile(picked);
    if (validationError) {
      this.fileError.set(validationError);
      this.notify(validationError, 'error');
      return;
    }

    this.fileError.set(null);
    this.uploadResult.set(null);
    this.file = picked;
    void this.parseWorkbook(picked);
    this.blockersRefreshRequested.emit();
  }

  async parseWorkbook(file: File): Promise<void> {
    try {
      const buffer = await file.arrayBuffer();
      this.workbook = XLSX.read(buffer, { type: 'array' });
      this.loadQuarterSheet();
    } catch {
      this.fileError.set('Could not read the selected Excel file.');
      this.previewHeaders.set([]);
      this.previewRows.set([]);
      this.rowIssues.set([]);
    }
  }

  onQuarterChange(q: UploadQuarter): void {
    this.quarter = q;
    this.loadQuarterSheet();
  }

  private loadQuarterSheet(): void {
    if (!this.workbook) return;
    const index = this.baseQuarters.indexOf(this.quarter);
    const sheetName = this.workbook.SheetNames[index];
    const parsed = parseTemplateSheet(
      sheetName ? this.workbook.Sheets[sheetName] : undefined,
    );
    this.previewHeaders.set(parsed.headers);
    this.previewRows.set(parsed.rows);
    this.rowIssues.set(parsed.rowIssues);
    this.textDateRows = parsed.textDateRows;
  }

  clearFile(): void {
    this.file = null;
    this.fileError.set(null);
    this.workbook = null;
    this.previewHeaders.set([]);
    this.previewRows.set([]);
    this.rowIssues.set([]);
    this.textDateRows = 0;
    this.uploadResult.set(null);
    this.uploadProgress = 0;
  }

  startUpload(): void {
    if (!this.canSubmitUpload || !this.file) return;
    const email = this.authService.getUserEmail();
    if (!email) {
      this.notify('You need to be signed in to upload transactions.', 'error');
      return;
    }

    this.isUploading.set(true);
    this.uploadProgress = 0;
    this.uploadResult.set(null);

    const sub = this.transactionService
      .uploadTransactions(email, this.file, this.quarter)
      .subscribe({
        next: (event: HttpEvent<string>) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress =
              event.loaded >= event.total
                ? 0
                : Math.min(99, Math.round((100 * event.loaded) / event.total));
          } else if (event.type === HttpEventType.Response) {
            this.uploadProgress = 0;
            this.isUploading.set(false);
            const result = this.transactionService.interpretUploadResponse(
              event.body,
            );
            this.uploadResult.set(result);
            this.notify(result.message, result.tone);
            if (result.tone !== 'error') {
              this.uploadComplete.emit();
              this.blockersRefreshRequested.emit();
            }
          }
        },
        error: (err) => {
          this.isUploading.set(false);
          this.uploadProgress = 0;
          const classified = this.transactionService.classifyUploadError(err);
          this.uploadResult.set({
            tone: 'error',
            title: classified.title,
            message: classified.message,
            details: [],
          });
          this.notify(classified.message, 'error');
          this.blockersRefreshRequested.emit();
        },
      });
    this.subscriptions.add(sub);
  }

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
    this.notificationService.addNotification(
      title,
      message,
      type === 'warn' ? 'warning' : type,
    );
  }
}

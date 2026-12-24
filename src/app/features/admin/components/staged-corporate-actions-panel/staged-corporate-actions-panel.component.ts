import { CommonModule } from '@angular/common';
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
import { AssetType } from '@models/asset-request.model';
import {
  CorporateActionDto,
  CorporateActionType,
} from '@models/corporate-action.model';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { BadgeComponent, BadgeTone } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  StagedCorporateActionExchange,
  StagedCorporateActionImportResult,
  StagedCorporateActionResponse,
  StagedCorporateActionStatus,
} from '../../models/staged-corporate-action.model';
import { StagedCorporateActionService } from '../../services/staged-corporate-action.service';

const EXCHANGE_OPTIONS: SelectOption<StagedCorporateActionExchange>[] = [
  { label: 'NSE Corporate Actions CSV', value: 'NSE' },
  { label: 'BSE Corporate Actions CSV', value: 'BSE' },
];

const STATUS_FILTER_OPTIONS: SelectOption<StagedCorporateActionStatus | ''>[] =
  [
    { label: 'Pending Review', value: 'PENDING_REVIEW' },
    { label: 'Promoted', value: 'PROMOTED' },
    { label: 'Rejected', value: 'REJECTED' },
    { label: 'All Statuses', value: '' },
  ];

const ACTION_TYPE_OPTIONS: SelectOption<CorporateActionType>[] = [
  { label: 'Bonus Issue', value: 'BONUS' },
  { label: 'Stock Split', value: 'STOCK_SPLIT' },
  { label: 'Demerger', value: 'DEMERGER' },
  { label: 'Merger', value: 'MERGER' },
  { label: 'Dividend', value: 'DIVIDEND' },
  { label: 'Buyback', value: 'BUYBACK' },
  { label: 'Rights Issue', value: 'RIGHTS_ISSUANCE' },
  { label: 'Name / Symbol Change', value: 'NAME_OR_SYMBOL_CHANGE' },
  { label: 'ISIN Change', value: 'ISIN_CHANGE' },
  { label: 'Consolidation With Cash', value: 'CONSOLIDATION_WITH_CASH' },
  { label: 'Scheme Merger', value: 'SCHEME_MERGER' },
  { label: 'Segregated Portfolio', value: 'SEGREGATED_PORTFOLIO' },
  { label: 'Rights Entitlement', value: 'RIGHTS_ENTITLEMENT' },
  { label: 'Rights Entitlement Lapse', value: 'RIGHTS_ENTITLEMENT_LAPSE' },
  { label: 'Partly Paid Call', value: 'PARTLY_PAID_CALL' },
  { label: 'Bond Face Value Reduction', value: 'BOND_FACE_VALUE_REDUCTION' },
];

const ASSET_TYPE_OPTIONS: SelectOption<AssetType>[] = [
  { label: 'Equity', value: 'EQUITY' },
  { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
  { label: 'Bond', value: 'BOND' },
  { label: 'Gold Bond', value: 'GOLD_BOND' },
];

@Component({
  selector: 'app-staged-corporate-actions-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './staged-corporate-actions-panel.component.html',
})
export class StagedCorporateActionsPanelComponent implements OnInit, OnDestroy {
  @Output() actionPromoted = new EventEmitter<void>();

  private readonly service = inject(StagedCorporateActionService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly subscriptions = new Subscription();

  readonly exchangeOptions = EXCHANGE_OPTIONS;
  readonly statusFilterOptions = STATUS_FILTER_OPTIONS;
  readonly actionTypeOptions = ACTION_TYPE_OPTIONS;
  readonly assetTypeOptions = ASSET_TYPE_OPTIONS;

  // CSV Import state
  selectedExchange: StagedCorporateActionExchange = 'NSE';
  heldOnly = true;
  readonly selectedFile = signal<File | null>(null);
  readonly importing = signal(false);
  readonly importResult = signal<StagedCorporateActionImportResult | null>(
    null,
  );

  // Queue state
  statusFilter: StagedCorporateActionStatus | '' = 'PENDING_REVIEW';
  readonly page = signal(0);
  readonly pageSize = 20;
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly loading = signal(false);
  readonly rows = signal<StagedCorporateActionResponse[]>([]);

  // Active review / promote / reject state
  activeRow: StagedCorporateActionResponse | null = null;
  reviewMode: 'promote' | 'reject' | null = null;
  readonly processingId = signal<string | null>(null);

  // Editable promote fields
  promoteStockCode = '';
  promoteStockName = '';
  promoteType: CorporateActionType = 'BONUS';
  promoteAssetType: AssetType = 'EQUITY';
  promoteExDate = '';
  promoteRecordDate = '';
  promoteAllotmentDate = '';
  promoteRatio = '';
  promoteActionPrice = '';
  promotePriority = 0;
  promoteDescription = '';
  promoteWindowOpens = '';
  promoteWindowCloses = '';
  promoteWindowSettles = '';
  promoteRawPayload: Partial<CorporateActionDto> | null = null;

  // Reject field
  rejectNote = '';

  readonly feedback = signal<{
    tone: AlertTone;
    title: string;
    message: string;
  } | null>(null);

  ngOnInit(): void {
    this.loadQueue();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  refresh(): void {
    this.loadQueue();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile.set(
      input.files && input.files.length > 0 ? input.files[0] : null,
    );
  }

  importCsv(): void {
    const file = this.selectedFile();
    if (this.importing() || !file) return;
    this.feedback.set(null);
    this.importResult.set(null);
    this.importing.set(true);

    const sub = this.service
      .importCsv(this.selectedExchange, file, this.heldOnly)
      .pipe(
        finalize(() => {
          this.importing.set(false);
        }),
      )
      .subscribe({
        next: (result) => {
          this.importResult.set(result);
          this.selectedFile.set(null);
          this.feedback.set({
            tone: 'success',
            title: 'Exchange CSV imported',
            message: `${result.staged} row(s) staged for review.`,
          });
          this.page.set(0);
          this.loadQueue();
        },
        error: (err) => {
          this.feedback.set({
            tone: 'danger',
            title: 'Import failed',
            message: extractErrorMessage(
              err,
              'Could not import exchange corporate actions CSV.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  onFilterChange(): void {
    this.page.set(0);
    this.closeReview();
    this.loadQueue();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 0 || nextPage >= this.totalPages()) return;
    this.page.set(nextPage);
    this.closeReview();
    this.loadQueue();
  }

  loadQueue(): void {
    this.loading.set(true);
    const sub = this.service
      .list(this.statusFilter, this.page(), this.pageSize)
      .pipe(
        finalize(() => {
          this.loading.set(false);
        }),
      )
      .subscribe({
        next: (res) => {
          this.rows.set(res?.content ?? []);
          this.totalElements.set(
            res?.page?.totalElements ??
              res?.totalElements ??
              this.rows().length,
          );
          this.totalPages.set(
            res?.page?.totalPages ??
              res?.totalPages ??
              (this.totalElements() > 0 ? 1 : 0),
          );
        },
        error: (err) => {
          this.feedback.set({
            tone: 'danger',
            title: 'Could not load staged queue',
            message: extractErrorMessage(
              err,
              'Unable to load staged corporate actions.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  /** The stock on file, else what the exchange calls it. */
  stockLabel(row: StagedCorporateActionResponse): string {
    return row.stockCode ?? row.exchangeCode;
  }

  openPromote(row: StagedCorporateActionResponse): void {
    if (!row.stockCode) return;
    this.feedback.set(null);
    this.activeRow = row;
    this.reviewMode = 'promote';

    let parsed: Partial<CorporateActionDto> = {};
    if (row.proposedPayloadJson) {
      try {
        parsed = JSON.parse(
          row.proposedPayloadJson,
        ) as Partial<CorporateActionDto>;
      } catch {
        parsed = {};
      }
    }
    this.promoteRawPayload = parsed;
    this.promoteStockCode = row.stockCode;
    this.promoteStockName =
      parsed.stockName || row.companyName || row.stockCode;
    this.promoteType = parsed.type || row.proposedType || 'BONUS';
    this.promoteAssetType = (parsed.assetType as AssetType) || 'EQUITY';
    this.promoteExDate = parsed.exDate || row.exDate || '';
    this.promoteRecordDate =
      parsed.recordDate || row.recordDate || this.promoteExDate;
    this.promoteAllotmentDate = parsed.allotmentDate || '';
    this.promoteRatio = parsed.ratio || '';
    this.promoteActionPrice = parsed.actionPrice
      ? String(parsed.actionPrice)
      : '';
    this.promotePriority = parsed.priority ?? 0;
    this.promoteDescription = parsed.description || row.rawPurpose || '';
    this.promoteWindowOpens = parsed.windowOpens || '';
    this.promoteWindowCloses = parsed.windowCloses || '';
    this.promoteWindowSettles = parsed.windowSettles || '';
  }

  openReject(row: StagedCorporateActionResponse): void {
    this.feedback.set(null);
    this.activeRow = row;
    this.reviewMode = 'reject';
    this.rejectNote = '';
  }

  closeReview(): void {
    this.activeRow = null;
    this.reviewMode = null;
    this.promoteRawPayload = null;
    this.rejectNote = '';
  }

  submitPromote(): void {
    if (!this.activeRow || this.processingId()) return;
    // The server refuses any other stock than the row's own
    const stockCode = this.promoteStockCode;
    const recordDate = this.promoteRecordDate || this.promoteExDate;
    if (!recordDate) {
      this.feedback.set({
        tone: 'danger',
        title: 'Check the promotion form',
        message: 'Record date or ex-date is required.',
      });
      return;
    }

    const payload: CorporateActionDto = {
      ...(this.promoteRawPayload ?? {}),
      stockCode,
      stockName: this.promoteStockName.trim() || stockCode,
      type: this.promoteType,
      assetType: this.promoteAssetType,
      recordDate,
      priority: Number(this.promotePriority) || 0,
      ...(this.promoteExDate ? { exDate: this.promoteExDate } : {}),
      ...(this.promoteAllotmentDate
        ? { allotmentDate: this.promoteAllotmentDate }
        : {}),
      ...(this.promoteRatio.trim()
        ? { ratio: this.promoteRatio.replace(/\s/g, '') }
        : {}),
      ...(this.promoteActionPrice.trim()
        ? { actionPrice: this.promoteActionPrice.trim() }
        : {}),
      ...(this.promoteDescription.trim()
        ? { description: this.promoteDescription.trim() }
        : {}),
      ...(this.promoteWindowOpens
        ? { windowOpens: this.promoteWindowOpens }
        : {}),
      ...(this.promoteWindowCloses
        ? { windowCloses: this.promoteWindowCloses }
        : {}),
      ...(this.promoteWindowSettles
        ? { windowSettles: this.promoteWindowSettles }
        : {}),
    };

    const rowId = this.activeRow.id;
    this.processingId.set(rowId);
    const sub = this.service
      .promote(rowId, payload)
      .pipe(
        finalize(() => {
          this.processingId.set(null);
        }),
      )
      .subscribe({
        next: (updated) => {
          this.feedback.set({
            tone: 'success',
            title: 'Staged action promoted',
            message: `${this.stockLabel(updated)} (${this.promoteType}) has been promoted to the global corporate actions registry.`,
          });
          this.closeReview();
          this.loadQueue();
          this.actionPromoted.emit();
        },
        error: (err) => {
          this.feedback.set({
            tone: 'danger',
            title: 'Promotion failed',
            message: extractErrorMessage(
              err,
              'Could not promote staged corporate action.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  async submitReject(): Promise<void> {
    if (!this.activeRow || this.processingId()) return;
    const note = this.rejectNote.trim();
    if (!note) {
      this.feedback.set({
        tone: 'danger',
        title: 'Review note required',
        message: 'Enter a brief reason before rejecting this staged action.',
      });
      return;
    }

    const row = this.activeRow;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Reject staged corporate action?',
      message: `Mark ${this.stockLabel(row)} (${row.rawPurpose || 'staged filing'}) as REJECTED? It will not be promoted to the global registry.`,
      confirmLabel: 'Reject Filing',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;

    this.processingId.set(row.id);
    const reqSub = this.service
      .reject(row.id, { reviewNote: note })
      .pipe(
        finalize(() => {
          this.processingId.set(null);
        }),
      )
      .subscribe({
        next: (updated) => {
          this.feedback.set({
            tone: 'success',
            title: 'Staged action rejected',
            message: `${this.stockLabel(updated)} was marked as rejected.`,
          });
          this.closeReview();
          this.loadQueue();
        },
        error: (err) => {
          this.feedback.set({
            tone: 'danger',
            title: 'Rejection failed',
            message: extractErrorMessage(
              err,
              'Could not reject staged corporate action.',
            ),
          });
        },
      });
    this.subscriptions.add(reqSub);
  }

  statusTone(status: StagedCorporateActionStatus): BadgeTone {
    switch (status) {
      case 'PENDING_REVIEW':
        return 'warning';
      case 'PROMOTED':
        return 'success';
      case 'REJECTED':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}

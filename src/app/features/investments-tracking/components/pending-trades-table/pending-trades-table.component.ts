import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import {
  PendingReasonCode,
  PendingTradeResolution,
  PendingTradeResponse,
  PendingTradeStatus,
} from '@models/pending-trade.model';
import { PendingTradeService } from '../../services/pending-trade.service';
import { AuthService } from '@services/auth.service';
import { describeHttpError } from '../../services/corporate-action.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';

import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { InputComponent } from '@shared/ui/input/input.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { RadioCardComponent } from '@shared/ui/radio-card/radio-card.component';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

const REASON_LABELS: Record<PendingReasonCode, string> = {
  RESEMBLES_RECORDED: 'Resembles an already-recorded trade',
  WAITING_BEHIND: 'Waiting behind an earlier row for this stock',
  AWAITING_CORPORATE_ACTION: 'Waiting on a corporate action to be applied',
  REFUSED_ON_RELEASE: 'Could not be released automatically',
  INSIDE_TENDER_WINDOW:
    'Inside a buyback tender window — enter accepted quantity',
  OFFSETTING_PAIR: 'Offsetting pair with an opposite same-day pending row',
  EXCEEDS_HOLDING:
    'Sale exceeds held units — upload earlier trades or open holdings',
  UNKNOWN_INSTRUMENT:
    'Stock not on file yet — confirm it in Admin Portal → Holdings & Instruments',
  BEFORE_OPENING:
    'Trade predates an opening position — upload full history or resolve',
  REBUILD_REFUSED: 'Holding rebuild refused during backfill — review manually',
};

const STATUS_OPTIONS: SelectOption<PendingTradeStatus>[] = [
  { label: 'Pending (needs a decision)', value: 'PENDING' },
  { label: 'Recorded', value: 'RECORDED' },
  { label: 'Not a trade', value: 'NOT_A_TRADE' },
  { label: 'Same trade', value: 'SAME_TRADE' },
];

const RESOLUTION_CHOICES: { value: PendingTradeResolution; label: string }[] = [
  { value: 'RECORD', label: 'Record' },
  { value: 'RECORD_CORRECTED', label: 'Record corrected' },
  { value: 'NOT_A_TRADE', label: 'Not a trade' },
  { value: 'SAME_TRADE', label: 'Same trade' },
  { value: 'KEEP_RESIDUAL_OPENING', label: 'Keep residual opening' },
];

interface ResolutionDraft {
  resolution: PendingTradeResolution;
  quantity: string;
  price: string;
  corporateActionId: string;
  acceptedQuantity: string;
  note: string;
}

function emptyDraft(
  resolution: PendingTradeResolution = 'RECORD',
  acceptedQuantity = '',
): ResolutionDraft {
  return {
    resolution,
    quantity: '',
    price: '',
    corporateActionId: '',
    acceptedQuantity,
    note: '',
  };
}

@Component({
  selector: 'app-pending-trades-table',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,

    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    InputComponent,
    SelectComponent,
    RadioCardComponent,
    TooltipDirective,
  ],
  templateUrl: './pending-trades-table.component.html',
})
export class PendingTradesTableComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';
  /** Emitted after a resolve/release call succeeds, so the parent refreshes blockers. */
  @Output() tradeResolved = new EventEmitter<void>();
  /** Total pending (status=PENDING) rows, emitted after each page load. */
  @Output() countUnavailable = new EventEmitter<void>();
  @Output() countChange = new EventEmitter<number>();
  /** Navigates to the Corporate Actions tab when a row is awaiting a corporate action. */
  @Output() applyCorporateActions = new EventEmitter<void>();
  /** Navigates to the Trade Fixes & History tab from the empty state. */
  @Output() goToTradeFixes = new EventEmitter<void>();

  private readonly pendingTradeService = inject(PendingTradeService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly subscriptions = new Subscription();

  readonly pageSize = 20;
  readonly statusOptions = STATUS_OPTIONS;
  readonly resolutionChoices = RESOLUTION_CHOICES;

  readonly trades = signal<PendingTradeResponse[]>([]);
  readonly page = signal(0);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  statusFilter: PendingTradeStatus = 'PENDING';

  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);

  expandedKey: string | null = null;
  draft: ResolutionDraft = emptyDraft();
  readonly resolvingKey = signal<string | null>(null);
  readonly resolveOutcome = signal<{
    tone: AlertTone;
    title: string;
    message: string;
  } | null>(null);

  readonly releasing = signal(false);
  readonly releaseResult = signal<{
    recorded: string[];
    stillPending: string[];
    failed: { id: string; reason: string }[];
  } | null>(null);
  readonly releaseError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadPage(0);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  refresh(): void {
    this.loadPage(this.page());
  }

  onStatusFilterChange(status: PendingTradeStatus): void {
    if (
      this.loading() &&
      this.statusFilter === 'PENDING' &&
      status !== 'PENDING'
    ) {
      this.countUnavailable.emit();
    }
    this.statusFilter = status;
    this.closeExpanded();
    this.loadPage(0);
  }

  private pageRequest?: Subscription;

  loadPage(targetPage: number): void {
    this.pageRequest?.unsubscribe();
    const email = this.currentEmail();
    if (!email) return;

    this.loading.set(true);
    this.loadError.set(null);

    const request = new Subscription();
    this.pageRequest = request;
    this.subscriptions.add(request);
    const sub = this.pendingTradeService
      .list(email, this.statusFilter, targetPage, this.pageSize)
      .pipe(
        finalize(() => {
          this.loading.set(false);
        }),
      )
      .subscribe({
        next: (res) => {
          const rows = res?.content ?? [];
          const total = res?.page?.totalElements ?? rows.length;
          const pages = res?.page?.totalPages ?? (total > 0 ? 1 : 0);

          if (rows.length === 0 && targetPage > 0 && total > 0) {
            this.loadPage(targetPage - 1);
            return;
          }

          this.trades.set(rows);
          this.page.set(res?.page?.number ?? targetPage);
          this.totalElements.set(total);
          this.totalPages.set(pages);
          if (this.statusFilter === 'PENDING') {
            this.countChange.emit(this.totalElements());
          }
        },
        error: (err) => {
          if (this.statusFilter === 'PENDING') this.countUnavailable.emit();
          this.loadError.set(
            describeHttpError(
              err,
              'Pending trades could not be loaded. Please try again.',
            ),
          );
        },
      });
    request.add(sub);
  }

  reasonLabel(code: PendingReasonCode): string {
    return REASON_LABELS[code] ?? code;
  }

  sourceLabel(source: string): string {
    return source === 'BROKER_IMPORT' ? 'Broker Import' : 'Manual / Template';
  }

  /** Rows sharing the same non-null groupId, in current-page order. */
  groupMembers(groupId: string | null | undefined): PendingTradeResponse[] {
    if (!groupId) return [];
    return this.trades().filter((t) => t.groupId === groupId);
  }

  isGroupAnchor(trade: PendingTradeResponse): boolean {
    if (!trade.groupId) return true;
    const members = this.groupMembers(trade.groupId);
    return members.length > 0 && members[0].id === trade.id;
  }

  isMultiRowGroup(trade: PendingTradeResponse): boolean {
    return this.groupMembers(trade.groupId).length > 1;
  }

  rowKey(trade: PendingTradeResponse): string {
    return trade.id;
  }

  toggleExpand(trade: PendingTradeResponse): void {
    const key = this.rowKey(trade);
    if (this.expandedKey === key) {
      this.closeExpanded();
      return;
    }
    this.expandedKey = key;
    this.draft =
      trade.reasonCode === 'INSIDE_TENDER_WINDOW'
        ? emptyDraft('TENDER', String(trade.quantity))
        : emptyDraft();
  }

  choicesForRow(
    trade: PendingTradeResponse,
  ): { value: PendingTradeResolution; label: string }[] {
    if (trade.reasonCode === 'INSIDE_TENDER_WINDOW') {
      return [
        { value: 'TENDER', label: 'Tender (Buyback)' },
        ...this.resolutionChoices,
      ];
    }
    return this.resolutionChoices;
  }

  closeExpanded(): void {
    this.expandedKey = null;
    this.draft = emptyDraft();
  }

  selectDraftResolution(resolution: PendingTradeResolution): void {
    this.draft.resolution = resolution;
  }

  get correctedFieldsRequired(): boolean {
    return this.draft.resolution === 'RECORD_CORRECTED';
  }

  get tenderFieldsRequired(): boolean {
    return this.draft.resolution === 'TENDER';
  }

  get correctedFieldsSatisfied(): boolean {
    if (!this.correctedFieldsRequired) return true;
    return (
      this.draft.quantity.trim() !== '' ||
      this.draft.price.trim() !== '' ||
      this.draft.corporateActionId.trim() !== ''
    );
  }

  canSubmitRow(trade: PendingTradeResponse): boolean {
    if (this.resolvingKey()) return false;
    if (this.tenderFieldsRequired) {
      const raw = this.draft.acceptedQuantity.trim();
      if (!raw) return false;
      const accepted = Number(raw);
      return (
        Number.isFinite(accepted) && accepted >= 0 && accepted <= trade.quantity
      );
    }
    if (!this.correctedFieldsSatisfied) return false;
    if (
      this.isMultiRowGroup(trade) &&
      this.draft.resolution === 'RECORD_CORRECTED'
    ) {
      // Qty/price corrections are refused on a multi-row group; corporateActionId-only is allowed.
      return (
        this.draft.quantity.trim() === '' &&
        this.draft.price.trim() === '' &&
        this.draft.corporateActionId.trim() !== ''
      );
    }
    return true;
  }

  private buildRequest() {
    const resolution = this.draft.resolution;
    const request: {
      resolution: PendingTradeResolution;
      quantity?: number;
      price?: number;
      corporateActionId?: string;
      acceptedQuantity?: number;
      note?: string;
    } = { resolution };
    if (resolution === 'RECORD_CORRECTED') {
      const qty = this.draft.quantity.trim();
      const price = this.draft.price.trim();
      const caId = this.draft.corporateActionId.trim();
      if (qty) request.quantity = Number(qty);
      if (price) request.price = Number(price);
      if (caId) request.corporateActionId = caId;
    } else if (resolution === 'TENDER') {
      const accepted = this.draft.acceptedQuantity.trim();
      if (accepted) request.acceptedQuantity = Number(accepted);
    }
    const note = this.draft.note.trim();
    if (note) request.note = note;
    return request;
  }

  private needsConfirm(resolution: PendingTradeResolution): boolean {
    return resolution === 'NOT_A_TRADE' || resolution === 'SAME_TRADE';
  }

  async submitRow(trade: PendingTradeResponse): Promise<void> {
    if (!this.canSubmitRow(trade) || this.resolvingKey()) return;
    const email = this.currentEmail();
    if (!email) return;

    const resolution = this.draft.resolution;
    if (this.needsConfirm(resolution)) {
      const ok = await this.confirmDialog.confirm({
        title:
          resolution === 'SAME_TRADE'
            ? 'Mark as same trade?'
            : 'Mark as not a trade?',
        message: `Resolve ${trade.stockCode} (${trade.transactionType} ${trade.quantity} @ ₹${trade.price} on ${trade.transactionDate}) as ${resolution}? This cannot be undone.`,
        tone: 'danger',
        confirmLabel: 'Confirm',
      });
      if (!ok) return;
    }

    const key = this.rowKey(trade);
    this.resolvingKey.set(key);
    this.resolveOutcome.set(null);

    const sub = this.pendingTradeService
      .resolve(email, trade.id, this.buildRequest())
      .pipe(
        finalize(() => {
          this.resolvingKey.set(null);
        }),
      )
      .subscribe({
        next: (res) => {
          this.resolveOutcome.set({
            tone: res.alreadyResolved ? 'info' : 'success',
            title: res.alreadyResolved ? 'Already resolved' : 'Trade resolved',
            message:
              res.message ||
              (res.releasedCount
                ? `Resolved. ${res.releasedCount} waiting row(s) released.`
                : 'Resolved.'),
          });
          this.closeExpanded();
          this.tradeResolved.emit();
          this.loadPage(this.page());
        },
        error: (err) => {
          this.resolveOutcome.set({
            tone: 'danger',
            title: 'Could not resolve trade',
            message: describeHttpError(
              err,
              'The trade remains pending. Please try again.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  async submitGroup(groupId: string): Promise<void> {
    const email = this.currentEmail();
    if (!email || this.resolvingKey()) return;
    const resolution = this.draft.resolution;

    if (this.needsConfirm(resolution)) {
      const ok = await this.confirmDialog.confirm({
        title:
          resolution === 'SAME_TRADE'
            ? 'Mark group as same trade?'
            : 'Mark group as not a trade?',
        message: `Resolve every row in this group as ${resolution}? This cannot be undone.`,
        tone: 'danger',
        confirmLabel: 'Confirm',
      });
      if (!ok) return;
    }

    this.resolvingKey.set(groupId);
    this.resolveOutcome.set(null);

    const sub = this.pendingTradeService
      .resolveGroup(email, groupId, this.buildRequest())
      .pipe(
        finalize(() => {
          this.resolvingKey.set(null);
        }),
      )
      .subscribe({
        next: (res) => {
          this.resolveOutcome.set({
            tone: res.alreadyResolved ? 'info' : 'success',
            title: res.alreadyResolved ? 'Already resolved' : 'Group resolved',
            message: res.message || 'Resolved.',
          });
          this.closeExpanded();
          this.tradeResolved.emit();
          this.loadPage(this.page());
        },
        error: (err) => {
          this.resolveOutcome.set({
            tone: 'danger',
            title: 'Could not resolve group',
            message: describeHttpError(
              err,
              'The group remains pending. Please try again.',
            ),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  release(): void {
    const email = this.currentEmail();
    if (!email || this.releasing()) return;

    this.releasing.set(true);
    this.releaseResult.set(null);
    this.releaseError.set(null);

    const sub = this.pendingTradeService
      .release(email)
      .pipe(
        finalize(() => {
          this.releasing.set(false);
        }),
      )
      .subscribe({
        next: (result) => {
          const releaseResult = {
            recorded: result?.recorded ?? [],
            stillPending: result?.stillPending ?? [],
            failed: Object.entries(result?.failed ?? {}).map(
              ([id, reason]) => ({ id, reason }),
            ),
          };
          this.releaseResult.set(releaseResult);
          if (releaseResult.recorded.length) {
            this.tradeResolved.emit();
          }
          this.loadPage(this.page());
        },
        error: (err) => {
          this.releaseError.set(
            describeHttpError(
              err,
              'Pending trades could not be released. Please try again.',
            ),
          );
        },
      });
    this.subscriptions.add(sub);
  }

  dismissResolveOutcome(): void {
    this.resolveOutcome.set(null);
  }

  dismissRelease(): void {
    this.releaseResult.set(null);
    this.releaseError.set(null);
  }

  private currentEmail(): string {
    return this.userEmail || this.authService.getUserEmail() || '';
  }
}

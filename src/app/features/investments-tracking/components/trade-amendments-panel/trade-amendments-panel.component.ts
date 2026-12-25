import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
  signal,
  computed,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EMPTY, Subscription, expand, of, switchMap, timer } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';
import { TransactionService } from '@services/transaction.service';
import { describeHttpError } from '../../services/corporate-action.service';
import {
  AmendmentKind,
  TradeAmendmentRequest,
  TradeAmendmentResponse,
} from '@models/trade-amendment.model';
import { TransactionsResponse } from '@models/transactions-response.model';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { InputComponent } from '@shared/ui/input/input.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';

const KIND_OPTIONS: SelectOption<AmendmentKind>[] = [
  { label: 'Amend (Qty / Price / Date)', value: 'AMEND' },
  { label: 'Void Trade (Mark as Voided)', value: 'VOID' },
];

@Component({
  selector: 'app-trade-amendments-panel',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    LucideIconsModule,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    InputComponent,
    DatePickerComponent,
    SelectComponent,
  ],
  templateUrl: './trade-amendments-panel.component.html',
})
export class TradeAmendmentsPanelComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';
  @Output() amendmentApplied = new EventEmitter<void>();

  private readonly transactionService = inject(TransactionService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly subscriptions = new Subscription();

  readonly kindOptions = KIND_OPTIONS;
  readonly pageSize = 20;

  // Form state
  readonly transactionId = signal('');
  kind: AmendmentKind = 'AMEND';
  readonly reason = signal('');
  readonly quantity = signal('');
  readonly price = signal('');
  readonly transactionDate = signal('');

  // Searchable Recorded Trade Picker state
  readonly recordedTrades = signal<TransactionsResponse[]>([]);
  readonly tradesLoading = signal(false);
  readonly tradesLoadError = signal<string | null>(null);
  readonly tradeSearch = signal('');
  readonly selectedTrade = signal<TransactionsResponse | null>(null);
  manualUuidMode = false;

  readonly submitting = signal(false);
  readonly outcome = signal<{
    tone: AlertTone;
    title: string;
    message: string;
  } | null>(null);

  // Audit history state
  readonly amendments = signal<TradeAmendmentResponse[]>([]);
  page = 0;
  readonly totalElements = signal(0);
  totalPages = 0;
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);

  ngOnInit(): void {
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
    if (!this.transactionId().trim() || !this.reason().trim()) return false;
    if (this.kind === 'AMEND') {
      return (
        this.quantity().trim() !== '' ||
        this.price().trim() !== '' ||
        this.transactionDate().trim() !== ''
      );
    }
    return true;
  }

  private pickerRequest?: Subscription;
  private nextTradePage = 0;
  private readonly exhausted = signal(false);
  private readonly limit = signal(50);
  private matchesTrade(t: TransactionsResponse, q: string): boolean {
    return (
      !q ||
      `${t.stockCode} ${t.stockName ?? ''} ${t.brokerName ?? ''} ${t.transactionDate ?? ''} ${t.transactionType ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }

  private readonly matches = computed(() => {
    const q = this.tradeSearch().trim().toLowerCase();
    const matches: TransactionsResponse[] = [];
    for (const t of this.recordedTrades()) {
      if (this.matchesTrade(t, q)) {
        matches.push(t);
        if (matches.length > this.limit()) break;
      }
    }
    return matches;
  });
  readonly filteredRecordedTrades = computed(() =>
    this.matches().slice(0, this.limit()),
  );
  readonly hasMoreTrades = computed(
    () => !this.exhausted() || this.matches().length > this.limit(),
  );

  onTradeSearch(query: string): void {
    this.tradeSearch.set(query);
    this.limit.set(50);
    this.fillPicker(250);
  }

  showMoreTrades(): void {
    this.limit.update((value) => value + 50);
    this.fillPicker();
  }

  selectRecordedTrade(trade: TransactionsResponse): void {
    this.pickerRequest?.unsubscribe();
    this.selectedTrade.set(trade);
    this.transactionId.set(String(trade.transactionId || trade.id || ''));
    this.manualUuidMode = false;
    this.limit.set(50);
    this.tradeSearch.set('');
  }

  clearSelectedTrade(): void {
    this.selectedTrade.set(null);
    this.transactionId.set('');
    this.fillPicker();
  }

  toggleManualUuidMode(): void {
    this.manualUuidMode = !this.manualUuidMode;
    if (this.manualUuidMode) {
      this.pickerRequest?.unsubscribe();
      this.selectedTrade.set(null);
    } else this.fillPicker();
  }

  loadRecordedTrades(): void {
    this.pickerRequest?.unsubscribe();
    this.recordedTrades.set([]);
    this.exhausted.set(false);
    this.nextTradePage = 0;
    this.limit.set(50);
    this.fillPicker();
  }

  // The server orders by date descending then id. Free text also spans names and partial dates.
  fillPicker(delay = 0): void {
    this.pickerRequest?.unsubscribe();
    this.tradesLoadError.set(null);
    if (
      this.isDemo ||
      this.manualUuidMode ||
      this.selectedTrade() ||
      this.exhausted() ||
      !(this.userEmail || this.authService.getUserEmail())
    )
      return;
    const q = this.tradeSearch().trim().toLowerCase();
    let count = this.filteredRecordedTrades().length;
    if (count >= this.limit()) return;
    this.tradesLoading.set(true);
    const read = () =>
      this.transactionService.getUserTransactionsPage(this.nextTradePage, 200);
    const added: TransactionsResponse[] = [];
    const sub = (delay ? timer(delay) : of(0))
      .pipe(
        switchMap(read),
        expand(({ content, page }) => {
          if (
            page.number !== this.nextTradePage ||
            (!content.length && page.number + 1 < page.totalPages)
          ) {
            throw new Error('Incomplete transaction page');
          }
          for (const row of content) {
            if (row.voidedAt) continue;
            added.push(row);
            if (this.matchesTrade(row, q)) count++;
          }
          this.nextTradePage++;
          this.exhausted.set(this.nextTradePage >= page.totalPages);
          return !this.exhausted() && count < this.limit() ? read() : EMPTY;
        }),
        finalize(() => {
          if (added.length)
            this.recordedTrades.update((rows) => rows.concat(added));
          this.tradesLoading.set(false);
        }),
      )
      .subscribe({
        error: () =>
          this.tradesLoadError.set(
            'Could not load recorded trades. Retry or enter a Transaction ID manually.',
          ),
      });
    this.pickerRequest = sub;
    this.subscriptions.add(sub);
  }

  refresh(targetPage = this.page): void {
    const email = this.userEmail || this.authService.getUserEmail() || '';
    if (!email) return;

    this.loadRecordedTrades();
    this.loading.set(true);
    this.loadError.set(null);
    const sub = this.transactionService
      .getTradeAmendments(email, targetPage, this.pageSize)
      .pipe(
        finalize(() => {
          this.loading.set(false);
        }),
      )
      .subscribe({
        next: (res) => {
          this.amendments.set(res?.content ?? []);
          this.page = res?.page?.number ?? targetPage;
          this.totalElements.set(
            res?.page?.totalElements ?? this.amendments().length,
          );
          this.totalPages =
            res?.page?.totalPages ?? (this.totalElements() > 0 ? 1 : 0);
        },
        error: (err) => {
          this.loadError.set(
            describeHttpError(err, 'Could not load trade amendments.'),
          );
        },
      });
    this.subscriptions.add(sub);
  }

  async submit(): Promise<void> {
    if (!this.canSubmit) return;
    const email = this.userEmail || this.authService.getUserEmail() || '';
    if (!email) return;

    if (this.kind === 'VOID') {
      const confirmed = await this.confirmDialog.confirm({
        title: 'Void recorded trade?',
        message: `Transaction ${this.transactionId().trim()} will be marked voided and its holding rebuilt. This is audited and cannot be undone.`,
        tone: 'danger',
        confirmLabel: 'Void Trade',
      });
      if (!confirmed) return;
    }

    const request: TradeAmendmentRequest = {
      kind: this.kind,
      reason: this.reason().trim(),
    };
    if (this.kind === 'AMEND') {
      if (this.quantity().trim())
        request.quantity = Number(this.quantity().trim());
      if (this.price().trim()) request.price = Number(this.price().trim());
      if (this.transactionDate().trim()) {
        request.transactionDate = this.transactionDate().trim();
      }
    }

    this.submitting.set(true);
    this.outcome.set(null);

    const sub = this.transactionService
      .amendTrade(email, this.transactionId().trim(), request)
      .pipe(
        finalize(() => {
          this.submitting.set(false);
        }),
      )
      .subscribe({
        next: (res) => {
          this.outcome.set({
            tone: 'success',
            title:
              res.kind === 'VOID' ? 'Trade voided' : 'Trade amendment recorded',
            message: `Amendment ${res.id} recorded for transaction ${res.transactionId}.`,
          });
          this.selectedTrade.set(null);
          this.transactionId.set('');
          this.reason.set('');
          this.quantity.set('');
          this.price.set('');
          this.transactionDate.set('');
          this.refresh(0);
          this.amendmentApplied.emit();
        },
        error: (err) => {
          this.outcome.set({
            tone: 'danger',
            title: 'Amendment failed',
            message: describeHttpError(err, 'Could not amend trade.'),
          });
        },
      });
    this.subscriptions.add(sub);
  }

  dismissOutcome(): void {
    this.outcome.set(null);
  }
}

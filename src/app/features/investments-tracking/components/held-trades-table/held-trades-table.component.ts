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
import { CommonModule, DecimalPipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import {
  HeldTradeAnswer,
  HeldTradeResponse,
} from '@models/asset-request.model';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';
import { describeHttpError } from '../../services/corporate-action.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-held-trades-table',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    LucideIconsModule,
    PrimeNgModule,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
  ],
  templateUrl: './held-trades-table.component.html',
})
export class HeldTradesTableComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';
  /** Emitted after a held trade is answered so parent refreshes temp, portfolio, and upload blockers. */
  @Output() tradeResolved = new EventEmitter<void>();
  /** Total open held trades (`HELD` + `WAITING`), emitted after each page load. */
  @Output() countChange = new EventEmitter<number>();

  private readonly transactionService = inject(TransactionService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  readonly pageSize = 20;
  heldTrades: HeldTradeResponse[] = [];
  page = 0;
  totalElements = 0;
  totalPages = 0;

  loading = false;
  loadError: string | null = null;
  answeringId: string | null = null;
  answerOutcome: { tone: AlertTone; title: string; message: string } | null =
    null;

  ngOnInit(): void {
    this.loadPage(0);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  refresh(): void {
    this.loadPage(this.page);
  }

  loadPage(targetPage: number): void {
    const email = this.currentEmail();
    if (!email) return;

    this.loading = true;
    this.loadError = null;
    this.cdr.markForCheck();

    const sub = this.transactionService
      .getHeldTradesPage(email, targetPage, this.pageSize)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          const rows = res?.content ?? [];
          const total = res?.page?.totalElements ?? rows.length;
          const pages = res?.page?.totalPages ?? (total > 0 ? 1 : 0);

          // If the last item on a later page was just resolved, step back to the previous page.
          if (rows.length === 0 && targetPage > 0 && total > 0) {
            this.loadPage(targetPage - 1);
            return;
          }

          this.heldTrades = rows;
          this.page = res?.page?.number ?? targetPage;
          this.totalElements = total;
          this.totalPages = pages;
          this.countChange.emit(this.totalElements);
        },
        error: (err) => {
          this.loadError = describeHttpError(
            err,
            'Held trades could not be loaded. Please try again.',
          );
        },
      });
    this.subscriptions.add(sub);
  }

  async answerTrade(
    trade: HeldTradeResponse,
    answer: HeldTradeAnswer,
  ): Promise<void> {
    if (trade.status !== 'HELD' || this.answeringId) return;
    const email = this.currentEmail();
    if (!email) return;

    const isSame = answer === 'SAME_TRADE';
    const confirmed = await this.confirmDialog.confirm({
      title: isSame
        ? 'Drop as already recorded?'
        : 'Record as a different trade?',
      message: isSame
        ? `Mark ${trade.stockCode} (${trade.transactionType} ${trade.quantity} @ ₹${trade.price} on ${trade.transactionDate}) as SAME_TRADE? It will be dropped while keeping its deduplication key, and waiting rows behind it will be released.`
        : `Record ${trade.stockCode} (${trade.transactionType} ${trade.quantity} @ ₹${trade.price} on ${trade.transactionDate}) as a distinct trade (DIFFERENT_TRADE)? Waiting rows behind it will be released in order.`,
      tone: isSame ? 'danger' : 'accent',
      confirmLabel: isSame ? 'Yes, same trade' : 'Yes, record trade',
    });
    if (!confirmed) return;

    this.answeringId = trade.id;
    this.answerOutcome = null;
    this.cdr.markForCheck();

    const sub = this.transactionService
      .answerHeldTrade(email, trade.id, answer)
      .pipe(
        finalize(() => {
          this.answeringId = null;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (summary) => {
          const text = (summary || '').trim();
          const hasNextHeld = text.toLowerCase().includes('held');
          this.answerOutcome = {
            tone: hasNextHeld ? 'warning' : 'success',
            title: isSame ? 'Marked as same trade' : 'Trade recorded',
            message:
              text ||
              (isSame
                ? 'Trade dropped as already recorded.'
                : 'Trade recorded and waiting rows released.'),
          };
          this.tradeResolved.emit();
          this.loadPage(this.page);
        },
        error: (err) => {
          const status =
            err && typeof err === 'object'
              ? (err as { status?: number }).status
              : 0;
          const fallback =
            status === 409
              ? 'Another trade was being recorded at the same moment; this answer was not applied — please try again.'
              : 'Your answer could not be saved. The trade remains held.';
          this.answerOutcome = {
            tone: 'danger',
            title:
              status === 409
                ? 'Concurrent trade collision'
                : 'Answer not applied',
            message: describeHttpError(err, fallback),
          };
        },
      });
    this.subscriptions.add(sub);
  }

  sourceLabel(source: string): string {
    return source === 'BROKER_IMPORT' ? 'Broker Import' : 'Manual / Template';
  }

  dismissOutcome(): void {
    this.answerOutcome = null;
  }

  private currentEmail(): string {
    return this.userEmail || this.authService.getUserEmail() || '';
  }
}

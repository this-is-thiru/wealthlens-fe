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
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';
import { TransactionService } from '@services/transaction.service';
import { describeHttpError } from '../../services/corporate-action.service';
import {
  AmendmentKind,
  TradeAmendmentRequest,
  TradeAmendmentResponse,
} from '@models/trade-amendment.model';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AlertComponent, AlertTone } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { InputComponent } from '@shared/ui/input/input.component';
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
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  readonly kindOptions = KIND_OPTIONS;
  readonly pageSize = 20;

  // Form state
  transactionId = '';
  kind: AmendmentKind = 'AMEND';
  reason = '';
  quantity = '';
  price = '';
  transactionDate = '';

  submitting = false;
  outcome: { tone: AlertTone; title: string; message: string } | null = null;

  // Audit history state
  amendments: TradeAmendmentResponse[] = [];
  page = 0;
  totalElements = 0;
  totalPages = 0;
  loading = false;
  loadError: string | null = null;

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
    if (this.isDemo || this.submitting) return false;
    if (!this.transactionId.trim() || !this.reason.trim()) return false;
    if (this.kind === 'AMEND') {
      return (
        this.quantity.trim() !== '' ||
        this.price.trim() !== '' ||
        this.transactionDate.trim() !== ''
      );
    }
    return true;
  }

  refresh(targetPage = this.page): void {
    const email = this.userEmail || this.authService.getUserEmail() || '';
    if (!email) return;

    this.loading = true;
    this.loadError = null;
    const sub = this.transactionService
      .getTradeAmendments(email, targetPage, this.pageSize)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          this.amendments = res?.content ?? [];
          this.page = res?.page?.number ?? targetPage;
          this.totalElements =
            res?.page?.totalElements ?? this.amendments.length;
          this.totalPages =
            res?.page?.totalPages ?? (this.totalElements > 0 ? 1 : 0);
        },
        error: (err) => {
          this.loadError = describeHttpError(
            err,
            'Could not load trade amendments.',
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
        message: `Transaction ${this.transactionId.trim()} will be marked voided and its holding rebuilt. This is audited and cannot be undone.`,
        tone: 'danger',
        confirmLabel: 'Void Trade',
      });
      if (!confirmed) return;
    }

    const request: TradeAmendmentRequest = {
      kind: this.kind,
      reason: this.reason.trim(),
    };
    if (this.kind === 'AMEND') {
      if (this.quantity.trim()) request.quantity = Number(this.quantity.trim());
      if (this.price.trim()) request.price = Number(this.price.trim());
      if (this.transactionDate.trim()) {
        request.transactionDate = this.transactionDate.trim();
      }
    }

    this.submitting = true;
    this.outcome = null;
    this.cdr.markForCheck();

    const sub = this.transactionService
      .amendTrade(email, this.transactionId.trim(), request)
      .pipe(
        finalize(() => {
          this.submitting = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          this.outcome = {
            tone: 'success',
            title:
              res.kind === 'VOID' ? 'Trade voided' : 'Trade amendment recorded',
            message: `Amendment ${res.id} recorded for transaction ${res.transactionId}.`,
          };
          this.transactionId = '';
          this.reason = '';
          this.quantity = '';
          this.price = '';
          this.transactionDate = '';
          this.refresh(0);
          this.amendmentApplied.emit();
        },
        error: (err) => {
          this.outcome = {
            tone: 'danger',
            title: 'Amendment failed',
            message: describeHttpError(err, 'Could not amend trade.'),
          };
        },
      });
    this.subscriptions.add(sub);
  }

  dismissOutcome(): void {
    this.outcome = null;
  }
}

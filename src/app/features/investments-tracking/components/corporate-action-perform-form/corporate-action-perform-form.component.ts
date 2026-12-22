import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CorporateActionService,
  describeHttpError,
} from '../../services/corporate-action.service';
import { AuthService } from '@services/auth.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { BrokerName } from '@models/corporate-action.model';
import { PerformedAction } from '@models/corporate-action.model';
import { rewriteSkippedReason } from '../../utils/rewrite-skipped-reason.util';

type BrokerChoice = BrokerName | 'ALL';

const QUARTERS = [
  { label: 'Q1 · Jan – Mar', value: 'JANUARY', range: ['Jan', 'Mar'] },
  { label: 'Q2 · Apr – Jun', value: 'APRIL', range: ['Apr', 'Jun'] },
  { label: 'Q3 · Jul – Sep', value: 'JULY', range: ['Jul', 'Sep'] },
  { label: 'Q4 · Oct – Dec', value: 'OCTOBER', range: ['Oct', 'Dec'] },
];

@Component({
  selector: 'app-corporate-action-perform-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    AlertComponent,
    SelectComponent,
  ],
  templateUrl: './corporate-action-perform-form.component.html',
})
export class CorporateActionPerformFormComponent implements OnDestroy {
  @Input() userEmail = '';
  /** Holdings changed (corporate actions applied), so the parent should refresh blockers. */
  @Output() actionApplied = new EventEmitter<void>();
  /** User asked to see the pending trades needing attention after a SKIPPED outcome. */
  @Output() viewPendingTrades = new EventEmitter<void>();

  private readonly corporateActionService = inject(CorporateActionService);
  private readonly authService = inject(AuthService);
  private readonly subscriptions = new Subscription();

  quarters = QUARTERS;
  performMonth = QUARTERS[Math.floor(new Date().getMonth() / 3)].value;
  performYear = new Date().getFullYear();
  performBroker: BrokerChoice = 'ALL';
  readonly isPerforming = signal(false);
  readonly performResult = signal<PerformedAction[] | null>(null);
  readonly performError = signal<string | null>(null);

  years = Array.from({ length: new Date().getFullYear() - 2014 }, (_, i) => {
    const year = new Date().getFullYear() - i;
    return { label: String(year), value: year };
  });

  readonly yearOptions: SelectOption<number>[] = this.years;
  readonly quarterOptions: SelectOption<string>[] = QUARTERS.map((q) => ({
    label: q.label,
    value: q.value,
  }));

  readonly brokers: { label: string; value: BrokerChoice }[] = [
    { label: 'All brokers', value: 'ALL' },
    { label: 'Zerodha', value: 'ZERODHA' },
    { label: 'Upstox', value: 'UPSTOX' },
    { label: 'Fyers', value: 'FYERS' },
  ];
  readonly brokerOptions: SelectOption<BrokerChoice>[] = this.brokers;

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get quarterLabel(): string {
    const q = QUARTERS.find((x) => x.value === this.performMonth);
    return q ? `${q.range[0]} – ${q.range[1]} ${this.performYear}` : '';
  }

  get brokerLabel(): string {
    return (
      this.brokers.find((b) => b.value === this.performBroker)?.label ?? ''
    );
  }

  rewriteReason(reason: string | null | undefined): string {
    return rewriteSkippedReason(reason);
  }

  performActions(): void {
    const email = this.currentEmail();
    if (!email) return;

    const allBrokers = this.performBroker === 'ALL';
    const payload = {
      month: this.performMonth,
      year: Number(this.performYear),
      brokerName: allBrokers ? undefined : (this.performBroker as BrokerName),
    };

    this.isPerforming.set(true);
    this.performResult.set(null);
    this.performError.set(null);
    const sub = this.corporateActionService
      .performBatchCorporateActions(email, payload, allBrokers)
      .pipe(
        finalize(() => {
          this.isPerforming.set(false);
        }),
      )
      .subscribe({
        next: (result) => {
          this.performResult.set(result?.actions ?? []);
          this.actionApplied.emit();
        },
        error: (err) => {
          const isConflict = (err as { status?: number })?.status === 409;
          this.performError.set(
            describeHttpError(
              err,
              isConflict
                ? 'Another trade was being recorded at the same moment — please try again.'
                : 'Check the quarter, year and broker, then try again.',
            ),
          );
        },
      });
    this.subscriptions.add(sub);
  }

  dismissResult(): void {
    this.performResult.set(null);
  }

  dismissError(): void {
    this.performError.set(null);
  }

  private currentEmail(): string {
    return this.userEmail || this.authService.getUserEmail() || '';
  }
}

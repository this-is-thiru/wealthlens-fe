import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  ProfitAndLossResponse,
  financialYearsSince,
  summariseProfit,
} from '../../models/profit-and-loss.model';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';

/** Realised profit from the server, for one account holder and one financial year. */
@Component({
  selector: 'app-profit-and-loss-panel',
  standalone: true,
  imports: [
    DecimalPipe,
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    AlertComponent,
    ButtonComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './profit-and-loss-panel.component.html',
})
export class ProfitAndLossPanelComponent implements OnInit {
  private readonly api = inject(PortfolioAnalyticsApiService);
  private readonly holdersService = inject(AccountHolderService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  /** Date of the first known trade (`yyyy-MM-dd`); the year list starts there. */
  @Input() earliestTradeDate: string | null = null;

  readonly yearOptions = signal<SelectOption<string>[]>([]);
  readonly holderOptions = signal<SelectOption<string>[]>([]);
  readonly financialYear = signal('');
  /** Empty means the login's own holder, which is also the server's default. */
  readonly accountHolderId = signal('');

  readonly answer = signal<ProfitAndLossResponse | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly summary = computed(() => {
    const answer = this.answer();
    return answer ? summariseProfit(answer) : null;
  });

  ngOnInit(): void {
    const years = financialYearsSince(this.earliestTradeDate);
    this.yearOptions.set(years.map((y) => ({ label: y, value: y })));
    this.financialYear.set(years[0]);
    this.holdersService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (holders) => this.holderOptions.set(this.toOptions(holders)),
        // The login's own figures still load without the list.
        error: () => this.holderOptions.set(this.toOptions([])),
      });
    this.load();
  }

  setYear(year: string): void {
    this.financialYear.set(year);
    this.load();
  }

  setHolder(id: string): void {
    this.accountHolderId.set(id);
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.answer.set(null);
    this.request = this.api
      .getProfitAndLoss(
        this.financialYear(),
        this.accountHolderId() || undefined,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.answer.set(res);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(
            extractErrorMessage(err, 'Could not load your realised profit.'),
          );
          this.loading.set(false);
        },
      });
  }

  private toOptions(holders: AccountHolderResponse[]): SelectOption<string>[] {
    const own = holders.find((h) => h.own);
    return [
      { label: own?.name ?? 'Self', value: '' },
      ...holders
        .filter((h) => !h.own)
        .map((h) => ({ label: h.name, value: h.id })),
    ];
  }
}

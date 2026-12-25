import { CommonModule, DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import {
  MarketPriceEntry,
  XirrResponse,
} from '../../models/portfolio-analytics-api.models';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';
import { HoldingRow } from '../../services/portfolio-analytics.service';

@Component({
  selector: 'app-xirr-calculator-panel',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
  ],
  template: `
    <section
      class="border border-border rounded-xl bg-surface-alt p-4 sm:p-5 space-y-4"
      aria-labelledby="xirr-panel-heading"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <lucide-icon
              name="Calculator"
              class="w-4 h-4 text-accent shrink-0"
              aria-hidden="true"
            ></lucide-icon>
            <h3
              id="xirr-panel-heading"
              class="text-xs font-bold text-white uppercase tracking-wider"
            >
              XIRR Return
            </h3>
            @if (result(); as result) {
              <ui-badge
                [tone]="result.includesOpenPositions ? 'accent' : 'info'"
              >
                {{
                  result.includesOpenPositions
                    ? 'Portfolio XIRR (includes open positions)'
                    : 'Realized-only XIRR'
                }}
              </ui-badge>
              <ui-badge [tone]="result.converged ? 'accent' : 'warning'">
                {{ result.converged ? 'Converged' : 'Did not converge' }}
              </ui-badge>
            } @else {
              <ui-badge tone="info">Realized-only XIRR</ui-badge>
            }
          </div>
          <p class="text-xs text-text-secondary">
            Defaults to closed/realized cash flows. Unpriced open holdings are
            excluded until you provide their current market price.
          </p>
        </div>

        <div class="flex items-center gap-2">
          @if (openHoldings.length > 0) {
            <ui-button
              variant="secondary"
              size="sm"
              (click)="showPriceEditor = !showPriceEditor"
            >
              <lucide-icon
                [name]="showPriceEditor ? 'X' : 'Sliders'"
                class="w-3.5 h-3.5"
              ></lucide-icon>
              {{
                showPriceEditor
                  ? 'Hide current prices'
                  : 'Include open positions'
              }}
            </ui-button>
          }
        </div>
      </div>

      @if (loading()) {
        <div
          class="flex items-center gap-2 text-xs text-text-secondary py-2"
          role="status"
          aria-live="polite"
        >
          <lucide-icon
            name="RotateCw"
            class="w-4 h-4 animate-spin text-accent"
            aria-hidden="true"
          ></lucide-icon>
          Calculating XIRR...
        </div>
      } @else if (errorMessage(); as errorMessage) {
        <div
          class="rounded-lg border border-danger/30 bg-danger/10 p-3 flex flex-wrap items-center justify-between gap-3"
          role="alert"
        >
          <div class="flex items-center gap-2 text-xs text-danger">
            <lucide-icon
              name="AlertCircle"
              class="w-4 h-4 shrink-0"
              aria-hidden="true"
            ></lucide-icon>
            <span>{{ errorMessage }}</span>
          </div>
          <ui-button variant="secondary" size="sm" (click)="retryLastRequest()">
            Retry
          </ui-button>
        </div>
      } @else if (result(); as result) {
        <div class="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <div
            class="text-2xl font-extrabold tracking-tight tabular-nums"
            [ngClass]="
              !result.converged
                ? 'text-text-muted'
                : result.xirrPercentage >= 0
                  ? 'text-success'
                  : 'text-danger'
            "
          >
            @if (result.converged) {
              {{ result.xirrPercentage | number: '1.2-2' }}%
            } @else {
              —
            }
          </div>
          <div
            class="flex flex-wrap items-center gap-4 text-xs text-text-muted"
          >
            <span>Cash flows: {{ result.cashFlowsCount }}</span>
            <span>As of: {{ result.calculationDate }}</span>
          </div>
        </div>

        @if (result.message) {
          <div
            class="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning flex items-start gap-2"
          >
            <lucide-icon
              name="Info"
              class="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            ></lucide-icon>
            <span>{{ result.message }}</span>
          </div>
        }
      }

      @if (showPriceEditor && openHoldings.length > 0) {
        <div class="border-t border-divider pt-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-text-secondary">
              Enter current market price (₹) for any open holdings you want
              included in XIRR. Leave blank to exclude that holding.
            </p>
            <div class="flex items-center gap-2">
              <ui-button
                variant="secondary"
                size="sm"
                [disabled]="loading()"
                (click)="resetToRealizedOnly()"
              >
                Reset to Realized-only
              </ui-button>
              <ui-button
                variant="primary"
                size="sm"
                [disabled]="loading()"
                (click)="calculateWithPrices()"
              >
                Calculate XIRR
              </ui-button>
            </div>
          </div>

          @if (validationError) {
            <div
              class="rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger"
              role="alert"
            >
              {{ validationError }}
            </div>
          }

          <div class="overflow-x-auto rounded-lg border border-divider">
            <table class="w-full text-xs text-left">
              <thead class="bg-surface text-text-muted uppercase text-2xs">
                <tr>
                  <th scope="col" class="px-3 py-2">Holding</th>
                  <th scope="col" class="px-3 py-2 text-right">Net Qty</th>
                  <th scope="col" class="px-3 py-2 text-right">Avg Buy (₹)</th>
                  <th scope="col" class="px-3 py-2 text-right">
                    Current Price (₹)
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-divider">
                @for (h of openHoldings; track h.stockCode; let i = $index) {
                  <tr class="hover:bg-surface/40">
                    <td class="px-3 py-2">
                      <div class="font-semibold text-white">
                        {{ h.stockName || h.stockCode }}
                      </div>
                      <div class="text-2xs text-text-muted font-mono uppercase">
                        {{ h.stockCode }}
                      </div>
                    </td>
                    <td
                      class="px-3 py-2 text-right text-text-secondary tabular-nums"
                    >
                      {{ h.netHeld | number: '1.0-4' }}
                    </td>
                    <td
                      class="px-3 py-2 text-right text-text-secondary tabular-nums"
                    >
                      ₹{{ h.avgPrice | number: '1.2-2' }}
                    </td>
                    <td class="px-3 py-2 text-right">
                      <label [for]="'xirr-price-' + i" class="sr-only">
                        Current market price for {{ h.stockCode }}
                      </label>
                      <input
                        [id]="'xirr-price-' + i"
                        type="number"
                        min="0.01"
                        step="any"
                        placeholder="Optional"
                        [ngModel]="priceInputs[h.stockCode]"
                        (ngModelChange)="onPriceChange(h.stockCode, $event)"
                        class="w-28 px-2.5 py-1 text-right text-xs rounded-lg bg-surface-hover border border-border text-white placeholder-text-disabled focus:ring-1 focus:ring-accent focus:outline-none tabular-nums"
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </section>
  `,
})
export class XirrCalculatorPanelComponent implements OnInit, OnChanges {
  private readonly api = inject(PortfolioAnalyticsApiService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() holdings: HoldingRow[] = [];
  @Input() isDemo = false;
  @Input() initialRealized?: Observable<XirrResponse>;
  private request?: Subscription;

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  validationError: string | null = null;
  readonly result = signal<XirrResponse | null>(null);
  showPriceEditor = false;
  priceInputs: Record<string, string> = {};

  private lastRequestPrices: MarketPriceEntry[] = [];

  get openHoldings(): HoldingRow[] {
    const seen = new Set<string>();
    const unique: HoldingRow[] = [];
    for (const h of this.holdings) {
      if (h.netHeld > 0 && h.stockCode && !seen.has(h.stockCode)) {
        seen.add(h.stockCode);
        unique.push(h);
      }
    }
    return unique;
  }

  ngOnInit(): void {
    this.fetchXirr([], this.initialRealized);
  }

  ngOnChanges(changes: SimpleChanges): void {
    const snapshot = changes['initialRealized'];
    if (snapshot && !snapshot.firstChange) {
      this.result.set(null);
      this.fetchXirr([], this.initialRealized);
    }
  }

  onPriceChange(stockCode: string, value: string | number | null): void {
    this.validationError = null;
    this.priceInputs[stockCode] =
      value === null || value === undefined ? '' : String(value);
  }

  calculateWithPrices(): void {
    this.validationError = null;
    const entries: MarketPriceEntry[] = [];
    const seen = new Set<string>();

    for (const h of this.openHoldings) {
      const raw = (this.priceInputs[h.stockCode] ?? '').trim();
      if (!raw) {
        continue;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        this.validationError = `Enter a valid positive price for ${h.stockCode}.`;
        return;
      }
      if (seen.has(h.stockCode)) {
        this.validationError = `Duplicate stock code ${h.stockCode} is not allowed.`;
        return;
      }
      seen.add(h.stockCode);
      entries.push({ stockCode: h.stockCode, price: parsed });
    }

    this.fetchXirr(entries);
  }

  resetToRealizedOnly(): void {
    this.priceInputs = {};
    this.validationError = null;
    this.fetchXirr([]);
  }

  retryLastRequest(): void {
    this.fetchXirr(this.lastRequestPrices);
  }

  private fetchXirr(
    currentPrices: MarketPriceEntry[],
    initial?: Observable<XirrResponse>,
  ): void {
    this.request?.unsubscribe();
    this.lastRequestPrices = currentPrices;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.request = (initial ?? this.api.calculateXirr({ currentPrices }))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.result.set(res);
          this.loading.set(false);
        },
        error: (err) => {
          this.errorMessage.set(
            extractErrorMessage(
              err,
              'Failed to calculate XIRR. Please try again.',
            ),
          );
          this.loading.set(false);
        },
      });
  }
}

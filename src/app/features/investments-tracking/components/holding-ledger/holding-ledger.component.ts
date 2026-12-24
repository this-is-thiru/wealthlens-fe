import { Component, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe } from '@angular/common';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import { HoldingEntry } from '../../models/portfolio-workflows.model';

@Component({
  selector: 'app-holding-ledger',
  imports: [CurrencyPipe],
  template: `
    <details
      #panel
      (toggle)="panel.open && load(0)"
      class="rounded-xl border border-divider bg-surface p-5 text-text-primary"
    >
      <summary class="cursor-pointer font-semibold">Holding history</summary>
      <div class="my-3 flex justify-between text-sm text-text-secondary">
        Trades, movements and transfers, newest first
        <button
          type="button"
          class="text-accent"
          [disabled]="busy()"
          (click)="load(0)"
        >
          Refresh
        </button>
      </div>
      @if (busy()) {
        <p role="status">Loading history…</p>
      } @else if (error()) {
        <p role="alert">{{ error() }}</p>
      } @else if (rows().length) {
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left whitespace-nowrap">
            <thead class="text-text-muted">
              <tr>
                @for (
                  label of [
                    'Date',
                    'Instrument',
                    'Entry',
                    'Broker',
                    'Quantity',
                    'Unit price / cost',
                    'Charges',
                    'Cash flow',
                  ];
                  track label
                ) {
                  <th class="p-2">{{ label }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.kind + row.id) {
                <tr class="border-t border-divider">
                  <td class="p-2">{{ row.date }}</td>
                  <td class="p-2">
                    {{ row.stockCode }}
                    <div class="text-xs text-text-muted">
                      {{ row.stockName }}
                    </div>
                  </td>
                  <td class="p-2">
                    {{ row.kind }} {{ row.direction }}
                    <div class="text-xs text-text-muted">
                      {{
                        row.reasonCode ||
                          row.corporateActionType ||
                          row.tradeNature
                      }}
                    </div>
                  </td>
                  <td class="p-2">
                    @if (row.kind === 'TRANSFER') {
                      {{ row.fromBroker }} → {{ row.toBroker }}
                    } @else {
                      {{ row.brokerName }}
                    }
                  </td>
                  <td class="p-2">{{ row.quantity }}</td>
                  <td class="p-2">
                    {{
                      (row.price | currency: 'INR' : 'symbol' : '1.2-6') ?? '—'
                    }}
                  </td>
                  <td class="p-2">
                    {{ (row.charges | currency: 'INR') ?? '—' }}
                  </td>
                  <td class="p-2">
                    @switch (row.cashRecord) {
                      @case ('NONE') {
                        No cash flow
                      }
                      @case ('RECORDED') {
                        {{ row.cashFlowRupees | currency: 'INR' }}
                      }
                      @default {
                        Not recorded
                      }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (pages() > 1) {
          <div class="mt-4 flex justify-end gap-4 text-sm">
            <button
              class="text-accent disabled:opacity-40"
              [disabled]="page() === 0"
              (click)="load(page() - 1)"
            >
              Previous
            </button>
            Page {{ page() + 1 }} of {{ pages() }}
            <button
              class="text-accent disabled:opacity-40"
              [disabled]="page() + 1 >= pages()"
              (click)="load(page() + 1)"
            >
              Next
            </button>
          </div>
        }
      } @else {
        <p>No holding entries available.</p>
      }
    </details>
  `,
})
export class HoldingLedgerComponent {
  private readonly api = inject(PortfolioWorkflowsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly rows = signal<HoldingEntry[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly page = signal(0);
  readonly pages = signal(0);
  load(page: number) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .getHoldingEntries(page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.rows.set(res.content);
          this.page.set(res.page.number);
          this.pages.set(res.page.totalPages);
          this.busy.set(false);
        },
        error: (err) => {
          this.error.set(
            extractErrorMessage(err, 'Unable to load holding history.'),
          );
          this.busy.set(false);
        },
      });
  }
}

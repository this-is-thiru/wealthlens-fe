import { Component, Input, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AssetHoldingResponse } from '@models/asset-request.model';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import { HoldingEntryResponse as HoldingEntry } from '../../models/holding-entry.model';

@Component({
  selector: 'app-holding-ledger',
  imports: [CurrencyPipe, NgTemplateOutlet],
  template: `
    @if (linked) {
      <ng-container [ngTemplateOutlet]="history" />
    } @else {
      <details
        #panel
        (toggle)="panel.open && load(0)"
        class="rounded-xl border border-divider bg-surface p-5 text-text-primary"
      >
        <summary class="cursor-pointer font-semibold">Holding history</summary>
        <ng-container [ngTemplateOutlet]="history" />
      </details>
    }
    <ng-template #history>
      <div class="my-3 flex justify-between text-sm text-text-secondary">
        {{
          linked
            ? 'Acquisitions for this holding'
            : 'Trades, movements and transfers, newest first'
        }}
        <button
          type="button"
          class="text-accent"
          [disabled]="busy()"
          (click)="load(page())"
        >
          Refresh
        </button>
      </div>
      @if (missing() && !busy()) {
        <p role="alert" class="text-warning">
          Some acquisition details could not be loaded. Refresh to retry.
        </p>
      }
      @if (busy()) {
        <p role="status">Loading history…</p>
      } @else if (error()) {
        <p role="alert">{{ error() }}</p>
      } @else if (rows().length || missing()) {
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
        @if (!missing()) {
          <p>No holding entries available.</p>
        }
      }
    </ng-template>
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
  linked?: NonNullable<AssetHoldingResponse['acquisitions']>;
  readonly missing = signal(false);
  private request?: Subscription;
  @Input() set acquisitions(value: AssetHoldingResponse['acquisitions']) {
    this.request?.unsubscribe();
    this.linked = value;
    this.busy.set(false);
    if (value?.length) this.load(0);
  }
  private acquisitionPage(page: number) {
    const size = 10;
    const links = this.linked ?? [];
    const slice = links.slice(page * size, (page + 1) * size);
    return forkJoin(
      slice.map((link) =>
        this.api.getHoldingEntry(link.id).pipe(
          map((entry) =>
            entry.kind === link.kind && entry.id === link.id ? entry : null,
          ),
          catchError(() => of(null)),
        ),
      ),
    ).pipe(
      map((entries) => {
        this.missing.set(entries.includes(null));
        return {
          content: entries.filter((entry) => entry !== null),
          page: { number: page, totalPages: Math.ceil(links.length / size) },
        };
      }),
    );
  }
  load(page: number) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.missing.set(false);
    const source = this.linked
      ? this.acquisitionPage(page)
      : this.api.getHoldingEntries(page);
    this.request = source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

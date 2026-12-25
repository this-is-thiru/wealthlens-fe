import { Component, Input, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { from, mergeMap, of, Subscription, toArray } from 'rxjs';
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
        (toggle)="panel.open && !historyLoaded && load(0)"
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
          (click)="load(page(), !missing())"
        >
          {{ missing() ? 'Retry missing entries' : 'Refresh' }}
        </button>
      </div>
      @if (missing() && !busy()) {
        <p role="alert" class="text-warning">
          Some acquisition details could not be loaded. Retry the missing
          entries.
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
              @for (row of rows(); track $index) {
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
  historyLoaded = false;
  // Scope successful detail reads to this expansion and its current set of acquisition links.
  private readonly entries = new Map<string, HoldingEntry>();
  @Input() set acquisitions(value: AssetHoldingResponse['acquisitions']) {
    this.request?.unsubscribe();
    this.entries.clear();
    this.historyLoaded = false;
    this.rows.set([]);
    this.missing.set(false);
    this.error.set('');
    this.page.set(0);
    this.pages.set(0);
    this.linked = value;
    this.busy.set(false);
    if (value?.length) this.load(0);
  }
  private acquisitionPage(page: number, refresh: boolean) {
    const links = this.linked ?? [];
    const size = 10;
    const slice = links.slice(page * size, (page + 1) * size);
    const keyOf = (link: Pick<HoldingEntry, 'kind' | 'id'>) =>
      link.kind + ':' + link.id;
    if (refresh) for (const link of slice) this.entries.delete(keyOf(link));
    const needed = new Set(
      slice
        .filter((link) => !this.entries.has(keyOf(link)))
        .map((link) => link.id),
    );
    // There is no batch endpoint. Bound parallel reads, then restore the original link order.
    return from(needed).pipe(
      mergeMap(
        (id) =>
          this.api.getHoldingEntry(id).pipe(
            map((entry) =>
              entry.id === id &&
              slice.some((link) => link.id === id && link.kind === entry.kind)
                ? entry
                : null,
            ),
            catchError(() => of(null)),
          ),
        4,
      ),
      toArray(),
      map((results) => {
        for (const entry of results)
          if (entry) this.entries.set(keyOf(entry), entry);
        const content: HoldingEntry[] = [];
        for (const link of slice) {
          const entry = this.entries.get(keyOf(link));
          if (entry?.kind === link.kind) content.push(entry);
        }
        this.missing.set(content.length !== slice.length);
        // Keep up to three pages of details while the row stays open.
        while (this.entries.size > 30)
          this.entries.delete(this.entries.keys().next().value!);
        return {
          content,
          page: { number: page, totalPages: Math.ceil(links.length / size) },
        };
      }),
    );
  }
  load(page: number, refresh = false) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.missing.set(false);
    const source = this.linked
      ? this.acquisitionPage(page, refresh)
      : this.api.getHoldingEntries(page);
    this.request = source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.historyLoaded = true;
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

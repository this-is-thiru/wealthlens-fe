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
import { EMPTY, Observable, Subject, Subscription, of, map } from 'rxjs';
import { catchError, debounceTime, switchMap } from 'rxjs/operators';
import { HoldingLedgerComponent } from '../holding-ledger/holding-ledger.component';
import { TransactionsResponse } from '@models/transactions-response.model';
import {
  AssetHoldingResponse,
  HoldingsWithMeta,
} from '@models/asset-request.model';
import {
  PortfolioQueryFilter,
  TransactionService,
} from '@services/transaction.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { NotificationService } from '@services/notification.service';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';

import { HoldingLotEvidence } from '@models/asset-request.model';
import { formatCostEvidence } from '../../models/portfolio-workflows.model';

export interface PortfolioStockRow {
  rowKey: string;
  stockCode: string;
  stockName: string;
  assetType: string;
  brokerName: string;
  accountHolder: string;
  accountHolderId: string;
  exchangeName?: string;
  segment?: string;
  acquisitions?: AssetHoldingResponse['acquisitions'];
  maturityDate?: string;
  oldestDaysHeld?: number | null;
  quantity: number;
  totalInvested: number;
  avgPrice: number;
  brokerCharges?: number;
  miscCharges?: number;
  lots: HoldingLotEvidence[];
}

interface FilterRequest {
  source$: Observable<HoldingsWithMeta>;
  errorFallback: string;
}

const ASSET_TYPE_LABELS: Record<string, string> = {
  EQUITY: 'Equity',
  MUTUAL_FUND: 'Mutual Fund',
  BOND: 'Bond',
  GOLD_BOND: 'Gold Bond',
  FD: 'Fixed Deposit',
  INSURANCE: 'Insurance',
  LAND_OR_BUILDING: 'Land / Building',
};

@Component({
  selector: 'app-portfolio-stocks',
  standalone: true,
  imports: [
    HoldingLedgerComponent,
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    TableModule,
    SelectModule,
    SkeletonModule,
    TooltipDirective,
    AlertComponent,
    ButtonComponent,
    BadgeComponent,
    DatePickerComponent,
    EmptyStateComponent,
  ],
  templateUrl: './portfolio-stocks.component.html',
})
export class PortfolioStocksComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';
  @Output() holdingsLoaded = new EventEmitter<number>();

  private readonly transactionService = inject(TransactionService);
  private readonly notificationService = inject(NotificationService);
  private readonly subscriptions = new Subscription();
  private readonly searchInput$ = new Subject<void>();
  private readonly filterRequest$ = new Subject<FilterRequest | null>();

  private snapshotRequest?: Subscription;
  private snapshot?: { email: string; heldTradesCount: number };
  private activeFilter?: { key: string; rows?: PortfolioStockRow[] };
  private readonly tradeRequests = new Map<string, Subscription>();
  readonly tradePages = signal<
    Record<string, { number: number; totalPages: number }>
  >({});

  readonly holdings = signal<PortfolioStockRow[]>([]);
  readonly filteredHoldings = signal<PortfolioStockRow[]>([]);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly loadError = signal<string | null>(null);
  filterError: string | null = null;
  /** Count from backend `X-Held-Trades` response header; non-blocking warning when > 0 (`P3`, `Q3`). */
  readonly heldTradesHeaderCount = signal(0);

  readonly formatEvidence = formatCostEvidence;
  expandedRows: Record<string, boolean> = {};
  readonly stockTransactions = signal<Record<string, TransactionsResponse[]>>(
    {},
  );
  readonly tradeErrors = signal<Record<string, boolean>>({});
  readonly loadingStockTransactions = signal<Record<string, boolean>>({});
  expandedTxnTypeFilter: Record<string, '' | 'BUY' | 'SELL'> = {};

  searchQuery = '';
  filterAssetType: string | null = null;
  filterBroker: string | null = null;
  filterHolder: string | null = null;
  filterStartDate = '';
  filterEndDate = '';
  readonly availableAssetTypes = signal<string[]>([]);
  readonly availableBrokers = signal<string[]>([]);
  readonly availableHolders = signal<string[]>([]);

  get hasActiveFilters(): boolean {
    return Boolean(
      this.searchQuery ||
      this.filterAssetType ||
      this.filterBroker ||
      this.filterHolder ||
      this.filterStartDate ||
      this.filterEndDate,
    );
  }

  formatHoldingAge(days: number | null | undefined): string {
    if (days == null || !Number.isFinite(days) || days < 0) return '';
    return `${days}d`;
  }

  get isDemoUser(): boolean {
    return this.userEmail === 'demo@wealthlens.com';
  }

  formatAssetType(assetType: string | null | undefined): string {
    if (!assetType) return '—';
    return ASSET_TYPE_LABELS[assetType] ?? assetType.replaceAll('_', ' ');
  }

  getFilteredTransactions(rowKey: string): TransactionsResponse[] {
    const txns = this.stockTransactions()[rowKey] || [];
    const typeFilter = this.expandedTxnTypeFilter[rowKey] || '';
    if (!typeFilter) return txns;
    return txns.filter((t) => t.transactionType === typeFilter);
  }

  setExpandedTxnTypeFilter(
    stock: PortfolioStockRow,
    type: '' | 'BUY' | 'SELL',
  ): void {
    if ((this.expandedTxnTypeFilter[stock.rowKey] || '') === type) return;
    this.expandedTxnTypeFilter[stock.rowKey] = type;
    if (!this.isDemoUser) this.loadTrades(stock, 0);
  }

  ngOnInit(): void {
    this.setupStreams();
    this.loadHoldings();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.searchInput$.complete();
    this.filterRequest$.complete();
  }

  private streamsInitialized = false;

  private setupStreams(): void {
    if (this.streamsInitialized) return;
    this.streamsInitialized = true;

    this.subscriptions.add(
      this.searchInput$.pipe(debounceTime(250)).subscribe(() => {
        this.applyFilters();
      }),
    );

    this.subscriptions.add(
      this.filterRequest$
        .pipe(
          switchMap((req) =>
            !req
              ? EMPTY
              : req.source$.pipe(
                  catchError((err) => {
                    this.activeFilter = undefined;
                    this.loading.set(false);
                    this.loadError.set(
                      extractErrorMessage(err, req.errorFallback),
                    );
                    return of(null);
                  }),
                ),
          ),
        )
        .subscribe((result) => {
          if (!result) return;
          this.heldTradesHeaderCount.set(result.heldTradesCount);
          const mapped = this.mapHoldingsRows(result.holdings);
          if (this.activeFilter) this.activeFilter.rows = mapped;
          this.filteredHoldings.set(this.applyClientRefinement(mapped));
          this.loading.set(false);
        }),
    );
  }

  onSearchInput(): void {
    this.setupStreams();
    this.searchInput$.next();
  }

  /** Clear drill-down transaction cache & expanded state so refreshed holdings never show stale trades. */
  refresh(): void {
    for (const request of this.tradeRequests.values()) request.unsubscribe();
    this.tradeRequests.clear();
    this.tradePages.set({});
    this.tradeErrors.set({});
    this.stockTransactions.set({});
    this.loadingStockTransactions.set({});
    this.expandedRows = {};
    this.expandedTxnTypeFilter = {};
    this.loadHoldings();
  }

  private clearServerFilter(): void {
    if (!this.activeFilter) return;
    this.activeFilter = undefined;
    this.filterRequest$.next(null);
    this.loading.set(!!this.snapshotRequest && !this.snapshotRequest.closed);
  }

  private reuseFilter(key: string): boolean {
    if (this.activeFilter?.key !== key) {
      this.activeFilter = { key };
      return false;
    }
    // Text is a local refinement, including while the matching server read is pending.
    if (this.activeFilter.rows)
      this.filteredHoldings.set(
        this.applyClientRefinement(this.activeFilter.rows),
      );
    return true;
  }

  applyFilters(): void {
    this.setupStreams();

    if (!this.userEmail) {
      this.filteredHoldings.set(this.applyClientRefinement(this.holdings()));
      return;
    }

    const startDate = this.filterStartDate.trim();
    const endDate = this.filterEndDate.trim();
    if ((startDate && !endDate) || (!startDate && endDate)) {
      this.clearServerFilter();
      this.filterError =
        'Select both From and To dates to filter by date range.';
      return;
    }
    if (startDate && endDate && startDate > endDate) {
      this.clearServerFilter();
      this.filterError = 'From date cannot be later than To date.';
      return;
    }
    this.filterError = null;

    if (startDate && endDate) {
      if (
        this.reuseFilter(JSON.stringify([this.userEmail, startDate, endDate]))
      )
        return;
      this.loading.set(true);
      this.loadError.set(null);
      this.filterRequest$.next({
        source$: this.transactionService.searchStocksByDateRangeWithMeta(
          this.userEmail,
          startDate,
          endDate,
        ),
        errorFallback: 'Failed to search portfolio stocks by date range.',
      });
      return;
    }

    const queryFilters = this.buildServerQueryFilters();
    if (queryFilters.length === 0) {
      this.clearServerFilter();
      if (this.snapshot)
        this.heldTradesHeaderCount.set(this.snapshot.heldTradesCount);
      this.loadError.set(null);
      this.filteredHoldings.set(this.applyClientRefinement(this.holdings()));
      return;
    }

    if (this.reuseFilter(JSON.stringify([this.userEmail, queryFilters])))
      return;
    this.loading.set(true);
    this.loadError.set(null);
    this.filterRequest$.next({
      source$: this.transactionService.searchAssetsWithMeta(
        this.userEmail,
        queryFilters,
      ),
      errorFallback: 'Failed to search portfolio assets.',
    });
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.filterAssetType = null;
    this.filterBroker = null;
    this.filterHolder = null;
    this.filterStartDate = '';
    this.filterEndDate = '';
    this.loadError.set(null);
    this.filterError = null;
    if (this.snapshot?.email === this.userEmail) this.applyFilters();
    else this.loadHoldings();
  }

  exportHoldings(): void {
    if (!this.userEmail || this.exporting()) return;
    if (this.isDemoUser) {
      this.notificationService.addNotification(
        'Demo mode',
        'Exporting portfolio holdings is disabled in read-only guest session.',
        'info',
      );
      return;
    }

    this.exporting.set(true);
    const sub = this.transactionService
      .exportPortfolioStocks(this.userEmail, this.buildServerQueryFilters())
      .subscribe({
        next: ({ blob, filename }) => {
          this.exporting.set(false);
          this.triggerDownload(blob, filename);
          this.notificationService.addNotification(
            'Export ready',
            `Downloaded ${filename}.`,
            'success',
          );
        },
        error: (err) => {
          this.exporting.set(false);
          this.notificationService.addNotification(
            'Export failed',
            extractErrorMessage(err, 'Could not export portfolio holdings.'),
            'error',
          );
        },
      });
    this.subscriptions.add(sub);
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  private buildServerQueryFilters(): PortfolioQueryFilter[] {
    const filters: PortfolioQueryFilter[] = [];
    if (this.filterAssetType) {
      filters.push({
        filterKey: 'asset_type',
        operation: 'EQUALS',
        value: this.filterAssetType,
        isDateField: false,
      });
    }
    if (this.filterBroker) {
      filters.push({
        filterKey: 'broker_name',
        operation: 'EQUALS',
        value: this.filterBroker,
        isDateField: false,
      });
    }
    if (this.filterHolder) {
      const matched = this.holdings().find(
        (h) => h.accountHolder === this.filterHolder && h.accountHolderId,
      );
      if (matched?.accountHolderId) {
        filters.push({
          filterKey: 'account_holder_id',
          operation: 'EQUALS',
          value: matched.accountHolderId,
          isDateField: false,
        });
      }
    }
    return filters;
  }

  private applyClientRefinement(
    rows: PortfolioStockRow[],
  ): PortfolioStockRow[] {
    const q = (this.searchQuery || '').toLowerCase().trim();
    const filtered = rows.filter((h) => {
      if (q) {
        const haystack =
          `${h.stockName} ${h.stockCode} ${h.assetType} ${this.formatAssetType(h.assetType)} ${h.brokerName} ${h.accountHolder}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (this.filterAssetType && h.assetType !== this.filterAssetType) {
        return false;
      }
      if (this.filterBroker && h.brokerName !== this.filterBroker) {
        return false;
      }
      if (this.filterHolder && h.accountHolder !== this.filterHolder) {
        return false;
      }
      return true;
    });
    return filtered;
  }

  private mapHoldingsRows(
    holdings: AssetHoldingResponse[],
  ): PortfolioStockRow[] {
    const data = Array.isArray(holdings) ? holdings : [];
    const grouped = new Map<string, PortfolioStockRow>();

    for (const d of data) {
      const held = Number(d.quantity ?? 0);
      // Exclude fully sold / zero-quantity lots (POST /assets/search can return 0-qty lots)
      if (!Number.isFinite(held) || held <= 0) {
        continue;
      }

      const broker = (d.brokerName || '').trim();
      const holderId = (d.accountHolderId || '').trim();
      const holderName = (d.accountHolder || '').trim();
      const baseKey = `${d.stockCode}::${broker}::${holderId || holderName}`;
      const key = grouped.has(baseKey)
        ? `${baseKey}::${grouped.size}`
        : baseKey;
      const oldestDays = this.extractOldestDaysHeld(d.daysHeld);
      grouped.set(key, {
        rowKey: key,
        stockCode: d.stockCode,
        stockName: d.stockName,
        assetType: d.assetType,
        brokerName: broker,
        accountHolder: holderName || 'Own',
        accountHolderId: holderId,
        exchangeName: d.exchangeName || undefined,
        segment: d.segment && d.segment !== 'NA' ? d.segment : undefined,
        acquisitions: d.acquisitions,
        lots: d.lotEvidence ?? [],
        maturityDate: d.maturityDate,
        oldestDaysHeld: oldestDays,
        quantity: held,
        totalInvested: d.totalValue,
        avgPrice: d.price,
        brokerCharges: d.brokerCharges,
        miscCharges: d.miscCharges,
      });
    }
    const rows = Array.from(grouped.values());
    rows.sort((a, b) => b.totalInvested - a.totalInvested);
    return rows;
  }

  private extractOldestDaysHeld(
    daysHeld: Record<string, number> | undefined,
  ): number | null {
    if (!daysHeld) return null;
    const values = Object.values(daysHeld).filter((v) => Number.isFinite(v));
    return values.length > 0 ? Math.max(...values) : null;
  }

  loadHoldings(): void {
    this.clearServerFilter();
    this.snapshotRequest?.unsubscribe();
    this.snapshot = undefined;
    if (!this.userEmail) return;
    this.loading.set(true);
    this.loadError.set(null);

    const sub = this.transactionService
      .getAllHoldingsWithMeta(this.userEmail)
      .subscribe({
        next: ({ holdings, heldTradesCount }) => {
          this.snapshot = { email: this.userEmail, heldTradesCount };
          this.holdings.set(this.mapHoldingsRows(holdings));

          this.availableAssetTypes.set(
            Array.from(
              new Set(
                this.holdings()
                  .map((h) => h.assetType)
                  .filter(Boolean),
              ),
            ).sort((a, b) => a.localeCompare(b)),
          );

          this.availableBrokers.set(
            Array.from(
              new Set(
                this.holdings()
                  .map((h) => h.brokerName)
                  .filter((b): b is string => Boolean(b)),
              ),
            ).sort((a, b) => a.localeCompare(b)),
          );

          this.availableHolders.set(
            Array.from(
              new Set(
                this.holdings()
                  .map((h) => h.accountHolder)
                  .filter((holder): holder is string => Boolean(holder)),
              ),
            ).sort((a, b) => a.localeCompare(b)),
          );

          this.holdingsLoaded.emit(this.holdings().length);
          if (this.activeFilter) return;
          this.heldTradesHeaderCount.set(heldTradesCount);
          this.loading.set(false);
          this.filteredHoldings.set(
            this.applyClientRefinement(this.holdings()),
          );
          if (this.hasActiveFilters) this.applyFilters();
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(
            extractErrorMessage(
              err,
              'Failed to load portfolio stocks. Please try again.',
            ),
          );
          this.notificationService.addNotification(
            'Error',
            this.loadError() ?? '',
            'error',
          );
        },
      });
    this.snapshotRequest = sub;
    this.subscriptions.add(sub);
  }

  onRowExpand(event: { data?: PortfolioStockRow }): void {
    const stock = event.data;
    if (!stock?.stockCode || !stock.rowKey) return;
    if (stock.acquisitions?.length && !this.isDemoUser) return;
    this.loadTrades(stock);
  }

  loadTrades(stock: PortfolioStockRow, page?: number): void {
    const key = stock.rowKey;
    if (
      page === undefined &&
      !this.tradeErrors()[key] &&
      (this.stockTransactions()[key] || this.loadingStockTransactions()[key])
    )
      return;
    const index = page ?? this.tradePages()[key]?.number ?? 0;
    this.tradeRequests.get(key)?.unsubscribe();
    this.tradeErrors.update((m) => ({ ...m, [key]: false }));
    this.loadingStockTransactions.update((m) => ({ ...m, [key]: true }));
    this.tradePages.update((m) => ({
      ...m,
      [key]: { number: index, totalPages: 0 },
    }));
    const broker = stock.brokerName;
    const type = this.expandedTxnTypeFilter[key];
    const filters = [
      { filterKey: 'stock_code', value: stock.stockCode },
      ...(broker ? [{ filterKey: 'broker_name', value: broker }] : []),
      ...(type ? [{ filterKey: 'transaction_type', value: type }] : []),
    ].map((filter) => ({
      ...filter,
      operation: 'EQUALS',
      isDateField: false,
      caseSensitive: false,
    }));
    const rows = this.isDemoUser
      ? this.transactionService
          .getTransactionsByStock(this.userEmail, stock.stockCode)
          .pipe(
            map((content) => ({ content, page: { number: 0, totalPages: 1 } })),
          )
      : this.transactionService.searchTransactionsPage(filters, index, 25);
    const sub = rows.subscribe({
      next: ({ content, page }) => {
        this.tradePages.update((m) => ({
          ...m,
          [key]: { number: page.number, totalPages: page.totalPages },
        }));
        const txns = broker
          ? content.filter(
              (t) => t.brokerName?.toLowerCase() === broker.toLowerCase(),
            )
          : content;
        this.stockTransactions.update((m) => ({ ...m, [key]: txns }));
        this.loadingStockTransactions.update((m) => ({ ...m, [key]: false }));
      },
      error: (err) => {
        this.loadingStockTransactions.update((m) => ({ ...m, [key]: false }));
        this.tradeErrors.update((m) => ({ ...m, [key]: true }));
        this.notificationService.addNotification(
          'Error',
          extractErrorMessage(
            err,
            `Failed to load transactions for ${stock.stockCode}.`,
          ),
          'error',
        );
      },
    });
    this.tradeRequests.set(key, sub);
    this.subscriptions.add(sub);
  }
}

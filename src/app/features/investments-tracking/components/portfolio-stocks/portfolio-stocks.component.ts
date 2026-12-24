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
import { Observable, Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, map, switchMap } from 'rxjs/operators';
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
import { PrimeNgModule } from '@core/prime-ng.module';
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
  oldestDaysHeld?: number | null;
  quantity: number;
  totalInvested: number;
  avgPrice: number;
  totalCharges: number;
  sharePercent: number;
  lots: HoldingLotEvidence[];
}

export interface TransactionSummary {
  buyQty: number;
  sellQty: number;
  totalBuyValue: number;
  totalSellValue: number;
  avgBuyPrice: number;
  avgSellPrice: number;
  totalCharges: number;
}

interface FilterRequest {
  source$: Observable<HoldingsWithMeta>;
  aggregateLots: boolean;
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
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    PrimeNgModule,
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
  private readonly filterRequest$ = new Subject<FilterRequest>();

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
    if (days < 30) return `${days}d`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months}m`;
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return rem > 0 ? `${years}y ${rem}m` : `${years}y`;
  }

  get isDemoUser(): boolean {
    return this.userEmail === 'demo@wealthlens.com';
  }

  get totalInvestedSummary(): number {
    return this.filteredHoldings().reduce((sum, h) => sum + h.totalInvested, 0);
  }

  get totalChargesSummary(): number {
    return this.filteredHoldings().reduce((sum, h) => sum + h.totalCharges, 0);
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

  setExpandedTxnTypeFilter(rowKey: string, type: '' | 'BUY' | 'SELL'): void {
    this.expandedTxnTypeFilter[rowKey] = type;
  }

  getTransactionSummary(rowKey: string): TransactionSummary {
    const txns = this.getFilteredTransactions(rowKey);
    let buyQty = 0;
    let sellQty = 0;
    let totalBuyValue = 0;
    let totalSellValue = 0;
    let totalCharges = 0;

    txns.forEach((t) => {
      const charges = (t.brokerCharges || 0) + (t.miscCharges || 0);
      totalCharges += charges;
      if (t.transactionType === 'BUY') {
        buyQty += t.quantity;
        totalBuyValue += t.totalValue;
      } else if (t.transactionType === 'SELL') {
        sellQty += t.quantity;
        totalSellValue += t.totalValue;
      }
    });

    const avgBuyPrice = buyQty > 0 ? totalBuyValue / buyQty : 0;
    const avgSellPrice = sellQty > 0 ? totalSellValue / sellQty : 0;

    return {
      buyQty,
      sellQty,
      totalBuyValue,
      totalSellValue,
      avgBuyPrice,
      avgSellPrice,
      totalCharges,
    };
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
            req.source$.pipe(
              map((res) => ({ ...res, aggregateLots: req.aggregateLots })),
              catchError((err) => {
                this.loading.set(false);
                this.loadError.set(extractErrorMessage(err, req.errorFallback));
                return of(null);
              }),
            ),
          ),
        )
        .subscribe((result) => {
          if (!result) return;
          this.heldTradesHeaderCount.set(result.heldTradesCount);
          const mapped = this.mapHoldingsRows(
            result.holdings,
            result.aggregateLots,
          );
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
    this.stockTransactions.set({});
    this.loadingStockTransactions.set({});
    this.expandedRows = {};
    this.expandedTxnTypeFilter = {};
    this.loadHoldings();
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
      this.filterError =
        'Select both From and To dates to filter by date range.';
      return;
    }
    if (startDate && endDate && startDate > endDate) {
      this.filterError = 'From date cannot be later than To date.';
      return;
    }
    this.filterError = null;

    if (startDate && endDate) {
      this.loading.set(true);
      this.loadError.set(null);
      this.filterRequest$.next({
        source$: this.transactionService.searchStocksByDateRangeWithMeta(
          this.userEmail,
          startDate,
          endDate,
        ),
        aggregateLots: false,
        errorFallback: 'Failed to search portfolio stocks by date range.',
      });
      return;
    }

    const queryFilters = this.buildServerQueryFilters();
    if (queryFilters.length === 0) {
      this.loadError.set(null);
      this.filteredHoldings.set(this.applyClientRefinement(this.holdings()));
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);
    this.filterRequest$.next({
      source$: this.transactionService.searchAssetsWithMeta(
        this.userEmail,
        queryFilters,
      ),
      aggregateLots: true,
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
    this.loadHoldings();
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
    return this.recomputeSharePercent(filtered);
  }

  private mapHoldingsRows(
    holdings: AssetHoldingResponse[],
    aggregateLots: boolean,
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
      const key = aggregateLots
        ? baseKey
        : grouped.has(baseKey)
          ? `${baseKey}::${grouped.size}`
          : baseKey;

      const invested = d.totalValue || (d.price || 0) * held;
      const charges =
        (d.brokerCharges ?? d.allocatedBuyCharges ?? 0) +
        (d.miscCharges ?? d.allocatedBuyMiscCharges ?? 0);

      const oldestDays = this.extractOldestDaysHeld(d.daysHeld);
      const existing = grouped.get(key);
      if (existing) {
        existing.quantity += held;
        existing.totalInvested += invested;
        existing.totalCharges += charges;
        existing.lots.push(...(d.lotEvidence ?? []));
        existing.avgPrice =
          existing.quantity > 0
            ? existing.totalInvested / existing.quantity
            : 0;
        if (
          oldestDays != null &&
          (existing.oldestDaysHeld == null ||
            oldestDays > existing.oldestDaysHeld)
        ) {
          existing.oldestDaysHeld = oldestDays;
        }
      } else {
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
          oldestDaysHeld: oldestDays,
          quantity: held,
          totalInvested: invested,
          avgPrice: d.price || (held > 0 ? invested / held : 0),
          totalCharges: charges,
          sharePercent: 0,
          lots: [...(d.lotEvidence ?? [])],
        });
      }
    }

    const rows = this.recomputeSharePercent(Array.from(grouped.values()));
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

  private recomputeSharePercent(
    rows: PortfolioStockRow[],
  ): PortfolioStockRow[] {
    const totalAllInvested = rows.reduce((sum, r) => sum + r.totalInvested, 0);
    return rows.map((h) => ({
      ...h,
      sharePercent:
        totalAllInvested > 0 ? (h.totalInvested / totalAllInvested) * 100 : 0,
    }));
  }

  loadHoldings(): void {
    if (!this.userEmail) return;
    this.loading.set(true);
    this.loadError.set(null);

    const sub = this.transactionService
      .getAllHoldingsWithMeta(this.userEmail)
      .subscribe({
        next: ({ holdings, heldTradesCount }) => {
          this.heldTradesHeaderCount.set(heldTradesCount);
          this.holdings.set(this.mapHoldingsRows(holdings, false));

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

          this.filteredHoldings.set(
            this.applyClientRefinement(this.holdings()),
          );
          this.holdingsLoaded.emit(this.holdings().length);

          this.loading.set(false);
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
    this.subscriptions.add(sub);
  }

  onRowExpand(event: { data?: PortfolioStockRow }): void {
    const stock = event.data;
    if (!stock?.stockCode || !stock.rowKey) return;
    if (this.stockTransactions()[stock.rowKey]) return;

    const key = stock.rowKey;
    this.loadingStockTransactions.update((m) => ({ ...m, [key]: true }));
    const sub = this.transactionService
      .getTransactionsByStock(this.userEmail, stock.stockCode)
      .subscribe({
        next: (data) => {
          const brokerLower = stock.brokerName.toLowerCase();
          const txns = brokerLower
            ? data.filter(
                (t) => (t.brokerName || '').toLowerCase() === brokerLower,
              )
            : data;
          this.stockTransactions.update((m) => ({ ...m, [key]: txns }));
          this.loadingStockTransactions.update((m) => ({ ...m, [key]: false }));
        },
        error: (err) => {
          this.loadingStockTransactions.update((m) => ({ ...m, [key]: false }));
          this.stockTransactions.update((m) => ({ ...m, [key]: [] }));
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
    this.subscriptions.add(sub);
  }
}

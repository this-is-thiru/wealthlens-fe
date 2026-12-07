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
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TransactionsResponse } from '@models/transactions-response.model';
import { AssetHoldingResponse } from '@models/asset-request.model';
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
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';

export interface PortfolioStockRow {
  stockCode: string;
  stockName: string;
  assetType: string;
  brokerName?: string;
  totalBought: number;
  totalSold: number;
  netHeld: number;
  totalInvested: number;
  totalSoldValue: number;
  netInvested: number;
  txnCount: number;
  avgPrice: number;
  totalCharges: number;
  sharePercent: number;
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
    EmptyStateComponent,
  ],
  templateUrl: './portfolio-stocks.component.html',
})
export class PortfolioStocksComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';
  @Output() holdingsLoaded = new EventEmitter<number>();

  private readonly transactionService = inject(TransactionService);
  private readonly notificationService = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  holdings: PortfolioStockRow[] = [];
  filteredHoldings: PortfolioStockRow[] = [];
  loading = false;
  loadError: string | null = null;
  /** Count from backend `X-Held-Trades` response header; non-blocking warning when > 0 (`P3`, `Q3`). */
  heldTradesHeaderCount = 0;

  expandedRows: Record<string, boolean> = {};
  stockTransactions: Record<string, TransactionsResponse[]> = {};
  loadingStockTransactions: Record<string, boolean> = {};

  searchQuery = '';
  filterAssetType: string | null = null;
  filterBroker: string | null = null;
  filterType: string | null = null;
  filterStartDate = '';
  filterEndDate = '';
  availableAssetTypes: string[] = [];
  availableBrokers: string[] = [];
  availableTypes: string[] = ['BUY', 'SELL'];

  getFilteredTransactions(stockCode: string): TransactionsResponse[] {
    const txns = this.stockTransactions[stockCode] || [];
    if (!this.filterType) return txns;
    return txns.filter((t) => t.transactionType === this.filterType);
  }

  getTransactionSummary(stockCode: string): TransactionSummary {
    const txns = this.getFilteredTransactions(stockCode);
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
    this.loadHoldings();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  /** P1: Clear drill-down transaction cache & expanded state so refreshed holdings never show stale trades. */
  refresh(): void {
    this.stockTransactions = {};
    this.loadingStockTransactions = {};
    this.expandedRows = {};
    this.loadHoldings();
  }

  applyFilters(): void {
    if (!this.userEmail) {
      this.filteredHoldings = this.holdings;
      return;
    }

    const startDate = this.filterStartDate.trim();
    const endDate = this.filterEndDate.trim();
    if ((startDate && !endDate) || (!startDate && endDate)) {
      this.loadError = 'Select both From and To dates to filter by date range.';
      return;
    }
    if (startDate && endDate && startDate > endDate) {
      this.loadError = 'From date cannot be later than To date.';
      return;
    }

    if (startDate && endDate) {
      this.loading = true;
      this.loadError = null;
      const sub = this.transactionService
        .searchStocksByDateRangeWithMeta(this.userEmail, startDate, endDate)
        .subscribe({
          next: ({ holdings, heldTradesCount }) => {
            this.heldTradesHeaderCount = heldTradesCount;
            const mapped = this.mapHoldingsRows(holdings, false);
            this.filteredHoldings = this.applyClientRefinement(mapped);
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.loading = false;
            this.loadError = extractErrorMessage(
              err,
              'Failed to search portfolio stocks by date range.',
            );
            this.cdr.detectChanges();
          },
        });
      this.subscriptions.add(sub);
      return;
    }

    const queryFilters = this.buildServerQueryFilters();
    if (queryFilters.length === 0) {
      this.loadError = null;
      this.filteredHoldings = this.holdings;
      return;
    }

    this.loading = true;
    this.loadError = null;
    const sub = this.transactionService
      .searchAssetsWithMeta(this.userEmail, queryFilters)
      .subscribe({
        next: ({ holdings, heldTradesCount }) => {
          this.heldTradesHeaderCount = heldTradesCount;
          this.filteredHoldings = this.mapHoldingsRows(holdings, true);
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.loading = false;
          this.loadError = extractErrorMessage(
            err,
            'Failed to search portfolio assets.',
          );
          this.cdr.detectChanges();
        },
      });
    this.subscriptions.add(sub);
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.filterAssetType = null;
    this.filterBroker = null;
    this.filterType = null;
    this.filterStartDate = '';
    this.filterEndDate = '';
    this.loadError = null;
    this.loadHoldings();
  }

  private buildServerQueryFilters(): PortfolioQueryFilter[] {
    const filters: PortfolioQueryFilter[] = [];
    const q = (this.searchQuery || '').trim();
    if (q) {
      filters.push({
        filterKey: 'stock_code',
        operation: 'CONTAINS',
        value: q,
        caseSensitive: false,
        isDateField: false,
      });
    }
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
    if (this.filterType) {
      filters.push({
        filterKey: 'transaction_type',
        operation: 'EQUALS',
        value: this.filterType,
        isDateField: false,
      });
    }
    return filters;
  }

  private applyClientRefinement(
    rows: PortfolioStockRow[],
  ): PortfolioStockRow[] {
    const q = (this.searchQuery || '').toLowerCase().trim();
    return rows.filter((h) => {
      if (q) {
        const haystack =
          `${h.stockName} ${h.stockCode} ${h.assetType} ${h.brokerName || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (this.filterAssetType && h.assetType !== this.filterAssetType) {
        return false;
      }
      if (this.filterBroker && h.brokerName !== this.filterBroker) {
        return false;
      }
      return true;
    });
  }

  private mapHoldingsRows(
    holdings: AssetHoldingResponse[],
    aggregateLots: boolean,
  ): PortfolioStockRow[] {
    const data = Array.isArray(holdings) ? holdings : [];
    const grouped = new Map<string, PortfolioStockRow>();

    for (const d of data) {
      const key = aggregateLots
        ? `${d.stockCode}::${d.brokerName || ''}`
        : `${d.stockCode}::${d.brokerName || ''}::${grouped.size}`;
      const invested = d.totalValue || (d.price || 0) * (d.quantity || 0);
      const bought = d.totalQuantity ?? d.quantity ?? 0;
      const held = d.quantity || 0;
      const sold = Math.max(0, bought - held);
      const charges =
        (d.brokerCharges ?? d.allocatedBuyCharges ?? 0) +
        (d.miscCharges ?? d.allocatedBuyMiscCharges ?? 0);
      const txnCount =
        (d.buyTransactionIds?.length || 0) +
          (d.sellTransactionIds?.length || 0) ||
        Object.keys(d.transactionQuantities || {}).length ||
        1;

      const existing = grouped.get(key);
      if (existing) {
        existing.totalBought += bought;
        existing.totalSold += sold;
        existing.netHeld += held;
        existing.totalInvested += invested;
        existing.netInvested += invested;
        existing.txnCount += txnCount;
        existing.totalCharges += charges;
        existing.avgPrice =
          existing.netHeld > 0 ? existing.totalInvested / existing.netHeld : 0;
      } else {
        grouped.set(key, {
          stockCode: d.stockCode,
          stockName: d.stockName,
          assetType: d.assetType,
          brokerName: d.brokerName || '',
          totalBought: bought,
          totalSold: sold,
          netHeld: held,
          totalInvested: invested,
          totalSoldValue: 0,
          netInvested: invested,
          txnCount,
          avgPrice: d.price || (held > 0 ? invested / held : 0),
          totalCharges: charges,
          sharePercent: 0,
        });
      }
    }

    const rows = Array.from(grouped.values());
    const totalAllInvested = rows.reduce((sum, r) => sum + r.totalInvested, 0);
    if (totalAllInvested > 0) {
      rows.forEach((h) => {
        h.sharePercent = (h.totalInvested / totalAllInvested) * 100;
      });
    }
    rows.sort((a, b) => b.totalInvested - a.totalInvested);
    return rows;
  }

  loadHoldings(): void {
    if (!this.userEmail) return;
    this.loading = true;
    this.loadError = null;

    const sub = this.transactionService
      .getAllHoldingsWithMeta(this.userEmail)
      .subscribe({
        next: ({ holdings, heldTradesCount }) => {
          this.heldTradesHeaderCount = heldTradesCount;
          this.holdings = this.mapHoldingsRows(holdings, false);

          this.availableAssetTypes = Array.from(
            new Set(this.holdings.map((h) => h.assetType).filter(Boolean)),
          ).sort((a, b) => a.localeCompare(b));

          this.availableBrokers = Array.from(
            new Set(
              this.holdings
                .map((h) => h.brokerName)
                .filter((b): b is string => Boolean(b)),
            ),
          ).sort((a, b) => a.localeCompare(b));

          this.filteredHoldings = this.holdings;
          this.holdingsLoaded.emit(this.holdings.length);

          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.loading = false;
          this.loadError = extractErrorMessage(
            err,
            'Failed to load portfolio stocks. Please try again.',
          );
          this.notificationService.addNotification(
            'Error',
            this.loadError,
            'error',
          );
          this.cdr.detectChanges();
        },
      });
    this.subscriptions.add(sub);
  }

  onRowExpand(event: { data?: PortfolioStockRow }): void {
    const stock = event.data;
    if (!stock?.stockCode) return;
    if (this.stockTransactions[stock.stockCode]) return;

    this.loadingStockTransactions[stock.stockCode] = true;
    const sub = this.transactionService
      .getTransactionsByStock(this.userEmail, stock.stockCode)
      .subscribe({
        next: (data) => {
          this.stockTransactions[stock.stockCode] = data;
          this.loadingStockTransactions[stock.stockCode] = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.loadingStockTransactions[stock.stockCode] = false;
          this.stockTransactions[stock.stockCode] = [];
          this.notificationService.addNotification(
            'Error',
            extractErrorMessage(
              err,
              `Failed to load transactions for ${stock.stockCode}.`,
            ),
            'error',
          );
          this.cdr.detectChanges();
        },
      });
    this.subscriptions.add(sub);
  }
}

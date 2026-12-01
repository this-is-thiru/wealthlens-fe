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
import { TransactionService } from '@services/transaction.service';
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
    const q = (this.searchQuery || '').toLowerCase().trim();
    this.filteredHoldings = this.holdings.filter((h) => {
      if (q) {
        const haystack =
          `${h.stockName} ${h.stockCode} ${h.assetType} ${h.brokerName || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (this.filterAssetType && h.assetType !== this.filterAssetType) {
        return false;
      }
      // P2: Strict broker match (do not leak rows with empty brokerName when a broker filter is active).
      if (this.filterBroker && h.brokerName !== this.filterBroker) {
        return false;
      }
      if (this.filterType) {
        if (this.filterType === 'BUY' && h.totalBought <= 0) return false;
        if (this.filterType === 'SELL' && h.totalSold <= 0) return false;
      }
      return true;
    });
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.filterAssetType = null;
    this.filterBroker = null;
    this.filterType = null;
    this.applyFilters();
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
          const data = Array.isArray(holdings) ? holdings : [];
          let totalAllInvested = 0;

          this.holdings = data.map((d: AssetHoldingResponse) => {
            const totalInvested = d.totalValue || 0;
            totalAllInvested += totalInvested;
            const totalBought = d.totalQuantity ?? d.quantity ?? 0;
            const netHeld = d.quantity || 0;
            const totalSold = Math.max(0, totalBought - netHeld);
            const brokerCharges = d.brokerCharges ?? d.allocatedBuyCharges ?? 0;
            const miscCharges = d.miscCharges ?? d.allocatedBuyMiscCharges ?? 0;
            return {
              stockCode: d.stockCode,
              stockName: d.stockName,
              assetType: d.assetType,
              brokerName: d.brokerName || '',
              totalBought,
              totalSold,
              netHeld,
              totalInvested,
              totalSoldValue: 0,
              netInvested: totalInvested,
              txnCount:
                (d.buyTransactionIds?.length || 0) +
                  (d.sellTransactionIds?.length || 0) ||
                Object.keys(d.transactionQuantities || {}).length,
              avgPrice: d.price || 0,
              totalCharges: brokerCharges + miscCharges,
              sharePercent: 0,
            };
          });

          if (totalAllInvested > 0) {
            this.holdings.forEach((h) => {
              h.sharePercent = (h.totalInvested / totalAllInvested) * 100;
            });
          }
          this.holdings.sort((a, b) => b.totalInvested - a.totalInvested);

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

          this.applyFilters();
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

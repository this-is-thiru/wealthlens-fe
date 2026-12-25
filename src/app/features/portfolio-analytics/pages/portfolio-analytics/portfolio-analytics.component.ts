import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
  computed,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, Observable } from 'rxjs';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';

import { extractErrorMessage } from '@core/utils/http-error.util';

import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { SampleDataNoticeComponent } from '@shared/ui/sample-data-notice/sample-data-notice.component';
import { TabsComponent } from '@shared/ui/tabs/tabs.component';
import { HoldingsReconciliationPanelComponent } from '../../components/holdings-reconciliation-panel/holdings-reconciliation-panel.component';
import { ProfitAndLossPanelComponent } from '../../components/profit-and-loss-panel/profit-and-loss-panel.component';
import { XirrCalculatorPanelComponent } from '../../components/xirr-calculator-panel/xirr-calculator-panel.component';
import { StockPerformance } from '../../models/portfolio-analytics-api.models';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';

@Component({
  selector: 'app-portfolio-analytics',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DecimalPipe,
    RouterLink,
    LucideIconsModule,

    FooterComponent,
    TooltipDirective,
    BadgeComponent,
    ButtonComponent,
    SampleDataNoticeComponent,
    TabsComponent,
    ProfitAndLossPanelComponent,
    XirrCalculatorPanelComponent,
    HoldingsReconciliationPanelComponent,
  ],
  templateUrl: './portfolio-analytics.component.html',
})
export class PortfolioAnalyticsComponent implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly analyticsApi = inject(PortfolioAnalyticsApiService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  private section<T>(label: string, request: () => Observable<T>) {
    const data = signal<T | null>(null);
    const loading = signal(false);
    const error = signal('');
    const load = () => {
      if (loading()) return;
      loading.set(true);
      error.set('');
      data.set(null);
      request()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (value) => {
            data.set(value);
            loading.set(false);
          },
          error: (err) => {
            error.set(extractErrorMessage(err, 'Please try again.'));
            loading.set(false);
          },
        });
    };
    return { label, data, loading, error, load };
  }
  readonly summary = this.section('all-time portfolio summary', () =>
    this.analyticsApi.getPortfolioSummary(),
  );
  readonly allocation = this.section('asset allocation', () =>
    this.analyticsApi.getAssetAllocation(),
  );
  readonly performance = this.section('performance metrics', () =>
    this.analyticsApi.getPerformanceMetrics(),
  );
  readonly holdings = this.section('holdings', () =>
    this.transactionService.getAllHoldingsWithMeta(this.userEmail),
  );
  readonly tradeHistory = this.section('financial years', () =>
    this.transactionService.getCurrentTransactions(this.userEmail).pipe(
      map((trades) => ({
        earliest: trades.reduce<string | null>(
          (first, { transactionDate }) =>
            transactionDate && (!first || transactionDate < first)
              ? transactionDate
              : first,
          null,
        ),
      })),
    ),
  );
  readonly portfolioSummary = this.summary.data;
  readonly performanceMetrics = this.performance.data;
  readonly apiHoldings = computed(() => this.holdings.data()?.holdings ?? []);
  readonly heldTradesCount = computed(
    () => this.holdings.data()?.heldTradesCount ?? 0,
  );
  readonly knownAccountHolders = computed(() =>
    Array.from(
      new Set(
        this.apiHoldings()
          .map((h) => h.accountHolder?.trim() ?? '')
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b)),
  );
  readonly loading = computed(
    () =>
      this.summary.loading() ||
      this.allocation.loading() ||
      this.performance.loading() ||
      this.tradeHistory.loading() ||
      this.holdings.loading(),
  );

  readonly exportingEntity = signal<'assets' | 'transactions' | null>(null);
  readonly exportError = signal<string | null>(null);
  readonly lastFailedExport = signal<'assets' | 'transactions' | null>(null);

  isDemo = false;
  userEmail = '';
  readonly activeTab = signal('overview');
  readonly tabs = [
    { label: 'Overview', value: 'overview' },
    { label: 'Realised Profit', value: 'tax' },
    { label: 'Current holdings', value: 'holdings' },
    { label: 'Reconcile', value: 'reconcile' },
  ];
  readonly search = signal('');
  readonly visibleHoldings = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.apiHoldings().filter((h) =>
      [h.stockCode, h.stockName, h.assetType, h.accountHolder, h.brokerName]
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  });
  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: 'instant' as ScrollBehavior,
      });
    }
    this.userEmail = this.authService.getUserEmail() ?? '';
    this.isDemo = this.authService.isDemo();
    this.refresh();
  }
  refresh(): void {
    if (this.activeTab() === 'tax') {
      this.tradeHistory.load();
      return;
    }
    if (this.activeTab() !== 'overview') {
      this.holdings.load();
      return;
    }
    this.summary.load();
    this.allocation.load();
    this.performance.load();
  }
  selectTab(tab: string) {
    this.activeTab.set(tab);
    if (tab === 'tax' && !this.tradeHistory.data()) this.tradeHistory.load();
    if (tab === 'holdings' || tab === 'reconcile') this.ensureHoldings();
  }
  ensureHoldings() {
    if (!this.holdings.data()) this.holdings.load();
  }

  exportData(entity: 'assets' | 'transactions'): void {
    if (this.isDemo || this.exportingEntity()) {
      return;
    }
    this.exportingEntity.set(entity);
    this.exportError.set(null);
    this.lastFailedExport.set(null);

    this.analyticsApi
      .exportPortfolio(entity)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ blob, filename }) => {
          this.triggerBrowserDownload(blob, filename);
          this.exportingEntity.set(null);
          this.notificationService.addNotification(
            'Export ready',
            `Downloaded ${filename}`,
            'success',
            '/portfolio-analytics',
          );
        },
        error: (err) => {
          const message = extractErrorMessage(
            err,
            'Failed to export Excel report. Please try again.',
          );
          this.exportError.set(message);
          this.lastFailedExport.set(entity);
          this.exportingEntity.set(null);
          this.notificationService.addNotification(
            'Export failed',
            message,
            'error',
            '/portfolio-analytics',
          );
        },
      });
  }

  private triggerBrowserDownload(blob: Blob, filename: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const url = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  resolveStockName(perf: StockPerformance | null): string {
    if (!perf) {
      return '—';
    }
    if (perf.stockName && perf.stockName.trim().length > 0) {
      return perf.stockName;
    }
    const fromHolding = this.apiHoldings().find(
      (h) => h.stockCode === perf.stockCode,
    );
    if (fromHolding?.stockName) {
      return fromHolding.stockName;
    }
    return perf.stockCode;
  }
}

import {
  WritableSignal,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  defer,
  shareReplay,
  forkJoin,
  Observable,
  of,
  Subject,
  Subscription,
  map,
  throwError,
  takeUntil,
} from 'rxjs';
import { catchError } from 'rxjs/operators';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { ChartModule } from 'primeng/chart';
import { extractErrorMessage } from '@core/utils/http-error.util';
import {
  HoldingRow,
  PerStockPnl,
  PortfolioAnalyticsService,
} from '@features/portfolio-analytics/services/portfolio-analytics.service';
import { AssetHoldingResponse } from '@models/asset-request.model';
import { TransactionsResponse } from '@models/transactions-response.model';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { SampleDataNoticeComponent } from '@shared/ui/sample-data-notice/sample-data-notice.component';
import { TabsComponent } from '@shared/ui/tabs/tabs.component';
import { HoldingsReconciliationPanelComponent } from '../../components/holdings-reconciliation-panel/holdings-reconciliation-panel.component';
import { ProfitAndLossPanelComponent } from '../../components/profit-and-loss-panel/profit-and-loss-panel.component';
import { XirrCalculatorPanelComponent } from '../../components/xirr-calculator-panel/xirr-calculator-panel.component';
import {
  AssetAllocationResponse,
  PerformanceMetricsResponse,
  PortfolioSummaryResponse,
  StockPerformance,
  TradeActivityResponse,
  XirrResponse,
} from '../../models/portfolio-analytics-api.models';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';

type DatePreset = 'all' | '7d' | '30d' | '90d' | 'ytd' | 'custom';
type AnalyticsTab = 'overview' | 'tax' | 'holdings' | 'reconcile';
type MetricTone = 'success' | 'warning' | 'danger' | 'neutral';

interface FilterChip {
  kind: 'preset' | 'custom';
  label: string;
}

// Approved Chart.js canvas palette (canvas API requires resolved color strings).
const PALETTE = [
  '#10A37F',
  '#3B82F6',
  '#FACC15',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

const TOOLTIP_STYLE = {
  backgroundColor: '#232323',
  titleColor: '#FFFFFF',
  bodyColor: '#FFFFFF',
  borderColor: '#3A3A3A',
  borderWidth: 1,
};

const LEGEND_LABEL_STYLE = { color: '#B3B3B3' };
const SCALES_AXIS_STYLE = {
  grid: { color: '#2A2A2A' },
  ticks: {
    color: '#B3B3B3',
    maxTicksLimit: 6,
    autoSkip: true,
  },
};

const TONE_CLASSES: Record<
  MetricTone,
  { text: string; badge: string; bar: string }
> = {
  success: {
    text: 'text-success',
    badge: 'bg-success/10 text-success border-success/30',
    bar: 'bg-success',
  },
  warning: {
    text: 'text-warning',
    badge: 'bg-warning/10 text-warning border-warning/30',
    bar: 'bg-warning',
  },
  danger: {
    text: 'text-danger',
    badge: 'bg-danger/10 text-danger border-danger/30',
    bar: 'bg-danger',
  },
  neutral: {
    text: 'text-text-muted',
    badge: 'bg-surface-hover text-text-secondary border-border',
    bar: 'bg-text-muted',
  },
};

@Component({
  selector: 'app-portfolio-analytics',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DecimalPipe,
    RouterLink,
    LucideIconsModule,
    TableModule,
    SelectModule,
    SkeletonModule,
    ChartModule,
    FooterComponent,
    ExpansionPanelComponent,
    TooltipDirective,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SampleDataNoticeComponent,
    TabsComponent,
    XirrCalculatorPanelComponent,
    HoldingsReconciliationPanelComponent,
    ProfitAndLossPanelComponent,
  ],
  templateUrl: './portfolio-analytics.component.html',
  styleUrls: ['./portfolio-analytics.component.css'],
})
export class PortfolioAnalyticsComponent implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly analytics = inject(PortfolioAnalyticsService);
  private readonly analyticsApi = inject(PortfolioAnalyticsApiService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  // ----- raw data -----
  readonly portfolioTransactions = signal<TransactionsResponse[]>([]);
  readonly apiHoldings = signal<HoldingRow[]>([]);
  readonly knownAccountHolders = signal<string[]>([]);
  readonly heldTradesCount = signal(0);

  // ----- authoritative server analytics -----
  private readonly summary = signal<PortfolioSummaryResponse | null>(null);
  get portfolioSummary(): PortfolioSummaryResponse | null {
    return this.summary();
  }
  readonly serverAssetAllocation = signal<AssetAllocationResponse[]>([]);
  readonly performanceMetrics = signal<PerformanceMetricsResponse | null>(null);
  private readonly refreshStarted = new Subject<void>();
  readonly summaryLoading = signal(false);
  readonly performanceLoading = signal(false);
  readonly allocationLoading = signal(false);
  readonly analyticsErrors = signal<{ message: string; retry: () => void }[]>(
    [],
  );

  get waitingForSummary(): boolean {
    return this.selectedPreset === 'all' && this.summaryLoading();
  }

  // ----- derived -----
  filteredRows: TransactionsResponse[] = [];
  holdings: HoldingRow[] = [];
  filteredHoldings: HoldingRow[] = [];
  availableAssetTypes: string[] = [];
  winners: PerStockPnl[] = [];
  losers: PerStockPnl[] = [];
  /** SELL count per stockCode, for the top-movers tables. */
  sellCountByCode: Map<string, number> = new Map();

  // ----- summary cards -----
  totalInvested = 0;
  /** Null when a date filter is on: the server has no figure for a date range. */
  realizedPnl: number | null = null;
  earliestTradeDate: string | null = null;
  currentPortfolioValue: number | null = null;
  holdingsCount = 0;
  totalCharges = 0;
  biggestPosition: { name: string; pct: number } | null = null;

  // ----- tab & export state -----
  activeTab: AnalyticsTab = 'overview';
  readonly exportingEntity = signal<'assets' | 'transactions' | null>(null);
  readonly exportError = signal<string | null>(null);
  readonly lastFailedExport = signal<'assets' | 'transactions' | null>(null);

  // HHI diversification state
  hhiScore = 0;
  hhiCategory: 'low' | 'moderate' | 'high' = 'low';
  hhiLabel = 'Well Diversified';
  hhiTone: MetricTone = 'success';
  hhiPercentWidth = 0;

  // Charges leakage
  chargesLeakage = 0;
  chargesImpactLabel = 'Low Impact';
  chargesTone: MetricTone = 'success';
  chargesLeakagePercent = 0;

  // ----- chart data -----
  assetAllocData: Record<string, unknown> = {
    labels: [],
    datasets: [{ data: [] }],
  };
  brokerData: Record<string, unknown> = { labels: [], datasets: [] };
  activityData: Record<string, unknown> = { labels: [], datasets: [] };
  exchangeData: Record<string, unknown> = {
    labels: [],
    datasets: [{ data: [] }],
  };

  readonly chartOptions: Record<string, unknown> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { ...LEGEND_LABEL_STYLE } },
      tooltip: { ...TOOLTIP_STYLE },
    },
  };

  get circularChartOptions(): Record<string, unknown> {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const basePlugins = this.chartOptions['plugins'] as Record<string, unknown>;
    const baseLegend = basePlugins['legend'] as Record<string, unknown>;
    return {
      ...this.chartOptions,
      cutout: '60%',
      plugins: {
        ...basePlugins,
        legend: {
          ...baseLegend,
          position: isMobile ? 'bottom' : 'right',
        },
      },
    };
  }

  readonly axisChartOptions: Record<string, unknown> = {
    ...this.chartOptions,
    scales: {
      x: { ...SCALES_AXIS_STYLE },
      y: { ...SCALES_AXIS_STYLE },
    },
  };

  // ----- loading / error / demo isolation -----
  realizedXirr?: Observable<XirrResponse>;
  readonly loading = signal(true);
  private allActivity: TradeActivityResponse | null = null;
  activity: TradeActivityResponse | null = null;
  private rangeRequest?: Subscription;
  readonly rangeLoading = signal(false);
  readonly rangeError = signal('');
  readonly datesLoading = signal(false);
  readonly datesError = signal('');
  private datesLoaded = false;

  get visibleTrades(): number {
    return this.activity
      ? this.activity.buys + this.activity.sells
      : this.filteredRows.length;
  }

  get totalTrades(): number {
    return this.allActivity
      ? this.allActivity.buys + this.allActivity.sells
      : this.portfolioTransactions().length;
  }

  readonly historyUnavailable = signal(false);
  readonly loadError = signal<string | null>(null);
  isDemo = false;
  userEmail = '';

  // ----- filter state -----
  selectedPreset: DatePreset = 'all';
  from: string | null = null;
  to: string | null = null;
  activeChips: FilterChip[] = [];

  // ----- pagination / sort for holdings table -----
  rowsPerPage = 10;
  first = 0;
  sortField = 'totalInvested';
  sortOrder = -1;

  // holdings tab filters
  searchQuery = '';
  filterAssetType: string | null = null;

  readonly datePresetOptions = [
    { label: 'All time', value: 'all' },
    { label: 'Last 7 days', value: '7d' },
    { label: 'Last 30 days', value: '30d' },
    { label: 'Last 90 days', value: '90d' },
    { label: 'This year', value: 'ytd' },
    { label: 'Custom range', value: 'custom' },
  ];

  readonly tabItems = [
    { label: 'Overview & Charts', value: 'overview', icon: 'BarChart3' },
    { label: 'Realised Profit', value: 'tax', icon: 'FileText' },
    { label: 'Current Holdings', value: 'holdings', icon: 'Briefcase' },
    { label: 'Reconcile Holdings', value: 'reconcile', icon: 'Shield' },
  ];

  get isUsingServerOverview(): boolean {
    return this.selectedPreset === 'all' && this.portfolioSummary !== null;
  }

  get hhiClasses(): { text: string; badge: string; bar: string } {
    return TONE_CLASSES[this.hhiTone];
  }

  get chargesClasses(): { text: string; badge: string; bar: string } {
    return TONE_CLASSES[this.chargesTone];
  }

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
    this.userEmail = this.authService.getUserEmail() ?? '';
    this.isDemo = this.authService.isDemo();
    this.refreshStarted.next();
    this.allActivity = this.activity = null;
    this.datesLoaded = false;
    this.datesLoading.set(false);
    this.datesError.set('');
    this.rangeLoading.set(false);
    this.rangeError.set('');
    this.portfolioTransactions.set([]);
    this.filteredRows = [];
    // Keep the default result only for this portfolio snapshot, across tab switches.
    this.realizedXirr = defer(() =>
      this.analyticsApi.calculateXirr({ currentPrices: [] }),
    ).pipe(shareReplay({ bufferSize: 1, refCount: true }));
    this.loading.set(true);
    this.loadError.set(null);
    this.analyticsErrors.set([]);
    this.summary.set(null);
    this.serverAssetAllocation.set([]);
    this.performanceMetrics.set(null);
    this.heldTradesCount.set(0);

    this.loadMetric(
      'portfolio summary',
      this.summaryLoading,
      () => this.analyticsApi.getPortfolioSummary(),
      (summary) => {
        this.summary.set(summary);
        if (!this.loading() && this.selectedPreset === 'all') {
          this.updateSummary();
        }
      },
    );
    this.loadMetric(
      'asset allocation',
      this.allocationLoading,
      () => this.analyticsApi.getAssetAllocation(),
      (allocation) => {
        this.serverAssetAllocation.set(allocation);
        if (!this.loading() && this.selectedPreset === 'all')
          this.buildAssetAllocChart();
      },
    );
    this.loadMetric(
      'performance metrics',
      this.performanceLoading,
      () => this.analyticsApi.getPerformanceMetrics(),
      (metrics) => this.performanceMetrics.set(metrics),
    );

    let coreError: string | null = null;

    forkJoin({
      history: this.loadHistory().pipe(
        catchError((err) => {
          coreError = extractErrorMessage(
            err,
            'Unable to load your trades. Please try again.',
          );
          return of(null);
        }),
      ),
      holdingsMeta: this.transactionService
        .getAllHoldingsWithMeta(this.userEmail)
        .pipe(
          catchError((err) => {
            coreError =
              coreError ??
              extractErrorMessage(
                err,
                'Unable to load your holdings. Please try again.',
              );
            return of(null);
          }),
        ),
    })
      .pipe(takeUntil(this.refreshStarted), takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        this.loadError.set(coreError);

        this.historyUnavailable.set(res.history === null);
        this.allActivity = res.history?.activity ?? null;
        const transactions = res.history?.transactions ?? [];
        this.portfolioTransactions.set(transactions);
        this.earliestTradeDate =
          this.allActivity?.firstTradeOn ??
          transactions.reduce<string | null>(
            (first, row) =>
              row.transactionDate && (!first || row.transactionDate < first)
                ? row.transactionDate
                : first,
            null,
          );
        const rawHoldings = res.holdingsMeta?.holdings ?? [];
        this.heldTradesCount.set(res.holdingsMeta?.heldTradesCount ?? 0);
        this.datesLoaded = rawHoldings.every(
          (h) => h.firstTradedOn !== undefined && h.lastTradedOn !== undefined,
        );
        this.apiHoldings.set(rawHoldings.map((d) => this.toHoldingRow(d)));
        this.knownAccountHolders.set(
          Array.from(
            new Set(
              rawHoldings
                .map((h) =>
                  (
                    (h as { accountHolder?: string }).accountHolder ?? ''
                  ).trim(),
                )
                .filter((v) => v.length > 0),
            ),
          ).sort((a, b) => a.localeCompare(b)),
        );

        this.updateHoldings();
        this.applyFilters();
        this.loading.set(false);
        if (this.activeTab === 'holdings') this.loadHoldingDates();
      });
  }

  private loadHistory(): Observable<{
    activity: TradeActivityResponse | null;
    transactions: TransactionsResponse[];
  }> {
    const legacy = () =>
      this.transactionService
        .getCurrentTransactions(this.userEmail)
        .pipe(map((transactions) => ({ activity: null, transactions })));
    if (this.isDemo) return legacy();
    return this.analyticsApi.getTradeActivity().pipe(
      map((activity) => ({ activity, transactions: [] })),
      catchError((err) =>
        err.status === 404 ? legacy() : throwError(() => err),
      ),
    );
  }

  // Only older holdings responses need trade history to supply dates.
  loadHoldingDates(): void {
    if (
      !this.allActivity ||
      this.datesLoaded ||
      this.datesLoading() ||
      !this.apiHoldings().length
    )
      return;
    this.datesLoading.set(true);
    this.datesError.set('');
    this.transactionService
      .getCurrentTransactions(this.userEmail)
      .pipe(takeUntil(this.refreshStarted), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.portfolioTransactions.set(rows);
          this.updateHoldings();
          this.datesLoaded = true;
          this.datesLoading.set(false);
        },
        error: (err) => {
          this.datesLoading.set(false);
          this.datesError.set(
            extractErrorMessage(err, 'Trade dates unavailable.'),
          );
        },
      });
  }

  private loadMetric<T>(
    label: string,
    pending: WritableSignal<boolean>,
    request: () => Observable<T>,
    apply: (value: T) => void,
  ): void {
    const retry = () => {
      this.analyticsErrors.update((errors) =>
        errors.filter((error) => error.retry !== retry),
      );
      pending.set(true);
      request()
        .pipe(
          takeUntil(this.refreshStarted),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe({
          next: (value) => {
            apply(value);
            pending.set(false);
          },
          error: (err) => {
            pending.set(false);
            const message = extractErrorMessage(err, 'Please try again.');
            this.analyticsErrors.update((errors) => [
              ...errors,
              { message: 'Unable to load ' + label + '. ' + message, retry },
            ]);
          },
        });
    };
    retry();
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
    const fromTxn = this.portfolioTransactions().find(
      (t) => t.stockCode === perf.stockCode,
    );
    return fromTxn?.stockName || perf.stockCode;
  }

  private toHoldingRow(d: AssetHoldingResponse): HoldingRow {
    const totalBought = d.totalQuantity || 0;
    const netHeld = d.quantity || 0;
    const totalInvested = d.totalValue || 0;
    return {
      stockCode: d.stockCode ?? '',
      stockName: d.stockName ?? d.stockCode ?? '',
      assetType: d.assetType ?? '',
      totalBought,
      totalSold: Math.max(0, totalBought - netHeld),
      netHeld,
      totalInvested,
      totalSoldValue: 0,
      netInvested: totalInvested,
      txnCount:
        (d.buyTransactionIds?.length || 0) +
          (d.sellTransactionIds?.length || 0) ||
        Object.keys(d.transactionQuantities || {}).length,
      avgPrice: d.price || 0,
      totalCharges: (d.brokerCharges || 0) + (d.miscCharges || 0),
      sharePercent: 0,
      firstDate: d.firstTradedOn === null ? 'N/A' : (d.firstTradedOn ?? ''),
      lastDate: d.lastTradedOn === null ? 'N/A' : (d.lastTradedOn ?? ''),
    };
  }

  private enrichApiHoldings(): void {
    const holdings = this.apiHoldings();
    if (!holdings.length) return;

    const totalAllInvested = holdings.reduce(
      (sum, h) => sum + (h.totalInvested || 0),
      0,
    );

    const transactions = this.portfolioTransactions();
    const txnMap = new Map<string, TransactionsResponse[]>();
    for (const t of transactions) {
      const key = t.stockCode || t.stockName || 'unknown';
      if (!txnMap.has(key)) txnMap.set(key, []);
      txnMap.get(key)!.push(t);
    }

    // Build enriched copies and publish them in one signal write.
    const enriched = holdings
      .map((h) => {
        const next = { ...h };
        if (totalAllInvested > 0) {
          next.sharePercent = (h.totalInvested / totalAllInvested) * 100;
        }
        if (transactions.length && (!h.firstDate || !h.lastDate)) {
          const key = h.stockCode || h.stockName || 'unknown';
          let firstDate = '';
          let lastDate = '';
          for (const t of txnMap.get(key) || []) {
            if (t.transactionDate) {
              if (!firstDate || t.transactionDate < firstDate)
                firstDate = t.transactionDate;
              if (!lastDate || t.transactionDate > lastDate)
                lastDate = t.transactionDate;
            }
          }
          next.firstDate ||= firstDate || 'N/A';
          next.lastDate ||= lastDate || 'N/A';
        }
        return next;
      })
      .sort((a, b) => b.totalInvested - a.totalInvested);
    this.apiHoldings.set(enriched);
  }

  // ============================================================
  // FILTERS
  // ============================================================

  setDatePreset(p: DatePreset): void {
    this.selectedPreset = p;
    this.applyFilters();
  }

  onDateFromChange(): void {
    this.applyFilters();
  }

  onDateToChange(): void {
    this.applyFilters();
  }

  resetFilters(): void {
    this.selectedPreset = 'all';
    this.from = null;
    this.to = null;
    this.applyFilters();
  }

  hasActiveFilters(): boolean {
    return this.selectedPreset !== 'all' || !!this.from || !!this.to;
  }

  removeFilterChip(chip: FilterChip): void {
    if (chip.kind === 'preset') {
      this.selectedPreset = 'all';
    } else if (chip.kind === 'custom') {
      this.selectedPreset = 'all';
      this.from = null;
      this.to = null;
    }
    this.applyFilters();
  }

  applyFilters(): void {
    this.rangeRequest?.unsubscribe();
    this.rangeError.set('');
    this.rangeLoading.set(false);
    this.first = 0;
    this.updateActiveChips();
    const { from, to } = this.getDateRange();
    if (!this.allActivity) {
      this.filteredRows =
        !from && !to
          ? this.portfolioTransactions()
          : this.portfolioTransactions().filter((row) =>
              this.inDateRange(row.transactionDate, from, to),
            );
      this.recompute();
      return;
    }
    if (!from && !to) {
      this.activity = this.allActivity;
      this.recompute();
      return;
    }

    // The API requires two inclusive dates. Preserve the date picker's open ends.
    const day = (date: Date) =>
      [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');
    const range =
      this.selectedPreset === 'custom'
        ? {
            from: this.from || '0001-01-01',
            to: this.to || '9999-12-31',
          }
        : { from: day(from!), to: day(to!) };
    if (range.from > range.to) {
      this.rangeError.set('From date cannot be later than To date.');
      return;
    }
    this.rangeLoading.set(true);
    this.rangeRequest = this.analyticsApi
      .getTradeActivity(range)
      .pipe(takeUntil(this.refreshStarted), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (activity) => {
          this.activity = activity;
          this.recompute();
          this.rangeLoading.set(false);
        },
        error: (err) => {
          this.rangeError.set(
            extractErrorMessage(err, 'Unable to load trades for these dates.'),
          );
          this.rangeLoading.set(false);
        },
      });
  }

  // ============================================================
  // DERIVED DATA
  // ============================================================

  private filteredInvested = 0;

  private recompute(): void {
    const stats = this.activity
      ? {
          totalCharges: this.activity.chargesRupees,
          totalInvested: this.activity.boughtRupees,
        }
      : this.analytics.computeStats(this.filteredRows);
    this.totalCharges = stats.totalCharges;
    this.filteredInvested = stats.totalInvested;

    this.updateSummary();

    // Top movers
    if (this.activity) {
      this.sellCountByCode = new Map();
      // The server orders known-cost delivery profits highest first.
      const ranked = this.activity.profitByStock.map((stock) => {
        this.sellCountByCode.set(stock.stockCode, stock.sales);
        return {
          stockCode: stock.stockCode,
          stockName: stock.stockName || stock.stockCode,
          assetType: stock.assetType,
          gain: stock.profitRupees,
          sellValue: stock.soldRupees,
        };
      });
      this.winners = ranked.filter((stock) => stock.gain > 0).slice(0, 5);
      this.losers = ranked
        .filter((stock) => stock.gain < 0)
        .slice(-5)
        .reverse();
    } else {
      const movers = this.analytics.computeTopMovers(this.filteredRows, 5);
      this.winners = movers.winners;
      this.losers = movers.losers;

      this.sellCountByCode = new Map();
      for (const r of this.filteredRows) {
        if (r.transactionType === 'SELL') {
          const key = r.stockCode || r.stockName || 'unknown';
          this.sellCountByCode.set(
            key,
            (this.sellCountByCode.get(key) ?? 0) + 1,
          );
        }
      }
    }

    // Chart datasets
    this.buildAssetAllocChart();
    this.buildBrokerChart();
    this.buildActivityChart();
    this.buildExchangeChart();
  }

  private updateHoldings(): void {
    this.enrichApiHoldings();
    // Holdings + biggest position
    this.holdings = [...this.apiHoldings()];
    this.biggestPosition =
      this.holdings.length > 0
        ? {
            name: this.holdings[0].stockName,
            pct: this.holdings[0].sharePercent,
          }
        : null;

    // Diversification depends only on the holdings snapshot.
    this.computeHHI(this.holdings);
    this.hhiPercentWidth = Math.min((this.hhiScore / 10000) * 100, 100);
    // Filter holdings tab
    this.availableAssetTypes = Array.from(
      new Set(this.holdings.map((h) => h.assetType).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
    this.applyHoldingsFilters();
  }

  private updateSummary(): void {
    // The all-time summary reports open cost basis. A range reports purchases.
    if (this.isUsingServerOverview && this.portfolioSummary) {
      this.totalInvested = this.portfolioSummary.totalInvested;
      this.realizedPnl = this.portfolioSummary.totalRealizedProfit;
      this.currentPortfolioValue = this.portfolioSummary.currentPortfolioValue;
      this.holdingsCount = this.portfolioSummary.holdingCount;
    } else {
      this.totalInvested = this.filteredInvested;
      this.realizedPnl = null;
      this.currentPortfolioValue = null;
      this.holdingsCount = this.holdings.length;
    }

    this.computeChargesLeakage();
    this.chargesLeakagePercent = Math.min(this.chargesLeakage * 100, 100);
  }

  applyHoldingsFilters(): void {
    const query = (this.searchQuery || '').toLowerCase().trim();
    this.filteredHoldings = this.holdings.filter((h) => {
      const matchesSearch =
        !query ||
        (h.stockName || '').toLowerCase().includes(query) ||
        (h.stockCode || '').toLowerCase().includes(query) ||
        (h.assetType || '').toLowerCase().includes(query);
      const matchesAsset =
        !this.filterAssetType || h.assetType === this.filterAssetType;
      return matchesSearch && matchesAsset;
    });
  }

  resetHoldingsFilters(): void {
    this.searchQuery = '';
    this.filterAssetType = null;
    this.applyHoldingsFilters();
  }

  computeHHI(holdingsList: HoldingRow[]): void {
    if (!holdingsList || holdingsList.length === 0) {
      this.hhiScore = 0;
      this.hhiCategory = 'low';
      this.hhiLabel = 'No holdings';
      this.hhiTone = 'neutral';
      return;
    }
    let sumSquares = 0;
    for (const h of holdingsList) {
      sumSquares += h.sharePercent * h.sharePercent;
    }
    this.hhiScore = Math.round(sumSquares);
    if (this.hhiScore < 1500) {
      this.hhiCategory = 'low';
      this.hhiLabel = 'Well Diversified';
      this.hhiTone = 'success';
    } else if (this.hhiScore <= 2500) {
      this.hhiCategory = 'moderate';
      this.hhiLabel = 'Moderately Concentrated';
      this.hhiTone = 'warning';
    } else {
      this.hhiCategory = 'high';
      this.hhiLabel = 'Highly Concentrated';
      this.hhiTone = 'danger';
    }
  }

  computeChargesLeakage(): void {
    if (this.totalInvested > 0) {
      this.chargesLeakage = (this.totalCharges / this.totalInvested) * 100;
      if (this.chargesLeakage < 0.2) {
        this.chargesImpactLabel = 'Negligible Impact';
        this.chargesTone = 'success';
      } else if (this.chargesLeakage <= 0.8) {
        this.chargesImpactLabel = 'Moderate Impact';
        this.chargesTone = 'warning';
      } else {
        this.chargesImpactLabel = 'High Impact';
        this.chargesTone = 'danger';
      }
    } else {
      this.chargesLeakage = 0;
      this.chargesImpactLabel = 'No investments';
      this.chargesTone = 'neutral';
    }
  }

  setActiveTab(tab: string): void {
    if (
      tab === 'overview' ||
      tab === 'tax' ||
      tab === 'holdings' ||
      tab === 'reconcile'
    ) {
      this.activeTab = tab;
      if (tab === 'holdings') this.loadHoldingDates();
    }
  }

  private buildAssetAllocChart(): void {
    if (
      this.selectedPreset === 'all' &&
      this.serverAssetAllocation().length > 0
    ) {
      this.assetAllocData = {
        labels: this.serverAssetAllocation().map((s) => s.assetType),
        datasets: [
          {
            data: this.serverAssetAllocation().map((s) => s.investedValue),
            backgroundColor: this.serverAssetAllocation().map(
              (_, i) => PALETTE[i % PALETTE.length],
            ),
            borderColor: '#191919',
            borderWidth: 2,
          },
        ],
      };
      return;
    }

    const slices =
      this.activity?.byAssetType
        .filter((g) => g.buys > 0)
        .map((g) => ({ label: g.name ?? 'Unknown', value: g.boughtRupees })) ??
      this.analytics.computeAssetAllocation(this.filteredRows);
    this.assetAllocData = {
      labels: slices.map((s) => s.label),
      datasets: [
        {
          data: slices.map((s) => s.value),
          backgroundColor: slices.map((_, i) => PALETTE[i % PALETTE.length]),
          borderColor: '#191919',
          borderWidth: 2,
        },
      ],
    };
  }

  private buildBrokerChart(): void {
    const brokers =
      this.activity?.byBroker.map((g) => ({
        broker: g.name ?? 'Unknown',
        buyValue: g.boughtRupees,
        sellValue: g.soldRupees,
      })) ?? this.analytics.computeBrokerBreakdown(this.filteredRows);
    this.brokerData = {
      labels: brokers.map((b) => b.broker),
      datasets: [
        {
          label: 'Buy Value',
          data: brokers.map((b) => b.buyValue),
          backgroundColor: '#22C55E',
        },
        {
          label: 'Sell Value',
          data: brokers.map((b) => b.sellValue),
          backgroundColor: '#3B82F6',
        },
      ],
    };
  }

  private buildActivityChart(): void {
    const months =
      this.activity?.byMonth.map((g) => ({
        month: g.name ?? 'Unknown',
        buyValue: g.boughtRupees,
        sellValue: g.soldRupees,
      })) ?? this.analytics.computeMonthlyActivity(this.filteredRows);
    this.activityData = {
      labels: months.map((m) => m.month),
      datasets: [
        {
          label: 'Buy Value',
          data: months.map((m) => m.buyValue),
          borderColor: '#10A37F',
          backgroundColor: '#10A37F',
          tension: 0.3,
          fill: false,
        },
        {
          label: 'Sell Value',
          data: months.map((m) => m.sellValue),
          borderColor: '#3B82F6',
          backgroundColor: '#3B82F6',
          tension: 0.3,
          fill: false,
        },
      ],
    };
  }

  private buildExchangeChart(): void {
    const exchanges =
      this.activity?.byExchange.map((g) => ({
        exchange: g.name ?? 'Unknown',
        totalValue: g.boughtRupees + g.soldRupees,
      })) ?? this.analytics.computeExchangeBreakdown(this.filteredRows);
    this.exchangeData = {
      labels: exchanges.map((e) => e.exchange),
      datasets: [
        {
          data: exchanges.map((e) => e.totalValue),
          backgroundColor: exchanges.map((_, i) => PALETTE[i % PALETTE.length]),
          borderColor: '#191919',
          borderWidth: 2,
        },
      ],
    };
  }

  sellCountFor(stockCode: string): number {
    return this.sellCountByCode.get(stockCode) ?? 0;
  }

  inDateRange(date: string, from: Date | null, to: Date | null): boolean {
    if (!date) return !from && !to;
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return true;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }

  private getDateRange(): { from: Date | null; to: Date | null } {
    if (this.selectedPreset === 'all') return { from: null, to: null };
    const now = new Date();
    if (this.selectedPreset === '7d') {
      const from = new Date(now);
      from.setDate(now.getDate() - 7);
      return { from, to: now };
    }
    if (this.selectedPreset === '30d') {
      const from = new Date(now);
      from.setDate(now.getDate() - 30);
      return { from, to: now };
    }
    if (this.selectedPreset === '90d') {
      const from = new Date(now);
      from.setDate(now.getDate() - 90);
      return { from, to: now };
    }
    if (this.selectedPreset === 'ytd') {
      return { from: new Date(now.getFullYear(), 0, 1), to: now };
    }
    if (this.selectedPreset === 'custom') {
      return {
        from: this.from ? new Date(this.from) : null,
        to: this.to ? new Date(`${this.to}T23:59:59`) : null,
      };
    }
    return { from: null, to: null };
  }

  private updateActiveChips(): void {
    this.activeChips = [];
    if (this.selectedPreset === 'custom') {
      this.activeChips.push({
        kind: 'custom',
        label: `Date: ${this.from || '...'} → ${this.to || '...'}`,
      });
    } else if (this.selectedPreset !== 'all') {
      const opt = this.datePresetOptions.find(
        (o) => o.value === this.selectedPreset,
      );
      if (opt)
        this.activeChips.push({ kind: 'preset', label: `Date: ${opt.label}` });
    }
  }
}

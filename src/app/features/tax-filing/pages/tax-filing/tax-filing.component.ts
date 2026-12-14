import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';

import { AuthService } from '@core/services/auth.service';
import { TransactionService } from '@services/transaction.service';
import { PendingTradeService } from '../../../investments-tracking/services/pending-trade.service';
import { LivePriceService } from '@services/live-price.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { TransactionsResponse } from '@models/transactions-response.model';
import {
  AccrualSummaryRow,
  CapitalGainsSummary,
  MergedTransaction,
  PortfolioAnalyticsService,
} from '@features/portfolio-analytics/services/portfolio-analytics.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { SampleDataNoticeComponent } from '@shared/ui/sample-data-notice/sample-data-notice.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { TabsComponent } from '@shared/ui/tabs/tabs.component';
import {
  CapitalGainsView,
  moneyToNumber,
  TaxpayerProfileResponse,
} from '../../models/tax-filing.model';
import { TaxFilingService } from '../../services/tax-filing.service';
import { TaxProfilesPanelComponent } from '../../components/tax-profiles-panel/tax-profiles-panel.component';
import { HeldAssetsPanelComponent } from '../../components/held-assets-panel/held-assets-panel.component';
import { ItrWorkspacePanelComponent } from '../../components/itr-workspace-panel/itr-workspace-panel.component';

type TaxTab = 'summary' | 'profiles' | 'held-assets' | 'workspace';

interface FilterChip {
  kind: 'fy' | 'asset';
  label: string;
  value: string;
}

interface PerStockTaxRow {
  stockCode: string;
  stockName: string;
  assetType: string;
  sellQty: number;
  costBasis: number;
  sellValue: number;
  gain: number;
  period: 'ST' | 'LT' | 'Mixed';
  percentOfTotalGain: number;
}

interface TaxLossHarvestingOpportunity {
  stockCode: string;
  stockName: string;
  assetType: string;
  netHeld: number;
  avgPrice: number;
  currentPrice: number;
  unrealizedLoss: number;
  holdingPeriod: 'ST' | 'LT';
  potentialSavings: number;
}

interface TaxRateSchedule {
  stcgEquity: number;
  ltcgEquity: number;
  ltcgExemption: number;
  stcgDebt: number;
  ltcgDebt: number;
}

const ALL_OPTION = 'ALL';
const EQUITY_LIKE = new Set(['EQUITY', 'MUTUAL_FUND', 'ETF']);

// Union Budget 2024 (effective 23 Jul 2024, FY 2024-25 onwards)
const POST_BUDGET_2024_RATES: TaxRateSchedule = {
  stcgEquity: 0.2,
  ltcgEquity: 0.125,
  ltcgExemption: 125000,
  stcgDebt: 0.3,
  ltcgDebt: 0.2,
};

// Pre-Budget 2024 (FY 2023-24 and earlier)
const PRE_BUDGET_2024_RATES: TaxRateSchedule = {
  stcgEquity: 0.15,
  ltcgEquity: 0.1,
  ltcgExemption: 100000,
  stcgDebt: 0.3,
  ltcgDebt: 0.2,
};

const DEMO_PORTFOLIO_TRANSACTIONS: TransactionsResponse[] = [
  {
    id: 1,
    rowId: 'demo-1',
    email: 'demo@wealthlens.com',
    stockName: 'NIFTYBEES',
    stockCode: 'NIFTYBEES',
    assetType: 'EQUITY',
    exchangeName: 'NSE',
    brokerName: 'ZERODHA',
    quantity: 50,
    transactionType: 'BUY',
    price: 240,
    totalValue: 12000,
    transactionDate: '2024-04-15',
  },
  {
    id: 2,
    rowId: 'demo-2',
    email: 'demo@wealthlens.com',
    stockName: 'NIFTYBEES',
    stockCode: 'NIFTYBEES',
    assetType: 'EQUITY',
    exchangeName: 'NSE',
    brokerName: 'ZERODHA',
    quantity: 25,
    transactionType: 'SELL',
    price: 290,
    totalValue: 7250,
    transactionDate: '2025-09-20',
  },
  {
    id: 3,
    rowId: 'demo-3',
    email: 'demo@wealthlens.com',
    stockName: 'RELIANCE INDUSTRIES',
    stockCode: 'RELIANCE',
    assetType: 'EQUITY',
    exchangeName: 'NSE',
    brokerName: 'ZERODHA',
    quantity: 10,
    transactionType: 'BUY',
    price: 1500,
    totalValue: 15000,
    transactionDate: '2025-11-10',
  },
];

@Component({
  selector: 'app-tax-filing',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    PrimeNgModule,
    FooterComponent,
    ExpansionPanelComponent,
    TooltipDirective,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    SampleDataNoticeComponent,
    SelectComponent,
    TabsComponent,
    TaxProfilesPanelComponent,
    HeldAssetsPanelComponent,
    ItrWorkspacePanelComponent,
  ],
  templateUrl: './tax-filing.component.html',
  styleUrls: ['./tax-filing.component.css'],
})
export class TaxFilingComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly transactionService = inject(TransactionService);
  private readonly pendingTradeService = inject(PendingTradeService);
  private readonly livePriceService = inject(LivePriceService);
  private readonly analytics = inject(PortfolioAnalyticsService);
  private readonly taxFilingService = inject(TaxFilingService);
  private readonly notificationService = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isDemo = this.authService.isDemo;
  readonly userEmailSignal = this.authService.userEmail;

  // 4-tab shell (includes ITR Workspace tab)
  activeTab: TaxTab = 'summary';
  readonly tabItems = [
    {
      label: 'Capital Gains & Tax Summary',
      value: 'summary',
      icon: 'FileText',
    },
    { label: 'Taxpayer Profiles', value: 'profiles', icon: 'Users' },
    { label: 'Held Assets by Term', value: 'held-assets', icon: 'Layers' },
    { label: 'ITR Workspace', value: 'workspace', icon: 'Calculator' },
  ];

  // Backend Taxpayer Profiles & Server-Computed Capital Gains
  readonly profiles = signal<TaxpayerProfileResponse[]>([]);
  readonly profilesLoading = signal<boolean>(false);
  readonly profilesError = signal<string | null>(null);

  readonly selectedProfileId = signal<string>('');
  readonly selectedTaxYear = signal<number>(new Date().getFullYear());
  readonly taxYearOptions = [
    new Date().getFullYear() + 1,
    new Date().getFullYear(),
    new Date().getFullYear() - 1,
    new Date().getFullYear() - 2,
  ];
  readonly taxYearSelectOptions: SelectOption<number>[] =
    this.taxYearOptions.map((year) => ({ label: String(year), value: year }));

  get profileSelectOptions(): SelectOption<string>[] {
    return this.profiles().map((p) => ({
      label: `${p.name} (${p.kind})`,
      value: p.id,
    }));
  }
  readonly serverCgLoading = signal<boolean>(false);
  readonly serverCgError = signal<string | null>(null);
  readonly serverCapitalGains = signal<CapitalGainsView | null>(null);

  // Live prices
  private livePrices = new Map<string, number>();
  livePriceStatus: 'not_configured' | 'success' | 'failed' = 'not_configured';
  loadedSymbolsCount = 0;

  // Raw transactions
  temporaryTransactions: TransactionsResponse[] = [];
  portfolioTransactions: TransactionsResponse[] = [];
  rows: MergedTransaction[] = [];

  // Loading & error states (zero silent mock fallback for real users)
  loading = true;
  loadError: string | null = null;
  private tempLoaded = false;
  private portLoaded = false;

  // Filter state
  selectedFy: string = ALL_OPTION;
  selectedAssetType: string = ALL_OPTION;
  exportMenuOpen = false;

  availableFys: { label: string; value: string }[] = [];
  readonly assetTypeOptions = [
    { label: 'All', value: 'ALL' },
    { label: 'Equity', value: 'EQUITY' },
    { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
    { label: 'ETF', value: 'ETF' },
    { label: 'Debt', value: 'DEBT' },
    { label: 'Other', value: 'OTHER' },
  ];

  // Derived client FIFO summary
  capitalGains: CapitalGainsSummary = {
    totalGain: 0,
    stcg: 0,
    ltcg: 0,
    totalSellValue: 0,
    totalCharges: 0,
    byFy: [],
    byAssetType: [],
  };
  estimatedTax = 0;
  perStockRows: PerStockTaxRow[] = [];
  activeFilterChips: FilterChip[] = [];
  totalGainsForPct = 0;
  hasRows = false;

  // Accrual / Table F
  accrualRows: AccrualSummaryRow[] = [];
  accrualTargetFy = '';
  accrualRowTotals: number[] = [0, 0, 0, 0, 0];
  accrualGrandTotal = 0;

  // Tax-loss harvesting
  harvestOpportunities: TaxLossHarvestingOpportunity[] = [];
  totalHarvestableLoss = 0;
  potentialTaxSavings = 0;

  readonly ALL = ALL_OPTION;
  readonly taxTooltip =
    'Client FIFO estimate (20% STCG / 12.5% LTCG above ₹1.25L for FY 2024-25+ equity; 15% / 10% above ₹1L for pre-FY 2024-25). Use Server-Computed Capital Gains above for authoritative figures.';

  readonly moneyToNumber = moneyToNumber;

  get userEmail(): string {
    return this.userEmailSignal() ?? '';
  }

  get livePricesRequiredForTlh(): boolean {
    return !this.isDemo() && this.livePriceStatus !== 'success';
  }

  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: 'instant' as ScrollBehavior,
      });
    }
    this.loadProfiles();
    this.loadLivePrices();
  }

  setActiveTab(tab: string): void {
    if (
      tab === 'summary' ||
      tab === 'profiles' ||
      tab === 'held-assets' ||
      tab === 'workspace'
    ) {
      this.activeTab = tab;
    }
  }

  refresh(): void {
    this.loadError = null;
    this.tempLoaded = false;
    this.portLoaded = false;
    this.loading = true;
    this.loadProfiles();
    this.loadLivePrices();
  }

  // ============================================================
  // BACKEND TAX PLANNING (/api/v1/me/tax/*)
  // ============================================================

  loadProfiles(): void {
    this.profilesLoading.set(true);
    this.profilesError.set(null);
    this.taxFilingService
      .getProfiles()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.profiles.set(list);
          this.profilesLoading.set(false);
          const current = this.selectedProfileId();
          if (list.length > 0 && !list.some((p) => p.id === current)) {
            this.selectedProfileId.set(list[0].id);
            this.loadServerCapitalGains();
          } else if (list.length === 0) {
            this.selectedProfileId.set('');
            this.serverCapitalGains.set(null);
          }
        },
        error: (err) => {
          this.profilesLoading.set(false);
          this.profilesError.set(
            extractErrorMessage(err, 'Could not load taxpayer profiles.'),
          );
        },
      });
  }

  loadServerCapitalGains(): void {
    const profileId = this.selectedProfileId();
    if (!profileId) {
      return;
    }
    this.serverCgLoading.set(true);
    this.serverCgError.set(null);
    this.taxFilingService
      .getCapitalGains(profileId, this.selectedTaxYear())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.serverCapitalGains.set(view);
          this.serverCgLoading.set(false);
        },
        error: (err) => {
          this.serverCgLoading.set(false);
          this.serverCgError.set(
            extractErrorMessage(
              err,
              'Could not load server-computed capital gains.',
            ),
          );
        },
      });
  }

  // ============================================================
  // LIVE PRICES & TRANSACTIONS (STRICT DEMO ISOLATION)
  // ============================================================

  private loadLivePrices(): void {
    this.livePriceService
      .fetchPrices()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (prices) => {
          this.livePrices = prices;
          this.loadedSymbolsCount = prices.size;

          const url = this.livePriceService.getGoogleSheetUrl();
          if (!url) {
            this.livePriceStatus = 'not_configured';
          } else if (prices.size > 0) {
            this.livePriceStatus = 'success';
          } else {
            this.livePriceStatus = 'failed';
          }

          this.loadTransactions();
        },
        error: () => {
          this.livePrices = new Map<string, number>();
          this.loadedSymbolsCount = 0;
          this.livePriceStatus = 'failed';
          this.loadTransactions();
        },
      });
  }

  private loadTransactions(): void {
    if (this.isDemo()) {
      this.temporaryTransactions = [];
      this.portfolioTransactions = DEMO_PORTFOLIO_TRANSACTIONS.map((t) => ({
        ...t,
      }));
      this.tempLoaded = true;
      this.portLoaded = true;
      this.onDataReady();
      return;
    }

    this.loadTemporary();
    this.loadPortfolio();
  }

  onNavigateSettings(): void {
    void this.router.navigate(['/settings']);
  }

  private loadTemporary(): void {
    this.pendingTradeService
      .list(this.userEmail, 'PENDING', 0, 200)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.temporaryTransactions = (page.content ?? []).map((p) => ({
            id: p.id,
            transactionId: p.id,
            email: this.userEmail,
            stockCode: p.stockCode,
            stockName: p.stockName ?? p.stockCode,
            exchangeName: 'NSE',
            brokerName: p.brokerName,
            assetType: p.assetType ?? 'EQUITY',
            price: p.price,
            quantity: p.quantity,
            totalValue: p.price * p.quantity,
            transactionType: p.transactionType,
            transactionDate: p.transactionDate,
            status: 'TEMPORARY',
          }));
          this.tempLoaded = true;
          this.onDataReady();
        },
        error: () => {
          this.temporaryTransactions = [];
          this.tempLoaded = true;
          this.onDataReady();
        },
      });
  }

  private loadPortfolio(): void {
    this.transactionService
      .getCurrentTransactions(this.userEmail)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.portfolioTransactions = data;
          this.loadError = null;
          this.portLoaded = true;
          this.onDataReady();
        },
        error: (err) => {
          this.portfolioTransactions = [];
          this.loadError = extractErrorMessage(
            err,
            'Could not load portfolio transactions for tax summary.',
          );
          this.portLoaded = true;
          this.onDataReady();
        },
      });
  }

  private onDataReady(): void {
    if (!this.tempLoaded || !this.portLoaded) {
      return;
    }

    this.rows = this.analytics.mergeTransactions(
      this.temporaryTransactions,
      this.portfolioTransactions,
    );
    this.hasRows = this.rows.length > 0;

    const fys = this.analytics.deriveFinancialYears(this.rows);
    this.availableFys = [
      { label: 'All Financial Years', value: ALL_OPTION },
      ...fys.map((fy) => ({ label: fy, value: fy })),
    ];

    this.recompute();
    this.loading = false;
    this.cdr.markForCheck();
  }

  // ============================================================
  // FILTERING + DERIVATION
  // ============================================================

  setFy(fy: string): void {
    this.selectedFy = fy;
    this.recompute();
  }

  setAssetType(at: string): void {
    this.selectedAssetType = at;
    this.recompute();
  }

  resetFilters(): void {
    this.selectedFy = ALL_OPTION;
    this.selectedAssetType = ALL_OPTION;
    this.recompute();
  }

  hasActiveFilters(): boolean {
    return this.activeFilterChips.length > 0;
  }

  removeFilterChip(chip: FilterChip): void {
    if (chip.kind === 'fy') this.selectedFy = ALL_OPTION;
    else if (chip.kind === 'asset') this.selectedAssetType = ALL_OPTION;
    this.recompute();
  }

  toggleExportMenu(): void {
    this.exportMenuOpen = !this.exportMenuOpen;
  }

  closeExportMenu(): void {
    this.exportMenuOpen = false;
  }

  private activeRateSchedule(): TaxRateSchedule {
    if (this.selectedFy !== ALL_OPTION) {
      const startYear = Number.parseInt(this.selectedFy.split('-')[0], 10);
      if (Number.isFinite(startYear) && startYear < 2024) {
        return PRE_BUDGET_2024_RATES;
      }
    }
    return POST_BUDGET_2024_RATES;
  }

  private recompute(): void {
    const filteredRows =
      this.selectedAssetType === ALL_OPTION
        ? this.rows
        : this.rows.filter((r) => r.assetType === this.selectedAssetType);

    const baseRows: TransactionsResponse[] = filteredRows.map((r) => {
      const { _source, ...rest } = r;
      return rest as TransactionsResponse;
    });

    this.capitalGains = this.analytics.computeCapitalGainsSummary(
      baseRows,
      this.selectedFy === ALL_OPTION ? undefined : this.selectedFy,
    );
    this.estimatedTax = this.computeEstimatedTax(this.capitalGains);
    this.perStockRows = this.buildPerStockRows(baseRows);

    let targetFy = this.selectedFy;
    if (targetFy === ALL_OPTION) {
      const nonAllFys = this.availableFys.filter((f) => f.value !== ALL_OPTION);
      targetFy =
        nonAllFys.length > 0 ? nonAllFys[nonAllFys.length - 1].value : '';
    }
    this.accrualTargetFy = targetFy;

    if (this.accrualTargetFy) {
      this.accrualRows = this.analytics.computeAccrualSummary(
        baseRows,
        this.accrualTargetFy,
      );

      const colTotals = [0, 0, 0, 0, 0];
      let grandTotal = 0;
      for (const r of this.accrualRows) {
        grandTotal += r.total;
        for (let i = 0; i < 5; i++) {
          colTotals[i] += r.periods[i];
        }
      }
      this.accrualRowTotals = colTotals.map((t) => Math.round(t * 100) / 100);
      this.accrualGrandTotal = Math.round(grandTotal * 100) / 100;
    } else {
      this.accrualRows = [];
      this.accrualRowTotals = [0, 0, 0, 0, 0];
      this.accrualGrandTotal = 0;
    }

    this.activeFilterChips = [];
    if (this.selectedFy !== ALL_OPTION) {
      this.activeFilterChips.push({
        kind: 'fy',
        label: `FY: ${this.selectedFy}`,
        value: this.selectedFy,
      });
    }
    if (this.selectedAssetType !== ALL_OPTION) {
      this.activeFilterChips.push({
        kind: 'asset',
        label: `Asset: ${this.selectedAssetType}`,
        value: this.selectedAssetType,
      });
    }

    this.computeTaxLossHarvesting();
  }

  private computeEstimatedTax(summary: CapitalGainsSummary): number {
    const rates = this.activeRateSchedule();
    const map = new Map<string, { stcg: number; ltcg: number }>();
    for (const row of summary.byAssetType) {
      map.set(row.assetType, { stcg: row.stcg, ltcg: row.ltcg });
    }

    let equityStcg = 0;
    let equityLtcg = 0;
    let debtStcg = 0;
    let debtLtcg = 0;

    for (const [asset, v] of map.entries()) {
      if (EQUITY_LIKE.has(asset)) {
        equityStcg += Math.max(0, v.stcg);
        equityLtcg += Math.max(0, v.ltcg);
      } else {
        debtStcg += Math.max(0, v.stcg);
        debtLtcg += Math.max(0, v.ltcg);
      }
    }

    const equityTax =
      equityStcg * rates.stcgEquity +
      Math.max(0, equityLtcg - rates.ltcgExemption) * rates.ltcgEquity;
    const debtTax = debtStcg * rates.stcgDebt + debtLtcg * rates.ltcgDebt;

    return Math.max(0, equityTax + debtTax);
  }

  private buildPerStockRows(rows: TransactionsResponse[]): PerStockTaxRow[] {
    const gains = this.analytics.computeFifoRealizedGains(rows);

    const gainByStock = new Map<
      string,
      {
        stockName: string;
        assetType: string;
        sellQty: number;
        costBasis: number;
        sellValue: number;
        gain: number;
        periods: Set<'ST' | 'LT'>;
      }
    >();

    for (const g of gains) {
      if (g.holdingPeriod === 'UNKNOWN') continue;
      const key = g.stockCode || 'unknown';
      let agg = gainByStock.get(key);
      if (!agg) {
        agg = {
          stockName: g.stockName || key,
          assetType: g.assetType || 'OTHER',
          sellQty: 0,
          costBasis: 0,
          sellValue: 0,
          gain: 0,
          periods: new Set<'ST' | 'LT'>(),
        };
        gainByStock.set(key, agg);
      }
      agg.sellQty += g.sellQty;
      agg.costBasis += g.buyValue;
      agg.sellValue += g.sellValue;
      agg.gain += g.gain;
      if (g.holdingPeriod === 'ST' || g.holdingPeriod === 'LT') {
        agg.periods.add(g.holdingPeriod);
      }
    }

    const stocks = Array.from(gainByStock.keys());
    let denom = 0;
    for (const s of stocks) denom += Math.abs(gainByStock.get(s)!.gain);
    this.totalGainsForPct = denom;

    const out: PerStockTaxRow[] = [];
    for (const key of stocks) {
      const agg = gainByStock.get(key)!;
      let period: PerStockTaxRow['period'] = 'Mixed';
      if (agg.periods.size === 1) period = Array.from(agg.periods)[0];
      else if (agg.periods.size === 0) period = 'ST';

      out.push({
        stockCode: key,
        stockName: agg.stockName,
        assetType: agg.assetType,
        sellQty: agg.sellQty,
        costBasis: agg.costBasis,
        sellValue: agg.sellValue,
        gain: agg.gain,
        period,
        percentOfTotalGain: denom > 0 ? (agg.gain / denom) * 100 : 0,
      });
    }

    out.sort((a, b) => b.gain - a.gain);
    return out;
  }

  get perStockTotals(): {
    sellQty: number;
    costBasis: number;
    sellValue: number;
    gain: number;
  } {
    return this.perStockRows.reduce(
      (acc, r) => ({
        sellQty: acc.sellQty + r.sellQty,
        costBasis: acc.costBasis + r.costBasis,
        sellValue: acc.sellValue + r.sellValue,
        gain: acc.gain + r.gain,
      }),
      { sellQty: 0, costBasis: 0, sellValue: 0, gain: 0 },
    );
  }

  // ============================================================
  // EXPORT (CSV + Excel)
  // ============================================================

  exportCsv(): void {
    this.closeExportMenu();
    try {
      const csv = this.toCsv(this.perStockRows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      this.downloadBlob(
        blob,
        `tax-report_${this.userEmail || 'user'}_${this.todayStr()}.csv`,
      );
      this.notificationService.addNotification(
        'Export',
        `Exported ${this.perStockRows.length} rows to CSV`,
        'success',
      );
    } catch {
      this.notificationService.addNotification(
        'Export failed',
        'Could not generate CSV file',
        'error',
      );
    }
  }

  exportExcel(): void {
    this.closeExportMenu();
    try {
      const rows = this.perStockRows.map((r) => ({
        Stock: r.stockName,
        Code: r.stockCode,
        AssetType: r.assetType,
        SellQty: r.sellQty,
        CostBasis: r.costBasis,
        SellValue: r.sellValue,
        RealizedGain: r.gain,
        Period: r.period,
        PercentOfTotalGain: Number(r.percentOfTotalGain.toFixed(2)),
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'TaxReport');
      XLSX.writeFile(
        wb,
        `tax-report_${this.userEmail || 'user'}_${this.todayStr()}.xlsx`,
      );
      this.notificationService.addNotification(
        'Export',
        `Exported ${rows.length} rows to Excel`,
        'success',
      );
    } catch {
      this.notificationService.addNotification(
        'Export failed',
        'Could not generate Excel file',
        'error',
      );
    }
  }

  toCsv(rows: PerStockTaxRow[]): string {
    const headers = [
      'Stock',
      'Code',
      'AssetType',
      'SellQty',
      'CostBasis',
      'SellValue',
      'RealizedGain',
      'Period',
      'PercentOfTotalGain',
    ];
    const lines = [headers.join(',')];
    for (const r of rows) {
      const cells = [
        r.stockName,
        r.stockCode,
        r.assetType,
        r.sellQty,
        r.costBasis,
        r.sellValue,
        r.gain,
        r.period,
        r.percentOfTotalGain.toFixed(2),
      ].map((v) => {
        const s = String(v ?? '');
        if (s.includes(',') || s.includes('"') || s.includes('\n')) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      });
      lines.push(cells.join(','));
    }
    return lines.join('\n');
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private todayStr(): string {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }

  isAllAsset(): boolean {
    return this.selectedAssetType === ALL_OPTION;
  }

  isAllFy(): boolean {
    return this.selectedFy === ALL_OPTION;
  }

  // ============================================================
  // TAX-LOSS HARVESTING (Q2: ZERO FAKE PRICES FOR REAL USERS)
  // ============================================================

  private computeTaxLossHarvesting(): void {
    if (!this.portfolioTransactions.length || this.livePricesRequiredForTlh) {
      this.harvestOpportunities = [];
      this.totalHarvestableLoss = 0;
      this.potentialTaxSavings = 0;
      return;
    }

    const rates = this.activeRateSchedule();
    const holdings = this.analytics.computeHoldings(this.portfolioTransactions);
    const opportunities: TaxLossHarvestingOpportunity[] = [];
    let totalLoss = 0;

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    for (const h of holdings) {
      if (h.netHeld <= 0) continue;

      const codeKey = (h.stockCode || '').toUpperCase();
      const nameKey = (h.stockName || '').toUpperCase();
      const livePrice =
        this.livePrices.get(codeKey) ?? this.livePrices.get(nameKey);

      // Real users MUST have a real live price; demo mode may use deterministic sample price
      let currentPrice: number | undefined;
      if (livePrice !== undefined && Number.isFinite(livePrice)) {
        currentPrice = livePrice;
      } else if (this.isDemo()) {
        currentPrice = this.getDemoCurrentPrice(
          h.stockCode || h.stockName,
          h.avgPrice,
        );
      }
      if (currentPrice === undefined) continue;

      const costBasis = h.netHeld * h.avgPrice;
      const currentValue = h.netHeld * currentPrice;
      const unrealizedPnl = currentValue - costBasis;

      if (unrealizedPnl < -1) {
        const holdingPeriod = new Date(h.firstDate) < oneYearAgo ? 'LT' : 'ST';
        const isEquityLike = EQUITY_LIKE.has(h.assetType);
        const taxRate =
          holdingPeriod === 'ST'
            ? isEquityLike
              ? rates.stcgEquity
              : rates.stcgDebt
            : isEquityLike
              ? rates.ltcgEquity
              : rates.ltcgDebt;

        const potentialSavings = Math.abs(unrealizedPnl) * taxRate;
        totalLoss += Math.abs(unrealizedPnl);

        opportunities.push({
          stockCode: h.stockCode || 'unknown',
          stockName: h.stockName,
          assetType: h.assetType,
          netHeld: h.netHeld,
          avgPrice: h.avgPrice,
          currentPrice,
          unrealizedLoss: unrealizedPnl,
          holdingPeriod,
          potentialSavings,
        });
      }
    }

    this.harvestOpportunities = opportunities.sort(
      (a, b) => a.unrealizedLoss - b.unrealizedLoss,
    );
    this.totalHarvestableLoss = totalLoss;

    let stcl = 0;
    let ltcl = 0;
    for (const op of opportunities) {
      if (op.holdingPeriod === 'ST') stcl += Math.abs(op.unrealizedLoss);
      else ltcl += Math.abs(op.unrealizedLoss);
    }

    const currentStcg = Math.max(0, this.capitalGains.stcg);
    const currentLtcg = Math.max(0, this.capitalGains.ltcg);

    const ltcgOffsetByLtcl = Math.min(currentLtcg, ltcl);
    const remainingLtcg = currentLtcg - ltcgOffsetByLtcl;
    const stcgOffsetByStcl = Math.min(currentStcg, stcl);
    const remainingStcl = stcl - stcgOffsetByStcl;
    const ltcgOffsetByStcl = Math.min(remainingLtcg, remainingStcl);

    const isEquity =
      this.selectedAssetType === ALL_OPTION ||
      EQUITY_LIKE.has(this.selectedAssetType);
    const stcgRate = isEquity ? rates.stcgEquity : rates.stcgDebt;
    const ltcgRate = isEquity ? rates.ltcgEquity : rates.ltcgDebt;

    this.potentialTaxSavings =
      stcgOffsetByStcl * stcgRate +
      (ltcgOffsetByLtcl + ltcgOffsetByStcl) * ltcgRate;
  }

  private getDemoCurrentPrice(stockCode: string, avgPrice: number): number {
    const code = stockCode || 'unknown';
    const hash = code
      .split('')
      .reduce((acc, char) => acc + char.charCodeAt(0), 0);
    if (hash % 3 === 0) {
      return avgPrice * 0.82;
    }
    if (hash % 5 === 0) {
      return avgPrice * 0.75;
    }
    return avgPrice * 1.15;
  }
}

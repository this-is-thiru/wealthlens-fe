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
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PrimeNgModule } from '@core/prime-ng.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { AssetHoldingResponse } from '@models/asset-request.model';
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
import { XirrCalculatorPanelComponent } from '../../components/xirr-calculator-panel/xirr-calculator-panel.component';
import {
  AssetAllocationResponse,
  PerformanceMetricsResponse,
  PortfolioSummaryResponse,
  StockPerformance,
} from '../../models/portfolio-analytics-api.models';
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
    PrimeNgModule,
    FooterComponent,
    TooltipDirective,
    BadgeComponent,
    ButtonComponent,
    SampleDataNoticeComponent,
    TabsComponent,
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

  // ----- raw data -----
  readonly apiHoldings = signal<AssetHoldingResponse[]>([]);
  readonly knownAccountHolders = signal<string[]>([]);
  readonly heldTradesCount = signal(0);

  // ----- authoritative server analytics -----
  readonly portfolioSummary = signal<PortfolioSummaryResponse | null>(null);
  readonly serverAssetAllocation = signal<AssetAllocationResponse[]>([]);
  readonly performanceMetrics = signal<PerformanceMetricsResponse | null>(null);
  readonly analyticsError = signal<string | null>(null);

  readonly exportingEntity = signal<'assets' | 'transactions' | null>(null);
  readonly exportError = signal<string | null>(null);
  readonly lastFailedExport = signal<'assets' | 'transactions' | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  isDemo = false;
  userEmail = '';
  activeTab = 'overview';
  readonly tabs = [
    { label: 'Overview', value: 'overview' },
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
    this.refresh();
  }

  refresh(): void {
    if (this.loading()) return;
    this.userEmail = this.authService.getUserEmail() ?? '';
    this.isDemo = this.authService.isDemo();
    this.loading.set(true);
    this.loadError.set(null);
    this.analyticsError.set(null);

    let coreError: string | null = null;
    let analyticsErr: string | null = null;

    forkJoin({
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
      summary: this.analyticsApi.getPortfolioSummary().pipe(
        catchError((err) => {
          analyticsErr =
            analyticsErr ??
            extractErrorMessage(
              err,
              'Some server analytics metrics could not be loaded.',
            );
          return of(null);
        }),
      ),
      allocation: this.analyticsApi.getAssetAllocation().pipe(
        catchError((err) => {
          analyticsErr =
            analyticsErr ??
            extractErrorMessage(
              err,
              'Some server analytics metrics could not be loaded.',
            );
          return of(null);
        }),
      ),
      performance: this.analyticsApi.getPerformanceMetrics().pipe(
        catchError((err) => {
          analyticsErr =
            analyticsErr ??
            extractErrorMessage(
              err,
              'Some server analytics metrics could not be loaded.',
            );
          return of(null);
        }),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        this.loadError.set(coreError);
        this.analyticsError.set(analyticsErr);

        const rawHoldings = res.holdingsMeta?.holdings ?? [];
        this.heldTradesCount.set(res.holdingsMeta?.heldTradesCount ?? 0);
        this.apiHoldings.set(rawHoldings);
        this.knownAccountHolders.set(
          Array.from(
            new Set(
              rawHoldings
                .map((h) => (h.accountHolder ?? '').trim())
                .filter((v) => v.length > 0),
            ),
          ).sort((a, b) => a.localeCompare(b)),
        );

        this.portfolioSummary.set(res.summary);
        this.serverAssetAllocation.set(res.allocation ?? []);
        this.performanceMetrics.set(res.performance);

        this.loading.set(false);
      });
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

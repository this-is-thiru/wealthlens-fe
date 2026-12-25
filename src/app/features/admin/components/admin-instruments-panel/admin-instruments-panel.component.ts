import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import {
  AdminHoldingAsset,
  InstrumentFundSharesResponse,
  RegistrationReport,
  StockCodeFold,
  isValidBasisPoints,
  isValidFinancialYear,
} from '../../models/admin-instruments.model';
import { AdminInstrumentRegistryComponent } from '../admin-instrument-registry/admin-instrument-registry.component';
import { AdminValuationsPanelComponent } from '../admin-valuations-panel/admin-valuations-panel.component';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';

export type InstrumentsSubTab =
  | 'holdings'
  | 'instruments'
  | 'funds'
  | 'valuations'
  | 'fold';

@Component({
  selector: 'app-admin-instruments-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    TabsComponent,
    EmptyStateComponent,
    AdminInstrumentRegistryComponent,
    AdminValuationsPanelComponent,
  ],
  templateUrl: './admin-instruments-panel.component.html',
})
export class AdminInstrumentsPanelComponent {
  private readonly instrumentsService = inject(AdminInstrumentsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly subTabs: TabItem[] = [
    { label: 'User Holdings', value: 'holdings', icon: 'Briefcase' },
    { label: 'Instruments', value: 'instruments', icon: 'Database' },
    { label: 'Fund Shares', value: 'funds', icon: 'Layers' },
    { label: 'Valuations', value: 'valuations', icon: 'FileText' },
    { label: 'Stock Code Fold', value: 'fold', icon: 'GitBranch' },
  ];

  @ViewChild(AdminInstrumentRegistryComponent)
  private registry?: AdminInstrumentRegistryComponent;
  readonly registryVisited = signal(false);
  activeSubTab = signal<InstrumentsSubTab>('holdings');

  // --- 1. User Holdings ---
  holdingsEmail = '';
  holdingsKind = signal<'stocks' | 'mutual-funds' | null>(null);
  holdingsRows = signal<AdminHoldingAsset[]>([]);
  holdingsLoading = signal(false);
  holdingsError = signal<string | null>(null);

  // --- 5. Stock Code Fold ---
  readonly foldForm = signal<{
    stockCode: string;
    toStockCode: string;
    toStockName: string;
  }>({
    stockCode: '',
    toStockCode: '',
    toStockName: '',
  });
  foldSubmitting = signal(false);
  foldError = signal<string | null>(null);
  foldResult = signal<{
    fromCode: string;
    toCode: string;
    counts: StockCodeFold;
  } | null>(null);

  // --- 4. Fund Shares ---
  readonly fundForm = signal<{
    stockCode: string;
    taxYear: string;
    listedEquityBasisPoints: number | null;
    debtAndMoneyMarketBasisPoints: number | null;
    exchangeTradedFundUnitsBasisPoints: number | null;
    exchangeTradedFundEquityBasisPoints: number | null;
    debtFundUnitsBasisPoints: number | null;
  }>({
    stockCode: '',
    taxYear: '2025-2026',
    listedEquityBasisPoints: 0 as number | null,
    debtAndMoneyMarketBasisPoints: 0 as number | null,
    exchangeTradedFundUnitsBasisPoints: 0 as number | null,
    exchangeTradedFundEquityBasisPoints: 0 as number | null,
    debtFundUnitsBasisPoints: 0 as number | null,
  });
  fundRows = signal<InstrumentFundSharesResponse[]>([]);
  fundPage = signal(0);
  fundTotalPages = signal(0);
  fundLoading = signal(false);
  fundError = signal<string | null>(null);
  fundSubmitting = signal(false);
  fundSubmitError = signal<string | null>(null);
  fundReport = signal<RegistrationReport | null>(null);
  private fundsLoadedOnce = false;

  onSubTabChange(tab: string): void {
    if (
      tab === 'holdings' ||
      tab === 'instruments' ||
      tab === 'funds' ||
      tab === 'valuations' ||
      tab === 'fold'
    ) {
      if (tab === 'instruments') this.registryVisited.set(true);
      this.activeSubTab.set(tab);
      if (tab === 'funds' && !this.fundsLoadedOnce) {
        this.loadFundShares(0);
      }
    }
  }

  // ==================== 1. User Holdings ====================

  loadHoldings(kind: 'stocks' | 'mutual-funds'): void {
    const email = this.holdingsEmail.trim();
    if (!email || !email.includes('@')) {
      this.holdingsError.set('Enter a valid target user email address.');
      return;
    }

    this.holdingsKind.set(kind);
    this.holdingsLoading.set(true);
    this.holdingsError.set(null);

    const request$ =
      kind === 'stocks'
        ? this.instrumentsService.getUserStocks(email)
        : this.instrumentsService.getUserMutualFunds(email);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (rows) => {
        this.holdingsRows.set(Array.isArray(rows) ? rows : []);
        this.holdingsLoading.set(false);
      },
      error: (err: unknown) => {
        this.holdingsRows.set([]);
        this.holdingsError.set(
          extractErrorMessage(err, `Failed to load ${kind} for ${email}.`),
        );
        this.holdingsLoading.set(false);
      },
    });
  }

  // ==================== 5. Stock Code Fold ====================

  async foldStockCode(): Promise<void> {
    const stockCode = this.foldForm().stockCode.trim();
    const toStockCode = this.foldForm().toStockCode.trim();
    const toStockName = this.foldForm().toStockName.trim();

    if (!stockCode || !toStockCode || !toStockName) {
      this.foldError.set(
        'Source stock code, target stock code, and target stock name are all required.',
      );
      return;
    }
    if (stockCode === toStockCode) {
      this.foldError.set('A stock code cannot be folded into itself.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Fold "${stockCode}" into "${toStockCode}"?`,
      message: `Permanently fold stock code "${stockCode}" into "${toStockCode}" (${toStockName}) everywhere it is used, including lots, trades, movements, charges and corporate actions. This cannot be undone.`,
      tone: 'danger',
      confirmLabel: 'Fold Stock Code',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) {
      return;
    }

    this.foldSubmitting.set(true);
    this.foldError.set(null);

    this.instrumentsService
      .foldStockCode(stockCode, { toStockCode, toStockName })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (counts) => {
          if (this.activeSubTab() === 'instruments') this.registry?.load();
          else this.registryVisited.set(false);
          this.foldResult.set({
            fromCode: stockCode,
            toCode: toStockCode,
            counts,
          });
          this.foldForm.set({
            stockCode: '',
            toStockCode: '',
            toStockName: '',
          });
          this.foldSubmitting.set(false);
        },
        error: (err: unknown) => {
          this.foldError.set(
            extractErrorMessage(err, 'Failed to fold stock code.'),
          );
          this.foldSubmitting.set(false);
        },
      });
  }

  // ==================== 4. Fund Shares ====================

  loadFundShares(page = this.fundPage()): void {
    this.fundsLoadedOnce = true;
    this.fundLoading.set(true);
    this.fundError.set(null);

    this.instrumentsService
      .getFundShares(page, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.fundRows.set(res.content ?? []);
          this.fundPage.set(res.page?.number ?? page);
          this.fundTotalPages.set(res.page?.totalPages ?? 0);
          this.fundLoading.set(false);
        },
        error: (err: unknown) => {
          this.fundError.set(
            extractErrorMessage(err, 'Failed to load fund shares.'),
          );
          this.fundLoading.set(false);
        },
      });
  }

  async registerFundShares(): Promise<void> {
    const stockCode = this.fundForm().stockCode.trim();
    const taxYear = this.fundForm().taxYear.trim();
    const bpFields = [
      Number(this.fundForm().listedEquityBasisPoints ?? -1),
      Number(this.fundForm().debtAndMoneyMarketBasisPoints ?? -1),
      Number(this.fundForm().exchangeTradedFundUnitsBasisPoints ?? -1),
      Number(this.fundForm().exchangeTradedFundEquityBasisPoints ?? -1),
      Number(this.fundForm().debtFundUnitsBasisPoints ?? -1),
    ];

    if (!stockCode) {
      this.fundSubmitError.set('Fund stock code is required.');
      return;
    }
    if (!isValidFinancialYear(taxYear)) {
      this.fundSubmitError.set(
        'Tax year must be a consecutive financial year formatted as YYYY-YYYY (e.g. 2025-2026).',
      );
      return;
    }
    if (!bpFields.every((bp) => isValidBasisPoints(bp))) {
      this.fundSubmitError.set(
        'All five basis-point fields must be whole integers between 0 and 10000.',
      );
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Register Fund Holdings Shares',
      message: `Register factsheet basis-point shares for ${stockCode} (${taxYear})? Existing conflicting rows will refuse the batch.`,
      tone: 'accent',
      confirmLabel: 'Register Fund Shares',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.fundSubmitting.set(true);
    this.fundSubmitError.set(null);

    this.instrumentsService
      .registerFundShares({
        funds: [
          {
            stockCode,
            taxYear,
            listedEquityBasisPoints: bpFields[0],
            debtAndMoneyMarketBasisPoints: bpFields[1],
            exchangeTradedFundUnitsBasisPoints: bpFields[2],
            exchangeTradedFundEquityBasisPoints: bpFields[3],
            debtFundUnitsBasisPoints: bpFields[4],
          },
        ],
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.fundReport.set(report);
          this.fundForm.update((form) => ({ ...form, stockCode: '' }));
          this.fundSubmitting.set(false);
          this.loadFundShares(0);
        },
        error: (err: unknown) => {
          this.fundSubmitError.set(
            extractErrorMessage(err, 'Failed to register fund shares.'),
          );
          this.fundSubmitting.set(false);
        },
      });
  }
}

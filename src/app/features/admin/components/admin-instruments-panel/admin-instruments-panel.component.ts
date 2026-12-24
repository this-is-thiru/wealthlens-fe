import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { ALLOWED_BROKERS, BrokerName } from '@models/asset-request.model';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import {
  AdminHoldingAsset,
  INSTRUMENT_ALIAS_KINDS,
  InstrumentAliasKind,
  InstrumentAliasRequest,
  InstrumentAliasResponse,
  InstrumentBondFactsResponse,
  InstrumentFundSharesResponse,
  RegistrationReport,
  StockCodeFold,
  isValidBasisPoints,
  isValidDateRange,
  isValidFinancialYear,
} from '../../models/admin-instruments.model';
import { AdminRegistersPanelComponent } from '../admin-registers-panel/admin-registers-panel.component';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';

export type InstrumentsSubTab =
  | 'holdings'
  | 'aliases'
  | 'bonds'
  | 'funds'
  | 'registers'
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
    DatePickerComponent,
    TabsComponent,
    EmptyStateComponent,
    SelectComponent,
    AdminRegistersPanelComponent,
  ],
  templateUrl: './admin-instruments-panel.component.html',
})
export class AdminInstrumentsPanelComponent {
  private readonly instrumentsService = inject(AdminInstrumentsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly subTabs: TabItem[] = [
    { label: 'User Holdings', value: 'holdings', icon: 'Briefcase' },
    { label: 'Aliases', value: 'aliases', icon: 'FileText' },
    { label: 'Bond Facts', value: 'bonds', icon: 'Database' },
    { label: 'Fund Shares', value: 'funds', icon: 'Layers' },
    { label: 'Registers', value: 'registers', icon: 'Database' },
    { label: 'Stock Code Fold', value: 'fold', icon: 'GitBranch' },
  ];

  readonly aliasKinds: readonly InstrumentAliasKind[] = INSTRUMENT_ALIAS_KINDS;
  readonly aliasKindOptions: SelectOption<InstrumentAliasKind>[] =
    INSTRUMENT_ALIAS_KINDS.map((kind) => ({ label: kind, value: kind }));
  readonly brokers: readonly BrokerName[] = ALLOWED_BROKERS;
  readonly brokerOptions: SelectOption<BrokerName>[] = ALLOWED_BROKERS.map(
    (broker) => ({ label: broker, value: broker }),
  );

  activeSubTab = signal<InstrumentsSubTab>('holdings');

  // --- 1. User Holdings ---
  holdingsEmail = '';
  holdingsKind = signal<'stocks' | 'mutual-funds' | null>(null);
  holdingsRows = signal<AdminHoldingAsset[]>([]);
  holdingsLoading = signal(false);
  holdingsError = signal<string | null>(null);

  // --- 2. Aliases ---
  readonly aliasForm = signal<{
    kind: InstrumentAliasKind;
    brokerName: BrokerName;
    value: string;
    stockCode: string;
    validFrom: string;
    validTo: string;
  }>({
    kind: 'ISIN' as InstrumentAliasKind,
    brokerName: 'ZERODHA' as BrokerName,
    value: '',
    stockCode: '',
    validFrom: '',
    validTo: '',
  });
  aliasRows = signal<InstrumentAliasResponse[]>([]);
  aliasPage = signal(0);
  aliasTotalPages = signal(0);
  aliasLoading = signal(false);
  aliasError = signal<string | null>(null);
  aliasSubmitting = signal(false);
  aliasSubmitError = signal<string | null>(null);
  aliasReport = signal<RegistrationReport | null>(null);
  private aliasesLoadedOnce = false;

  editingIsin = signal<string | null>(null);
  editValidFrom = '';
  editValidTo = '';
  validitySaving = signal(false);
  validityError = signal<string | null>(null);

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

  // --- 3. Bond Facts ---
  readonly bondForm = signal<{
    stockCode: string;
    listed: boolean;
    marketLinked: boolean;
  }>({
    stockCode: '',
    listed: true,
    marketLinked: false,
  });
  bondRows = signal<InstrumentBondFactsResponse[]>([]);
  bondPage = signal(0);
  bondTotalPages = signal(0);
  bondLoading = signal(false);
  bondError = signal<string | null>(null);
  bondSubmitting = signal(false);
  bondSubmitError = signal<string | null>(null);
  bondReport = signal<RegistrationReport | null>(null);
  private bondsLoadedOnce = false;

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
      tab === 'aliases' ||
      tab === 'bonds' ||
      tab === 'funds' ||
      tab === 'registers' ||
      tab === 'fold'
    ) {
      this.activeSubTab.set(tab);
      if (tab === 'aliases' && !this.aliasesLoadedOnce) {
        this.loadAliases(0);
      }
      if (tab === 'bonds' && !this.bondsLoadedOnce) {
        this.loadBondFacts(0);
      }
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

  // ==================== 2. Aliases ====================

  loadAliases(page = this.aliasPage()): void {
    this.aliasesLoadedOnce = true;
    this.aliasLoading.set(true);
    this.aliasError.set(null);

    this.instrumentsService
      .getAliases(page, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.aliasRows.set(res.content ?? []);
          this.aliasPage.set(res.page?.number ?? page);
          this.aliasTotalPages.set(res.page?.totalPages ?? 0);
          this.aliasLoading.set(false);
        },
        error: (err: unknown) => {
          this.aliasError.set(
            extractErrorMessage(err, 'Failed to load instrument aliases.'),
          );
          this.aliasLoading.set(false);
        },
      });
  }

  async registerAlias(): Promise<void> {
    const value = this.aliasForm().value.trim();
    const stockCode = this.aliasForm().stockCode.trim();
    const kind = this.aliasForm().kind;
    const brokerName: BrokerName | null =
      kind === 'ISIN' ? null : this.aliasForm().brokerName;

    if (!value || !stockCode) {
      this.aliasSubmitError.set('Alias value and stock code are required.');
      return;
    }
    if (kind !== 'ISIN' && !brokerName) {
      this.aliasSubmitError.set(
        `Broker name is required when alias kind is ${kind}.`,
      );
      return;
    }

    const validFrom =
      kind === 'ISIN' ? this.aliasForm().validFrom.trim() || null : null;
    const validTo =
      kind === 'ISIN' ? this.aliasForm().validTo.trim() || null : null;
    if (kind === 'ISIN' && !isValidDateRange(validFrom, validTo)) {
      this.aliasSubmitError.set('Valid From date cannot be after Valid To.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Register Instrument Alias',
      message: `Register ${kind}${brokerName ? ` (${brokerName})` : ''} "${value}" -> ${stockCode}? Existing conflicting aliases will refuse the batch.`,
      tone: 'accent',
      confirmLabel: 'Register Alias',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.aliasSubmitting.set(true);
    this.aliasSubmitError.set(null);

    const aliasPayload: InstrumentAliasRequest =
      kind === 'ISIN'
        ? { kind, brokerName, value, stockCode, validFrom, validTo }
        : { kind, brokerName, value, stockCode };

    this.instrumentsService
      .registerAliases({
        aliases: [aliasPayload],
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.aliasReport.set(report);
          this.aliasForm.update((form) => ({
            ...form,
            value: '',
            stockCode: '',
            validFrom: '',
            validTo: '',
          }));
          this.aliasSubmitting.set(false);
          this.loadAliases(0);
        },
        error: (err: unknown) => {
          this.aliasSubmitError.set(
            extractErrorMessage(err, 'Failed to register instrument alias.'),
          );
          this.aliasSubmitting.set(false);
        },
      });
  }

  startEditIsinValidity(row: InstrumentAliasResponse): void {
    this.editingIsin.set(row.value);
    this.editValidFrom = row.validFrom ?? '';
    this.editValidTo = row.validTo ?? '';
    this.validityError.set(null);
  }

  cancelEditIsinValidity(): void {
    this.editingIsin.set(null);
    this.validityError.set(null);
  }

  saveIsinValidity(isin: string): void {
    const validFrom = this.editValidFrom.trim() || null;
    const validTo = this.editValidTo.trim() || null;

    if (!isValidDateRange(validFrom, validTo)) {
      this.validityError.set('Valid From date cannot be after Valid To.');
      return;
    }

    this.validitySaving.set(true);
    this.validityError.set(null);

    this.instrumentsService
      .setIsinValidity(isin, { validFrom, validTo })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.validitySaving.set(false);
          this.editingIsin.set(null);
          this.loadAliases(this.aliasPage());
        },
        error: (err: unknown) => {
          this.validityError.set(
            extractErrorMessage(err, 'Failed to update ISIN validity dates.'),
          );
          this.validitySaving.set(false);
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
      message: `Permanently fold stock code "${stockCode}" into "${toStockCode}" (${toStockName}) across all 11 tables (lots, transactions, held trades, sale outcomes, aliases, fund shares, bond facts, charge profiles, recorded charges, corporate actions, and guards). This cannot be undone.`,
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

  // ==================== 3. Bond Facts ====================

  loadBondFacts(page = this.bondPage()): void {
    this.bondsLoadedOnce = true;
    this.bondLoading.set(true);
    this.bondError.set(null);

    this.instrumentsService
      .getBondFacts(page, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.bondRows.set(res.content ?? []);
          this.bondPage.set(res.page?.number ?? page);
          this.bondTotalPages.set(res.page?.totalPages ?? 0);
          this.bondLoading.set(false);
        },
        error: (err: unknown) => {
          this.bondError.set(
            extractErrorMessage(err, 'Failed to load bond facts.'),
          );
          this.bondLoading.set(false);
        },
      });
  }

  async registerBondFacts(): Promise<void> {
    const stockCode = this.bondForm().stockCode.trim();
    if (!stockCode) {
      this.bondSubmitError.set('Stock code is required.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Register Bond Facts',
      message: `Register bond facts for ${stockCode} (listed=${this.bondForm().listed}, marketLinked=${this.bondForm().marketLinked})?`,
      tone: 'accent',
      confirmLabel: 'Register Bond',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;

    this.bondSubmitting.set(true);
    this.bondSubmitError.set(null);

    this.instrumentsService
      .registerBondFacts({
        bonds: [
          {
            stockCode,
            listed: this.bondForm().listed,
            marketLinked: this.bondForm().marketLinked,
          },
        ],
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.bondReport.set(report);
          this.bondForm.update((form) => ({ ...form, stockCode: '' }));
          this.bondSubmitting.set(false);
          this.loadBondFacts(0);
        },
        error: (err: unknown) => {
          this.bondSubmitError.set(
            extractErrorMessage(err, 'Failed to register bond facts.'),
          );
          this.bondSubmitting.set(false);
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

import {
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import {
  PROPERTY_ACQUISITION_MODES,
  PROPERTY_PAYMENT_MODES,
  PropertyAcquisitionMode,
  PropertyAgreement,
  PropertyImprovement,
  PropertyKind,
  PropertyPayment,
  PropertyPaymentMode,
  PropertySaleRequest,
  PropertySaleResponse,
  PropertyValuation,
  formatAcquisitionMode,
  formatPaymentMode,
  formatPropertyExpense,
  formatPropertyKind,
  requiresPreviousOwner,
} from '../../models/portfolio-workflows.model';
import {
  PORTFOLIO_DEMO_MUTATION_ERROR,
  PortfolioWorkflowsService,
} from '../../services/portfolio-workflows.service';

export interface ImprovementDraft {
  improvedOn: string;
  costRupees: number | null;
}

export interface PaymentDraft {
  paidOn: string;
  rupees: number | null;
  mode: PropertyPaymentMode;
}

@Component({
  selector: 'app-property-sales-panel',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './property-sales-panel.component.html',
})
export class PropertySalesPanelComponent implements OnInit {
  @Input() expanded = true;
  private readonly workflows = inject(PortfolioWorkflowsService);
  private readonly holderService = inject(AccountHolderService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isDemo = this.authService.isDemo;
  readonly modes: readonly PropertyAcquisitionMode[] =
    PROPERTY_ACQUISITION_MODES;
  readonly modeOptions: SelectOption<PropertyAcquisitionMode>[] =
    this.modes.map((m) => ({ label: formatAcquisitionMode(m), value: m }));

  readonly kinds: readonly PropertyKind[] = [
    'RESIDENTIAL_HOUSE',
    'OTHER_LAND_OR_BUILDING',
  ];
  readonly kindOptions: SelectOption<PropertyKind | ''>[] = [
    { label: 'Unspecified', value: '' },
    ...this.kinds.map((k) => ({
      label: formatPropertyKind(k),
      value: k as PropertyKind | '',
    })),
  ];

  readonly paymentModeOptions: SelectOption<PropertyPaymentMode>[] =
    PROPERTY_PAYMENT_MODES.map((m) => ({
      label: formatPaymentMode(m),
      value: m,
    }));

  readonly holders = signal<AccountHolderResponse[]>([]);

  get holderOptions(): SelectOption<string>[] {
    const list = this.holders();
    const sorted = [...list].sort((a, b) => Number(b.own) - Number(a.own));
    if (sorted.some((h) => h.own)) {
      return sorted.map((h) => ({ label: h.name, value: h.id }));
    }
    return [
      { label: 'Self (Default)', value: '' },
      ...sorted.map((h) => ({ label: h.name, value: h.id })),
    ];
  }

  readonly sales = signal<PropertySaleResponse[]>([]);
  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly page = signal<number>(0);
  readonly totalPages = signal<number>(1);

  readonly showForm = signal<boolean>(false);
  readonly showOptional = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly formError = signal<string | null>(null);
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly deletingId = signal<string | null>(null);
  readonly expandedSaleId = signal<string | null>(null);

  // Table search & mode filter
  readonly salesSearch = signal<string>('');
  readonly salesModeFilter = signal<PropertyAcquisitionMode | ''>('');

  readonly filterModeOptions: SelectOption<PropertyAcquisitionMode | ''>[] = [
    { label: 'All Modes', value: '' },
    ...this.modeOptions,
  ];

  filteredSales(): PropertySaleResponse[] {
    const q = this.salesSearch().trim().toLowerCase();
    const mode = this.salesModeFilter();
    return this.sales().filter((s) => {
      if (mode && (s.acquisitionMode ?? 'PURCHASE') !== mode) return false;
      if (q) {
        const hay =
          `${s.propertyName} ${formatAcquisitionMode(s.acquisitionMode)} ${formatPropertyKind(s.propertyKind)} ${s.acquiredOn} ${s.transferredOn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  get optionalFilledCount(): number {
    let count = 0;
    if (this.improvements.length > 0) count++;
    if (this.taxedOnReceiptRupees && this.taxedOnReceiptRupees > 0) count++;
    if (this.includeValuation) count++;
    if (this.includeAgreement) count++;
    return count;
  }

  get draftSummary(): {
    effectiveCost: number;
    expenses: number;
    improvements: number;
    proceeds: number;
    indicativeGain: number;
    holdingMonths: number | null;
    isLongTerm: boolean;
  } {
    const baseCost = this.needsPreviousOwner
      ? Number(this.prevCostRupees || this.prevFmvRupees || 0)
      : Number(this.costRupees || 0);
    const acqExp = this.needsPreviousOwner
      ? (this.prevAcqStampDuty || 0) +
        (this.prevAcqRegistration || 0) +
        (this.prevAcqBrokerage || 0) +
        (this.prevAcqLegalFee || 0)
      : (this.acqStampDuty || 0) +
        (this.acqRegistration || 0) +
        (this.acqBrokerage || 0) +
        (this.acqLegalFee || 0);
    const trfExp =
      (this.trfStampDuty || 0) +
      (this.trfRegistration || 0) +
      (this.trfBrokerage || 0) +
      (this.trfLegalFee || 0);
    const impr = [
      ...this.improvements,
      ...(this.needsPreviousOwner ? this.prevImprovements : []),
    ].reduce((sum, i) => sum + Number(i.costRupees || 0), 0);
    const proceeds = Math.max(
      Number(this.considerationRupees || 0),
      Number(this.stampDutyValueRupees || 0),
    );
    const taxed = Number(this.taxedOnReceiptRupees || 0);
    const effectiveCost = baseCost + taxed;
    const indicativeGain = proceeds - trfExp - (effectiveCost + acqExp + impr);

    let holdingMonths: number | null = null;
    const startStr = this.needsPreviousOwner
      ? this.prevAcquiredOn || this.acquiredOn
      : this.acquiredOn;
    if (startStr && this.transferredOn && this.transferredOn > startStr) {
      const start = new Date(startStr + 'T00:00:00Z').getTime();
      const end = new Date(this.transferredOn + 'T00:00:00Z').getTime();
      holdingMonths = Math.floor((end - start) / (1000 * 60 * 60 * 24 * 30.44));
    }

    return {
      effectiveCost,
      expenses: acqExp + trfExp,
      improvements: impr,
      proceeds,
      indicativeGain,
      holdingMonths,
      isLongTerm: holdingMonths !== null && holdingMonths > 24,
    };
  }

  toggleOptional(): void {
    this.showOptional.update((v) => !v);
  }

  duplicateSale(s: PropertySaleResponse): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    this.propertyName = `${s.propertyName} (Copy)`;
    this.acquisitionMode = s.acquisitionMode ?? 'PURCHASE';
    this.propertyKind = s.propertyKind ?? '';
    this.acquiredOn = s.acquiredOn;
    this.costRupees = s.costRupees ?? 0;
    this.acqStampDuty = s.acquisitionExpenses?.['STAMP_DUTY'] ?? 0;
    this.acqRegistration = s.acquisitionExpenses?.['REGISTRATION'] ?? 0;
    this.acqBrokerage = s.acquisitionExpenses?.['BROKERAGE'] ?? 0;
    this.acqLegalFee = s.acquisitionExpenses?.['LEGAL_FEE'] ?? 0;
    this.transferredOn = s.transferredOn;
    this.considerationRupees = s.considerationRupees ?? 0;
    this.stampDutyValueRupees = s.stampDutyValueRupees ?? 0;
    this.trfStampDuty = s.transferExpenses?.['STAMP_DUTY'] ?? 0;
    this.trfRegistration = s.transferExpenses?.['REGISTRATION'] ?? 0;
    this.trfBrokerage = s.transferExpenses?.['BROKERAGE'] ?? 0;
    this.trfLegalFee = s.transferExpenses?.['LEGAL_FEE'] ?? 0;
    this.improvements = (s.improvements ?? []).map((i) => ({
      improvedOn: i.improvedOn,
      costRupees: i.costRupees,
    }));
    this.taxedOnReceiptRupees = s.taxedOnReceiptRupees ?? null;
    this.includeValuation = Boolean(s.valuation);
    this.valuationDate = s.valuation?.valuedOn ?? '2001-04-01';
    this.valuationFmvRupees = s.valuation?.fairMarketValueRupees ?? null;
    this.valuationSdvRupees = s.valuation?.stampDutyValueRupees ?? null;
    this.includeAgreement = Boolean(s.agreement);
    this.agreementDate = s.agreement?.agreedOn ?? '';
    this.agreementSdvRupees = s.agreement?.stampDutyValueRupees ?? null;
    this.agreementPayments = (s.agreement?.payments ?? []).map((p) => ({
      paidOn: p.paidOn,
      rupees: p.rupees,
      mode: p.mode,
    }));
    if (s.previousOwner) {
      this.prevAcquiredOn = s.previousOwner.acquiredOn;
      this.prevCostRupees = s.previousOwner.costRupees ?? null;
      this.prevFmvRupees = s.previousOwner.fairMarketValueRupees ?? null;
      this.prevAcqStampDuty =
        s.previousOwner.acquisitionExpenses?.['STAMP_DUTY'] ?? 0;
      this.prevAcqRegistration =
        s.previousOwner.acquisitionExpenses?.['REGISTRATION'] ?? 0;
      this.prevAcqBrokerage =
        s.previousOwner.acquisitionExpenses?.['BROKERAGE'] ?? 0;
      this.prevAcqLegalFee =
        s.previousOwner.acquisitionExpenses?.['LEGAL_FEE'] ?? 0;
      this.prevImprovements = (s.previousOwner.improvements ?? []).map((i) => ({
        improvedOn: i.improvedOn,
        costRupees: i.costRupees,
      }));
    } else {
      this.prevAcquiredOn = '';
      this.prevCostRupees = null;
      this.prevFmvRupees = null;
      this.prevAcqStampDuty = 0;
      this.prevAcqRegistration = 0;
      this.prevAcqBrokerage = 0;
      this.prevAcqLegalFee = 0;
      this.prevImprovements = [];
    }
    this.showOptional.set(this.optionalFilledCount > 0);
    this.showForm.set(true);
    this.formError.set(null);
    this.fieldErrors.set({});
  }

  clearSalesFilters(): void {
    this.salesSearch.set('');
    this.salesModeFilter.set('');
  }

  // Section 1: Property
  propertyName = '';
  acquisitionMode: PropertyAcquisitionMode = 'PURCHASE';
  propertyKind: PropertyKind | '' = 'OTHER_LAND_OR_BUILDING';
  readonly accountHolderId = signal('');

  // Section 2: Purchase / Acquisition
  acquiredOn = '';
  costRupees = 0;
  acqStampDuty = 0;
  acqRegistration = 0;
  acqBrokerage = 0;
  acqLegalFee = 0;

  // Conditional Previous Owner (GIFT / WILL / INHERITANCE / PARTITION / LIQUIDATION / DISSOLUTION)
  prevAcquiredOn = '';
  prevCostRupees: number | null = null;
  prevFmvRupees: number | null = null;
  prevAcqStampDuty = 0;
  prevAcqRegistration = 0;
  prevAcqBrokerage = 0;
  prevAcqLegalFee = 0;
  prevImprovements: ImprovementDraft[] = [];

  // Section 3: Sale
  transferredOn = '';
  considerationRupees = 0;
  stampDutyValueRupees = 0;
  trfStampDuty = 0;
  trfRegistration = 0;
  trfBrokerage = 0;
  trfLegalFee = 0;

  // Section 4: Optional Details
  improvements: ImprovementDraft[] = [];
  taxedOnReceiptRupees: number | null = null;

  includeValuation = false;
  valuationDate = '2001-04-01';
  valuationFmvRupees: number | null = null;
  valuationSdvRupees: number | null = null;

  includeAgreement = false;
  agreementDate = '';
  agreementSdvRupees: number | null = null;
  agreementPayments: PaymentDraft[] = [];

  // Label helpers exposed to template
  readonly formatMode = formatAcquisitionMode;
  readonly formatKind = formatPropertyKind;
  readonly formatExpense = formatPropertyExpense;
  readonly formatPayMode = formatPaymentMode;

  get needsPreviousOwner(): boolean {
    return requiresPreviousOwner(this.acquisitionMode);
  }

  fieldError(key: string): string | null {
    return this.fieldErrors()[key] ?? null;
  }

  ngOnInit(): void {
    this.loadSales(0);
    this.holderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.holders.set(list);
          const own = list.find((h) => h.own);
          if (own && !this.accountHolderId()) {
            this.accountHolderId.set(own.id);
          }
        },
        error: () => this.holders.set([]),
      });
  }

  loadSales(targetPage: number): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.workflows
      .listPropertySales(targetPage, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.sales.set(res.content ?? []);
          this.page.set(res.page?.number ?? res.number ?? targetPage);
          this.totalPages.set(
            Math.max(1, res.page?.totalPages ?? res.totalPages ?? 1),
          );
        },
        error: (err) => {
          this.loading.set(false);
          this.sales.set([]);
          this.loadError.set(
            extractErrorMessage(err, 'Could not load recorded property sales.'),
          );
        },
      });
  }

  toggleForm(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    this.showForm.update((v) => !v);
    this.formError.set(null);
    this.fieldErrors.set({});
  }

  toggleSaleDetails(id: string): void {
    this.expandedSaleId.update((current) => (current === id ? null : id));
  }

  addImprovement(): void {
    this.improvements = [
      ...this.improvements,
      { improvedOn: '', costRupees: null },
    ];
  }

  removeImprovement(index: number): void {
    this.improvements = this.improvements.filter((_, i) => i !== index);
  }

  addPrevImprovement(): void {
    this.prevImprovements = [
      ...this.prevImprovements,
      { improvedOn: '', costRupees: null },
    ];
  }

  removePrevImprovement(index: number): void {
    this.prevImprovements = this.prevImprovements.filter((_, i) => i !== index);
  }

  addAgreementPayment(): void {
    this.agreementPayments = [
      ...this.agreementPayments,
      { paidOn: '', rupees: null, mode: 'NET_BANKING' },
    ];
  }

  removeAgreementPayment(index: number): void {
    this.agreementPayments = this.agreementPayments.filter(
      (_, i) => i !== index,
    );
  }

  recordSale(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }

    const errors: Record<string, string> = {};
    const name = this.propertyName.trim();
    if (!name) {
      errors['propertyName'] = 'Property name is required.';
    }
    if (!this.acquiredOn) {
      errors['acquiredOn'] = 'Acquired date is required.';
    }
    if (!this.transferredOn) {
      errors['transferredOn'] = 'Sale / transferred date is required.';
    }
    if (
      this.acquiredOn &&
      this.transferredOn &&
      this.transferredOn <= this.acquiredOn
    ) {
      errors['transferredOn'] = 'Sale date must be after the acquired date.';
    }

    if (!this.needsPreviousOwner) {
      if (
        !Number.isFinite(Number(this.costRupees)) ||
        Number(this.costRupees) <= 0
      ) {
        errors['costRupees'] = 'Purchase cost must be greater than zero.';
      }
      this.validateExpenses(
        {
          acqStampDuty: this.acqStampDuty,
          acqRegistration: this.acqRegistration,
          acqBrokerage: this.acqBrokerage,
          acqLegalFee: this.acqLegalFee,
        },
        errors,
      );
    }

    if (
      !Number.isFinite(Number(this.considerationRupees)) ||
      Number(this.considerationRupees) <= 0
    ) {
      errors['considerationRupees'] = 'Sale consideration must be positive.';
    }
    if (
      !Number.isFinite(Number(this.stampDutyValueRupees)) ||
      Number(this.stampDutyValueRupees) <= 0
    ) {
      errors['stampDutyValueRupees'] = 'Stamp duty value must be positive.';
    }

    this.validateExpenses(
      {
        trfStampDuty: this.trfStampDuty,
        trfRegistration: this.trfRegistration,
        trfBrokerage: this.trfBrokerage,
        trfLegalFee: this.trfLegalFee,
      },
      errors,
    );

    if (
      this.taxedOnReceiptRupees !== null &&
      String(this.taxedOnReceiptRupees) !== '' &&
      Number(this.taxedOnReceiptRupees) <= 0
    ) {
      errors['taxedOnReceiptRupees'] =
        'Taxed on receipt amount must be positive, or leave blank.';
    }

    // Validate own improvements
    const parsedImprovements = this.validateImprovements(
      this.improvements,
      this.acquiredOn,
      this.transferredOn,
      'improvement',
      errors,
    );

    // Validate previousOwner for received modes
    let previousOwner: PropertySaleRequest['previousOwner'] = null;
    if (this.needsPreviousOwner) {
      if (!this.prevAcquiredOn) {
        errors['prevAcquiredOn'] =
          `Previous owner acquired date is required for ${formatAcquisitionMode(this.acquisitionMode)}.`;
      } else if (this.acquiredOn && this.prevAcquiredOn > this.acquiredOn) {
        errors['prevAcquiredOn'] =
          'Previous owner acquired date must be on or before your acquired date.';
      }

      const rawCost = this.prevCostRupees;
      const rawFmv = this.prevFmvRupees;
      const hasCostInput = rawCost !== null && String(rawCost) !== '';
      const hasFmvInput = rawFmv !== null && String(rawFmv) !== '';
      const costVal = hasCostInput ? Number(rawCost) : null;
      const fmvVal = hasFmvInput ? Number(rawFmv) : null;

      if (hasCostInput && (costVal === null || costVal <= 0)) {
        errors['prevCostRupees'] = 'Previous owner cost must be positive.';
      }
      if (hasFmvInput && (fmvVal === null || fmvVal <= 0)) {
        errors['prevFmvRupees'] = 'Previous owner FMV must be positive.';
      }
      if (hasCostInput && hasFmvInput) {
        errors['prevCostRupees'] =
          'Enter either previous owner cost or fair market value, not both.';
        errors['prevFmvRupees'] =
          'Enter either previous owner cost or fair market value, not both.';
      } else if (!hasCostInput && !hasFmvInput) {
        errors['prevCostRupees'] =
          'Enter either previous owner cost or fair market value.';
      }

      this.validateExpenses(
        {
          prevAcqStampDuty: this.prevAcqStampDuty,
          prevAcqRegistration: this.prevAcqRegistration,
          prevAcqBrokerage: this.prevAcqBrokerage,
          prevAcqLegalFee: this.prevAcqLegalFee,
        },
        errors,
      );

      const parsedPrevImprovements = this.validateImprovements(
        this.prevImprovements,
        this.prevAcquiredOn,
        this.acquiredOn,
        'prevImprovement',
        errors,
      );

      if (
        !errors['prevAcquiredOn'] &&
        !errors['prevCostRupees'] &&
        !errors['prevFmvRupees']
      ) {
        previousOwner = {
          acquiredOn: this.prevAcquiredOn,
          costRupees: hasCostInput ? costVal : null,
          fairMarketValueRupees: hasFmvInput ? fmvVal : null,
          acquisitionExpenses: this.buildExpenseMap(
            this.prevAcqStampDuty,
            this.prevAcqRegistration,
            this.prevAcqBrokerage,
            this.prevAcqLegalFee,
          ),
          improvements: parsedPrevImprovements,
        };
      }
    }

    // Validate optional Pre-2001 Valuation
    let valuation: PropertyValuation | null = null;
    if (this.includeValuation) {
      if (!this.valuationDate) {
        errors['valuationDate'] = 'Valuation date is required.';
      }
      if (
        this.valuationFmvRupees === null ||
        Number(this.valuationFmvRupees) <= 0
      ) {
        errors['valuationFmvRupees'] = 'Fair market value must be positive.';
      }
      if (
        this.valuationSdvRupees !== null &&
        String(this.valuationSdvRupees) !== '' &&
        Number(this.valuationSdvRupees) <= 0
      ) {
        errors['valuationSdvRupees'] =
          'Valuation stamp duty value must be positive, or leave blank.';
      }
      if (
        !errors['valuationDate'] &&
        !errors['valuationFmvRupees'] &&
        !errors['valuationSdvRupees']
      ) {
        valuation = {
          valuedOn: this.valuationDate,
          fairMarketValueRupees: Number(this.valuationFmvRupees),
          stampDutyValueRupees:
            this.valuationSdvRupees !== null &&
            String(this.valuationSdvRupees) !== ''
              ? Number(this.valuationSdvRupees)
              : null,
        };
      }
    }

    // Validate optional Sale Agreement
    let agreement: PropertyAgreement | null = null;
    if (this.includeAgreement) {
      if (!this.agreementDate) {
        errors['agreementDate'] = 'Agreement date is required.';
      } else if (
        this.transferredOn &&
        this.agreementDate > this.transferredOn
      ) {
        errors['agreementDate'] =
          'Agreement date must be on or before the sale date.';
      }
      if (
        this.agreementSdvRupees === null ||
        Number(this.agreementSdvRupees) <= 0
      ) {
        errors['agreementSdvRupees'] =
          'Agreement stamp duty value must be positive.';
      }

      const parsedPayments: PropertyPayment[] = [];
      let totalPaid = 0;
      this.agreementPayments.forEach((p, idx) => {
        if (!p.paidOn) {
          errors[`agreementPayment_${idx}_date`] = 'Payment date is required.';
        } else if (this.transferredOn && p.paidOn > this.transferredOn) {
          errors[`agreementPayment_${idx}_date`] =
            'Payment date must be on or before the sale date.';
        }
        if (p.rupees === null || Number(p.rupees) <= 0) {
          errors[`agreementPayment_${idx}_amount`] =
            'Payment amount must be positive.';
        } else {
          totalPaid += Number(p.rupees);
        }
        if (p.paidOn && p.rupees !== null && Number(p.rupees) > 0) {
          parsedPayments.push({
            paidOn: p.paidOn,
            rupees: Number(p.rupees),
            mode: p.mode,
          });
        }
      });

      if (
        Number(this.considerationRupees) > 0 &&
        totalPaid > Number(this.considerationRupees)
      ) {
        errors['agreementPayments'] =
          'Total agreement payments cannot exceed the sale consideration.';
      }

      if (
        !errors['agreementDate'] &&
        !errors['agreementSdvRupees'] &&
        !errors['agreementPayments'] &&
        !Object.keys(errors).some((k) => k.startsWith('agreementPayment_'))
      ) {
        agreement = {
          agreedOn: this.agreementDate,
          stampDutyValueRupees: Number(this.agreementSdvRupees),
          payments: parsedPayments,
        };
      }
    }

    this.fieldErrors.set(errors);
    const firstError = Object.values(errors)[0] ?? null;
    if (firstError) {
      this.formError.set(firstError);
      return;
    }
    this.formError.set(null);

    const request: PropertySaleRequest = {
      propertyName: name,
      acquiredOn: this.acquiredOn,
      acquisitionMode: this.acquisitionMode,
      costRupees: this.needsPreviousOwner ? 0 : Number(this.costRupees),
      acquisitionExpenses: this.needsPreviousOwner
        ? {}
        : this.buildExpenseMap(
            this.acqStampDuty,
            this.acqRegistration,
            this.acqBrokerage,
            this.acqLegalFee,
          ),
      transferredOn: this.transferredOn,
      considerationRupees: Number(this.considerationRupees),
      transferExpenses: this.buildExpenseMap(
        this.trfStampDuty,
        this.trfRegistration,
        this.trfBrokerage,
        this.trfLegalFee,
      ),
      stampDutyValueRupees: Number(this.stampDutyValueRupees),
      improvements: parsedImprovements,
      ...(agreement ? { agreement } : {}),
      ...(valuation ? { valuation } : {}),
      ...(previousOwner ? { previousOwner } : {}),
      ...(this.taxedOnReceiptRupees !== null &&
      String(this.taxedOnReceiptRupees) !== '' &&
      Number(this.taxedOnReceiptRupees) > 0
        ? { taxedOnReceiptRupees: Number(this.taxedOnReceiptRupees) }
        : {}),
      ...(this.propertyKind ? { propertyKind: this.propertyKind } : {}),
      ...(this.accountHolderId()
        ? { accountHolderId: this.accountHolderId() }
        : {}),
    };

    this.saving.set(true);
    this.workflows
      .recordPropertySale(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (msg) => {
          this.saving.set(false);
          this.showForm.set(false);
          this.resetForm();
          this.loadSales(0);
          this.notifications.addNotification(
            'Property sale recorded',
            msg?.trim() || `Recorded sale of "${name}".`,
            'success',
          );
        },
        error: (err) => {
          this.saving.set(false);
          this.formError.set(
            extractErrorMessage(err, 'Could not record property sale.'),
          );
        },
      });
  }

  async deleteSale(sale: PropertySaleResponse): Promise<void> {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (this.deletingId()) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Remove property sale "${sale.propertyName}"?`,
      message:
        'This permanently deletes the recorded property sale from your portfolio capital-gains history.',
      tone: 'danger',
      confirmLabel: 'Remove Sale',
      cancelLabel: 'Cancel',
    });

    if (!confirmed) {
      return;
    }

    this.deletingId.set(sale.id);
    this.workflows
      .removePropertySale(sale.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (msg) => {
          this.deletingId.set(null);
          if (this.expandedSaleId() === sale.id) {
            this.expandedSaleId.set(null);
          }
          this.loadSales(this.page());
          this.notifications.addNotification(
            'Property sale removed',
            msg?.trim() || `Removed "${sale.propertyName}".`,
            'success',
          );
        },
        error: (err) => {
          this.deletingId.set(null);
          this.notifications.addNotification(
            'Remove failed',
            extractErrorMessage(err, 'Could not remove property sale.'),
            'error',
          );
        },
      });
  }

  holdingPeriodLabel(sale: PropertySaleResponse): string {
    const startDate = sale.previousOwner?.acquiredOn ?? sale.acquiredOn;
    const days = this.daysBetween(startDate, sale.transferredOn);
    if (days === null) return '—';
    if (days >= 365) {
      const years = Math.floor(days / 365);
      const months = Math.floor((days % 365) / 30);
      return months > 0 ? `${years}y ${months}m` : `${years}y`;
    }
    if (days >= 30) {
      const months = Math.floor(days / 30);
      return `${months}m (${days}d)`;
    }
    return `${days}d`;
  }

  effectiveCost(sale: PropertySaleResponse): { amount: number; note: string } {
    if (sale.previousOwner) {
      if (sale.previousOwner.costRupees != null) {
        return {
          amount: sale.previousOwner.costRupees,
          note: 'Prev. owner cost',
        };
      }
      if (sale.previousOwner.fairMarketValueRupees != null) {
        return {
          amount: sale.previousOwner.fairMarketValueRupees,
          note: 'Prev. owner FMV',
        };
      }
    }
    return { amount: sale.costRupees ?? 0, note: '' };
  }

  totalExpenses(sale: PropertySaleResponse): number {
    return (
      this.sumExpenseMap(sale.acquisitionExpenses) +
      this.sumExpenseMap(sale.transferExpenses) +
      this.sumExpenseMap(sale.previousOwner?.acquisitionExpenses)
    );
  }

  totalImprovements(sale: PropertySaleResponse): {
    count: number;
    amount: number;
  } {
    const own = sale.improvements ?? [];
    const prev = sale.previousOwner?.improvements ?? [];
    const all = [...own, ...prev];
    return {
      count: all.length,
      amount: all.reduce((sum, item) => sum + (item.costRupees || 0), 0),
    };
  }

  expenseEntries(
    map: Record<string, number> | null | undefined,
  ): { label: string; amount: number }[] {
    if (!map) return [];
    return Object.entries(map)
      .filter(([, value]) => Number(value) > 0)
      .map(([code, amount]) => ({
        label: formatPropertyExpense(code),
        amount: Number(amount),
      }));
  }

  private sumExpenseMap(
    map: Record<string, number> | null | undefined,
  ): number {
    if (!map) return 0;
    return Object.values(map).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }

  private daysBetween(fromIso: string, toIso: string): number | null {
    if (!fromIso || !toIso) return null;
    const from = Date.parse(`${fromIso}T00:00:00Z`);
    const to = Date.parse(`${toIso}T00:00:00Z`);
    if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;
    return Math.round((to - from) / 86_400_000);
  }

  private validateExpenses(
    fields: Record<string, number>,
    errors: Record<string, string>,
  ): void {
    for (const [key, val] of Object.entries(fields)) {
      if (Number(val) < 0) {
        errors[key] = 'Expense cannot be negative.';
      }
    }
  }

  private validateImprovements(
    drafts: ImprovementDraft[],
    fromDate: string,
    toDate: string,
    prefix: string,
    errors: Record<string, string>,
  ): PropertyImprovement[] {
    const result: PropertyImprovement[] = [];
    drafts.forEach((item, idx) => {
      if (!item.improvedOn) {
        errors[`${prefix}_${idx}_date`] = 'Improvement date is required.';
      } else if (
        fromDate &&
        toDate &&
        (item.improvedOn < fromDate || item.improvedOn > toDate)
      ) {
        errors[`${prefix}_${idx}_date`] =
          `Date must be between ${fromDate} and ${toDate}.`;
      }
      if (item.costRupees === null || Number(item.costRupees) <= 0) {
        errors[`${prefix}_${idx}_cost`] = 'Improvement cost must be positive.';
      }
      if (
        item.improvedOn &&
        item.costRupees !== null &&
        Number(item.costRupees) > 0
      ) {
        result.push({
          improvedOn: item.improvedOn,
          costRupees: Number(item.costRupees),
        });
      }
    });
    return result;
  }

  private buildExpenseMap(
    stampDuty: number,
    registration: number,
    brokerage: number,
    legalFee: number,
  ): Record<string, number> {
    const map: Record<string, number> = {};
    if (Number(stampDuty) > 0) map['STAMP_DUTY'] = Number(stampDuty);
    if (Number(registration) > 0) map['REGISTRATION'] = Number(registration);
    if (Number(brokerage) > 0) map['BROKERAGE'] = Number(brokerage);
    if (Number(legalFee) > 0) map['LEGAL_FEE'] = Number(legalFee);
    return map;
  }

  private resetForm(): void {
    this.propertyName = '';
    this.acquisitionMode = 'PURCHASE';
    this.propertyKind = 'OTHER_LAND_OR_BUILDING';
    this.accountHolderId.set('');
    this.acquiredOn = '';
    this.transferredOn = '';
    this.costRupees = 0;
    this.considerationRupees = 0;
    this.stampDutyValueRupees = 0;
    this.taxedOnReceiptRupees = null;
    this.acqStampDuty = 0;
    this.acqRegistration = 0;
    this.acqBrokerage = 0;
    this.acqLegalFee = 0;
    this.trfStampDuty = 0;
    this.trfRegistration = 0;
    this.trfBrokerage = 0;
    this.trfLegalFee = 0;
    this.prevAcquiredOn = '';
    this.prevCostRupees = null;
    this.prevFmvRupees = null;
    this.prevAcqStampDuty = 0;
    this.prevAcqRegistration = 0;
    this.prevAcqBrokerage = 0;
    this.prevAcqLegalFee = 0;
    this.prevImprovements = [];
    this.improvements = [];
    this.includeValuation = false;
    this.valuationDate = '2001-04-01';
    this.valuationFmvRupees = null;
    this.valuationSdvRupees = null;
    this.includeAgreement = false;
    this.agreementDate = '';
    this.agreementSdvRupees = null;
    this.agreementPayments = [];
    this.fieldErrors.set({});
    this.formError.set(null);
  }
}

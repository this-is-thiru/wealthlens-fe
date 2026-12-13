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
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import {
  PropertyAcquisitionMode,
  PropertyKind,
  PropertySaleRequest,
  PropertySaleResponse,
  requiresPreviousOwner,
} from '../../models/portfolio-workflows.model';
import {
  PORTFOLIO_DEMO_MUTATION_ERROR,
  PortfolioWorkflowsService,
} from '../../services/portfolio-workflows.service';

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
  readonly modes: PropertyAcquisitionMode[] = [
    'PURCHASE',
    'GIFT',
    'WILL',
    'INHERITANCE',
  ];
  readonly modeOptions: SelectOption<PropertyAcquisitionMode>[] =
    this.modes.map((m) => ({ label: m, value: m }));
  readonly kinds: PropertyKind[] = [
    'RESIDENTIAL_HOUSE',
    'OTHER_LAND_OR_BUILDING',
  ];
  readonly kindOptions: SelectOption<PropertyKind | ''>[] = [
    { label: 'Unspecified', value: '' },
    ...this.kinds.map((k) => ({ label: k, value: k as PropertyKind | '' })),
  ];

  readonly holders = signal<AccountHolderResponse[]>([]);

  get holderOptions(): SelectOption<string>[] {
    return [
      { label: 'Own (Default)', value: '' },
      ...this.holders().map((h) => ({ label: h.name, value: h.id })),
    ];
  }
  readonly sales = signal<PropertySaleResponse[]>([]);
  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly page = signal<number>(0);
  readonly totalPages = signal<number>(1);

  readonly showForm = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly formError = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);

  // Create form fields
  propertyName = '';
  acquisitionMode: PropertyAcquisitionMode = 'PURCHASE';
  propertyKind: PropertyKind | '' = 'OTHER_LAND_OR_BUILDING';
  accountHolderId = '';
  acquiredOn = '';
  transferredOn = '';
  costRupees = 0;
  considerationRupees = 0;
  stampDutyValueRupees = 0;
  taxedOnReceiptRupees: number | null = null;

  // Expenses (PropertyExpense enum keys)
  acqStampDuty = 0;
  acqRegistration = 0;
  acqBrokerage = 0;
  acqLegalFee = 0;

  trfStampDuty = 0;
  trfRegistration = 0;
  trfBrokerage = 0;
  trfLegalFee = 0;

  // Conditional previousOwner (required for GIFT / WILL / INHERITANCE)
  prevAcquiredOn = '';
  prevCostRupees: number | null = null;
  prevFmvRupees: number | null = null;

  get needsPreviousOwner(): boolean {
    return requiresPreviousOwner(this.acquisitionMode);
  }

  ngOnInit(): void {
    this.loadSales(0);
    this.holderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.holders.set(list),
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
    this.formError.set(null);

    const name = this.propertyName.trim();
    if (!name) {
      this.formError.set('Property name is required.');
      return;
    }
    if (!this.acquiredOn || !this.transferredOn) {
      this.formError.set('Acquired date and transferred date are required.');
      return;
    }
    if (this.transferredOn < this.acquiredOn) {
      this.formError.set('Transferred date cannot precede acquired date.');
      return;
    }
    if (this.acquisitionMode === 'PURCHASE' && this.costRupees <= 0) {
      this.formError.set('Purchase cost must be greater than zero.');
      return;
    }
    if (this.costRupees < 0) {
      this.formError.set('Cost cannot be negative.');
      return;
    }
    if (this.considerationRupees <= 0 || this.stampDutyValueRupees <= 0) {
      this.formError.set(
        'Sale consideration and stamp duty value must both be positive.',
      );
      return;
    }

    let previousOwner: PropertySaleRequest['previousOwner'] = null;
    if (this.needsPreviousOwner) {
      if (!this.prevAcquiredOn) {
        this.formError.set(
          'Previous owner acquired date is required for GIFT, WILL, or INHERITANCE.',
        );
        return;
      }
      const hasCost =
        this.prevCostRupees !== null && Number(this.prevCostRupees) > 0;
      const hasFmv =
        this.prevFmvRupees !== null && Number(this.prevFmvRupees) > 0;
      if (!hasCost && !hasFmv) {
        this.formError.set(
          'Enter either previous owner cost or fair market value (positive).',
        );
        return;
      }
      previousOwner = {
        acquiredOn: this.prevAcquiredOn,
        costRupees: hasCost ? Number(this.prevCostRupees) : null,
        fairMarketValueRupees:
          !hasCost && hasFmv ? Number(this.prevFmvRupees) : null,
        acquisitionExpenses: {},
        improvements: [],
      };
    }

    const request: PropertySaleRequest = {
      propertyName: name,
      acquiredOn: this.acquiredOn,
      acquisitionMode: this.acquisitionMode,
      costRupees: this.needsPreviousOwner ? 0 : Number(this.costRupees),
      acquisitionExpenses: this.buildExpenseMap(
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
      improvements: [],
      ...(previousOwner ? { previousOwner } : {}),
      ...(this.taxedOnReceiptRupees && Number(this.taxedOnReceiptRupees) > 0
        ? { taxedOnReceiptRupees: Number(this.taxedOnReceiptRupees) }
        : {}),
      ...(this.propertyKind ? { propertyKind: this.propertyKind } : {}),
      ...(this.accountHolderId
        ? { accountHolderId: this.accountHolderId }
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
    this.accountHolderId = '';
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
  }
}

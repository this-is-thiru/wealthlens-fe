import {
  Component,
  Input,
  OnInit,
  OnDestroy,
  Output,
  EventEmitter,
  inject,
  signal,
} from '@angular/core';
import { AdminCorporateActionService } from '@features/admin/services/admin-corporate-action.service';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CorporateActionService,
  describeHttpError,
} from '../../services/corporate-action.service';
import { NotificationService } from '@services/notification.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { SelectModule } from 'primeng/select';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { BadgeComponent, BadgeTone } from '@shared/ui/badge/badge.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import {
  CorporateActionDto,
  CorporateActionType,
  DemergerStock,
} from '@models/corporate-action.model';
import { AssetType } from '@models/asset-request.model';

@Component({
  selector: 'app-add-corporate-action',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    SelectModule,
    ButtonComponent,
    BadgeComponent,
    AlertComponent,
    DatePickerComponent,
    TooltipDirective,
  ],
  templateUrl: './add-corporate-action.component.html',
})
export class AddCorporateActionComponent implements OnInit, OnDestroy {
  @Input() initialActions?: CorporateActionDto[];
  @Output() actionAdded = new EventEmitter<void>();
  @Output() viewActions = new EventEmitter<void>();

  private corporateActionService = inject(CorporateActionService);
  private readonly adminCorporateActionService = inject(
    AdminCorporateActionService,
  );
  private notificationService = inject(NotificationService);
  private readonly subscriptions = new Subscription();

  readonly isLoading = signal(false);
  readonly registryStatus = signal<'loading' | 'ready' | 'error'>('loading');
  readonly existingActions = signal<CorporateActionDto[]>([]);
  readonly successMessage = signal<string | null>(null);
  readonly validationError = signal<string | null>(null);
  readonly errorTitle = signal('Check the form');

  // Form Fields
  stockCode = '';
  stockName = '';
  type: CorporateActionType = 'BONUS';
  assetType: AssetType = 'EQUITY';
  description = '';
  priority = 0;
  exDate = '';
  recordDate = '';
  allotmentDate = '';

  // Conditional Fields
  ratio = '';
  dividendAmount: number | null = null;
  actionPrice = '';

  // Buyback tender window fields (W-564)
  announcementDate = '';
  windowOpens = '';
  windowCloses = '';
  windowSettles = '';

  // Name or Symbol Change / ISIN fields
  toStockCode = '';
  toStockName = '';
  toIsin = '';

  // Demerger fields
  demergerRatio = '';
  demergerPriceRatio = '';
  mainStockCode = '';
  mainStockName = '';
  demergerStocks: DemergerStock[] = [];

  // Dropdown lists
  actionTypes: { label: string; value: CorporateActionType }[] = [
    { label: 'Bonus Issue', value: 'BONUS' },
    { label: 'Stock Split', value: 'STOCK_SPLIT' },
    { label: 'Demerger', value: 'DEMERGER' },
    { label: 'Dividend', value: 'DIVIDEND' },
    { label: 'Buyback', value: 'BUYBACK' },
    { label: 'Rights Issue', value: 'RIGHTS_ISSUANCE' },
    { label: 'Name / Symbol Change', value: 'NAME_OR_SYMBOL_CHANGE' },
    { label: 'ISIN Change', value: 'ISIN_CHANGE' },
    { label: 'Consolidation With Cash', value: 'CONSOLIDATION_WITH_CASH' },
    { label: 'Scheme Merger', value: 'SCHEME_MERGER' },
    { label: 'Segregated Portfolio', value: 'SEGREGATED_PORTFOLIO' },
    { label: 'Rights Entitlement', value: 'RIGHTS_ENTITLEMENT' },
    { label: 'Rights Entitlement Lapse', value: 'RIGHTS_ENTITLEMENT_LAPSE' },
    { label: 'Partly Paid Call', value: 'PARTLY_PAID_CALL' },
    { label: 'Bond Face Value Reduction', value: 'BOND_FACE_VALUE_REDUCTION' },
  ];

  assetTypes: { label: string; value: AssetType }[] = [
    { label: 'Equity / Stock', value: 'EQUITY' },
    { label: 'Mutual Fund', value: 'MUTUAL_FUND' },
    { label: 'Bond', value: 'BOND' },
    { label: 'Gold Bond', value: 'GOLD_BOND' },
    { label: 'Fixed Deposit', value: 'FD' },
    { label: 'Insurance', value: 'INSURANCE' },
  ];

  onViewActionsClick(): void {
    this.viewActions.emit();
  }

  get conflictWarning(): string | null {
    if (!this.stockCode || !this.recordDate) return null;
    const code = this.stockCode.trim().toUpperCase();
    const match = this.existingActions().find(
      (a) =>
        a.stockCode?.toUpperCase() === code && a.recordDate === this.recordDate,
    );
    return match
      ? `${code} already has a ${this.typeLabel(match.type)} (priority ${match.priority ?? 0}) on ${this.recordDate}. Use a different priority.`
      : null;
  }

  get ratioHelpText(): string {
    if (this.type === 'STOCK_SPLIT') {
      const parts = this.ratio.split(':');
      return this.ratio
        ? `Split ratio ${this.ratio} (new:old): every ${parts[1]?.trim() || '?'} old share becomes ${parts[0]?.trim() || '?'} new shares.`
        : 'New shares : Old shares as whole numbers (e.g. 2:1 doubles shares; 10:1 turns 1 share into 10).';
    }
    if (this.type === 'BONUS') {
      const parts = this.ratio.split(':');
      return this.ratio
        ? `Bonus ratio ${this.ratio}: ${parts[0]?.trim() || '?'} bonus shares for every ${parts[1]?.trim() || '?'} held.`
        : 'Bonus shares : Existing shares held as whole numbers (e.g. 1:1 for 1 bonus per 1 held).';
    }
    return 'Ratio of new shares to existing shares held.';
  }

  ngOnInit(): void {
    if (this.initialActions) {
      this.existingActions.set(this.initialActions);
      this.registryStatus.set('ready');
    } else this.loadExistingActions();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  typeLabel(type: string): string {
    return (
      this.actionTypes.find((o) => o.value === type)?.label ??
      (type || 'Corporate action')
    );
  }

  getBadgeTone(type: string): BadgeTone {
    switch (type) {
      case 'BONUS':
        return 'accent';
      case 'STOCK_SPLIT':
      case 'SPLIT':
        return 'warning';
      case 'DEMERGER':
        return 'purple';
      case 'DIVIDEND':
        return 'success';
      case 'BUYBACK':
        return 'danger';
      case 'RIGHTS_ISSUANCE':
        return 'info';
      case 'NAME_OR_SYMBOL_CHANGE':
        return 'warning';
      case 'ISIN_CHANGE':
      case 'RIGHTS_ENTITLEMENT':
      case 'PARTLY_PAID_CALL':
        return 'info';
      case 'SCHEME_MERGER':
      case 'SEGREGATED_PORTFOLIO':
        return 'purple';
      case 'CONSOLIDATION_WITH_CASH':
      case 'BOND_FACE_VALUE_REDUCTION':
        return 'warning';
      case 'RIGHTS_ENTITLEMENT_LAPSE':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  loadExistingActions(): void {
    this.registryStatus.set('loading');
    const sub = this.corporateActionService.getAllCorporateActions().subscribe({
      next: (data) => {
        this.existingActions.set(data || []);
        this.registryStatus.set('ready');
      },
      error: () => {
        this.registryStatus.set('error');
      },
    });
    this.subscriptions.add(sub);
  }

  onTypeChange(val: CorporateActionType): void {
    this.type = val;
    this.validationError.set(null);
    // A demerger always needs its resulting company, so start with that row open
    if (val === 'DEMERGER' && this.demergerStocks.length === 0) {
      this.demergerStocks = [{ stockCode: '', stockName: '' }];
    }
  }

  // The demerger parent mirrors the stock fields until the user edits it separately
  onStockCodeChange(val: string): void {
    const previous = this.stockCode;
    this.stockCode = (val || '').toUpperCase();
    this.validationError.set(null);
    if (!this.mainStockCode || this.mainStockCode === previous) {
      this.mainStockCode = this.stockCode;
    }
  }

  onStockNameChange(val: string): void {
    const previous = this.stockName;
    this.stockName = val || '';
    this.validationError.set(null);
    if (!this.mainStockName || this.mainStockName === previous) {
      this.mainStockName = this.stockName;
    }
  }

  onExDateChange(val: string): void {
    this.exDate = val;
    this.validationError.set(null);
    if (!this.recordDate) {
      this.recordDate = val;
    }
    if (!this.allotmentDate) {
      this.allotmentDate = val;
    }
  }

  // The reconciliation engine allocates to a single resulting company per demerger
  addDemergerStock(): void {
    if (this.demergerStocks.length >= 1) return;
    this.demergerStocks = [
      ...this.demergerStocks,
      { stockCode: '', stockName: '' },
    ];
  }

  removeDemergerStock(index: number): void {
    this.demergerStocks = this.demergerStocks.filter((_, i) => i !== index);
  }

  syncDates(): void {
    if (!this.exDate) {
      this.showValidationError(
        'Pick the ex-date first, then copy it to the other dates.',
      );
      return;
    }
    this.recordDate = this.exDate;
    this.allotmentDate = this.exDate;
    this.validationError.set(null);
  }

  private isWholeRatio(value: string): boolean {
    return /^[1-9]\d{0,8}:[1-9]\d{0,8}$/.test(value.replace(/\s/g, ''));
  }

  private isRatio(value: string): boolean {
    return /^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/.test(value.replace(/\s/g, ''));
  }

  get supportsToIsin(): boolean {
    return (
      this.type === 'ISIN_CHANGE' ||
      this.type === 'STOCK_SPLIT' ||
      this.type === 'DEMERGER' ||
      this.type === 'NAME_OR_SYMBOL_CHANGE'
    );
  }

  private isValidIsin(value: string): boolean {
    return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(value);
  }

  private isValidDemergerPriceRatio(value: string): boolean {
    const cleaned = value.replace(/\s/g, '');
    if (!this.isRatio(cleaned)) return false;
    const [main, child] = cleaned.split(':').map(Number);
    return main > 0 && child > 0 && Math.abs(main + child - 100) <= 0.01;
  }

  submitForm(): void {
    if (this.isLoading()) return;
    this.validationError.set(null);
    this.successMessage.set(null);

    const stockCode = this.stockCode.trim().toUpperCase();
    if (!stockCode) {
      this.showValidationError('Enter the stock code.');
      return;
    }
    if (!this.stockName.trim()) {
      this.showValidationError('Enter the stock name.');
      return;
    }
    if (!this.exDate && this.type !== 'BUYBACK') {
      this.showValidationError('Pick the ex-date.');
      return;
    }

    const recDate = this.recordDate || this.exDate;
    if (!recDate) {
      this.showValidationError(
        'Pick a record date or ex-date for the buyback.',
      );
      return;
    }
    if (this.exDate && recDate < this.exDate) {
      this.showValidationError('The record date can’t be before the ex-date.');
      return;
    }

    if (this.type === 'BONUS' && !this.allotmentDate) {
      this.showValidationError(
        'Pick the allotment date (required for bonus shares).',
      );
      return;
    }

    const targetPriority = Number(this.priority);
    if (
      !Number.isInteger(targetPriority) ||
      targetPriority < 0 ||
      targetPriority > 999
    ) {
      this.showValidationError(
        'Priority must be a whole number from 0 to 999.',
      );
      return;
    }

    // Pre-flight duplicate check against known registry actions
    const existingSameStockAndDate = this.existingActions().filter(
      (a) =>
        a.stockCode?.toUpperCase() === stockCode && a.recordDate === recDate,
    );

    const duplicateType = existingSameStockAndDate.find(
      (a) => a.type === this.type,
    );
    if (duplicateType) {
      this.showValidationError(
        `A ${this.typeLabel(this.type)} for ${stockCode} on record date ${recDate} is already registered.`,
      );
      return;
    }

    const duplicatePriority = existingSameStockAndDate.find(
      (a) => Number(a.priority ?? 0) === targetPriority,
    );
    if (duplicatePriority) {
      this.showValidationError(
        `Priority ${targetPriority} is already used by the ${this.typeLabel(duplicatePriority.type)} for ${stockCode} on ${recDate}. Pick another priority.`,
      );
      return;
    }

    const payload: CorporateActionDto = {
      stockCode,
      stockName: this.stockName.trim(),
      type: this.type,
      assetType: this.assetType,
      description: this.description.trim(),
      priority: targetPriority,
      ...(this.exDate ? { exDate: this.exDate } : {}),
      recordDate: recDate,
      ...(this.allotmentDate ? { allotmentDate: this.allotmentDate } : {}),
    };

    if (this.type === 'BONUS' || this.type === 'STOCK_SPLIT') {
      if (!this.isWholeRatio(this.ratio)) {
        this.showValidationError(
          this.type === 'STOCK_SPLIT'
            ? 'Enter the split ratio as two whole numbers (new:old), like 2:1 or 10:1.'
            : 'Enter the bonus ratio as two whole numbers (bonus:held), like 1:1.',
        );
        return;
      }
      payload.ratio = this.ratio.replace(/\s/g, '');
    } else if (this.type === 'RIGHTS_ISSUANCE') {
      if (!this.isRatio(this.ratio)) {
        this.showValidationError(
          'Enter the ratio as two numbers, like 1:1 or 1:10.',
        );
        return;
      }
      payload.ratio = this.ratio.replace(/\s/g, '');
    } else if (this.type === 'BUYBACK' && this.ratio.trim()) {
      if (!this.isRatio(this.ratio)) {
        this.showValidationError(
          'Enter the buyback ratio as two numbers, like 1:10, or leave it blank.',
        );
        return;
      }
      payload.ratio = this.ratio.replace(/\s/g, '');
    }

    if (this.type === 'BUYBACK') {
      if (!this.actionPrice.trim() || !(Number(this.actionPrice.trim()) > 0)) {
        this.showValidationError(
          'Enter the buyback offer price as a positive number.',
        );
        return;
      }
      if (!this.windowOpens) {
        this.showValidationError('Pick the buyback tender window open date.');
        return;
      }
      if (!this.windowSettles) {
        this.showValidationError('Pick the buyback settlement date.');
        return;
      }
      if (this.windowCloses && this.windowCloses < this.windowOpens) {
        this.showValidationError(
          'The tender window close date cannot be before the open date.',
        );
        return;
      }
      if (this.windowCloses && this.windowSettles < this.windowCloses) {
        this.showValidationError(
          'The settlement date cannot be before the tender window close date.',
        );
        return;
      }
      if (this.windowSettles < this.windowOpens) {
        this.showValidationError(
          'The settlement date cannot be before the tender window open date.',
        );
        return;
      }
      payload.actionPrice = this.actionPrice.trim();
      payload.windowOpens = this.windowOpens;
      payload.windowSettles = this.windowSettles;
      if (this.windowCloses) {
        payload.windowCloses = this.windowCloses;
      }
      if (this.announcementDate) {
        payload.announcementDate = this.announcementDate;
      }
    } else if (this.type === 'RIGHTS_ISSUANCE' && this.actionPrice.trim()) {
      const price = Number(this.actionPrice.trim());
      if (!(price > 0)) {
        this.showValidationError('The offer price must be a positive number.');
        return;
      }
      payload.actionPrice = this.actionPrice.trim();
    }

    if (this.type === 'NAME_OR_SYMBOL_CHANGE') {
      const toStockCode = this.toStockCode.trim().toUpperCase();
      if (!toStockCode) {
        this.showValidationError('Enter the new stock code.');
        return;
      }
      if (toStockCode === stockCode && !this.toStockName.trim()) {
        this.showValidationError(
          'The new stock code is the same as the current one. Change the code or enter a new name.',
        );
        return;
      }
      payload.toStockCode = toStockCode;
      payload.toStockName = this.toStockName.trim() || payload.stockName;
    }

    if (this.type === 'ISIN_CHANGE') {
      const normalizedToIsin = this.toIsin.trim().toUpperCase();
      if (!normalizedToIsin) {
        this.showValidationError('Enter the new 12-character ISIN.');
        return;
      }
      if (!this.isValidIsin(normalizedToIsin)) {
        this.showValidationError(
          'Enter a valid 12-character ISIN (e.g. INE009A01021).',
        );
        return;
      }
      payload.toIsin = normalizedToIsin;
    } else if (this.supportsToIsin) {
      const normalizedToIsin = this.toIsin.trim().toUpperCase();
      if (normalizedToIsin) {
        if (!this.isValidIsin(normalizedToIsin)) {
          this.showValidationError(
            'New ISIN must be a valid 12-character ISIN (e.g. INE009A01021), or leave it blank.',
          );
          return;
        }
        payload.toIsin = normalizedToIsin;
      }
    }

    if (this.type === 'DIVIDEND') {
      if (this.dividendAmount === null || !(Number(this.dividendAmount) > 0)) {
        this.showValidationError(
          'Enter the dividend per share as a positive amount.',
        );
        return;
      }
      payload.actionPrice = String(Number(this.dividendAmount));
    }

    if (this.type === 'DEMERGER') {
      if (!this.isWholeRatio(this.demergerRatio)) {
        this.showValidationError(
          'Enter the demerger share ratio as two whole numbers (new:held), like 1:10.',
        );
        return;
      }
      if (!this.isValidDemergerPriceRatio(this.demergerPriceRatio)) {
        this.showValidationError(
          'Enter the cost split as two percentages adding up to 100 (main first), like 86.49:13.51.',
        );
        return;
      }

      const validDemergerStocks: DemergerStock[] = [];
      for (const s of this.demergerStocks) {
        const childCode = (s.stockCode || '').trim().toUpperCase();
        const childName = (s.stockName || '').trim();
        if (!childCode || !childName) continue;
        const childIsin = (s.isin || '').trim().toUpperCase();
        if (childIsin && !this.isValidIsin(childIsin)) {
          this.showValidationError(
            `Resulting company ${childCode} ISIN must be a valid 12-character ISIN, or leave it blank.`,
          );
          return;
        }
        validDemergerStocks.push(
          childIsin
            ? { stockCode: childCode, stockName: childName, isin: childIsin }
            : { stockCode: childCode, stockName: childName },
        );
      }

      if (validDemergerStocks.length === 0) {
        this.showValidationError(
          'Enter the code and name of the resulting company.',
        );
        return;
      }

      payload.demergerDetail = {
        demergerRatio: this.demergerRatio.replace(/\s/g, ''),
        demergerPriceRatio: this.demergerPriceRatio.replace(/\s/g, ''),
        mainStockCode:
          this.mainStockCode.trim().toUpperCase() || payload.stockCode,
        mainStockName:
          this.mainStockName.trim() || payload.stockName || payload.stockCode,
        demergerStocks: validDemergerStocks,
      };
    }

    this.isLoading.set(true);
    const sub = this.adminCorporateActionService
      .addCorporateAction(payload)
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
        }),
      )
      .subscribe({
        next: () => {
          const successMessage = `${this.typeLabel(payload.type)} for ${payload.stockCode} (record date ${recDate}) is now in the registry.`;
          this.successMessage.set(successMessage);
          this.notificationService.addNotification(
            'Corporate action added',
            successMessage,
            'success',
          );
          this.actionAdded.emit();
          this.resetForm(false);
        },
        error: (err) => {
          this.errorTitle.set('Corporate action not saved');
          this.validationError.set(
            describeHttpError(
              err,
              'Check the details and make sure the type and priority are unique, then try again.',
            ),
          );
        },
      });
    this.subscriptions.add(sub);
  }

  private showValidationError(message: string): void {
    this.errorTitle.set('Check the form');
    this.validationError.set(message);
  }

  resetForm(clearSuccess = true): void {
    this.stockCode = '';
    this.stockName = '';
    this.type = 'BONUS';
    this.assetType = 'EQUITY';
    this.description = '';
    this.priority = 0;
    this.exDate = '';
    this.recordDate = '';
    this.allotmentDate = '';
    this.ratio = '';
    this.dividendAmount = null;
    this.actionPrice = '';
    this.announcementDate = '';
    this.windowOpens = '';
    this.windowCloses = '';
    this.windowSettles = '';
    this.toStockCode = '';
    this.toStockName = '';
    this.toIsin = '';
    this.demergerRatio = '';
    this.demergerPriceRatio = '';
    this.mainStockCode = '';
    this.mainStockName = '';
    this.demergerStocks = [];
    this.validationError.set(null);
    if (clearSuccess) {
      this.successMessage.set(null);
    }
  }
}

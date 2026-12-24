import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, takeUntil } from 'rxjs';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  HeldAssetsView,
  HeldAssetTerm,
  TaxpayerProfileResponse,
} from '../../models/tax-filing.model';
import { TaxFilingService } from '../../services/tax-filing.service';

@Component({
  selector: 'app-held-assets-panel',
  standalone: true,
  imports: [
    DecimalPipe,
    NgTemplateOutlet,
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    SelectComponent,
  ],
  templateUrl: './held-assets-panel.component.html',
})
export class HeldAssetsPanelComponent {
  readonly termOptions: SelectOption<'ALL' | HeldAssetTerm>[] = [
    { label: 'All Terms', value: 'ALL' },
    { label: 'Long Term', value: 'LONG_TERM' },
    { label: 'Short Term', value: 'SHORT_TERM' },
  ];

  get profileOptions(): SelectOption<string>[] {
    return this.profiles().map((p) => ({
      label: `${p.name} (${p.kind})`,
      value: p.id,
    }));
  }
  private readonly taxFilingService = inject(TaxFilingService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly profiles = input<TaxpayerProfileResponse[]>([]);
  readonly embedded = input<boolean>(false);
  readonly externalProfileId = input<string | null>(null);
  readonly openProfiles = output<void>();

  readonly isDemo = this.authService.isDemo;

  readonly selectedProfileId = signal<string>('');
  readonly asOfDate = signal<string>('');
  readonly selectedTerm = signal<'ALL' | HeldAssetTerm>('ALL');
  readonly searchQuery = signal<string>('');

  readonly loading = signal<boolean>(false);
  readonly downloading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly data = signal<HeldAssetsView | null>(null);

  readonly hasActiveFilters = computed(
    () =>
      Boolean(this.asOfDate().trim()) ||
      this.selectedTerm() !== 'ALL' ||
      Boolean(this.searchQuery().trim()),
  );

  readonly filteredTotals = computed(() => {
    const totals = this.data()?.totals ?? [];
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return totals;
    return totals.filter((t) => t.stockCode.toLowerCase().includes(q));
  });

  readonly filteredLots = computed(() => {
    const lots = this.data()?.lots ?? [];
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return lots;
    return lots.filter(
      (lot) =>
        lot.stockCode.toLowerCase().includes(q) ||
        (lot.broker || '').toLowerCase().includes(q) ||
        (lot.accountHolder || '').toLowerCase().includes(q),
    );
  });

  /** Summary derived directly from `HeldAssetsView.totals` (zero extra API calls). */
  readonly heldSummary = computed(() => {
    const totals = this.filteredTotals();
    let longTermQty = 0;
    let shortTermQty = 0;
    let unclassifiedQty = 0;
    for (const t of totals) {
      longTermQty += t.longTermQuantity || 0;
      shortTermQty += t.shortTermQuantity || 0;
      unclassifiedQty += t.quantityWithoutTerm || 0;
    }
    return {
      stockCount: totals.length,
      longTermQty,
      shortTermQty,
      unclassifiedQty,
    };
  });

  constructor() {
    effect(() => {
      const extId = this.externalProfileId();
      if (extId) {
        if (this.selectedProfileId() !== extId) {
          this.selectedProfileId.set(extId);
          this.loadHeldAssets();
        }
        return;
      }

      const list = this.profiles();
      const current = this.selectedProfileId();
      if (list.length > 0 && !list.some((p) => p.id === current)) {
        this.selectedProfileId.set(list[0].id);
        this.loadHeldAssets();
      } else if (list.length === 0) {
        this.heldChanged.next();
        this.loading.set(false);
        this.selectedProfileId.set('');
        this.data.set(null);
      }
    });
  }

  resetFilters(): void {
    const serverFilterChanged =
      Boolean(this.asOfDate().trim()) || this.selectedTerm() !== 'ALL';
    this.asOfDate.set('');
    this.selectedTerm.set('ALL');
    this.searchQuery.set('');
    if (serverFilterChanged) {
      this.loadHeldAssets();
    }
  }

  private readonly heldChanged = new Subject<void>();
  loadHeldAssets(): void {
    this.heldChanged.next();
    this.data.set(null);
    const profileId = this.selectedProfileId();
    if (!profileId) {
      return;
    }

    const term =
      this.selectedTerm() === 'ALL'
        ? undefined
        : (this.selectedTerm() as HeldAssetTerm);
    const asOf = this.asOfDate().trim() || undefined;

    this.loading.set(true);
    this.error.set(null);
    this.taxFilingService
      .getHeldAssets(profileId, asOf, term)
      .pipe(takeUntil(this.heldChanged), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.data.set(view);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(
            extractErrorMessage(err, 'Could not load held assets by term.'),
          );
        },
      });
  }

  downloadExcel(): void {
    if (this.isDemo()) {
      this.notificationService.addNotification(
        'Demo mode',
        'Excel workbook export is disabled in Demo mode. Sign in to export.',
        'info',
      );
      return;
    }
    const profileId = this.selectedProfileId();
    if (!profileId) {
      return;
    }
    const term =
      this.selectedTerm() === 'ALL'
        ? undefined
        : (this.selectedTerm() as HeldAssetTerm);
    const asOf = this.asOfDate().trim() || undefined;

    this.downloading.set(true);
    this.taxFilingService
      .downloadHeldAssetsWorkbook(profileId, asOf, term)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.downloading.set(false);
          const dateSuffix = asOf || this.data()?.asOf || 'latest';
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `held-assets-${dateSuffix}.xlsx`;
          a.click();
          URL.revokeObjectURL(url);
          this.notificationService.addNotification(
            'Export complete',
            `Downloaded held-assets-${dateSuffix}.xlsx`,
            'success',
          );
        },
        error: (err) => {
          this.downloading.set(false);
          this.error.set(
            extractErrorMessage(
              err,
              'Could not download held-assets Excel workbook.',
            ),
          );
        },
      });
  }
}

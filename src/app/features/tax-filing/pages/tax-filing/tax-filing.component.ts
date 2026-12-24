import {
  Component,
  ViewChild,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, takeUntil } from 'rxjs';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { AuthService } from '@core/services/auth.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { SampleDataNoticeComponent } from '@shared/ui/sample-data-notice/sample-data-notice.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { TabsComponent } from '@shared/ui/tabs/tabs.component';
import {
  CapitalGainsBucket,
  CapitalGainsView,
  HeldAssetTerm,
  moneyToNumber,
  TaxpayerProfileResponse,
} from '../../models/tax-filing.model';
import { TaxFilingService } from '../../services/tax-filing.service';
import { TaxProfilesPanelComponent } from '../../components/tax-profiles-panel/tax-profiles-panel.component';
import { HeldAssetsPanelComponent } from '../../components/held-assets-panel/held-assets-panel.component';
import { ItrWorkspacePanelComponent } from '../../components/itr-workspace-panel/itr-workspace-panel.component';

export type TaxTab = 'overview' | 'workspace';

/**
 * Start year of the Indian tax year (1 April – 31 March) containing `today`:
 * Jan–Mar belong to the tax year that began the previous April.
 */
export function currentTaxYearStart(today: Date = new Date()): number {
  const year = today.getFullYear();
  return today.getMonth() < 3 ? year - 1 : year;
}

@Component({
  selector: 'app-tax-filing',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    FooterComponent,
    ExpansionPanelComponent,
    BadgeComponent,
    ButtonComponent,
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
  private readonly taxFilingService = inject(TaxFilingService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isDemo = this.authService.isDemo;
  readonly moneyToNumber = moneyToNumber;

  // 2 clean sticky tabs: Tax Overview (Profiles -> Capital Gains -> Held Assets) & ITR Workspace
  readonly activeTab = signal<TaxTab>('overview');
  readonly tabItems = [
    { label: 'Tax Overview', value: 'overview', icon: 'FileText' },
    { label: 'ITR Workspace', value: 'workspace', icon: 'Calculator' },
  ];

  // Expandable states inside Tab 1 (logical order: Setup -> Capital Gains -> Held Assets)
  // Signals so async writes (e.g. auto-expanding Profiles when the API returns none) render immediately.
  readonly profilesExpanded = signal(false);
  readonly capitalGainsExpanded = signal(true);
  readonly heldAssetsExpanded = signal(false);

  // Backend Taxpayer Profiles & Server-Computed Capital Gains (/api/v1/me/tax/*)
  readonly profiles = signal<TaxpayerProfileResponse[]>([]);
  readonly profilesLoading = signal<boolean>(false);
  readonly profilesError = signal<string | null>(null);

  readonly selectedProfileId = signal<string>('');
  readonly selectedTaxYear = signal<number>(currentTaxYearStart());
  readonly taxYearOptions = [
    currentTaxYearStart(),
    currentTaxYearStart() - 1,
    currentTaxYearStart() - 2,
  ];
  readonly taxYearSelectOptions: SelectOption<number>[] =
    this.taxYearOptions.map((year) => ({
      label: `TY ${year}-${String((year + 1) % 100).padStart(2, '0')}`,
      value: year,
    }));

  readonly termFilterOptions: SelectOption<'ALL' | HeldAssetTerm>[] = [
    { label: 'All Terms', value: 'ALL' },
    { label: 'Long Term', value: 'LONG_TERM' },
    { label: 'Short Term', value: 'SHORT_TERM' },
  ];

  readonly cgSearchQuery = signal<string>('');
  readonly cgTermFilter = signal<'ALL' | HeldAssetTerm>('ALL');

  readonly serverCgLoading = signal<boolean>(false);
  readonly serverCgError = signal<string | null>(null);
  readonly serverCapitalGains = signal<CapitalGainsView | null>(null);

  readonly profileSelectOptions = computed<SelectOption<string>[]>(() =>
    this.profiles().map((p) => ({
      label: `${p.name} (${p.kind})`,
      value: p.id,
    })),
  );

  readonly activeProfile = computed(() =>
    this.profiles().find((p) => p.id === this.selectedProfileId()),
  );
  readonly selectedProfileSummary = computed(() => {
    const active = this.activeProfile();
    if (!active) {
      return 'Step 1 — Create a Taxpayer Profile linked to an Account Holder to unlock capital gains, held assets, and ITR filing';
    }
    const panText = active.maskedPan ? ` · ${active.maskedPan}` : '';
    return `Active: ${active.name} (${active.kind}${panText}) — ${this.profiles().length} profile(s) configured`;
  });

  readonly hasActiveCgFilters = computed(
    () => Boolean(this.cgSearchQuery().trim()) || this.cgTermFilter() !== 'ALL',
  );

  readonly filteredRealisedBuckets = computed(() => {
    const realised = this.serverCapitalGains()?.realised ?? [];
    const term = this.cgTermFilter();
    const q = this.cgSearchQuery().trim().toLowerCase();

    return realised.filter((bucket) => {
      if (term !== 'ALL' && bucket.term !== term) {
        return false;
      }
      if (!q) return true;
      return (
        (bucket.facts.assetKind || '').toLowerCase().includes(q) ||
        (bucket.facts.acquisitionMode || '').toLowerCase().includes(q) ||
        (bucket.termRow || '').toLowerCase().includes(q) ||
        (bucket.leftOutBy || '').toLowerCase().includes(q)
      );
    });
  });

  /** Summary derived strictly from the server `CapitalGainsView.realised` response (zero extra API calls). */
  readonly serverCgSummary = computed(() => {
    const buckets = this.filteredRealisedBuckets();
    let totalRealised = 0;
    let shortTerm = 0;
    let shortTermCount = 0;
    let longTerm = 0;
    let longTermCount = 0;
    let excludedCount = 0;

    for (const b of buckets) {
      if (b.leftOutBy) {
        excludedCount += 1;
        continue;
      }
      const gain = moneyToNumber(b.gain);
      totalRealised += gain;
      if (b.term === 'SHORT_TERM') {
        shortTerm += gain;
        shortTermCount += 1;
      } else if (b.term === 'LONG_TERM') {
        longTerm += gain;
        longTermCount += 1;
      }
    }

    return {
      totalRealised,
      shortTerm,
      shortTermCount,
      longTerm,
      longTermCount,
      excludedCount,
    };
  });

  bucketChargesTotal(bucket: CapitalGainsBucket): number {
    return (bucket.charges ?? []).reduce(
      (sum, c) => sum + moneyToNumber(c.amount),
      0,
    );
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
  }

  @ViewChild(ItrWorkspacePanelComponent) workspace?: ItrWorkspacePanelComponent;
  readonly navigationMessage = signal('');
  setActiveTab(tab: string): void {
    this.navigationMessage.set('');
    if (
      tab === 'overview' &&
      (this.workspace?.editorDirty() || this.workspace?.busy)
    ) {
      this.navigationMessage.set(
        'Finish the current action or save or discard draft edits before leaving the workspace.',
      );
      return;
    }
    if (tab === 'overview' || tab === 'workspace') {
      this.activeTab.set(tab);
      if (tab === 'workspace')
        document
          .getElementById('tax-sections')
          ?.scrollIntoView?.({ block: 'start' });
    }
  }

  openProfilesSetup(): void {
    this.activeTab.set('overview');
    this.profilesExpanded.set(true);
  }

  refresh(): void {
    this.loadProfiles();
  }

  resetCgFilters(): void {
    this.cgSearchQuery.set('');
    this.cgTermFilter.set('ALL');
  }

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
            this.gainsChanged.next();
            this.serverCgLoading.set(false);
            this.selectedProfileId.set('');
            this.serverCapitalGains.set(null);
            this.profilesExpanded.set(true);
          } else if (current) {
            this.loadServerCapitalGains();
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

  private readonly gainsChanged = new Subject<void>();
  changeContext(context: { profileId: string; year: number }) {
    this.selectedProfileId.set(context.profileId);
    this.selectedTaxYear.set(context.year);
    this.resetCgFilters();
    this.loadServerCapitalGains();
  }
  loadServerCapitalGains(): void {
    this.gainsChanged.next();
    this.serverCapitalGains.set(null);
    const profileId = this.selectedProfileId();
    if (!profileId) {
      return;
    }
    this.serverCgLoading.set(true);
    this.serverCgError.set(null);
    this.taxFilingService
      .getCapitalGains(profileId, this.selectedTaxYear())
      .pipe(takeUntil(this.gainsChanged), takeUntilDestroyed(this.destroyRef))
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
              'Could not load capital gains from the tax engine.',
            ),
          );
        },
      });
  }
}

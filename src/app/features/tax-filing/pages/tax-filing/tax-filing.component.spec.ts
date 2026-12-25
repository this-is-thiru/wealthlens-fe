import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { AccountHolderService } from '@core/services/account-holder.service';
import { NotificationService } from '@services/notification.service';
import { TaxFilingService } from '../../services/tax-filing.service';
import {
  currentTaxYearStart,
  TaxFilingComponent,
} from './tax-filing.component';

describe('currentTaxYearStart', () => {
  it('maps Jan-Mar to the tax year that began the previous April', () => {
    expect(currentTaxYearStart(new Date(2027, 0, 15))).toBe(2026);
    expect(currentTaxYearStart(new Date(2027, 2, 31))).toBe(2026);
  });

  it('maps Apr-Dec to the tax year that began this April', () => {
    expect(currentTaxYearStart(new Date(2026, 3, 1))).toBe(2026);
    expect(currentTaxYearStart(new Date(2026, 11, 22))).toBe(2026);
  });
});

describe('TaxFilingComponent (server-side aligned)', () => {
  let component: TaxFilingComponent;
  let fixture: ComponentFixture<TaxFilingComponent>;

  const isDemoSignal = signal(false);

  let taxServiceMock: {
    getProfiles: ReturnType<typeof vi.fn>;
    getCapitalGains: ReturnType<typeof vi.fn>;
    getHeldAssets: ReturnType<typeof vi.fn>;
    downloadHeldAssetsWorkbook: ReturnType<typeof vi.fn>;
  };

  function createComponent(): void {
    fixture = TestBed.createComponent(TaxFilingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    isDemoSignal.set(false);

    taxServiceMock = {
      getProfiles: vi.fn().mockReturnValue(
        of([
          {
            id: 'p-1',
            name: 'Thiru',
            maskedPan: 'XXXXX1234F',
            kind: 'INDIVIDUAL',
            dateOfBirth: '1992-05-10',
            residentialStatus: 'RESIDENT',
            disability: null,
            dateOfDeath: null,
            accountHolderId: 'h-1',
          },
        ]),
      ),
      getCapitalGains: vi.fn().mockReturnValue(
        of({
          realised: [
            {
              facts: {
                assetKind: 'LISTED_EQUITY',
                sttOnAcquisition: 'PAID',
                sttOnTransfer: 'PAID',
                acquisitionMode: 'PURCHASE',
                acquiredOn: '2024-04-15',
                transferredOn: '2025-09-20',
              },
              gain: { amountInRupees: 42500 },
              charges: [],
              term: 'LONG_TERM',
              termRow: 'RS-CG-TERM-EQ-12M',
              monthsRead: 12,
              leftOutBy: null,
            },
          ],
          salesWithoutFacts: [],
          heldAsOf: null,
          held: [],
        }),
      ),
      getHeldAssets: vi
        .fn()
        .mockReturnValue(of({ asOf: '2026-03-31', lots: [], totals: [] })),
      downloadHeldAssetsWorkbook: vi.fn().mockReturnValue(of(new Blob())),
    };

    await TestBed.configureTestingModule({
      imports: [TaxFilingComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: AuthService,
          useValue: {
            isDemo: isDemoSignal,
          },
        },
        { provide: TaxFilingService, useValue: taxServiceMock },
        {
          provide: AccountHolderService,
          useValue: { getAccountHolders: vi.fn().mockReturnValue(of([])) },
        },
        {
          provide: NotificationService,
          useValue: { addNotification: vi.fn() },
        },
      ],
    }).compileComponents();
  });

  it('loads collapsed panel data only on first expansion', async () => {
    createComponent();
    const holders = TestBed.inject(AccountHolderService);
    expect(holders.getAccountHolders).not.toHaveBeenCalled();
    expect(taxServiceMock.getHeldAssets).not.toHaveBeenCalled();
    for (const expanded of [true, false, true]) {
      component.profilesExpanded.set(expanded);
      component.heldAssetsExpanded.set(expanded);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(holders.getAccountHolders).toHaveBeenCalledTimes(1);
      expect(taxServiceMock.getHeldAssets).toHaveBeenCalledTimes(1);
    }
  });

  it('loads taxpayer profiles and server-computed capital gains on init, and switches the 2 sticky tabs', () => {
    createComponent();

    expect(taxServiceMock.getProfiles).toHaveBeenCalledTimes(1);
    expect(taxServiceMock.getCapitalGains).toHaveBeenCalledWith(
      'p-1',
      component.selectedTaxYear(),
    );
    expect(component.activeTab()).toBe('overview');
    expect(component.tabItems.map((t) => t.value)).toEqual([
      'overview',
      'workspace',
    ]);
    expect(component.filteredRealisedBuckets()).toHaveLength(1);
    component.setActiveTab('workspace');
    expect(component.activeTab()).toBe('workspace');

    component.openProfilesSetup();
    expect(component.activeTab()).toBe('overview');
    expect(component.profilesExpanded()).toBe(true);
  });

  it('surfaces RFC 9457 error when server capital gains API fails', () => {
    taxServiceMock.getCapitalGains.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Tax engine unavailable' } })),
    );
    createComponent();

    expect(component.serverCgError()).toBe('Tax engine unavailable');
    expect(component.serverCgLoading()).toBe(false);
  });

  it('formats tax year labels as TY YYYY-YY and filters/resets server capital gains buckets cleanly', () => {
    createComponent();

    expect(component.taxYearSelectOptions[0].label).toMatch(/^TY \d{4}-\d{2}$/);
    expect(component.filteredRealisedBuckets().length).toBe(1);

    component.cgTermFilter.set('SHORT_TERM');
    expect(component.hasActiveCgFilters()).toBe(true);
    expect(component.filteredRealisedBuckets().length).toBe(0);

    component.cgTermFilter.set('ALL');
    component.cgSearchQuery.set('listed_equity');
    expect(component.filteredRealisedBuckets().length).toBe(1);

    component.resetCgFilters();
    expect(component.hasActiveCgFilters()).toBe(false);
    expect(component.cgSearchQuery()).toBe('');
    expect(component.cgTermFilter()).toBe('ALL');
  });

  it('keeps /tax-filing strictly user-only with zero admin or client-side FIFO controls', () => {
    createComponent();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Gazette Watch');
    expect(text).not.toContain('Run Tax Maintenance Job');
    expect(text).not.toContain('SUPER_USER');
    expect(text).not.toContain('Client FIFO');
    expect(text).not.toContain('Tax Loss Harvesting');
  });

  it('says the year is incomplete while a sale lacks its facts, and shows a nil STT as rounded', async () => {
    taxServiceMock.getCapitalGains.mockReturnValue(
      of({
        realised: [
          {
            facts: {
              assetKind: 'LISTED_EQUITY',
              sttOnAcquisition: 'PAID',
              sttOnTransfer: 'LEVIED_NIL',
              acquisitionMode: 'PURCHASE',
              acquiredOn: '2025-04-15',
              transferredOn: '2025-09-20',
            },
            gain: { amountInRupees: 5 },
            charges: [],
            term: 'SHORT_TERM',
            termRow: null,
            monthsRead: null,
            leftOutBy: null,
          },
        ],
        salesWithoutFacts: [
          {
            assetType: 'EQUITY',
            stockCode: 'NIFTYBEES',
            soldOn: '2025-08-01',
            quantity: 5,
            missing:
              'Its shares are not registered; register them at POST /api/v1/admin/portfolio/instrument-fund-shares',
          },
        ],
        heldAsOf: null,
        held: [],
      }),
    );
    createComponent();
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('This year is incomplete');
    expect(text).toContain('NIFTYBEES');
    expect(text).not.toContain('/api/v1');
    expect(text).toContain('₹0 after rounding');
    expect(text).not.toContain('not paid');
  });

  it('renders server capital gains as soon as the API responds, with no further interaction', async () => {
    const gains$ = new Subject<unknown>();
    taxServiceMock.getCapitalGains.mockReturnValue(gains$);
    createComponent();
    expect(component.serverCgLoading()).toBe(true);

    gains$.next({ realised: [], heldAsOf: null, held: [] });
    await fixture.whenStable();

    expect(component.serverCgLoading()).toBe(false);
    expect(component.serverCapitalGains()).not.toBeNull();
  });

  it('auto-expands the Profiles panel when the API returns no profiles', async () => {
    const profiles$ = new Subject<unknown[]>();
    taxServiceMock.getProfiles.mockReturnValue(profiles$);
    createComponent();
    expect(component.profilesExpanded()).toBe(false);

    profiles$.next([]);
    await fixture.whenStable();

    expect(component.profilesExpanded()).toBe(true);
    expect(component.selectedProfileId()).toBe('');
  });
});

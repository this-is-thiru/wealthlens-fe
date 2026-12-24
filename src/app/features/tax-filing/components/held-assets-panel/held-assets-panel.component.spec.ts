import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';
import { TaxpayerProfileResponse } from '../../models/tax-filing.model';
import { TaxFilingService } from '../../services/tax-filing.service';
import { HeldAssetsPanelComponent } from './held-assets-panel.component';

describe('HeldAssetsPanelComponent', () => {
  let component: HeldAssetsPanelComponent;
  let fixture: ComponentFixture<HeldAssetsPanelComponent>;
  const isDemoSignal = signal(false);

  let taxServiceMock: {
    getHeldAssets: ReturnType<typeof vi.fn>;
    downloadHeldAssetsWorkbook: ReturnType<typeof vi.fn>;
  };
  let notificationMock: { addNotification: ReturnType<typeof vi.fn> };

  const sampleProfiles: TaxpayerProfileResponse[] = [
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
  ];

  beforeEach(async () => {
    isDemoSignal.set(false);
    taxServiceMock = {
      getHeldAssets: vi.fn().mockReturnValue(
        of({
          asOf: '2026-03-31',
          lots: [
            {
              stockCode: 'NIFTYBEES',
              broker: 'ZERODHA',
              accountHolder: 'Self',
              quantity: 20,
              acquiredOn: '2024-04-01',
              term: 'LONG_TERM',
              termRow: 'RS-CG-TERM',
              monthsRead: 12,
              longTermFrom: '2025-04-02',
              note: null,
              estimatedFromYear: null,
              saleRoutes: null,
            },
          ],
          totals: [
            {
              stockCode: 'NIFTYBEES',
              longTermQuantity: 20,
              shortTermQuantity: 0,
              quantityWithoutTerm: 0,
            },
          ],
        }),
      ),
      downloadHeldAssetsWorkbook: vi
        .fn()
        .mockReturnValue(of(new Blob(['xlsx']))),
    };
    notificationMock = { addNotification: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [HeldAssetsPanelComponent],
      providers: [
        { provide: TaxFilingService, useValue: taxServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeldAssetsPanelComponent);
    component = fixture.componentInstance;
  });

  it('auto-selects first profile and loads held assets by term', () => {
    fixture.componentRef.setInput('profiles', sampleProfiles);
    fixture.detectChanges();

    expect(component.selectedProfileId()).toBe('p-1');
    expect(taxServiceMock.getHeldAssets).toHaveBeenCalledWith(
      'p-1',
      undefined,
      undefined,
    );
    expect(component.data()?.lots.length).toBe(1);
  });

  it('surfaces RFC 9457 error on load failure and recovers on retry', () => {
    taxServiceMock.getHeldAssets.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Profile not linked to holder' } })),
    );
    fixture.componentRef.setInput('profiles', sampleProfiles);
    fixture.detectChanges();

    expect(component.error()).toBe('Profile not linked to holder');

    component.loadHeldAssets();
    expect(component.error()).toBeNull();
    expect(component.data()?.lots.length).toBe(1);
  });

  it('marks an estimated term and shows both ways a gold bond can be sold', () => {
    const lot = {
      stockCode: 'SGB',
      broker: 'ZERODHA',
      accountHolder: 'Self',
      quantity: 2,
      acquiredOn: '2025-01-01',
      term: 'LONG_TERM',
      termRow: 'R',
      monthsRead: 12,
      longTermFrom: '2026-01-02',
      note: null,
      estimatedFromYear: '2025-2026',
      saleRoutes: {
        onExchange: {
          term: 'LONG_TERM',
          termRow: 'R',
          monthsRead: 12,
          longTermFrom: '2026-01-02',
          note: null,
        },
        offExchange: {
          term: 'SHORT_TERM',
          termRow: 'S',
          monthsRead: 24,
          longTermFrom: '2027-01-02',
          note: null,
        },
      },
    };
    taxServiceMock.getHeldAssets.mockReturnValue(
      of({ asOf: '2026-03-31', lots: [lot], totals: [] }),
    );
    fixture.componentRef.setInput('profiles', sampleProfiles);
    fixture.detectChanges();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Estimate, from 2025-2026');
    expect(text).toContain('2026-01-02');
    expect(text).toContain('2027-01-02');
    expect(text).toContain('24 months');
  });

  it('blocks Excel workbook download in Demo mode with zero API calls', () => {
    isDemoSignal.set(true);
    fixture.componentRef.setInput('profiles', sampleProfiles);
    fixture.detectChanges();

    component.downloadExcel();
    expect(taxServiceMock.downloadHeldAssetsWorkbook).not.toHaveBeenCalled();
    expect(notificationMock.addNotification).toHaveBeenCalled();
  });

  it('filters totals and lots by search query and resets filters cleanly', () => {
    fixture.componentRef.setInput('profiles', sampleProfiles);
    fixture.detectChanges();
    taxServiceMock.getHeldAssets.mockClear();

    component.searchQuery.set('zerodha');
    expect(component.hasActiveFilters()).toBe(true);
    expect(component.filteredLots().length).toBe(1);
    expect(component.filteredTotals().length).toBe(0);

    // Search-only reset should not fire an unnecessary server call
    component.resetFilters();
    expect(component.hasActiveFilters()).toBe(false);
    expect(taxServiceMock.getHeldAssets).not.toHaveBeenCalled();

    // Resetting server-backed filters (asOfDate / term) reloads held assets
    component.selectedTerm.set('LONG_TERM');
    component.asOfDate.set('2026-03-31');
    component.resetFilters();
    expect(component.selectedTerm()).toBe('ALL');
    expect(component.asOfDate()).toBe('');
    expect(taxServiceMock.getHeldAssets).toHaveBeenCalledWith(
      'p-1',
      undefined,
      undefined,
    );
  });
});

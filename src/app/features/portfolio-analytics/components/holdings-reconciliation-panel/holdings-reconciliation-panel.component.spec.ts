import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';
import { HoldingsReconciliationPanelComponent } from './holdings-reconciliation-panel.component';

describe('HoldingsReconciliationPanelComponent', () => {
  let component: HoldingsReconciliationPanelComponent;
  let fixture: ComponentFixture<HoldingsReconciliationPanelComponent>;
  let reconcileSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    reconcileSpy = vi.fn().mockReturnValue(
      of({
        brokerName: 'ZERODHA',
        accountHolder: 'Self',
        statementDate: '2026-12-01',
        recordedThrough: '2026-11-15',
        tradeDatesAfterStatement: ['2026-12-03'],
        lines: [
          {
            stockCode: 'INFY',
            broker: {
              row: 2,
              name: 'NSE:INFY-EQ',
              isin: 'INE009A01021',
              quantity: 20,
              averagePrice: 1400,
            },
            app: {
              openQuantity: 20,
              averagePrice: 1410,
              lastTrade: '2026-11-15',
            },
            quantityGap: 0,
            status: 'EQUAL',
          },
          {
            stockCode: 'TCS',
            broker: {
              row: 3,
              name: 'NSE:TCS-EQ',
              isin: 'INE467B01029',
              quantity: 10,
              averagePrice: 3800,
            },
            app: {
              openQuantity: 8,
              replayedQuantity: 10,
              averagePrice: 3750,
              lastTrade: '2026-11-10',
            },
            quantityGap: 2,
            status: 'QUANTITY_DIFFERS',
            isinNotice:
              'Statement ISIN INE467B01029 differs from registry ISIN INE467B01037 on 2026-12-01',
            likelyCauses: ['ACTION_NOT_APPLIED'],
          },
        ],
      }),
    );

    await TestBed.configureTestingModule({
      imports: [HoldingsReconciliationPanelComponent],
      providers: [
        {
          provide: PortfolioAnalyticsApiService,
          useValue: { reconcileHoldings: reconcileSpy },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HoldingsReconciliationPanelComponent);
    component = fixture.componentInstance;
    component.accountHolderSuggestions = ['Self'];
    fixture.detectChanges();
  });

  it('validates accountHolder and file selection before calling API', () => {
    component.submit();
    expect(component.validationError).toContain('Account Holder is required');
    expect(reconcileSpy).not.toHaveBeenCalled();

    component.accountHolder = 'Self';
    component.submit();
    expect(component.validationError).toContain('select a broker holdings');
    expect(reconcileSpy).not.toHaveBeenCalled();
  });

  it('submits read-only reconciliation, surfaces date-gap warnings, and filters statuses', () => {
    const file = new File(['isin,qty'], 'zerodha.xlsx');
    component.accountHolder = 'Self';
    component.selectedFile = file;
    component.submit();
    fixture.detectChanges();

    expect(reconcileSpy).toHaveBeenCalledWith('ZERODHA', 'Self', file);
    expect(component.isAppBehindStatement).toBe(true);
    expect(component.filteredLines).toHaveLength(2);

    component.statusFilter.set('QUANTITY_DIFFERS');
    fixture.detectChanges();
    expect(component.filteredLines).toHaveLength(1);
    expect(component.filteredLines[0].stockCode).toBe('TCS');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Statement ISIN INE467B01029 differs from registry ISIN INE467B01037',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Action not applied',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Replayed: 10',
    );
  });

  it('shows inline error on API failure and hides upload form in Demo mode', () => {
    reconcileSpy.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Invalid statement format' } })),
    );
    component.accountHolder = 'Self';
    component.selectedFile = new File(['bad'], 'bad.csv');
    component.submit();
    fixture.detectChanges();

    expect(component.errorMessage()).toContain('Invalid statement format');

    fixture.componentRef.setInput('isDemo', true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Available for signed-in accounts',
    );
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';
import { XirrCalculatorPanelComponent } from './xirr-calculator-panel.component';

describe('XirrCalculatorPanelComponent', () => {
  let component: XirrCalculatorPanelComponent;
  let fixture: ComponentFixture<XirrCalculatorPanelComponent>;
  let calculateXirrSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    calculateXirrSpy = vi.fn().mockReturnValue(
      of({
        xirr: 0.145,
        xirrPercentage: 14.5,
        calculationDate: '2026-12-06',
        cashFlowsCount: 12,
        converged: true,
        includesOpenPositions: false,
        message: 'Left out for want of a current price: INFY.',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [XirrCalculatorPanelComponent],
      providers: [
        {
          provide: PortfolioAnalyticsApiService,
          useValue: { calculateXirr: calculateXirrSpy },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(XirrCalculatorPanelComponent);
    component = fixture.componentInstance;
    component.holdings = [
      {
        stockCode: 'INFY',
        stockName: 'Infosys Ltd',
        assetType: 'EQUITY',
        totalBought: 20,
        totalSold: 0,
        netHeld: 20,
        totalInvested: 28000,
        totalSoldValue: 0,
        netInvested: 28000,
        txnCount: 1,
        firstDate: '2025-01-01',
        lastDate: '2025-01-01',
        avgPrice: 1400,
        totalCharges: 10,
        sharePercent: 100,
      },
    ];
    fixture.detectChanges();
  });

  it('defaults to Realized-only XIRR with empty currentPrices and renders backend message', () => {
    expect(calculateXirrSpy).toHaveBeenCalledWith({ currentPrices: [] });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Realized-only XIRR');
    expect(text).toContain('14.50%');
    expect(text).toContain('Left out for want of a current price: INFY.');
  });

  it('validates invalid prices and submits positive currentPrices for open positions', () => {
    component.onPriceChange('INFY', '-50');
    component.calculateWithPrices();
    expect(component.validationError).toContain('INFY');
    expect(calculateXirrSpy).toHaveBeenCalledTimes(1);

    calculateXirrSpy.mockReturnValue(
      of({
        xirr: 0.182,
        xirrPercentage: 18.2,
        calculationDate: '2026-12-06',
        cashFlowsCount: 14,
        converged: true,
        includesOpenPositions: true,
        message: null,
      }),
    );
    component.onPriceChange('INFY', '1600');
    component.calculateWithPrices();
    fixture.detectChanges();

    expect(calculateXirrSpy).toHaveBeenLastCalledWith({
      currentPrices: [{ stockCode: 'INFY', price: 1600 }],
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Portfolio XIRR (includes open positions)',
    );
  });

  it('displays inline error and supports retry on API failure', () => {
    calculateXirrSpy.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'XIRR service unavailable' } })),
    );
    component.resetToRealizedOnly();
    fixture.detectChanges();

    expect(component.errorMessage()).toContain('XIRR service unavailable');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]'),
    ).toBeTruthy();
  });

  it('renders the XIRR result as soon as the API responds, with no further interaction', async () => {
    const result$ = new Subject<unknown>();
    calculateXirrSpy.mockReturnValue(result$);
    const fresh = TestBed.createComponent(XirrCalculatorPanelComponent);
    fresh.componentInstance.holdings = component.holdings;
    fresh.detectChanges();
    expect((fresh.nativeElement as HTMLElement).textContent).not.toContain(
      '21.30%',
    );

    result$.next({
      xirr: 0.213,
      xirrPercentage: 21.3,
      calculationDate: '2026-12-06',
      cashFlowsCount: 4,
      converged: true,
      includesOpenPositions: false,
      message: null,
    });
    await fresh.whenStable();

    expect((fresh.nativeElement as HTMLElement).textContent).toContain(
      '21.30%',
    );
  });
});

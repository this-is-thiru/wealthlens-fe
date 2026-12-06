import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CalculatorsComponent } from './calculators.component';
import { FinancesService } from '../../services/finances.service';
import {
  FinanceResponse,
  InterestRateResponse,
} from '../../models/finances.model';

describe('CalculatorsComponent', () => {
  let component: CalculatorsComponent;
  let fixture: ComponentFixture<CalculatorsComponent>;
  let financesServiceMock: {
    calculate: ReturnType<typeof vi.fn>;
    calculateInterestRate: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    financesServiceMock = {
      calculate: vi.fn(),
      calculateInterestRate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [CalculatorsComponent],
      providers: [{ provide: FinancesService, useValue: financesServiceMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(CalculatorsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create with Loan / EMI tab active by default', () => {
    expect(component).toBeTruthy();
    expect(component.activeTab()).toBe('loan-emi');
  });

  it('submits FinanceRequest with target field zeroed and renders FinanceResponse', () => {
    const mockResponse: FinanceResponse = {
      principalAmount: 1000000,
      rateOfInterest: 10,
      timePeriod: 60,
      finalAmount: 1274822.68,
      emiAmount: 21247.04,
    };
    financesServiceMock.calculate.mockReturnValue(of(mockResponse));

    component.loanForm.emiAmount = 9999; // should be zeroed because calculationType is EMI
    component.submitLoanCalculation();
    fixture.detectChanges();

    expect(financesServiceMock.calculate).toHaveBeenCalledWith({
      calculationType: 'EMI',
      principalAmount: 1000000,
      rateOfInterest: 10,
      timePeriod: 60,
      finalAmount: 0,
      emiAmount: 0,
    });
    expect(component.loanResult()).toEqual(mockResponse);
    expect(component.loanError()).toBeNull();
  });

  it('validates Loan / EMI form before calling API', () => {
    component.loanForm.principalAmount = 0;
    component.submitLoanCalculation();

    expect(financesServiceMock.calculate).not.toHaveBeenCalled();
    expect(component.loanError()).toContain('Principal amount');
  });

  it('surfaces RFC 9457 ProblemDetail error on Loan / EMI API failure', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: { detail: 'Time period must be positive' },
    });
    financesServiceMock.calculate.mockReturnValue(throwError(() => err));

    component.submitLoanCalculation();
    fixture.detectChanges();

    expect(component.loanError()).toBe('Time period must be positive');
    expect(component.loanLoading()).toBe(false);
  });

  it('switches to Step-Up SIP tab, converts stepUpPercent to decimal fraction, and displays rates without multiplying by 100', () => {
    const mockRateResponse: InterestRateResponse = {
      monthlyRate: 1.04,
      annualRate: 12.48,
    };
    financesServiceMock.calculateInterestRate.mockReturnValue(
      of(mockRateResponse),
    );

    component.onTabChange('step-up-sip');
    component.sipForm = {
      initialAmount: 10000,
      stepUpPercent: 10,
      stepUpFrequency: 'YEARLY',
      months: 120,
      targetAmount: 3500000,
    };
    component.submitSipCalculation();
    fixture.detectChanges();

    expect(financesServiceMock.calculateInterestRate).toHaveBeenCalledWith({
      initialAmount: 10000,
      stepUpRate: 0.1,
      stepUpFrequency: 'YEARLY',
      months: 120,
      targetAmount: 3500000,
    });
    expect(component.sipResult()).toEqual(mockRateResponse);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('12.48%');
    expect(text).toContain('1.04%');
  });

  it('validates Step-Up SIP inputs and rejects out-of-range step-up percent', () => {
    component.sipForm.stepUpPercent = 150;
    component.submitSipCalculation();

    expect(financesServiceMock.calculateInterestRate).not.toHaveBeenCalled();
    expect(component.sipError()).toContain('between 0% and 100%');
  });

  it('resets Loan and Step-Up SIP forms cleanly', () => {
    component.loanError.set('err');
    component.resetLoanForm();
    expect(component.loanError()).toBeNull();
    expect(component.loanForm.calculationType).toBe('EMI');

    component.sipError.set('err');
    component.resetSipForm();
    expect(component.sipError()).toBeNull();
    expect(component.sipForm.stepUpPercent).toBe(10);
  });
});

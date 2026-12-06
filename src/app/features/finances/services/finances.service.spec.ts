import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { BaseurlService } from '@core/services/baseurl.service';
import { FinancesService } from './finances.service';
import { percentToFraction } from '../models/finances.model';

describe('FinancesService', () => {
  let service: FinancesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        FinancesService,
        {
          provide: BaseurlService,
          useValue: { getBaseUrl: () => 'http://localhost:8080' },
        },
      ],
    });

    service = TestBed.inject(FinancesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('converts step-up percentage to backend decimal fraction accurately', () => {
    expect(percentToFraction(10)).toBe(0.1);
    expect(percentToFraction(12.5)).toBe(0.125);
    expect(percentToFraction(0)).toBe(0);
    expect(percentToFraction(-5)).toBe(0);
  });

  it('POSTs FinanceRequest to /api/v1/public/finances/calculate', () => {
    let emi = 0;
    service
      .calculate({
        calculationType: 'EMI',
        principalAmount: 1000000,
        rateOfInterest: 10,
        timePeriod: 60,
        finalAmount: 0,
        emiAmount: 0,
      })
      .subscribe((res) => (emi = res.emiAmount));

    const req = httpMock.expectOne(
      'http://localhost:8080/api/v1/public/finances/calculate',
    );
    expect(req.request.method).toBe('POST');
    req.flush({
      principalAmount: 1000000,
      rateOfInterest: 10,
      timePeriod: 60,
      finalAmount: 1274820,
      emiAmount: 21247,
    });
    expect(emi).toBe(21247);
  });

  it('POSTs StepUpSIPRequest to /api/v1/public/finances/interest-rate', () => {
    let annual = 0;
    service
      .calculateInterestRate({
        initialAmount: 10000,
        stepUpRate: 0.1,
        stepUpFrequency: 'YEARLY',
        months: 120,
        targetAmount: 3500000,
      })
      .subscribe((res) => (annual = res.annualRate));

    const req = httpMock.expectOne(
      'http://localhost:8080/api/v1/public/finances/interest-rate',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body.stepUpRate).toBe(0.1);
    req.flush({ monthlyRate: 1.04, annualRate: 12.48 });
    expect(annual).toBe(12.48);
  });
});

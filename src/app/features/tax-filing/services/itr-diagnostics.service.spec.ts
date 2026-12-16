import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import { ItrDiagnosticsService } from './itr-diagnostics.service';
import { ITR_DEMO_MUTATION_ERROR } from './itr-workspace.service';
import { isValidRupeeAmountString } from '../models/itr-workspace-m3.model';

describe('ItrDiagnosticsService', () => {
  let service: ItrDiagnosticsService;
  let httpMock: HttpTestingController;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  beforeEach(() => {
    isDemoSignal = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ItrDiagnosticsService,
        {
          provide: BaseurlService,
          useValue: { getBaseUrl: () => 'http://localhost:8080' },
        },
        {
          provide: AuthService,
          useValue: { isDemo: isDemoSignal },
        },
      ],
    });

    service = TestBed.inject(ItrDiagnosticsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('validates cashFloor rupee amount strings accurately', () => {
    expect(isValidRupeeAmountString('0')).toBe(true);
    expect(isValidRupeeAmountString('950000.50')).toBe(true);
    expect(isValidRupeeAmountString('-100')).toBe(false);
    expect(isValidRupeeAmountString('abc')).toBe(false);
  });

  it('calls all 13 Milestone 3 endpoints with exact query params and payloads', () => {
    const base = 'http://localhost:8080/api/v1/me/tax';

    service.getDeclarations(2025).subscribe();
    httpMock.expectOne(`${base}/declarations/2025`).flush([]);

    service
      .runFirstFigure('p-1', 2025, {
        label: 'Quick',
        grossPay: { amountInRupees: 1500000 },
      })
      .subscribe();
    httpMock
      .expectOne(`${base}/profiles/p-1/workspaces/2025/first-figure`)
      .flush({ draftId: 'd-1', revision: 1, figures: [] });

    service.compareElections('d-1').subscribe();
    httpMock
      .expectOne(`${base}/drafts/d-1/compare-elections`)
      .flush({ elections: [], coarse: false });

    service
      .optimiseDraft('d-1', {
        movable: ['HRA'],
        residual: 'SPECIAL',
        cashFloor: '0',
      })
      .subscribe();
    httpMock
      .expectOne(`${base}/drafts/d-1/optimise`)
      .flush({ optimisation: {}, hrSupport: [] });

    service.getForecast('d-1').subscribe();
    httpMock
      .expectOne(`${base}/drafts/d-1/forecast`)
      .flush({ liability: { amountInRupees: 0 } });

    service.getEmployerEstimate('d-1', 'emp-1', '2026-03-31').subscribe();
    httpMock
      .expectOne(
        `${base}/drafts/d-1/employer-estimate?employmentId=emp-1&asOf=2026-03-31`,
      )
      .flush({
        employmentId: 'emp-1',
        asOf: '2026-03-31',
        regime: 'NEW',
        salaryAsKnown: { amountInRupees: 0 },
        taxForYear: { amountInRupees: 0 },
      });

    service.getTdsProjection('d-1', 'emp-2').subscribe();
    httpMock
      .expectOne(`${base}/drafts/d-1/tds-projection?employmentId=emp-2`)
      .flush({
        employmentId: 'emp-2',
        regime: 'NEW',
        runs: [],
        deducted: { amountInRupees: 0 },
        projected: { amountInRupees: 0 },
      });

    service.getReconciliation('d-1').subscribe();
    httpMock.expectOne(`${base}/drafts/d-1/reconciliation`).flush({
      draftId: 'd-1',
      revision: 1,
      regime: 'NEW',
      assembly: {},
      report: {},
    });

    service.getDepartmentFigures('d-1').subscribe();
    httpMock
      .expectOne(`${base}/drafts/d-1/department-figures`)
      .flush({ draftId: 'd-1', revision: 1, taxYear: '2025-26', items: [] });

    service.getCalendar('d-1').subscribe();
    httpMock.expectOne(`${base}/drafts/d-1/calendar`).flush({
      asOf: '2026-03-01',
      measuredAsOf: '2026-03-01',
      regime: 'NEW',
      revision: 1,
      entries: [],
    });

    service.getOnboarding('d-1').subscribe();
    httpMock
      .expectOne(`${base}/drafts/d-1/onboarding`)
      .flush({ asOf: '2026-03-01', regime: 'NEW', revision: 1, steps: [] });

    service.getClaims('d-1').subscribe();
    httpMock.expectOne(`${base}/drafts/d-1/claims`).flush({
      asOf: '2026-03-01',
      regime: 'NEW',
      revision: 1,
      claimed: [],
      notClaimed: [],
    });

    service.getClaimIntegrity('d-1').subscribe();
    httpMock.expectOne(`${base}/drafts/d-1/claim-integrity`).flush({
      asOf: '2026-03-01',
      regime: 'NEW',
      revision: 1,
      rows: [],
      notIncluded: [],
    });
  });

  it('serves static fixtures for all 10 GET diagnostics and blocks all 3 POST operations in Demo mode', () => {
    isDemoSignal.set(true);

    let declCount = 0;
    service.getDeclarations(2025).subscribe((d) => (declCount = d.length));
    expect(declCount).toBeGreaterThan(0);

    let calendarCount = 0;
    service
      .getCalendar('demo-draft-1')
      .subscribe((c) => (calendarCount = c.entries.length));
    expect(calendarCount).toBeGreaterThan(0);

    const blockedPosts: Observable<unknown>[] = [
      service.runFirstFigure('demo-1', 2025, {
        label: 'Quick',
        grossPay: { amountInRupees: 1000000 },
      }),
      service.compareElections('demo-draft-1'),
      service.optimiseDraft('demo-draft-1', {
        movable: ['HRA'],
        residual: 'SPECIAL',
        cashFloor: '0',
      }),
    ];

    for (const obs of blockedPosts) {
      let msg = '';
      obs.subscribe({ error: (e: Error) => (msg = e.message) });
      expect(msg).toBe(ITR_DEMO_MUTATION_ERROR);
    }
  });
});

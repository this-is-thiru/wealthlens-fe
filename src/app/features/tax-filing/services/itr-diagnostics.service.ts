import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import { ITR_DEMO_MUTATION_ERROR } from './itr-workspace.service';
import {
  DeclarationQuestion,
  DepartmentFigures,
  DraftCalendar,
  DraftClaimIntegrity,
  DraftClaims,
  DraftElectionComparison,
  DraftFirstFigure,
  DraftFirstFigureRequest,
  DraftForecast,
  DraftOnboarding,
  DraftOptimisation,
  DraftOptimisationRequest,
  DraftReconciliation,
  EmployerEstimate,
  TdsProjection,
} from '../models/itr-workspace-m3.model';

const DEMO_DECLARATIONS: DeclarationQuestion[] = [
  {
    code: 'FOREIGN_ASSETS',
    question:
      'Did you hold any foreign assets or foreign bank accounts during the year?',
  },
  {
    code: 'UNLISTED_EQUITY',
    question:
      'Did you hold shares in an unlisted company during the financial year?',
  },
];

const DEMO_FORECAST: DraftForecast = {
  liability: { amountInRupees: 106600 },
  byEmployer: { amountInRupees: 98000 },
  byEmployerBasis: 'PROJECTED',
  byEmployment: [
    { employmentId: 'demo-emp-1', amount: { amountInRupees: 98000 } },
  ],
  otherCredits: { amountInRupees: 0 },
  rounding: { amountInRupees: 0 },
  net: { amountInRupees: 8600 },
  settlement: 'PAYABLE_NOW',
  payableBy: '2026-07-31',
  interestOnRefund: [],
  regime: 'NEW_TAX_REGIME',
  asOf: '2026-03-01',
  revision: 2,
  notIncluded: ['Interest income not yet entered (demo)'],
  drivers: [],
};

const DEMO_EMPLOYER_ESTIMATE: EmployerEstimate = {
  employmentId: 'demo-emp-1',
  asOf: '2026-03-31',
  regime: 'NEW_TAX_REGIME',
  salaryAsKnown: { amountInRupees: 1450000 },
  taxForYear: { amountInRupees: 106600 },
};

const DEMO_TDS_PROJECTION: TdsProjection = {
  employmentId: 'demo-emp-1',
  regime: 'NEW_TAX_REGIME',
  runs: [
    {
      month: '2026-02',
      on: '2026-02-28',
      source: 'PROJECTED',
      deductibleForYear: { amountInRupees: 106600 },
      deductedBefore: { amountInRupees: 88000 },
    },
    {
      month: '2026-03',
      on: '2026-03-31',
      source: 'PROJECTED',
      deductibleForYear: { amountInRupees: 106600 },
      deductedBefore: { amountInRupees: 97300 },
    },
  ],
  deducted: { amountInRupees: 88000 },
  projected: { amountInRupees: 18600 },
};

const DEMO_RECONCILIATION: DraftReconciliation = {
  draftId: 'demo-draft-1',
  revision: 2,
  regime: 'NEW_TAX_REGIME',
  assembly: { sources: ['DRAFT', 'DEMO_SAMPLE'] },
  report: { status: 'BALANCED', differences: 0 },
};

const DEMO_DEPARTMENT_FIGURES: DepartmentFigures = {
  draftId: 'demo-draft-1',
  revision: 2,
  taxYear: '2025-26',
  statement: null,
  items: [],
};

const DEMO_CALENDAR: DraftCalendar = {
  asOf: '2026-03-01',
  measuredAsOf: '2026-03-01',
  regime: 'NEW_TAX_REGIME',
  revision: 2,
  entries: [
    {
      on: '2026-03-15',
      kind: 'ADVANCE_TAX_INSTALMENT',
      rule: 'Advance Tax Q4 (100%)',
      amountToPay: { amountInRupees: 8600 },
      paidByThen: { amountInRupees: 98000 },
      costOfMissing: { amountInRupees: 86 },
    },
    {
      on: '2026-07-31',
      kind: 'RETURN_DUE',
      rule: 'Original ITR Filing Due Date',
      amountToPay: null,
      paidByThen: null,
      costOfMissing: { amountInRupees: 5000 },
      note: 'Sample date. The Department can extend it.',
    },
  ],
  notIncluded: [],
};

const DEMO_ONBOARDING: DraftOnboarding = {
  asOf: '2026-03-01',
  regime: 'NEW_TAX_REGIME',
  revision: 2,
  steps: [
    { step: 'SALARY_ENTERED', answered: true },
    { step: 'DECLARATIONS_ANSWERED', answered: false },
  ],
  next: 'DECLARATIONS_ANSWERED',
};

const DEMO_CLAIMS: DraftClaims = {
  asOf: '2026-03-01',
  regime: 'NEW_TAX_REGIME',
  revision: 2,
  claimed: [
    {
      playbook: {
        rule: 'SAL-STD-DED',
        plainName: 'Standard Deduction (Salary)',
      },
      allowed: { amountInRupees: 75000 },
    },
  ],
  notClaimed: [
    {
      playbook: { rule: 'DED-80CCD2', plainName: 'Employer NPS Contribution' },
      allowed: { amountInRupees: 0 },
    },
  ],
  notIncluded: [],
};

const DEMO_CLAIM_INTEGRITY: DraftClaimIntegrity = {
  asOf: '2026-03-01',
  regime: 'NEW_TAX_REGIME',
  revision: 2,
  rows: [
    {
      rule: 'SAL-STD-DED',
      allowed: { amountInRupees: 75000 },
      evidenced: { amountInRupees: 75000 },
      gap: { amountInRupees: 0 },
      limitedBy: null,
      says: [],
    },
  ],
  notIncluded: ['Demo sample integrity preview'],
};

@Injectable({
  providedIn: 'root',
})
export class ItrDiagnosticsService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/tax`;
  }

  // -------------------------------------------------------------------------
  // 1. Planning & Optimiser (1 GET + 3 POST)
  // -------------------------------------------------------------------------

  getDeclarations(taxYear: number): Observable<DeclarationQuestion[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_DECLARATIONS.map((d) => ({ ...d })));
    }
    return this.http.get<DeclarationQuestion[]>(
      `${this.baseUrl}/declarations/${encodeURIComponent(String(taxYear))}`,
    );
  }

  runFirstFigure(
    profileId: string,
    taxYear: number,
    request: DraftFirstFigureRequest,
  ): Observable<DraftFirstFigure> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<DraftFirstFigure>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/workspaces/${encodeURIComponent(String(taxYear))}/first-figure`,
      request,
    );
  }

  compareElections(draftId: string): Observable<DraftElectionComparison> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<DraftElectionComparison>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/compare-elections`,
      {},
    );
  }

  optimiseDraft(
    draftId: string,
    request: DraftOptimisationRequest,
  ): Observable<DraftOptimisation> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<DraftOptimisation>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/optimise`,
      request,
    );
  }

  // -------------------------------------------------------------------------
  // 2. Forecast & TDS (3 GET)
  // -------------------------------------------------------------------------

  getForecast(draftId: string): Observable<DraftForecast> {
    if (this.authService.isDemo()) {
      return of({ ...DEMO_FORECAST });
    }
    return this.http.get<DraftForecast>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/forecast`,
    );
  }

  getEmployerEstimate(
    draftId: string,
    employmentId: string,
    asOf?: string,
  ): Observable<EmployerEstimate> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_EMPLOYER_ESTIMATE,
        employmentId,
        asOf: asOf || DEMO_EMPLOYER_ESTIMATE.asOf,
      });
    }
    let params = new HttpParams().set('employmentId', employmentId.trim());
    if (asOf?.trim()) {
      params = params.set('asOf', asOf.trim());
    }
    return this.http.get<EmployerEstimate>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/employer-estimate`,
      { params },
    );
  }

  getTdsProjection(
    draftId: string,
    employmentId: string,
  ): Observable<TdsProjection> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_TDS_PROJECTION,
        employmentId,
        runs: DEMO_TDS_PROJECTION.runs.map((r) => ({ ...r })),
      });
    }
    const params = new HttpParams().set('employmentId', employmentId.trim());
    return this.http.get<TdsProjection>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/tds-projection`,
      { params },
    );
  }

  // -------------------------------------------------------------------------
  // 3. Reconciliation & Department Figures (2 GET)
  // -------------------------------------------------------------------------

  getReconciliation(draftId: string): Observable<DraftReconciliation> {
    if (this.authService.isDemo()) {
      return of({ ...DEMO_RECONCILIATION, draftId });
    }
    return this.http.get<DraftReconciliation>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/reconciliation`,
    );
  }

  getDepartmentFigures(draftId: string): Observable<DepartmentFigures> {
    if (this.authService.isDemo()) {
      return of({ ...DEMO_DEPARTMENT_FIGURES, draftId });
    }
    return this.http.get<DepartmentFigures>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/department-figures`,
    );
  }

  // -------------------------------------------------------------------------
  // 4. Calendar, Onboarding, Claims & Claim Integrity (4 GET)
  // -------------------------------------------------------------------------

  getCalendar(draftId: string): Observable<DraftCalendar> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_CALENDAR,
        entries: DEMO_CALENDAR.entries.map((e) => ({ ...e })),
      });
    }
    return this.http.get<DraftCalendar>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/calendar`,
    );
  }

  getOnboarding(draftId: string): Observable<DraftOnboarding> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_ONBOARDING,
        steps: DEMO_ONBOARDING.steps.map((s) => ({ ...s })),
      });
    }
    return this.http.get<DraftOnboarding>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/onboarding`,
    );
  }

  getClaims(draftId: string): Observable<DraftClaims> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_CLAIMS,
        claimed: DEMO_CLAIMS.claimed.map((c) => ({ ...c })),
        notClaimed: DEMO_CLAIMS.notClaimed.map((c) => ({ ...c })),
      });
    }
    return this.http.get<DraftClaims>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/claims`,
    );
  }

  getClaimIntegrity(draftId: string): Observable<DraftClaimIntegrity> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_CLAIM_INTEGRITY,
        rows: DEMO_CLAIM_INTEGRITY.rows.map((r) => ({ ...r })),
      });
    }
    return this.http.get<DraftClaimIntegrity>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/claim-integrity`,
    );
  }
}

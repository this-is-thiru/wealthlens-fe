import { inject, Injectable } from '@angular/core';
import {
  HttpClient,
  HttpHeaders,
  HttpParams,
  HttpResponse,
} from '@angular/common/http';
import { map, Observable, of, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  ComputationListing,
  DraftCompleteness,
  DraftComputationView,
  DraftComputeRequest,
  DraftDocumentChecklist,
  DraftRegimeComparison,
  DraftStatusRequest,
  DraftView,
  DraftWithEtag,
  ErasureReceipt,
  isValidRevisionEtag,
  ItrFormChoice,
  ItrFormRequest,
  NewDraftRequest,
  PagedModel,
  resolveDraftEtag,
  RevisionResponse,
  WorkspaceResponse,
} from '../models/itr-workspace.model';

export const ITR_DEMO_MUTATION_ERROR =
  'Changes cannot be saved in Demo mode. Sign in with your account to perform this action.';

const DEMO_WORKSPACE: WorkspaceResponse = {
  id: 'demo-ws-2025',
  profileId: 'demo-profile-1',
  taxYearStart: 2025,
  primaryDraftId: 'demo-draft-1',
};

const DEMO_DRAFTS: DraftView[] = [
  {
    id: 'demo-draft-1',
    workspaceId: 'demo-ws-2025',
    label: 'Original FY 2025-26 (Demo)',
    status: 'DRAFT',
    revision: 2,
    regimeElection: 'NEW_TAX_REGIME',
    inputs: {
      salary: { grossSalaryInRupees: 1450000 },
      deductions: { standardDeductionInRupees: 75000 },
    },
    staleness: null,
  },
];

const DEMO_REVISIONS: PagedModel<RevisionResponse> = {
  content: [
    {
      revisionNumber: 2,
      changedBy: 'demo@wealthlens.com',
      reopened: false,
      importedFrom: null,
    },
    {
      revisionNumber: 1,
      changedBy: 'demo@wealthlens.com',
      reopened: false,
      importedFrom: null,
    },
  ],
  page: { size: 10, number: 0, totalElements: 2, totalPages: 1 },
};

const DEMO_COMPLETENESS: DraftCompleteness = {
  asOf: '2026-03-31',
  regime: 'NEW_TAX_REGIME',
  revision: 2,
  top: [
    {
      rule: '80CCD(2) Employer NPS',
      direction: 'REDUCES',
      counted: { amountInRupees: 0 },
      room: { amountInRupees: 100000 },
      rentNeeded: null,
      location: null,
      worth: { amountInRupees: 20800 },
    },
  ],
  others: [],
  topWorth: { amountInRupees: 20800 },
  notIncluded: ['Foreign assets & capital gains schedules outside demo'],
};

const DEMO_CHECKLIST: DraftDocumentChecklist = {
  asOf: '2026-03-31',
  regime: 'NEW_TAX_REGIME',
  revision: 2,
  claims: [
    {
      rule: 'SALARY',
      plainName: 'Salary Income & TDS',
      documents: [
        {
          name: 'Form 16 (Part A & B)',
          closedBy: 'Employer-issued Form 16 for FY 2025-26',
          from: 'Employer',
          askFor: 'Request Form 16 Part A & B from payroll',
          state: 'NOT_HELD',
          outstanding: { amount: { amountInRupees: 1450000 }, months: null },
          says: 'Upload or retain Form 16 before filing your return.',
        },
      ],
    },
  ],
  notIncluded: [],
};

const DEMO_COMPUTATIONS: PagedModel<ComputationListing> = {
  content: [
    {
      receipt: 'DEMO-RCPT-2025-001',
      taxYear: '2025-26',
      draftLabel: 'Original FY 2025-26 (Demo)',
      revision: 2,
      regime: 'NEW_TAX_REGIME',
      computedAt: '2026-03-15T10:30:00Z',
    },
  ],
  page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
};

const DEMO_COMPUTATION_VIEW: DraftComputationView = {
  tax: {
    regime: 'NEW_TAX_REGIME',
    computationId: 'demo-computation-1',
    receipt: 'DEMO-RCPT-2025-001',
    taxYear: '2025-26',
    totalIncome: { amountInRupees: 1375000 },
    bill: { amountInRupees: 106600 },
    credits: { amountInRupees: 98000 },
    finalAmount: { amountInRupees: 8600 },
    chapterEight: { amountInRupees: 0 },
    otherHeads: { amountInRupees: 0 },
    advanceTax: null,
    interestAndFees: [],
    interestOnRefund: [],
    notices: [],
  },
  draftId: 'demo-draft-1',
  revision: 2,
  capitalGainsIncluded: true,
  coarse: false,
  band: null,
  notIncluded: ['Demo sample computation — sign in for live filing'],
};

@Injectable({
  providedIn: 'root',
})
export class ItrWorkspaceService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/tax`;
  }

  // -------------------------------------------------------------------------
  // 1. Workspaces & Drafts (DraftController — 9 endpoints)
  // -------------------------------------------------------------------------

  getWorkspace(
    profileId: string,
    taxYear: number,
  ): Observable<WorkspaceResponse> {
    if (this.authService.isDemo()) {
      return of({ ...DEMO_WORKSPACE, profileId, taxYearStart: taxYear });
    }
    return this.http.get<WorkspaceResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/workspaces/${encodeURIComponent(String(taxYear))}`,
    );
  }

  listDrafts(profileId: string, taxYear: number): Observable<DraftView[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_DRAFTS.map((d) => ({ ...d, inputs: { ...d.inputs } })));
    }
    return this.http.get<DraftView[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/workspaces/${encodeURIComponent(String(taxYear))}/drafts`,
    );
  }

  createDraft(
    profileId: string,
    taxYear: number,
    request: NewDraftRequest,
  ): Observable<DraftWithEtag> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http
      .post<DraftView>(
        `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/workspaces/${encodeURIComponent(String(taxYear))}/drafts`,
        { label: request.label.trim() },
        { observe: 'response' },
      )
      .pipe(map((res) => this.extractDraftWithEtag(res)));
  }

  getDraft(draftId: string): Observable<DraftWithEtag> {
    if (this.authService.isDemo()) {
      const match = DEMO_DRAFTS.find((d) => d.id === draftId) ?? DEMO_DRAFTS[0];
      const copy: DraftView = { ...match, inputs: { ...match.inputs } };
      return of({ draft: copy, etag: resolveDraftEtag(null, copy.revision) });
    }
    return this.http
      .get<DraftView>(`${this.baseUrl}/drafts/${encodeURIComponent(draftId)}`, {
        observe: 'response',
      })
      .pipe(map((res) => this.extractDraftWithEtag(res)));
  }

  patchDraft(
    draftId: string,
    ifMatchEtag: string,
    inputsPatch: Record<string, unknown>,
  ): Observable<DraftWithEtag> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    const trimmedEtag = ifMatchEtag?.trim();
    if (!isValidRevisionEtag(trimmedEtag)) {
      return throwError(
        () =>
          new Error(
            'Invalid revision ETag. Expected quoted format "rev-N". Reload the draft and try again.',
          ),
      );
    }
    const headers = new HttpHeaders({ 'If-Match': trimmedEtag });
    return this.http
      .patch<DraftView>(
        `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}`,
        inputsPatch,
        { headers, observe: 'response' },
      )
      .pipe(map((res) => this.extractDraftWithEtag(res)));
  }

  updateDraftStatus(
    draftId: string,
    request: DraftStatusRequest,
  ): Observable<DraftWithEtag> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    const payload: DraftStatusRequest = {
      status: request.status,
      ...(request.regimeCode?.trim()
        ? { regimeCode: request.regimeCode.trim() }
        : {}),
    };
    return this.http
      .post<DraftView>(
        `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/status`,
        payload,
        { observe: 'response' },
      )
      .pipe(map((res) => this.extractDraftWithEtag(res)));
  }

  setPrimaryDraft(draftId: string): Observable<WorkspaceResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<WorkspaceResponse>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/primary`,
      {},
    );
  }

  listRevisions(
    draftId: string,
    page = 0,
    size = 10,
  ): Observable<PagedModel<RevisionResponse>> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_REVISIONS,
        content: DEMO_REVISIONS.content.map((r) => ({ ...r })),
      });
    }
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedModel<RevisionResponse>>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/revisions`,
      { params },
    );
  }

  getRevisionSnapshot(
    draftId: string,
    revisionNumber: number,
  ): Observable<Record<string, unknown>> {
    if (this.authService.isDemo()) {
      return of({ ...DEMO_DRAFTS[0].inputs, _demoRevision: revisionNumber });
    }
    return this.http.get<Record<string, unknown>>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/revisions/${encodeURIComponent(String(revisionNumber))}`,
    );
  }

  // -------------------------------------------------------------------------
  // 2. Computation, Regimes, ITR Form, Readiness & Reports (8 endpoints)
  // -------------------------------------------------------------------------

  computeDraft(
    draftId: string,
    request: DraftComputeRequest = {},
  ): Observable<DraftComputationView> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<DraftComputationView>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/compute`,
      request,
    );
  }

  compareRegimes(draftId: string): Observable<DraftRegimeComparison> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<DraftRegimeComparison>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/compare-regimes`,
      {},
    );
  }

  determineItrForm(
    draftId: string,
    request: ItrFormRequest,
  ): Observable<ItrFormChoice> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<ItrFormChoice>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/itr-form`,
      request,
    );
  }

  getCompleteness(draftId: string): Observable<DraftCompleteness> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_COMPLETENESS,
        top: DEMO_COMPLETENESS.top.map((i) => ({ ...i })),
      });
    }
    return this.http.get<DraftCompleteness>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/completeness`,
    );
  }

  getDocumentChecklist(draftId: string): Observable<DraftDocumentChecklist> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_CHECKLIST,
        claims: DEMO_CHECKLIST.claims.map((c) => ({
          ...c,
          documents: c.documents.map((d) => ({ ...d })),
        })),
      });
    }
    return this.http.get<DraftDocumentChecklist>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/document-checklist`,
    );
  }

  listComputations(
    profileId: string,
    page = 0,
    size = 10,
  ): Observable<PagedModel<ComputationListing>> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_COMPUTATIONS,
        content: DEMO_COMPUTATIONS.content.map((c) => ({ ...c })),
      });
    }
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedModel<ComputationListing>>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/computations`,
      { params },
    );
  }

  getComputationByReceipt(receipt: string): Observable<DraftComputationView> {
    if (this.authService.isDemo()) {
      return of({ ...DEMO_COMPUTATION_VIEW });
    }
    return this.http.get<DraftComputationView>(
      `${this.baseUrl}/computations/${encodeURIComponent(receipt)}`,
    );
  }

  downloadComputationReportPdf(receipt: string): Observable<Blob> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.get(
      `${this.baseUrl}/computations/${encodeURIComponent(receipt)}/report`,
      { responseType: 'blob' },
    );
  }

  // -------------------------------------------------------------------------
  // 3. Profile Erasure Safeguard (ErasureController — 1 endpoint)
  // -------------------------------------------------------------------------

  /**
   * Initiates irreversible DPDP profile erasure (`202 Accepted` -> `ErasureReceipt`).
   * Strictly non-retrying and blocked in Demo mode.
   */
  requestProfileErasure(profileId: string): Observable<ErasureReceipt> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<ErasureReceipt>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/erasure`,
      {},
    );
  }

  private extractDraftWithEtag(res: HttpResponse<DraftView>): DraftWithEtag {
    const draft = res.body as DraftView;
    const etag = resolveDraftEtag(res.headers.get('ETag'), draft.revision);
    return { draft, etag };
  }
}

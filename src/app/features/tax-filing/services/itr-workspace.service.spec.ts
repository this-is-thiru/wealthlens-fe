import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  ITR_DEMO_MUTATION_ERROR,
  ItrWorkspaceService,
} from './itr-workspace.service';
import {
  DraftView,
  formatRevisionEtag,
  getAllowedStatusTransitions,
  isDraftEditable,
  isValidRevisionEtag,
  parseDraftConflict,
} from '../models/itr-workspace.model';

describe('ItrWorkspaceService', () => {
  let service: ItrWorkspaceService;
  let httpMock: HttpTestingController;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const sampleDraft: DraftView = {
    id: 'draft-1',
    workspaceId: 'ws-1',
    label: 'Original FY 2025-26',
    status: 'DRAFT',
    revision: 3,
    regimeElection: 'NEW_TAX_REGIME',
    inputs: { salary: { basic: 100000 } },
    staleness: null,
  };

  beforeEach(() => {
    isDemoSignal = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ItrWorkspaceService,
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

    service = TestBed.inject(ItrWorkspaceService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('validates and formats quoted revision ETags strictly', () => {
    expect(formatRevisionEtag(3)).toBe('"rev-3"');
    expect(formatRevisionEtag(-1)).toBeNull();
    expect(isValidRevisionEtag('"rev-42"')).toBe(true);
    expect(isValidRevisionEtag('rev-42')).toBe(false);
    expect(isValidRevisionEtag('"v42"')).toBe(false);
    expect(isDraftEditable('DRAFT')).toBe(true);
    expect(isDraftEditable('READY')).toBe(true);
    expect(isDraftEditable('ACTED_ON')).toBe(false);
    expect(isDraftEditable('ARCHIVED')).toBe(false);
    expect(getAllowedStatusTransitions('READY')).toEqual([
      'DRAFT',
      'ACTED_ON',
      'ARCHIVED',
    ]);
  });

  it('prefers exposed ETag header on getDraft and falls back to DraftView.revision when absent', () => {
    let resultWithHeader: string | undefined;
    service.getDraft('draft-1').subscribe((res) => {
      resultWithHeader = res.etag;
    });
    const req1 = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1',
    );
    expect(req1.request.method).toBe('GET');
    req1.flush(sampleDraft, { headers: { ETag: '"rev-3"' } });
    expect(resultWithHeader).toBe('"rev-3"');

    let resultFallback: string | undefined;
    service.getDraft('draft-1').subscribe((res) => {
      resultFallback = res.etag;
    });
    const req2 = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1',
    );
    req2.flush(sampleDraft);
    expect(resultFallback).toBe('"rev-3"');
  });

  it('sends quoted If-Match header on patchDraft and rejects malformed ETags client-side', () => {
    let badErr: Error | undefined;
    service.patchDraft('draft-1', 'rev-3', []).subscribe({
      error: (err) => (badErr = err),
    });
    expect(badErr?.message).toContain('"rev-N"');

    let updatedEtag: string | undefined;
    service
      .patchDraft('draft-1', '"rev-3"', [
        { op: 'replace', path: '/filing/dueDate', value: '2027-07-31' },
      ])
      .subscribe((res) => {
        updatedEtag = res.etag;
      });
    const req = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1',
    );
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual([
      { op: 'replace', path: '/filing/dueDate', value: '2027-07-31' },
    ]);
    expect(req.request.headers.get('If-Match')).toBe('"rev-3"');
    req.flush(
      { ...sampleDraft, revision: 4 },
      { headers: { ETag: '"rev-4"' } },
    );
    expect(updatedEtag).toBe('"rev-4"');
  });

  it('preserves 409 Conflict DraftConflict body for parseDraftConflict', () => {
    let capturedErr: unknown;
    service.patchDraft('draft-1', '"rev-3"', []).subscribe({
      error: (err) => (capturedErr = err),
    });
    const req = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1',
    );
    req.flush(
      {
        message: 'Draft was modified at revision 5',
        current: { ...sampleDraft, revision: 5 },
        conflictingPaths: ['/salary/basic'],
      },
      { status: 409, statusText: 'Conflict', headers: { ETag: '"rev-5"' } },
    );

    expect(capturedErr).toBeInstanceOf(HttpErrorResponse);
    const conflict = parseDraftConflict(capturedErr);
    expect(conflict).not.toBeNull();
    expect(conflict?.current.revision).toBe(5);
    expect(conflict?.conflictingPaths).toEqual(['/salary/basic']);
    expect(conflict?.etag).toBe('"rev-5"');
  });

  it('calls workspace, drafts, status, primary, revisions, compute, regimes, itr-form, readiness, PDF, and erasure endpoints', () => {
    service.getWorkspace('p-1', 2025).subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/profiles/p-1/workspaces/2025',
      )
      .flush({
        id: 'ws-1',
        profileId: 'p-1',
        taxYearStart: 2025,
        primaryDraftId: null,
      });

    service.listDrafts('p-1', 2025).subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/profiles/p-1/workspaces/2025/drafts',
      )
      .flush([sampleDraft]);

    service.createDraft('p-1', 2025, { label: '  My Draft  ' }).subscribe();
    const createReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/profiles/p-1/workspaces/2025/drafts',
    );
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ label: 'My Draft' });
    createReq.flush(sampleDraft, { headers: { ETag: '"rev-3"' } });

    service
      .updateDraftStatus('draft-1', {
        status: 'ACTED_ON',
        regimeCode: 'NEW_TAX_REGIME',
      })
      .subscribe();
    const statusReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1/status',
    );
    expect(statusReq.request.body).toEqual({
      status: 'ACTED_ON',
      regimeCode: 'NEW_TAX_REGIME',
    });
    statusReq.flush(sampleDraft);

    service.setPrimaryDraft('draft-1').subscribe();
    httpMock
      .expectOne('http://localhost:8080/api/v1/me/tax/drafts/draft-1/primary')
      .flush({
        id: 'ws-1',
        profileId: 'p-1',
        taxYearStart: 2025,
        primaryDraftId: 'draft-1',
      });

    service.listRevisions('draft-1', 0, 10).subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/drafts/draft-1/revisions?page=0&size=10',
      )
      .flush({ content: [] });

    service.getRevisionSnapshot('draft-1', 2).subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/drafts/draft-1/revisions/2',
      )
      .flush({ salary: {} });

    service.computeDraft('draft-1', { regime: 'NEW_TAX_REGIME' }).subscribe();
    httpMock
      .expectOne('http://localhost:8080/api/v1/me/tax/drafts/draft-1/compute')
      .flush({
        tax: {},
        draftId: 'draft-1',
        revision: 3,
        capitalGainsIncluded: true,
        notIncluded: [],
      });

    service.compareRegimes('draft-1').subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/drafts/draft-1/compare-regimes',
      )
      .flush({
        chosen: 'NEW_TAX_REGIME',
        mode: 'DEFAULT',
        priced: [],
        coarse: false,
      });

    service
      .determineItrForm('draft-1', {
        regime: 'NEW_TAX_REGIME',
        returnKind: 'S263_1',
      })
      .subscribe();
    httpMock
      .expectOne('http://localhost:8080/api/v1/me/tax/drafts/draft-1/itr-form')
      .flush({
        taxYear: '2025-26',
        regime: 'NEW_TAX_REGIME',
        returnKind: 'S263_1',
        furnishing: [],
        verdicts: [],
        cells: [],
      });

    service.getCompleteness('draft-1').subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/drafts/draft-1/completeness',
      )
      .flush({
        asOf: '2026-03-31',
        regime: 'NEW_TAX_REGIME',
        revision: 3,
        top: [],
        others: [],
        topWorth: { amountInRupees: 0 },
        notIncluded: [],
      });

    service.getDocumentChecklist('draft-1').subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/drafts/draft-1/document-checklist',
      )
      .flush({
        asOf: '2026-03-31',
        regime: 'NEW_TAX_REGIME',
        revision: 3,
        claims: [],
        notIncluded: [],
      });

    service.listComputations('p-1', 0, 10).subscribe();
    httpMock
      .expectOne(
        'http://localhost:8080/api/v1/me/tax/profiles/p-1/computations?page=0&size=10',
      )
      .flush({ content: [] });

    service.getComputationByReceipt('RCPT-1').subscribe();
    httpMock
      .expectOne('http://localhost:8080/api/v1/me/tax/computations/RCPT-1')
      .flush({
        tax: {},
        draftId: 'draft-1',
        revision: 3,
        capitalGainsIncluded: false,
        notIncluded: [],
      });

    service.downloadComputationReportPdf('RCPT-1').subscribe();
    const pdfReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/computations/RCPT-1/report',
    );
    expect(pdfReq.request.responseType).toBe('blob');
    pdfReq.flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));

    service.requestProfileErasure('p-1').subscribe();
    const eraseReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/profiles/p-1/erasure',
    );
    expect(eraseReq.request.method).toBe('POST');
    eraseReq.flush(
      {
        profileId: 'p-1',
        requestedAt: '2026-12-06T14:20:00Z',
        eraseOn: '2027-12-06T14:20:00Z',
        erased: ['the profile'],
        heldUntilThen: 'DPDP r.8(3)',
        contact: 'privacy@wealthlens.com',
      },
      { status: 202, statusText: 'Accepted' },
    );
  });

  it('blocks all mutations in Demo mode with zero HTTP calls while serving read fixtures', () => {
    isDemoSignal.set(true);

    let wsId = '';
    service
      .getWorkspace('demo-profile-1', 2025)
      .subscribe((w) => (wsId = w.id));
    expect(wsId).toBe('demo-ws-2025');

    const blockedCalls: Observable<unknown>[] = [
      service.createDraft('demo-profile-1', 2025, { label: 'X' }),
      service.patchDraft('demo-draft-1', '"rev-2"', []),
      service.updateDraftStatus('demo-draft-1', { status: 'READY' }),
      service.setPrimaryDraft('demo-draft-1'),
      service.computeDraft('demo-draft-1'),
      service.compareRegimes('demo-draft-1'),
      service.determineItrForm('demo-draft-1'),
      service.downloadComputationReportPdf('DEMO-RCPT-2025-001'),
      service.requestProfileErasure('demo-profile-1'),
    ];

    for (const obs of blockedCalls) {
      let errMsg = '';
      obs.subscribe({ error: (e: Error) => (errMsg = e.message) });
      expect(errMsg).toBe(ITR_DEMO_MUTATION_ERROR);
    }
  });
});

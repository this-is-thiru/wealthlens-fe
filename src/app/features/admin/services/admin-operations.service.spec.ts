import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { BaseurlService } from '@core/services/baseurl.service';
import { AdminOperationsService } from './admin-operations.service';
import {
  GazetteCursorResponse,
  GazetteLeadResponse,
  JobFailureResponse,
  JobRunReceipt,
  PagedAdminResponse,
} from '../models/admin-operations.model';

describe('AdminOperationsService', () => {
  let service: AdminOperationsService;
  let http: HttpTestingController;
  const BASE = 'http://api.test';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(AdminOperationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('POSTs /api/v1/admin/tax/jobs/{name}/run and returns JobRunReceipt', () => {
    let receipt: JobRunReceipt | undefined;
    service.runTaxJob('staleness-sweep').subscribe((r) => (receipt = r));

    const req = http.expectOne(
      `${BASE}/api/v1/admin/tax/jobs/staleness-sweep/run`,
    );
    expect(req.request.method).toBe('POST');
    req.flush({ job: 'staleness-sweep', ran: true });

    expect(receipt).toEqual({ job: 'staleness-sweep', ran: true });
  });

  it('GETs paginated /api/v1/admin/tax/jobs/failures and DELETEs /failures/{id} encoded', () => {
    let page: PagedAdminResponse<JobFailureResponse> | undefined;
    service.getJobFailures(0, 10).subscribe((r) => (page = r));

    const getReq = http.expectOne(
      `${BASE}/api/v1/admin/tax/jobs/failures?page=0&size=10`,
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      content: [
        {
          id: 'fail/1',
          job: 'parse-documents',
          subject: 'doc-123',
          reason: 'PDF text truncated',
          failedAt: '2026-12-08T10:00:00',
        },
      ],
      page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
    });
    expect(page?.content.length).toBe(1);

    let dismissed = false;
    service.dismissJobFailure('fail/1').subscribe(() => (dismissed = true));
    const delReq = http.expectOne(
      `${BASE}/api/v1/admin/tax/jobs/failures/fail%2F1`,
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null, { status: 204, statusText: 'No Content' });
    expect(dismissed).toBe(true);
  });

  it('GETs paginated /api/v1/admin/tax/gazette-leads', () => {
    let page: PagedAdminResponse<GazetteLeadResponse> | undefined;
    service.getGazetteLeads(1, 20).subscribe((r) => (page = r));

    const req = http.expectOne(
      `${BASE}/api/v1/admin/tax/gazette-leads?page=1&size=20`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [],
      page: { size: 20, number: 1, totalElements: 0, totalPages: 0 },
    });

    expect(page?.page.number).toBe(1);
  });

  it('PUTs GazetteCursorRequest to /api/v1/admin/tax/gazette-cursor', () => {
    let response: GazetteCursorResponse | undefined;
    service
      .seedGazetteCursor({ year: 2026, lastNumber: 120 })
      .subscribe((r) => (response = r));

    const req = http.expectOne(`${BASE}/api/v1/admin/tax/gazette-cursor`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ year: 2026, lastNumber: 120 });

    const mock: GazetteCursorResponse = {
      id: 'cursor-1',
      year: 2026,
      lastNumber: 120,
      updatedAt: '2026-12-06T12:00:00',
      updatedBy: 'admin@wealthlens.com',
    };
    req.flush(mock);
    expect(response).toEqual(mock);
  });
});

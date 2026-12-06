import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { BaseurlService } from '@core/services/baseurl.service';
import { AdminPrivacyService } from './admin-privacy.service';

describe('AdminPrivacyService (10 DPDP Privacy @AdminApi endpoints)', () => {
  let service: AdminPrivacyService;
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
    service = TestBed.inject(AdminPrivacyService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calls GrievanceQueueController endpoints (GET /grievances and POST /grievances/{id}/answer)', () => {
    service.getUnansweredGrievances().subscribe();
    const listReq = http.expectOne(`${BASE}/api/v1/admin/privacy/grievances`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    service.answerGrievance('grv-42', { text: 'Resolved' }).subscribe();
    const ansReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/grievances/grv-42/answer`,
    );
    expect(ansReq.request.method).toBe('POST');
    expect(ansReq.request.body).toEqual({ text: 'Resolved' });
    ansReq.flush({});
  });

  it('calls AccountErasureAdminController endpoints (GET /erasure/users/{email} and POST /erasure/reapply)', () => {
    service.getErasureReceipt('user+1@test.com').subscribe();
    const getReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/erasure/users/user%2B1%40test.com`,
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush({});

    service
      .reapplyErasures({ snapshotTakenAt: '2026-12-06T20:00:00' })
      .subscribe();
    const postReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/erasure/reapply`,
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      snapshotTakenAt: '2026-12-06T20:00:00',
    });
    postReq.flush({
      snapshotTakenAt: '2026-12-06T20:00:00',
      accountsErased: [],
      accountsHeld: [],
      profiles: [],
    });
  });

  it('calls all 6 BreachNoticeController endpoints with exact paths and payloads', () => {
    service
      .postBreachNotice({
        text: {
          description: 'Desc',
          consequences: 'Cons',
          mitigation: 'Mit',
          safetyMeasures: 'Safe',
        },
        becameAwareAt: '2026-12-06T18:30:00',
        scope: 'LISTED',
        emails: ['a@test.com'],
      })
      .subscribe();
    const postReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/breach-notices`,
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body.becameAwareAt).toBe('2026-12-06T18:30:00');
    postReq.flush({ id: 'bn-1' });

    service.getBreachReport('bn-1').subscribe();
    const repReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/breach-notices/bn-1/report`,
    );
    expect(repReq.request.method).toBe('GET');
    repReq.flush({ breach: { id: 'bn-1' }, intimations: [] });

    service.markBoardFirstIntimated('bn-1').subscribe();
    const intReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/breach-notices/bn-1/board-intimated`,
    );
    expect(intReq.request.method).toBe('POST');
    expect(intReq.request.body).toBeNull();
    intReq.flush({ id: 'bn-1' });

    service.markBoardReportSent('bn-1').subscribe();
    const sentReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/breach-notices/bn-1/board-report-sent`,
    );
    expect(sentReq.request.method).toBe('POST');
    expect(sentReq.request.body).toBeNull();
    sentReq.flush({ id: 'bn-1' });

    service
      .recordBoardExtension('bn-1', {
        reportDueAt: '2026-12-12T10:00:00',
        reference: 'DPB-2026-9',
      })
      .subscribe();
    const extReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/breach-notices/bn-1/board-extension`,
    );
    expect(extReq.request.method).toBe('POST');
    expect(extReq.request.body).toEqual({
      reportDueAt: '2026-12-12T10:00:00',
      reference: 'DPB-2026-9',
    });
    extReq.flush({ id: 'bn-1' });

    service.recordBreachEmailed('bn-1', { emails: ['a@test.com'] }).subscribe();
    const mailReq = http.expectOne(
      `${BASE}/api/v1/admin/privacy/breach-notices/bn-1/emailed`,
    );
    expect(mailReq.request.method).toBe('POST');
    expect(mailReq.request.body).toEqual({ emails: ['a@test.com'] });
    mailReq.flush({ breach: { id: 'bn-1' }, intimations: [] });
  });
});

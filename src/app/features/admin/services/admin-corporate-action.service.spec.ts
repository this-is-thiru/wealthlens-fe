import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminCorporateActionService } from './admin-corporate-action.service';
import { BaseurlService } from '@services/baseurl.service';

describe('AdminCorporateActionService (API v1)', () => {
  const BASE = 'http://api.test';
  let service: AdminCorporateActionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AdminCorporateActionService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(AdminCorporateActionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('uses PATCH /api/v1/admin/corporate-actions/{id} with { priority } body and text responseType', () => {
    let text = '';
    service
      .updateCorporateActionPriority('ca-1', 5)
      .subscribe((r) => (text = r));

    const req = httpMock.expectOne(
      `${BASE}/api/v1/admin/corporate-actions/ca-1`,
    );
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ priority: 5 });
    expect(req.request.responseType).toBe('text');
    req.flush('Priority updated');

    expect(text).toBe('Priority updated');
  });

  it('DELETEs /api/v1/admin/corporate-actions/{id} returning void', () => {
    let completed = false;
    service
      .deleteCorporateAction('ca-9')
      .subscribe({ complete: () => (completed = true) });

    const req = httpMock.expectOne(
      `${BASE}/api/v1/admin/corporate-actions/ca-9`,
    );
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(completed).toBe(true);
  });

  it('PUTs /api/v1/admin/corporate-actions/{id}/perform for both string ID and CorporateActionDto', () => {
    let text1 = '';
    service.performSingleCorporateAction('ca-42').subscribe((r) => (text1 = r));
    const req1 = httpMock.expectOne(
      `${BASE}/api/v1/admin/corporate-actions/ca-42/perform`,
    );
    expect(req1.request.method).toBe('PUT');
    expect(req1.request.body).toBeNull();
    expect(req1.request.responseType).toBe('text');
    req1.flush('Performed ca-42');
    expect(text1).toBe('Performed ca-42');

    let text2 = '';
    service
      .performSingleCorporateAction({
        id: 'ca-99',
        stockCode: 'INFY',
        type: 'BONUS',
        exDate: '2026-01-01',
        recordDate: '2026-01-02',
      })
      .subscribe((r) => (text2 = r));
    const req2 = httpMock.expectOne(
      `${BASE}/api/v1/admin/corporate-actions/ca-99/perform`,
    );
    expect(req2.request.method).toBe('PUT');
    expect(req2.request.body).toBeNull();
    req2.flush('Performed ca-99');
    expect(text2).toBe('Performed ca-99');
  });
});

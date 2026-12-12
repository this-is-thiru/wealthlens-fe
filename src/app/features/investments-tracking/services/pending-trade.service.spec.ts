import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PendingTradeService } from './pending-trade.service';
import { BaseurlService } from '@services/baseurl.service';

describe('PendingTradeService (API v1)', () => {
  const BASE = 'http://api.test';
  let service: PendingTradeService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        PendingTradeService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(PendingTradeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('lists GET /api/v1/me/portfolio/pending-trades with status/page/size', () => {
    service.list('user@example.com', 'PENDING', 1, 10).subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/pending-trades?page=1&size=10&status=PENDING`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [],
      page: { number: 1, size: 10, totalElements: 0, totalPages: 0 },
    });
  });

  it('returns an empty page for the demo account without hitting the network', () => {
    let result: unknown;
    service.list('demo@wealthlens.com').subscribe((r) => (result = r));
    httpMock.expectNone(() => true);
    expect(result).toEqual({
      content: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
  });

  it('resolves a single row via POST /pending-trades/{id}/resolution', () => {
    service
      .resolve('user@example.com', 'pt-1', { resolution: 'RECORD' })
      .subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/pending-trades/pt-1/resolution`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ resolution: 'RECORD' });
    req.flush({
      status: 'RECORDED',
      resolution: 'RECORD',
      alreadyResolved: false,
      releasedCount: 0,
      message: 'ok',
    });
  });

  it('resolves a group via POST /pending-trades/groups/{groupId}/resolution', () => {
    service
      .resolveGroup('user@example.com', 'g-1', { resolution: 'NOT_A_TRADE' })
      .subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/pending-trades/groups/g-1/resolution`,
    );
    expect(req.request.method).toBe('POST');
    req.flush({
      status: 'NOT_A_TRADE',
      resolution: 'NOT_A_TRADE',
      alreadyResolved: false,
      releasedCount: 0,
      message: 'ok',
    });
  });

  it('releases via POST /pending-trades/release with no body', () => {
    service.release('user@example.com').subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/pending-trades/release`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ recorded: [], stillPending: [], failed: {}, message: 'ok' });
  });

  it('lists GET /api/v1/me/portfolio/holding-corrections with page/size', () => {
    service.getHoldingCorrections(0, 20).subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/holding-corrections?page=0&size=20`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
  });

  it('blocks mutating calls for the demo account without hitting the network', () => {
    let error: unknown;
    service
      .resolve('demo@wealthlens.com', 'pt-1', { resolution: 'RECORD' })
      .subscribe({ error: (e) => (error = e) });
    httpMock.expectNone(() => true);
    expect((error as { status?: number })?.status).toBe(403);
  });
});

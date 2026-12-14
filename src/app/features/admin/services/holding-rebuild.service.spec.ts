import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HoldingRebuildService } from './holding-rebuild.service';
import { BaseurlService } from '@services/baseurl.service';

describe('HoldingRebuildService (API v1)', () => {
  const BASE = 'http://api.test';
  let service: HoldingRebuildService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        HoldingRebuildService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(HoldingRebuildService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('GETs differences for the path-encoded target email', () => {
    service.getDifferences('user+test@example.com', 0, 20).subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/admin/portfolio/users/${encodeURIComponent('user+test@example.com')}/holding-rebuild/differences?page=0&size=20`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
  });

  it('POSTs a rebuild request for the path-encoded target email', () => {
    service
      .rebuild('user@example.com', {
        stockCode: 'INFY',
        brokerName: 'ZERODHA',
        accountHolderId: 'self',
      })
      .subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/admin/portfolio/users/user%40example.com/holding-rebuild`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      stockCode: 'INFY',
      brokerName: 'ZERODHA',
      accountHolderId: 'self',
    });
    req.flush({
      status: 'REBUILT',
      differences: [],
      before: { lots: [], realisedGainByYear: {} },
      after: { lots: [], realisedGainByYear: {} },
    });
  });

  it('POSTs an admin trade amendment for the path-encoded target email and transactionId', () => {
    service
      .amendUserTrade('user@example.com', 'tx-9', {
        kind: 'VOID',
        reason: 'Duplicate entry',
      })
      .subscribe();
    const req = httpMock.expectOne(
      `${BASE}/api/v1/admin/portfolio/users/user%40example.com/transactions/tx-9/amendments`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      kind: 'VOID',
      reason: 'Duplicate entry',
    });
    req.flush({
      id: 'am-9',
      transactionId: 'tx-9',
      kind: 'VOID',
      before: '{}',
      after: '{}',
      reason: 'Duplicate entry',
      at: '2026-12-14T10:00:00Z',
    });
  });
});

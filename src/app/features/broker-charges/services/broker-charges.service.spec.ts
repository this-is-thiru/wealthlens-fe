import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseurlService } from '@core/services/baseurl.service';
import { AuthService } from '@core/services/auth.service';
import { BrokerChargesService } from './broker-charges.service';
import {
  ChargeAccount,
  ChargeBreakdownResponse,
  ChargeSimulationRequest,
  UserCharge,
} from '../models/broker-charges.model';

describe('BrokerChargesService (API v1 aligned)', () => {
  const BASE = 'http://api.test';
  let service: BrokerChargesService;
  let httpMock: HttpTestingController;
  const isDemoSignal = signal(false);

  beforeEach(() => {
    isDemoSignal.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
      ],
    });
    service = TestBed.inject(BrokerChargesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  const buyDeliveryReq: ChargeSimulationRequest = {
    brokerName: 'ZERODHA',
    assetType: 'EQUITY',
    segment: 'DELIVERY',
    event: 'BUY',
    quantity: 100,
    price: 1500,
    stockCode: 'RELIANCE',
    transactionDate: '2026-03-15',
  };

  it('sends a trimmed ledger search with page, range and asset filters', () => {
    service
      .getUserChargeHistoryPage(
        2,
        25,
        '2026-01-01',
        '2026-01-31',
        'EQUITY',
        '  A & B  ',
      )
      .subscribe();
    const request = httpMock.expectOne((r) => r.url.endsWith('/user-charges'));
    expect(request.request.params.get('search')).toBe('A & B');
    expect(request.request.params.get('from')).toBe('2026-01-01');
    expect(request.request.params.get('to')).toBe('2026-01-31');
    expect(request.request.params.get('assetType')).toBe('EQUITY');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('25');
    request.flush({ content: [], page: { number: 2, totalPages: 3 } });
  });

  it('requests totals for the history filters without pagination', () => {
    service
      .getUserChargeTotals('2026-01-01', '2026-03-31', 'EQUITY')
      .subscribe();
    httpMock
      .expectOne({
        method: 'GET',
        url:
          BASE +
          '/api/v1/me/charges/user-charges/totals?from=2026-01-01&to=2026-03-31&assetType=EQUITY',
      })
      .flush({});
  });

  it('POSTs to /api/v1/me/charges/simulate and propagates real HTTP errors', () => {
    const expected: ChargeBreakdownResponse = {
      scheduleCode: 'ZERODHA-EQUITY-DELIVERY-2025-04-01',
      resolution: 'RESOLVED',
      totalCharges: 182.45,
      lines: [],
    };
    let actual: ChargeBreakdownResponse | undefined;
    service.simulateCharges(buyDeliveryReq).subscribe((r) => (actual = r));

    const req = httpMock.expectOne(`${BASE}/api/v1/me/charges/simulate`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(buyDeliveryReq);
    req.flush(expected);
    expect(actual).toEqual(expected);

    let failedStatus = 0;
    service.simulateCharges(buyDeliveryReq).subscribe({
      error: (err) => (failedStatus = err.status),
    });
    httpMock
      .expectOne(`${BASE}/api/v1/me/charges/simulate`)
      .flush(
        { detail: 'Schedule missing' },
        { status: 400, statusText: 'Bad Request' },
      );
    expect(failedStatus).toBe(400);
  });

  it('returns mock simulation data ONLY in demo mode without hitting the network', () => {
    isDemoSignal.set(true);
    let actual: ChargeBreakdownResponse | undefined;
    service.simulateCharges(buyDeliveryReq).subscribe((r) => (actual = r));

    expect(actual?.resolution).toBe('RESOLVED');
    expect(actual?.lines.some((l) => l.code === 'STAMP_DUTY')).toBe(true);
  });

  it('paginates GET /api/v1/me/charges/user-charges across multiple pages with filter params', () => {
    let charges: UserCharge[] = [];
    service
      .getUserChargeHistory('u@test.com', '2026-01-01', '2026-03-31', 'EQUITY')
      .subscribe((r) => (charges = r));

    const p0 = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/user-charges?page=0&size=200&from=2026-01-01&to=2026-03-31&assetType=EQUITY`,
    );
    p0.flush({
      content: [{ transactionId: 't1', totalCharges: 10 }],
      page: { number: 0, size: 200, totalElements: 2, totalPages: 2 },
    });

    const p1 = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/user-charges?page=1&size=200&from=2026-01-01&to=2026-03-31&assetType=EQUITY`,
    );
    p1.flush({
      content: [{ transactionId: 't2', totalCharges: 20 }],
      page: { number: 1, size: 200, totalElements: 2, totalPages: 2 },
    });

    expect(charges).toHaveLength(2);
  });

  it('GETs /api/v1/me/charges/charge-accounts and POSTs sanitized ChargeAccountRequest with accountHolderId', () => {
    service.getUserDematAccounts('u@test.com').subscribe();
    const getReq = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/charge-accounts`,
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush([]);

    const dirtyAccount: ChargeAccount = {
      email: 'u@test.com',
      accountHolderId: 'holder-1',
      accountHolder: 'Self',
      dematAccountId: '1208160012345678',
      brokerName: 'ZERODHA',
      openedOn: '2024-01-10',
      amcFrequency: 'QUARTERLY',
      planCode: 'STANDARD',
      lastBilledThrough: '2026-03-31',
      billingEvents: [],
    };
    service.registerDematAccount('u@test.com', dirtyAccount).subscribe();

    const postReq = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/charge-accounts`,
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      accountHolderId: 'holder-1',
      dematAccountId: '1208160012345678',
      brokerName: 'ZERODHA',
      openedOn: '2024-01-10',
      amcFrequency: 'QUARTERLY',
      planCode: 'STANDARD',
    });
    expect(postReq.request.body.accountHolder).toBeUndefined();
    expect(postReq.request.body.email).toBeUndefined();
    expect(postReq.request.body.lastBilledThrough).toBeUndefined();
    expect(postReq.request.body.billingEvents).toBeUndefined();
    postReq.flush(dirtyAccount);
  });

  it('calls @MeApi /api/v1/me/charges/charge-schedules* for schedule reads', () => {
    service.getChargeSchedulesByBroker('ZERODHA').subscribe();
    const listReq = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/charge-schedules?broker=ZERODHA`,
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    service.getUnverifiedSchedules().subscribe();
    const unvReq = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/charge-schedules/unverified`,
    );
    expect(unvReq.request.method).toBe('GET');
    unvReq.flush([]);
  });
});

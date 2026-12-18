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
  ChargeSchedule,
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

    service.getChargeScheduleByCode('ZRD-EQ-1').subscribe();
    const byCodeReq = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/charge-schedules/ZRD-EQ-1`,
    );
    expect(byCodeReq.request.method).toBe('GET');
    byCodeReq.flush({});

    service.getUnverifiedSchedules().subscribe();
    const unvReq = httpMock.expectOne(
      `${BASE}/api/v1/me/charges/charge-schedules/unverified`,
    );
    expect(unvReq.request.method).toBe('GET');
    unvReq.flush([]);
  });

  it('calls @AdminApi /api/v1/admin/charges/* endpoints for schedule writes, drift, AMC due, and admin reconciliation', () => {
    const schedule: ChargeSchedule = {
      scheduleCode: 'ZRD-2026',
      brokerName: 'ZERODHA',
      startDate: '2026-01-01',
      rules: [],
    };
    service.publishSchedule(schedule).subscribe();
    const pubReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/charge-schedules`,
    );
    expect(pubReq.request.method).toBe('POST');
    pubReq.flush(schedule);

    service.closeSchedule('ZRD-2026', '2026-06-30').subscribe();
    const closeReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/charge-schedules/ZRD-2026/close?endDate=2026-06-30`,
    );
    expect(closeReq.request.method).toBe('PATCH');
    closeReq.flush(schedule);

    service.getScheduleDrift().subscribe();
    const driftReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/charge-schedules/drift`,
    );
    expect(driftReq.request.method).toBe('GET');
    driftReq.flush([]);

    service.getAmcDue('QUARTERLY', '2026-03-31').subscribe();
    const dueReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/charge-accounts/due?frequency=QUARTERLY&billedThrough=2026-03-31`,
    );
    expect(dueReq.request.method).toBe('GET');
    dueReq.flush([]);

    service.getAdminUserChargeReconciliation('user+1@test.com').subscribe();
    const reconReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/user-charges/users/user%2B1%40test.com/reconciliation`,
    );
    expect(reconReq.request.method).toBe('GET');
    reconReq.flush({
      rows: [],
      totalComputed: 0,
      totalEntered: 0,
      totalDelta: 0,
      comparableCount: 0,
      unresolvedCount: 0,
      transactionsWithoutComputation: 0,
    });

    service.getAdminUserChargeGaps('user+1@test.com').subscribe();
    const gapsReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/user-charges/users/user%2B1%40test.com/gaps`,
    );
    expect(gapsReq.request.method).toBe('GET');
    gapsReq.flush([]);

    service
      .getAdminUserChargeContractNote('user+1@test.com', 'tx-42')
      .subscribe();
    const noteReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/user-charges/users/user%2B1%40test.com/transaction/tx-42`,
    );
    expect(noteReq.request.method).toBe('GET');
    noteReq.flush({ totalCharges: 15, items: [] });

    service.applyShippedSchedule('ZERODHA_EQ').subscribe();
    const shippedReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/charge-schedules/ZERODHA_EQ/shipped`,
    );
    expect(shippedReq.request.method).toBe('PUT');
    expect(shippedReq.request.body).toBeNull();
    shippedReq.flush({
      scheduleCode: 'ZERODHA_EQ',
      fileName: 'zerodha-eq.json',
      differingFields: [],
    });
  });

  it('GETs instrument profile drift and PUTs shipped instrument profile with startDate param (W-221a)', () => {
    service.getInstrumentProfileDrift().subscribe();
    const driftReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/instrument-profiles/drift`,
    );
    expect(driftReq.request.method).toBe('GET');
    driftReq.flush([]);

    service
      .applyShippedInstrumentProfile('NIFTYBEES', '2025-04-01')
      .subscribe();
    const applyReq = httpMock.expectOne(
      `${BASE}/api/v1/admin/charges/instrument-profiles/NIFTYBEES/shipped?startDate=2025-04-01`,
    );
    expect(applyReq.request.method).toBe('PUT');
    expect(applyReq.request.body).toBeNull();
    applyReq.flush({
      stockCode: 'NIFTYBEES',
      startDate: '2025-04-01',
      fileName: 'niftybees.json',
      differingFields: ['sttRate'],
    });
  });
});

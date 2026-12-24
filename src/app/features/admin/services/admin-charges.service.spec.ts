import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseurlService } from '@core/services/baseurl.service';
import { ChargeSchedule } from '@features/broker-charges/models/broker-charges.model';
import { AdminChargesService } from './admin-charges.service';

describe('AdminChargesService', () => {
  const BASE = 'http://api.test';
  let service: AdminChargesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(AdminChargesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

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

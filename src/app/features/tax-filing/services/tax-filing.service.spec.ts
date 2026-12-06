import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  moneyToNumber,
  TaxpayerProfileRequest,
  TaxpayerProfileResponse,
} from '../models/tax-filing.model';
import { TaxFilingService } from './tax-filing.service';

describe('TaxFilingService', () => {
  const BASE = 'http://api.test';
  let service: TaxFilingService;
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
    service = TestBed.inject(TaxFilingService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('converts TaxMoney objects, numbers, strings, and null safely', () => {
    expect(moneyToNumber({ amountInRupees: 1234.56 })).toBe(1234.56);
    expect(moneyToNumber({ amountInRupees: '99.50' })).toBe(99.5);
    expect(moneyToNumber(42)).toBe(42);
    expect(moneyToNumber(null)).toBe(0);
    expect(moneyToNumber(undefined)).toBe(0);
  });

  it('GETs /api/v1/me/tax/profiles and propagates HTTP errors for real users', () => {
    const profiles: TaxpayerProfileResponse[] = [
      {
        id: 'p-1',
        name: 'Thiru',
        maskedPan: 'XXXXX1234F',
        kind: 'INDIVIDUAL',
        dateOfBirth: '1992-05-10',
        residentialStatus: 'RESIDENT',
        disability: null,
        dateOfDeath: null,
        accountHolderId: 'h-1',
      },
    ];
    let actual: TaxpayerProfileResponse[] = [];
    service.getProfiles().subscribe((res) => (actual = res));

    const req = httpMock.expectOne(`${BASE}/api/v1/me/tax/profiles`);
    expect(req.request.method).toBe('GET');
    req.flush(profiles);
    expect(actual).toEqual(profiles);

    let status = 0;
    service.getProfiles().subscribe({ error: (e) => (status = e.status) });
    httpMock
      .expectOne(`${BASE}/api/v1/me/tax/profiles`)
      .flush({ detail: 'Server error' }, { status: 500, statusText: 'Error' });
    expect(status).toBe(500);
  });

  it('POSTs and PUTs sanitized TaxpayerProfileRequest with accountHolderId', () => {
    const payload: TaxpayerProfileRequest = {
      name: '  Thiru  ',
      pan: ' abcde1234f ',
      kind: 'INDIVIDUAL',
      dateOfBirth: '1992-05-10',
      residentialStatus: 'RESIDENT',
      accountHolderId: ' h-1 ',
    };

    service.createProfile(payload).subscribe();
    const postReq = httpMock.expectOne(`${BASE}/api/v1/me/tax/profiles`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      name: 'Thiru',
      pan: 'ABCDE1234F',
      kind: 'INDIVIDUAL',
      dateOfBirth: '1992-05-10',
      residentialStatus: 'RESIDENT',
      disability: null,
      dateOfDeath: null,
      accountHolderId: 'h-1',
    });
    expect(postReq.request.body.holdsPortfolio).toBeUndefined();
    postReq.flush({});

    service.replaceProfile('p/1', payload).subscribe();
    const putReq = httpMock.expectOne(`${BASE}/api/v1/me/tax/profiles/p%2F1`);
    expect(putReq.request.method).toBe('PUT');
    putReq.flush({});
  });

  it('GETs server capital gains, held assets, and held-assets excel workbook', () => {
    service.getCapitalGains('p-1', 2026, '2026-03-31').subscribe();
    const cgReq = httpMock.expectOne(
      `${BASE}/api/v1/me/tax/profiles/p-1/capital-gains/2026?asOf=2026-03-31`,
    );
    expect(cgReq.request.method).toBe('GET');
    cgReq.flush({ realised: [], heldAsOf: '2026-03-31', held: [] });

    service.getHeldAssets('p-1', '2026-03-31', 'LONG_TERM').subscribe();
    const haReq = httpMock.expectOne(
      `${BASE}/api/v1/me/tax/profiles/p-1/held-assets?asOf=2026-03-31&term=LONG_TERM`,
    );
    expect(haReq.request.method).toBe('GET');
    haReq.flush({ asOf: '2026-03-31', lots: [], totals: [] });

    service
      .downloadHeldAssetsWorkbook('p-1', '2026-03-31', 'SHORT_TERM')
      .subscribe();
    const xlReq = httpMock.expectOne(
      `${BASE}/api/v1/me/tax/profiles/p-1/held-assets/excel?asOf=2026-03-31&term=SHORT_TERM`,
    );
    expect(xlReq.request.method).toBe('GET');
    expect(xlReq.request.responseType).toBe('blob');
    xlReq.flush(new Blob(['xlsx']));
  });

  it('returns demo fixtures for reads and blocks mutations in Demo mode with 0 HTTP calls', () => {
    isDemoSignal.set(true);
    let profiles: TaxpayerProfileResponse[] = [];
    service.getProfiles().subscribe((r) => (profiles = r));
    expect(profiles.length).toBe(1);

    let filteredLots = 0;
    service
      .getHeldAssets('demo-profile-1', '2026-03-31', 'LONG_TERM')
      .subscribe((r) => (filteredLots = r.lots.length));
    expect(filteredLots).toBe(1);

    let errors = 0;
    service
      .createProfile({
        name: 'Test',
        pan: 'ABCDE1234F',
        kind: 'INDIVIDUAL',
        dateOfBirth: '1990-01-01',
        residentialStatus: 'RESIDENT',
      })
      .subscribe({ error: () => (errors += 1) });
    service
      .replaceProfile('demo-profile-1', {
        name: 'Test',
        pan: 'ABCDE1234F',
        kind: 'INDIVIDUAL',
        dateOfBirth: '1990-01-01',
        residentialStatus: 'RESIDENT',
      })
      .subscribe({ error: () => (errors += 1) });
    service
      .downloadHeldAssetsWorkbook('demo-profile-1')
      .subscribe({ error: () => (errors += 1) });

    expect(errors).toBe(3);
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseurlService } from './baseurl.service';
import { AuthService } from './auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from './account-holder.service';

describe('AccountHolderService', () => {
  const BASE = 'http://api.test';
  let service: AccountHolderService;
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
    service = TestBed.inject(AccountHolderService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('GETs /api/v1/me/portfolio/account-holders for authenticated users', () => {
    const expected: AccountHolderResponse[] = [
      { id: 'holder-1', name: 'Thiru', own: true },
      { id: 'holder-2', name: 'Priya', own: false },
    ];
    let actual: AccountHolderResponse[] = [];
    service.getAccountHolders().subscribe((res) => (actual = res));

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/account-holders`,
    );
    expect(req.request.method).toBe('GET');
    req.flush(expected);
    expect(actual).toEqual(expected);
  });

  it('propagates HTTP errors for real users without silent mock fallback', () => {
    let status = 0;
    service.getAccountHolders().subscribe({
      error: (err) => (status = err.status),
    });

    httpMock
      .expectOne(`${BASE}/api/v1/me/portfolio/account-holders`)
      .flush(
        { detail: 'Unauthorized' },
        { status: 401, statusText: 'Unauthorized' },
      );

    expect(status).toBe(401);
  });

  it('returns deterministic demo holders without HTTP calls in Demo mode', () => {
    isDemoSignal.set(true);
    let actual: AccountHolderResponse[] = [];
    service.getAccountHolders().subscribe((res) => (actual = res));

    expect(actual.length).toBeGreaterThan(0);
    expect(actual[0].id).toBe('demo-holder-primary');
    expect(actual[0].own).toBe(true);
  });
});

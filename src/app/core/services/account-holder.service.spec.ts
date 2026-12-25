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
  const user = signal('user@example.com');
  const isDemoSignal = signal(false);

  beforeEach(() => {
    user.set('user@example.com');
    isDemoSignal.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
        {
          provide: AuthService,
          useValue: { isDemo: isDemoSignal, getUserEmail: user },
        },
      ],
    });
    service = TestBed.inject(AccountHolderService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shares only concurrent reads for the same account and releases the request on completion', () => {
    const results: AccountHolderResponse[][] = [];
    const read = () =>
      service.getAccountHolders().subscribe((rows) => results.push(rows));
    const url = BASE + '/api/v1/me/portfolio/account-holders';
    read();
    read();
    const original = httpMock.expectOne(url);
    user.set('another@example.com');
    read();
    const other = httpMock.expectOne(url);
    original.flush([{ id: 'me', name: 'Self', own: true }]);
    read();
    httpMock.expectNone(url);
    other.flush([]);
    expect(results.map((rows) => rows.length)).toEqual([1, 1, 0, 0]);
    read();
    httpMock.expectOne(url).flush([]);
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

  it('propagates HTTP errors on GET for real users without silent mock fallback', () => {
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

  it('POSTs trimmed AccountHolderRequest to register a new holder', () => {
    const created: AccountHolderResponse = {
      id: 'holder-3',
      name: 'Parents HUF',
      own: false,
    };
    let actual: AccountHolderResponse | undefined;
    service
      .registerAccountHolder('  Parents HUF  ')
      .subscribe((res) => (actual = res));

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/account-holders`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Parents HUF' });
    req.flush(created);
    expect(actual).toEqual(created);
  });

  it('PUTs trimmed AccountHolderRequest to rename a holder with encoded id', () => {
    const renamed: AccountHolderResponse = {
      id: 'holder/1',
      name: 'Thiru Primary',
      own: true,
    };
    let actual: AccountHolderResponse | undefined;
    service
      .renameAccountHolder('holder/1', ' Thiru Primary ')
      .subscribe((res) => (actual = res));

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/account-holders/holder%2F1`,
    );
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Thiru Primary' });
    req.flush(renamed);
    expect(actual).toEqual(renamed);
  });

  it('POSTs AccountHolderMergeRequest to merge a holder into target with encoded id', () => {
    const surviving: AccountHolderResponse = {
      id: 'holder-1',
      name: 'Self',
      own: true,
    };
    let actual: AccountHolderResponse | undefined;
    service
      .mergeAccountHolder('holder/2', 'holder-1')
      .subscribe((res) => (actual = res));

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/account-holders/holder%2F2/merge`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ intoId: 'holder-1' });
    req.flush(surviving);
    expect(actual).toEqual(surviving);
  });

  it('propagates RFC 9457 400 error on merge conflict', () => {
    let detail = '';
    service.mergeAccountHolder('holder-2', 'holder-1').subscribe({
      error: (err) => (detail = err.error?.detail ?? ''),
    });

    httpMock
      .expectOne(`${BASE}/api/v1/me/portfolio/account-holders/holder-2/merge`)
      .flush(
        {
          detail:
            'Both holders have an import start for [ZERODHA]; the merge would leave two starts for one holder',
        },
        { status: 400, statusText: 'Bad Request' },
      );

    expect(detail).toContain('ZERODHA');
  });

  it('blocks register, rename, and merge in Demo mode with zero HTTP calls', () => {
    isDemoSignal.set(true);
    let errors = 0;

    service.registerAccountHolder('Spouse').subscribe({
      error: () => (errors += 1),
    });
    service.renameAccountHolder('demo-holder-primary', 'Primary').subscribe({
      error: () => (errors += 1),
    });
    service
      .mergeAccountHolder('demo-holder-spouse', 'demo-holder-primary')
      .subscribe({
        error: () => (errors += 1),
      });

    expect(errors).toBe(3);
  });
});

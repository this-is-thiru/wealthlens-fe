import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseurlService } from '@services/baseurl.service';
import {
  DEFAULT_BUSINESS_TIME_ZONE,
  PrivacySettingsService,
  formatUtcInZone,
} from './privacy-settings.service';

describe('PrivacySettingsService', () => {
  const BASE = 'http://api.test';
  let service: PrivacySettingsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        PrivacySettingsService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(PrivacySettingsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls verified public timezone and @MeApi DPDP privacy endpoints', () => {
    service.getTimeZone().subscribe((res) => {
      expect(res.zone).toBe('Asia/Kolkata');
    });
    httpMock
      .expectOne(`${BASE}/api/v1/public/settings/time-zone`)
      .flush({ zone: 'Asia/Kolkata' });

    service.getBreachNotices().subscribe((list) => {
      expect(list).toHaveLength(1);
    });
    httpMock.expectOne(`${BASE}/api/v1/me/privacy/breach-notices`).flush([
      {
        id: 'b-1',
        text: {
          description: 'desc',
          consequences: 'cons',
          mitigation: 'mit',
          safetyMeasures: 'safe',
        },
        postedAt: '2026-12-01T10:30:00',
        contact: 'privacy@wealthlens.com',
      },
    ]);

    service.getGrievances().subscribe((list) => expect(list).toEqual([]));
    httpMock.expectOne(`${BASE}/api/v1/me/privacy/grievances`).flush([]);

    service.raiseGrievance({ text: 'Need help' }).subscribe((receipt) => {
      expect(receipt.id).toBe('g-1');
    });
    const postGrievance = httpMock.expectOne(
      `${BASE}/api/v1/me/privacy/grievances`,
    );
    expect(postGrievance.request.method).toBe('POST');
    expect(postGrievance.request.body).toEqual({ text: 'Need help' });
    postGrievance.flush({
      id: 'g-1',
      email: 'u@test.com',
      text: 'Need help',
      receivedAt: '2026-12-06T07:00:00',
      respondBy: '2026-12-20T07:00:00',
      answer: null,
      contact: 'privacy@wealthlens.com',
    });

    service.requestAccountErasure().subscribe((receipt) => {
      expect(receipt.email).toBe('u@test.com');
    });
    const postErasure = httpMock.expectOne(`${BASE}/api/v1/me/privacy/erasure`);
    expect(postErasure.request.method).toBe('POST');
    postErasure.flush(
      {
        email: 'u@test.com',
        requestedAt: '2026-12-06T07:00:00',
        erasedFrom: '2027-12-06T07:00:00',
        erasedAt: null,
        contact: 'privacy@wealthlens.com',
      },
      { status: 202, statusText: 'Accepted' },
    );
  });

  it('formats UTC ISO strings into business timezone and guards invalid inputs', () => {
    expect(formatUtcInZone(null)).toBe('—');
    expect(formatUtcInZone('not-a-date')).toBe('—');

    const formatted = formatUtcInZone(
      '2026-12-01T10:30:00',
      DEFAULT_BUSINESS_TIME_ZONE,
    );
    expect(formatted).toContain('2026');
    expect(formatted).toContain('Dec');

    const fallbackZone = formatUtcInZone(
      '2026-12-01T10:30:00Z',
      'Invalid/Zone',
    );
    expect(fallbackZone).toContain('2026');
  });
});

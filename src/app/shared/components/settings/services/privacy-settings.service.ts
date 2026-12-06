import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@services/baseurl.service';
import {
  AccountErasureReceipt,
  GrievanceReceipt,
  GrievanceStatement,
  TimeZoneResponse,
  UserBreachNotice,
} from '../models/privacy-settings.models';

export const DEFAULT_BUSINESS_TIME_ZONE = 'Asia/Kolkata';

/**
 * Formats a UTC ISO LocalDateTime string (with or without trailing `Z`) into
 * the server's business timezone using `en-IN` locale. Returns `'—'` if invalid.
 */
export function formatUtcInZone(
  utcIso: string | null | undefined,
  zone: string = DEFAULT_BUSINESS_TIME_ZONE,
): string {
  if (!utcIso || typeof utcIso !== 'string') {
    return '—';
  }
  const trimmed = utcIso.trim();
  if (!trimmed) {
    return '—';
  }
  const hasOffset =
    trimmed.endsWith('Z') ||
    trimmed.endsWith('z') ||
    /[+-]\d{2}:\d{2}$/.test(trimmed);
  const normalized = hasOffset ? trimmed : `${trimmed}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }

  const targetZone = zone?.trim() || DEFAULT_BUSINESS_TIME_ZONE;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: targetZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: DEFAULT_BUSINESS_TIME_ZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(parsed);
  }
}

@Injectable({
  providedIn: 'root',
})
export class PrivacySettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(BaseurlService);

  getTimeZone(): Observable<TimeZoneResponse> {
    return this.http.get<TimeZoneResponse>(
      `${this.baseUrl.getBaseUrl()}/api/v1/public/settings/time-zone`,
    );
  }

  getBreachNotices(): Observable<UserBreachNotice[]> {
    return this.http.get<UserBreachNotice[]>(
      `${this.baseUrl.getBaseUrl()}/api/v1/me/privacy/breach-notices`,
    );
  }

  getGrievances(): Observable<GrievanceReceipt[]> {
    return this.http.get<GrievanceReceipt[]>(
      `${this.baseUrl.getBaseUrl()}/api/v1/me/privacy/grievances`,
    );
  }

  raiseGrievance(statement: GrievanceStatement): Observable<GrievanceReceipt> {
    return this.http.post<GrievanceReceipt>(
      `${this.baseUrl.getBaseUrl()}/api/v1/me/privacy/grievances`,
      statement,
    );
  }

  requestAccountErasure(): Observable<AccountErasureReceipt> {
    return this.http.post<AccountErasureReceipt>(
      `${this.baseUrl.getBaseUrl()}/api/v1/me/privacy/erasure`,
      {},
    );
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseurlService } from '@services/baseurl.service';
import { PagedResponse } from '@core/models/paged-response.model';
import {
  TradeAmendmentRequest,
  TradeAmendmentResponse,
} from '@models/trade-amendment.model';
import {
  HoldingDifference,
  HoldingRebuildRequest,
  HoldingRebuildResult,
} from '../models/holding-rebuild.model';

/** `W-540d1a`, `W-540d2a`, `W-540d2b` — super-user Holding Rebuild, per target user email. */
@Injectable({
  providedIn: 'root',
})
export class HoldingRebuildService {
  private readonly http = inject(HttpClient);
  private readonly BASE_URL = inject(BaseurlService);

  /** Non-mutating dry-run: every stored-vs-replayed difference for the target user. */
  getDifferences(
    email: string,
    page = 0,
    size = 20,
  ): Observable<PagedResponse<HoldingDifference>> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/portfolio/users/${encodeURIComponent(email)}/holding-rebuild/differences`;
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedResponse<HoldingDifference>>(url, { params });
  }

  /** Mutating execute: rebuilds one holding key (stock + broker + account holder). */
  rebuild(
    email: string,
    request: HoldingRebuildRequest,
  ): Observable<HoldingRebuildResult> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/portfolio/users/${encodeURIComponent(email)}/holding-rebuild`;
    return this.http.post<HoldingRebuildResult>(url, request);
  }

  /** Admin mutation: void or amend a user's recorded trade (`POST /api/v1/admin/portfolio/users/{email}/transactions/{id}/amendments`). */
  amendUserTrade(
    email: string,
    transactionId: string,
    request: TradeAmendmentRequest,
  ): Observable<TradeAmendmentResponse> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/portfolio/users/${encodeURIComponent(email)}/transactions/${encodeURIComponent(transactionId)}/amendments`;
    return this.http.post<TradeAmendmentResponse>(url, request);
  }
}

import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpParams,
} from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseurlService } from '@services/baseurl.service';
import { PagedResponse } from '@core/models/paged-response.model';
import {
  PendingTradeReleaseResponse,
  PendingTradeResolutionRequest,
  PendingTradeResolutionResponse,
  PendingTradeResponse,
  PendingTradeStatus,
} from '@models/pending-trade.model';
import { HoldingCorrectionResponse } from '@models/holding-correction.model';

const DEMO_MUTATION_ERROR =
  'This action is disabled in read-only guest session.';

function demoBlocked<T>(): Observable<T> {
  return throwError(
    () =>
      new HttpErrorResponse({
        status: 403,
        error: { message: DEMO_MUTATION_ERROR },
      }),
  );
}

/**
 * `W-540b2` — unified Pending Trades (replaces the data role of
 * `TransactionService.getHeldTradesPage/answerHeldTrade` and
 * `getTemporaryTransactions/redriveTemporaryTransactions`, per R1).
 */
@Injectable({
  providedIn: 'root',
})
export class PendingTradeService {
  private readonly http = inject(HttpClient);
  private readonly BASE_URL = inject(BaseurlService);

  list(
    email: string,
    status?: PendingTradeStatus,
    page = 0,
    size = 20,
  ): Observable<PagedResponse<PendingTradeResponse>> {
    if (email === 'demo@wealthlens.com') {
      return of({
        content: [],
        page: { number: page, size, totalElements: 0, totalPages: 0 },
      });
    }
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/me/portfolio/pending-trades`;
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<PagedResponse<PendingTradeResponse>>(url, {
      params,
    });
  }

  resolve(
    email: string,
    id: string,
    request: PendingTradeResolutionRequest,
  ): Observable<PendingTradeResolutionResponse> {
    if (email === 'demo@wealthlens.com') {
      return demoBlocked();
    }
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/me/portfolio/pending-trades/${encodeURIComponent(id)}/resolution`;
    return this.http.post<PendingTradeResolutionResponse>(url, request);
  }

  resolveGroup(
    email: string,
    groupId: string,
    request: PendingTradeResolutionRequest,
  ): Observable<PendingTradeResolutionResponse> {
    if (email === 'demo@wealthlens.com') {
      return demoBlocked();
    }
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/me/portfolio/pending-trades/groups/${encodeURIComponent(groupId)}/resolution`;
    return this.http.post<PendingTradeResolutionResponse>(url, request);
  }

  release(email: string): Observable<PendingTradeReleaseResponse> {
    if (email === 'demo@wealthlens.com') {
      return demoBlocked();
    }
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/me/portfolio/pending-trades/release`;
    return this.http.post<PendingTradeReleaseResponse>(url, {});
  }

  /** Lightweight pre-upload/blocker check (`?status=PENDING&page=0&size=1`). */
  getOpenPendingCount(email: string): Observable<number> {
    if (email === 'demo@wealthlens.com') {
      return of(0);
    }
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/me/portfolio/pending-trades`;
    const params = new HttpParams()
      .set('status', 'PENDING')
      .set('page', 0)
      .set('size', 1);
    return this.http
      .get<PagedResponse<PendingTradeResponse>>(url, { params })
      .pipe(
        map((res) => res?.page?.totalElements ?? res?.content?.length ?? 0),
      );
  }

  /** `W-540d2b` — the caller's own holding-correction history, newest first. */
  getHoldingCorrections(
    page = 0,
    size = 20,
  ): Observable<PagedResponse<HoldingCorrectionResponse>> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/me/portfolio/holding-corrections`;
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedResponse<HoldingCorrectionResponse>>(url, {
      params,
    });
  }
}

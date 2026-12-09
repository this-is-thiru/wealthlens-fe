import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  GazetteCursorRequest,
  GazetteCursorResponse,
  GazetteLeadResponse,
  JobFailureResponse,
  JobRunReceipt,
  PagedAdminResponse,
} from '../models/admin-operations.model';

/**
 * Strictly `SUPER_USER`-only `@AdminApi` client for platform operations:
 * - Tax jobs (`/api/v1/admin/tax/jobs/{name}/run`)
 * - Gazette watch (`/api/v1/admin/tax/gazette-leads`, `/api/v1/admin/tax/gazette-cursor`)
 *
 * Zero Demo/mock fallback — all calls target live backend endpoints.
 */
@Injectable({
  providedIn: 'root',
})
export class AdminOperationsService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get adminBase(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/admin`;
  }

  runTaxJob(name: string): Observable<JobRunReceipt> {
    return this.http.post<JobRunReceipt>(
      `${this.adminBase}/tax/jobs/${encodeURIComponent(name)}/run`,
      null,
    );
  }

  getJobFailures(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<JobFailureResponse>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedAdminResponse<JobFailureResponse>>(
      `${this.adminBase}/tax/jobs/failures`,
      { params },
    );
  }

  dismissJobFailure(id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.adminBase}/tax/jobs/failures/${encodeURIComponent(id)}`,
    );
  }

  getGazetteLeads(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<GazetteLeadResponse>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedAdminResponse<GazetteLeadResponse>>(
      `${this.adminBase}/tax/gazette-leads`,
      { params },
    );
  }

  seedGazetteCursor(
    request: GazetteCursorRequest,
  ): Observable<GazetteCursorResponse> {
    return this.http.put<GazetteCursorResponse>(
      `${this.adminBase}/tax/gazette-cursor`,
      request,
    );
  }
}

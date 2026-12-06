import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  GazetteCursorRequest,
  GazetteCursorResponse,
  GazetteLeadResponse,
  JobRunReceipt,
  PagedAdminResponse,
  ProfitAndLossRebuildResponse,
} from '../models/admin-operations.model';

/**
 * Strictly `SUPER_USER`-only `@AdminApi` client for Milestone 1 platform operations:
 * - Profit & Loss rebuild (`/api/v1/admin/portfolio/users/{email}/profit-and-loss/by-holder`)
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

  rebuildProfitAndLoss(
    email: string,
    dryRun: boolean,
  ): Observable<ProfitAndLossRebuildResponse> {
    const params = new HttpParams().set('dryRun', String(dryRun));
    return this.http.post<ProfitAndLossRebuildResponse>(
      `${this.adminBase}/portfolio/users/${encodeURIComponent(email)}/profit-and-loss/by-holder`,
      null,
      { params },
    );
  }

  runTaxJob(name: string): Observable<JobRunReceipt> {
    return this.http.post<JobRunReceipt>(
      `${this.adminBase}/tax/jobs/${encodeURIComponent(name)}/run`,
      null,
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

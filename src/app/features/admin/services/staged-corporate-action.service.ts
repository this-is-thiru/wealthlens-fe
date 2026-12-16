import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@services/baseurl.service';
import { CorporateActionDto } from '@models/corporate-action.model';
import {
  StagedCorporateActionExchange,
  StagedCorporateActionImportResult,
  StagedCorporateActionPage,
  StagedCorporateActionRejectRequest,
  StagedCorporateActionResponse,
  StagedCorporateActionStatus,
} from '../models/staged-corporate-action.model';

@Injectable({
  providedIn: 'root',
})
export class StagedCorporateActionService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/admin/corporate-actions/staged`;
  }

  importCsv(
    exchange: StagedCorporateActionExchange,
    file: File,
    heldOnly = true,
  ): Observable<StagedCorporateActionImportResult> {
    const formData = new FormData();
    formData.append('exchange', exchange);
    formData.append('file', file, file.name);
    formData.append('heldOnly', String(heldOnly));
    return this.http.post<StagedCorporateActionImportResult>(
      `${this.baseUrl}/import`,
      formData,
    );
  }

  list(
    status?: StagedCorporateActionStatus | '',
    page = 0,
    size = 20,
  ): Observable<StagedCorporateActionPage> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<StagedCorporateActionPage>(this.baseUrl, { params });
  }

  promote(
    id: string,
    payload: CorporateActionDto,
  ): Observable<StagedCorporateActionResponse> {
    return this.http.post<StagedCorporateActionResponse>(
      `${this.baseUrl}/${encodeURIComponent(id)}/promote`,
      payload,
    );
  }

  reject(
    id: string,
    request: StagedCorporateActionRejectRequest,
  ): Observable<StagedCorporateActionResponse> {
    return this.http.post<StagedCorporateActionResponse>(
      `${this.baseUrl}/${encodeURIComponent(id)}/reject`,
      request,
    );
  }
}

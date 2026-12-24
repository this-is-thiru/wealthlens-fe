import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@services/baseurl.service';
import { CorporateActionDto } from '@models/corporate-action.model';

/** `SUPER_USER`-only calls under `/api/v1/admin/corporate-actions`. */
@Injectable({
  providedIn: 'root',
})
export class AdminCorporateActionService {
  private readonly http = inject(HttpClient);
  private readonly BASE_URL = inject(BaseurlService);

  addCorporateAction(payload: CorporateActionDto): Observable<string> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/corporate-actions`;
    return this.http.post(url, payload, { responseType: 'text' });
  }

  updateCorporateActionPriority(
    id: string,
    priority: number,
  ): Observable<string> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/corporate-actions/${encodeURIComponent(id)}`;
    return this.http.patch(url, { priority }, { responseType: 'text' });
  }

  performSingleCorporateAction(
    idOrAction: string | CorporateActionDto,
  ): Observable<string> {
    const id =
      typeof idOrAction === 'string' ? idOrAction : (idOrAction.id ?? '');
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/corporate-actions/${encodeURIComponent(id)}/perform`;
    return this.http.put(url, null, { responseType: 'text' });
  }

  deleteCorporateAction(id: string): Observable<void> {
    const url = `${this.BASE_URL.getBaseUrl()}/api/v1/admin/corporate-actions/${encodeURIComponent(id)}`;
    return this.http.delete<void>(url);
  }
}

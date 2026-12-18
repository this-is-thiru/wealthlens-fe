import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseurlService } from '@services/baseurl.service';
import {
  CustodyTransferRequest,
  CustodyTransferResponse,
} from '@models/custody-transfer.model';

export interface CustodyTransferListFilters {
  accountHolderId?: string;
  stockCode?: string;
  includeVoided?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class CustodyTransferService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get rootUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/portfolio/custody-transfers`;
  }

  record(request: CustodyTransferRequest): Observable<CustodyTransferResponse> {
    return this.http.post<CustodyTransferResponse>(this.rootUrl, request);
  }

  list(
    filters?: CustodyTransferListFilters,
  ): Observable<CustodyTransferResponse[]> {
    let params = new HttpParams().set(
      'includeVoided',
      String(Boolean(filters?.includeVoided)),
    );
    if (filters?.accountHolderId?.trim()) {
      params = params.set('accountHolderId', filters.accountHolderId.trim());
    }
    if (filters?.stockCode?.trim()) {
      params = params.set('stockCode', filters.stockCode.trim().toUpperCase());
    }
    return this.http.get<CustodyTransferResponse[]>(this.rootUrl, { params });
  }

  undo(id: string): Observable<CustodyTransferResponse> {
    return this.http.delete<CustodyTransferResponse>(
      `${this.rootUrl}/${encodeURIComponent(id)}`,
    );
  }
}

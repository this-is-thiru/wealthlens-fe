import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseurlService } from '@services/baseurl.service';
import { BrokerName } from '@models/asset-request.model';
import {
  MovementReasonCode,
  SecurityMovementRequest,
  SecurityMovementResponse,
} from '@models/security-movement.model';

export interface SecurityMovementListFilters {
  accountHolderId?: string;
  brokerName?: BrokerName | '';
  stockCode?: string;
  reasonCode?: MovementReasonCode | '';
}

@Injectable({
  providedIn: 'root',
})
export class SecurityMovementService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get rootUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/portfolio/movements`;
  }

  record(
    request: SecurityMovementRequest,
  ): Observable<SecurityMovementResponse> {
    return this.http.post<SecurityMovementResponse>(this.rootUrl, request);
  }

  list(
    filters?: SecurityMovementListFilters,
  ): Observable<SecurityMovementResponse[]> {
    let params = new HttpParams();
    if (filters?.accountHolderId?.trim()) {
      params = params.set('accountHolderId', filters.accountHolderId.trim());
    }
    if (filters?.brokerName) {
      params = params.set('brokerName', filters.brokerName);
    }
    if (filters?.stockCode?.trim()) {
      params = params.set('stockCode', filters.stockCode.trim().toUpperCase());
    }
    if (filters?.reasonCode) {
      params = params.set('reasonCode', filters.reasonCode);
    }
    return this.http.get<SecurityMovementResponse[]>(this.rootUrl, { params });
  }

  voidMovement(id: string): Observable<SecurityMovementResponse> {
    return this.http.post<SecurityMovementResponse>(
      `${this.rootUrl}/${encodeURIComponent(id)}/void`,
      null,
    );
  }
}

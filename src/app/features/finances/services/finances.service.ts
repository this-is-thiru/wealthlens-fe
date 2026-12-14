import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  ChitMonthlyRequest,
  ChitMonthlyResponse,
  FinanceRequest,
  FinanceResponse,
  InterestRateResponse,
  StepUpSIPRequest,
} from '../models/finances.model';

/**
 * Stateless `@PublicApi` client for `/api/v1/public/finances/*`.
 * Zero database writes and zero PII — permitted in Demo, Guest, and Authenticated sessions (Q2 Option A).
 */
@Injectable({
  providedIn: 'root',
})
export class FinancesService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/public/finances`;
  }

  calculate(request: FinanceRequest): Observable<FinanceResponse> {
    return this.http.post<FinanceResponse>(
      `${this.baseUrl}/calculate`,
      request,
    );
  }

  calculateInterestRate(
    request: StepUpSIPRequest,
  ): Observable<InterestRateResponse> {
    return this.http.post<InterestRateResponse>(
      `${this.baseUrl}/interest-rate`,
      request,
    );
  }

  calculateMonthlyChit(
    request: ChitMonthlyRequest,
  ): Observable<ChitMonthlyResponse> {
    return this.http.post<ChitMonthlyResponse>(
      `${this.baseUrl}/chits/monthly`,
      request,
    );
  }
}

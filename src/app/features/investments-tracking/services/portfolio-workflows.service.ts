import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import { PagedResponse } from '@core/models/paged-response.model';
import { OpeningSuggestion } from '@models/security-movement.model';
import { HoldingEntryResponse } from '../models/holding-entry.model';
import {
  BrokerImportStartRequest,
  BrokerName,
  BrokerResetResponse,
  CoverageTimeline,
  HoldingsOpeningResponse,
  PagedPropertySales,
  PropertySaleRequest,
} from '../models/portfolio-workflows.model';

export const PORTFOLIO_DEMO_MUTATION_ERROR =
  'Changes cannot be saved in Demo mode. Sign in with your account to perform this action.';

const DEMO_PROPERTY_SALES: PagedPropertySales = {
  content: [
    {
      id: 'demo-prop-1',
      propertyName: 'Whitefield Plot (Demo)',
      acquiredOn: '2019-06-15',
      acquisitionMode: 'PURCHASE',
      costRupees: 2500000,
      acquisitionExpenses: { STAMP_DUTY: 125000, REGISTRATION: 25000 },
      transferredOn: '2025-11-10',
      considerationRupees: 4500000,
      transferExpenses: { BROKERAGE: 45000 },
      stampDutyValueRupees: 4600000,
      agreement: null,
      improvements: [],
      valuation: null,
      previousOwner: null,
      taxedOnReceiptRupees: null,
      propertyKind: 'OTHER_LAND_OR_BUILDING',
    },
  ],
  page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
};

const DEMO_HOLDING_ENTRIES: PagedResponse<HoldingEntryResponse> = {
  content: [
    {
      kind: 'TRADE',
      id: 'demo-entry-1',
      date: '2025-06-02',
      stockCode: 'INFY',
      stockName: 'Infosys (Demo)',
      assetType: 'EQUITY',
      accountHolderId: 'demo-holder-primary',
      brokerName: 'ZERODHA',
      fromBroker: null,
      toBroker: null,
      direction: 'CREDIT',
      reasonCode: null,
      corporateActionType: null,
      tradeNature: 'DELIVERY',
      quantity: 10,
      price: 1500,
      charges: 18,
      cashRecord: 'RECORDED',
      cashFlowRupees: -15018,
    },
  ],
  page: { size: 25, number: 0, totalElements: 1, totalPages: 1 },
};

@Injectable({
  providedIn: 'root',
})
export class PortfolioWorkflowsService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/portfolio`;
  }

  importBrokerTradebook(
    file: File,
    brokerName: BrokerName,
    accountHolderId?: string | null,
    exchangeName?: string | null,
  ): Observable<string> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(PORTFOLIO_DEMO_MUTATION_ERROR));
    }
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('brokerName', brokerName);
    if (accountHolderId?.trim()) {
      form.append('accountHolderId', accountHolderId.trim());
    }
    if (exchangeName?.trim()) {
      form.append('exchangeName', exchangeName.trim().toUpperCase());
    }
    return this.http.post(`${this.baseUrl}/transactions/broker-imports`, form, {
      responseType: 'text',
    });
  }

  setBrokerImportStart(request: BrokerImportStartRequest): Observable<string> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(PORTFOLIO_DEMO_MUTATION_ERROR));
    }
    const payload: BrokerImportStartRequest = {
      brokerName: request.brokerName,
      startsOn: request.startsOn,
      ...(request.accountHolderId?.trim()
        ? { accountHolderId: request.accountHolderId.trim() }
        : { accountHolderId: null }),
    };
    return this.http.put(`${this.baseUrl}/broker-import-starts`, payload, {
      responseType: 'text',
    });
  }

  listPropertySales(page = 0, size = 10): Observable<PagedPropertySales> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_PROPERTY_SALES,
        content: DEMO_PROPERTY_SALES.content.map((row) => ({ ...row })),
      });
    }
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedPropertySales>(
      `${this.baseUrl}/properties/sales`,
      { params },
    );
  }

  recordPropertySale(request: PropertySaleRequest): Observable<string> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(PORTFOLIO_DEMO_MUTATION_ERROR));
    }
    return this.http.post(`${this.baseUrl}/properties/sales`, request, {
      responseType: 'text',
    });
  }

  removePropertySale(id: string): Observable<string> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(PORTFOLIO_DEMO_MUTATION_ERROR));
    }
    return this.http.delete(
      `${this.baseUrl}/properties/sales/${encodeURIComponent(id)}`,
      { responseType: 'text' },
    );
  }

  /**
   * Opens positions from a broker's holdings statement (`W-591`, `POST /holdings/openings`).
   * Pass `confirm = false` to preview openings/skipped rows, `confirm = true` to record them.
   */
  openHoldingsFromStatement(
    file: File,
    brokerName: BrokerName,
    acquiredOnOrBefore: string,
    options?: {
      accountHolderId?: string | null;
      confirm?: boolean;
      allowUnknownCost?: boolean;
    },
  ): Observable<HoldingsOpeningResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(PORTFOLIO_DEMO_MUTATION_ERROR));
    }
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('brokerName', brokerName);
    form.append('acquiredOnOrBefore', acquiredOnOrBefore);
    form.append('confirm', String(options?.confirm ?? false));
    form.append('allowUnknownCost', String(options?.allowUnknownCost ?? false));
    if (options?.accountHolderId?.trim()) {
      form.append('accountHolderId', options.accountHolderId.trim());
    }
    return this.http.post<HoldingsOpeningResponse>(
      `${this.baseUrl}/holdings/openings`,
      form,
    );
  }

  /**
   * Reads covered broker upload islands and uncovered gaps (`W-586e`, `GET /covered-periods`).
   */
  getCoveredPeriods(
    brokerName: BrokerName,
    accountHolderId?: string | null,
  ): Observable<CoverageTimeline> {
    if (this.authService.isDemo()) {
      return of({ islands: [], gaps: [], blockingGaps: [] });
    }
    let params = new HttpParams().set('brokerName', brokerName);
    if (accountHolderId?.trim()) {
      params = params.set('accountHolderId', accountHolderId.trim());
    }
    return this.http.get<CoverageTimeline>(`${this.baseUrl}/covered-periods`, {
      params,
    });
  }

  /** Openings that would let waiting sales through. Nothing is stored until one is recorded as a movement. */
  getOpeningSuggestions(): Observable<OpeningSuggestion[]> {
    if (this.authService.isDemo()) {
      return of([]);
    }
    return this.http.get<OpeningSuggestion[]>(
      `${this.baseUrl}/opening-suggestions`,
    );
  }

  /** Every change to the user's holdings, newest first. */
  getHoldingEntry(id: string): Observable<HoldingEntryResponse> {
    if (this.authService.isDemo())
      return throwError(
        () => new Error('Holding details are unavailable in demo mode.'),
      );
    return this.http.get<HoldingEntryResponse>(
      `${this.baseUrl}/holding-entries/${encodeURIComponent(id)}`,
    );
  }

  getHoldingEntries(
    page = 0,
    size = 25,
  ): Observable<PagedResponse<HoldingEntryResponse>> {
    if (this.authService.isDemo()) {
      return of(DEMO_HOLDING_ENTRIES);
    }
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedResponse<HoldingEntryResponse>>(
      `${this.baseUrl}/holding-entries`,
      { params },
    );
  }

  /**
   * Permanently deletes one broker's data for one account holder. The backend refuses it unless
   * `confirmHolderName` is exactly the holder's name.
   */
  resetBrokerData(
    accountHolderId: string,
    brokerName: BrokerName,
    confirmHolderName: string,
  ): Observable<BrokerResetResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(PORTFOLIO_DEMO_MUTATION_ERROR));
    }
    return this.http.post<BrokerResetResponse>(
      `${this.baseUrl}/account-holders/${encodeURIComponent(accountHolderId)}/brokers/${encodeURIComponent(brokerName)}/reset`,
      { confirmHolderName },
    );
  }
}

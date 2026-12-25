import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import { fetchAllPages } from '@core/utils/pagination.util';
import { PagedAdminResponse } from '../models/admin-operations.model';
import {
  AdminHoldingAsset,
  Instrument,
  InstrumentConfirmation,
  InstrumentFundSharesListRequest,
  InstrumentFundSharesResponse,
  InstrumentProposals,
  InstrumentValuation,
  RegistrationReport,
  StockCodeFold,
  StockCodeFoldRequest,
  ValuationSeedReport,
} from '../models/admin-instruments.model';

const CODES_PER_REQUEST = 100;

/**
 * Strictly `SUPER_USER`-only `@AdminApi` client for the Holdings & Instruments endpoints
 * under `/api/v1/admin/portfolio/*`. Zero Demo/mock fallback.
 */
@Injectable({
  providedIn: 'root',
})
export class AdminInstrumentsService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get portfolioAdminBase(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/admin/portfolio`;
  }

  // --- HoldingsAdminController (2 endpoints) ---

  getUserStocks(email: string): Observable<AdminHoldingAsset[]> {
    return this.http.get<AdminHoldingAsset[]>(
      `${this.portfolioAdminBase}/users/${encodeURIComponent(email)}/stocks`,
    );
  }

  getUserMutualFunds(email: string): Observable<AdminHoldingAsset[]> {
    return this.http.get<AdminHoldingAsset[]>(
      `${this.portfolioAdminBase}/users/${encodeURIComponent(email)}/mutual-funds`,
    );
  }

  // --- InstrumentAdminController (3 endpoints) ---

  /**
   * A page, the unconfirmed first and then by stock code; the server allows at most 200 to a
   * page. `search` matches the code, the name or an identifier.
   */
  getInstruments(
    page = 0,
    size = 200,
    search = '',
    unconfirmedOnly = false,
  ): Observable<PagedAdminResponse<Instrument>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (search) params = params.set('search', search);
    if (unconfirmedOnly) params = params.set('unconfirmedOnly', true);
    return this.http.get<PagedAdminResponse<Instrument>>(
      `${this.portfolioAdminBase}/instruments`,
      { params },
    );
  }

  /** Those of `stockCodes` on file, asked for in batches to keep the address short, or an error if a page is missing. */
  getInstrumentsByCode(stockCodes: string[]): Observable<Instrument[]> {
    const batches: Observable<Instrument[]>[] = [];
    for (let from = 0; from < stockCodes.length; from += CODES_PER_REQUEST) {
      const codes = stockCodes.slice(from, from + CODES_PER_REQUEST);
      batches.push(
        fetchAllPages(
          (page, size) =>
            this.http.get<PagedAdminResponse<Instrument>>(
              `${this.portfolioAdminBase}/instruments`,
              { params: { page, size, stockCodes: codes } },
            ),
          { requireComplete: true },
        ),
      );
    }
    return batches.length
      ? forkJoin(batches).pipe(map((rows) => rows.flat()))
      : of([]);
  }

  countInstruments(unconfirmedOnly = false): Observable<number> {
    return this.getInstruments(0, 1, '', unconfirmedOnly).pipe(
      map(({ page }) => page.totalElements),
    );
  }

  /** What NSE's, BSE's and AMFI's lists say of the instruments on file; stores nothing. */
  proposeInstruments(files: File[]): Observable<InstrumentProposals> {
    const form = new FormData();
    files.forEach((file) => form.append('files', file, file.name));
    return this.http.post<InstrumentProposals>(
      `${this.portfolioAdminBase}/instruments/proposals`,
      form,
    );
  }

  /** Stores every instrument sent, or none. */
  confirmInstruments(
    instruments: InstrumentConfirmation[],
  ): Observable<Instrument[]> {
    return this.http.post<Instrument[]>(
      `${this.portfolioAdminBase}/instruments/confirmations`,
      { instruments },
    );
  }

  // --- StockCodeAdminController (1 endpoint) ---

  foldStockCode(
    stockCode: string,
    request: StockCodeFoldRequest,
  ): Observable<StockCodeFold> {
    return this.http.post<StockCodeFold>(
      `${this.portfolioAdminBase}/stock-codes/${encodeURIComponent(stockCode)}/fold`,
      request,
    );
  }

  // --- InstrumentFundSharesAdminController (2 endpoints) ---

  getFundShares(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<InstrumentFundSharesResponse>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedAdminResponse<InstrumentFundSharesResponse>>(
      `${this.portfolioAdminBase}/instrument-fund-shares`,
      { params },
    );
  }

  registerFundShares(
    request: InstrumentFundSharesListRequest,
  ): Observable<RegistrationReport> {
    return this.http.post<RegistrationReport>(
      `${this.portfolioAdminBase}/instrument-fund-shares`,
      request,
    );
  }

  // --- InstrumentValuationAdminController (2 endpoints): a save is all or nothing ---

  registerValuations(
    valuations: InstrumentValuation[],
  ): Observable<RegistrationReport<InstrumentValuation>> {
    return this.http.post<RegistrationReport<InstrumentValuation>>(
      `${this.portfolioAdminBase}/instrument-valuations`,
      { valuations },
    );
  }

  /** Loads the 31 January 2018 values that ship with the backend. */
  seedValuations(): Observable<ValuationSeedReport> {
    return this.http.post<ValuationSeedReport>(
      `${this.portfolioAdminBase}/instrument-valuations/seed`,
      null,
    );
  }
}

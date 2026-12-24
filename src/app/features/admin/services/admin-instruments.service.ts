import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import { PagedAdminResponse } from '../models/admin-operations.model';
import {
  AdminHoldingAsset,
  InstrumentAliasResponse,
  InstrumentAliasesRequest,
  InstrumentBondFactsListRequest,
  InstrumentBondFactsResponse,
  InstrumentBusinessTrust,
  InstrumentFundSharesListRequest,
  InstrumentFundSharesResponse,
  InstrumentMaturity,
  InstrumentValuation,
  IsinValidityRequest,
  RegistrationReport,
  StockCodeFold,
  StockCodeFoldRequest,
  ValuationSeedReport,
} from '../models/admin-instruments.model';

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

  // --- InstrumentAliasAdminController (2 endpoints) ---

  getAliases(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<InstrumentAliasResponse>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedAdminResponse<InstrumentAliasResponse>>(
      `${this.portfolioAdminBase}/instrument-aliases`,
      { params },
    );
  }

  registerAliases(
    request: InstrumentAliasesRequest,
  ): Observable<RegistrationReport> {
    return this.http.post<RegistrationReport>(
      `${this.portfolioAdminBase}/instrument-aliases`,
      request,
    );
  }

  setIsinValidity(
    isin: string,
    request: IsinValidityRequest,
  ): Observable<InstrumentAliasResponse> {
    return this.http.put<InstrumentAliasResponse>(
      `${this.portfolioAdminBase}/instrument-aliases/isins/${encodeURIComponent(isin)}/validity`,
      request,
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

  // --- InstrumentBondFactsAdminController (2 endpoints) ---

  getBondFacts(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<InstrumentBondFactsResponse>> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<PagedAdminResponse<InstrumentBondFactsResponse>>(
      `${this.portfolioAdminBase}/instrument-bond-facts`,
      { params },
    );
  }

  registerBondFacts(
    request: InstrumentBondFactsListRequest,
  ): Observable<RegistrationReport> {
    return this.http.post<RegistrationReport>(
      `${this.portfolioAdminBase}/instrument-bond-facts`,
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

  // --- Registers: a save is all or nothing ---

  getMaturities(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<InstrumentMaturity>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedAdminResponse<InstrumentMaturity>>(
      `${this.portfolioAdminBase}/instrument-maturities`,
      { params },
    );
  }

  registerMaturities(
    maturities: InstrumentMaturity[],
  ): Observable<RegistrationReport> {
    return this.http.post<RegistrationReport>(
      `${this.portfolioAdminBase}/instrument-maturities`,
      { maturities },
    );
  }

  getBusinessTrusts(
    page = 0,
    size = 10,
  ): Observable<PagedAdminResponse<InstrumentBusinessTrust>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedAdminResponse<InstrumentBusinessTrust>>(
      `${this.portfolioAdminBase}/instrument-business-trusts`,
      { params },
    );
  }

  registerBusinessTrusts(
    trusts: InstrumentBusinessTrust[],
  ): Observable<RegistrationReport> {
    return this.http.post<RegistrationReport>(
      `${this.portfolioAdminBase}/instrument-business-trusts`,
      { trusts },
    );
  }

  removeBusinessTrust(stockCode: string): Observable<void> {
    return this.http.delete<void>(
      `${this.portfolioAdminBase}/instrument-business-trusts/${encodeURIComponent(stockCode)}`,
    );
  }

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

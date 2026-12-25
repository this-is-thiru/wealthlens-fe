import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  InstrumentConfirmation,
  isValidBasisPoints,
  isValidDateRange,
  isValidFinancialYear,
  isValidIsinFormat,
} from '../models/admin-instruments.model';
import { AdminInstrumentsService } from './admin-instruments.service';

describe('AdminInstrumentsService (Holdings & Instruments @AdminApi endpoints)', () => {
  let service: AdminInstrumentsService;
  let http: HttpTestingController;
  const BASE = 'http://api.test';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(AdminInstrumentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('validates consecutive YYYY-YYYY financial years and 0-10000 integer basis points', () => {
    expect(isValidFinancialYear('2025-2026')).toBe(true);
    expect(isValidFinancialYear('2025-2027')).toBe(false);
    expect(isValidFinancialYear('FY26')).toBe(false);

    expect(isValidBasisPoints(0)).toBe(true);
    expect(isValidBasisPoints(6500)).toBe(true);
    expect(isValidBasisPoints(10000)).toBe(true);
    expect(isValidBasisPoints(-1)).toBe(false);
    expect(isValidBasisPoints(10001)).toBe(false);
    expect(isValidBasisPoints(65.5)).toBe(false);

    expect(isValidIsinFormat('INE009A01021')).toBe(true);
    expect(isValidIsinFormat('bad')).toBe(false);
    expect(isValidDateRange('2024-01-01', '2025-01-01')).toBe(true);
    expect(isValidDateRange('2025-01-01', '2024-01-01')).toBe(false);
    expect(isValidDateRange(null, '2025-01-01')).toBe(true);
  });

  it('calls HoldingsAdminController endpoints (stocks and mutual-funds)', () => {
    service.getUserStocks('user+1@test.com').subscribe();
    const sReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/users/user%2B1%40test.com/stocks`,
    );
    expect(sReq.request.method).toBe('GET');
    sReq.flush([]);

    service.getUserMutualFunds('user+1@test.com').subscribe();
    const mReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/users/user%2B1%40test.com/mutual-funds`,
    );
    expect(mReq.request.method).toBe('GET');
    mReq.flush([]);
  });

  it('sends the search and the unconfirmed choice, and counts from a page of one', () => {
    const base = `${BASE}/api/v1/admin/portfolio/instruments`;
    const none = { content: [], page: { number: 0, totalPages: 0 } };
    service.getInstruments(0, 25, 'S&P', true).subscribe();
    http
      .expectOne(`${base}?page=0&size=25&search=S%26P&unconfirmedOnly=true`)
      .flush(none);

    let count: number | undefined;
    service.countInstruments(true).subscribe((n) => (count = n));
    http
      .expectOne(`${base}?page=0&size=1&unconfirmedOnly=true`)
      .flush({ content: [{}], page: { totalElements: 42 } });
    expect(count).toBe(42);
  });

  it('asks for named codes a hundred at a time, and for nothing when none are named', () => {
    const codes = Array.from({ length: 101 }, (_, i) => `S&P${i}`);
    let onFile: string[] | undefined;
    service
      .getInstrumentsByCode(codes)
      .subscribe((rows) => (onFile = rows.map((row) => row.stockCode)));
    const requests = http.match((r) => r.url.endsWith('/instruments'));
    expect(
      requests.map(({ request }) => request.params.getAll('stockCodes')),
    ).toEqual([codes.slice(0, 100), ['S&P100']]);
    requests.forEach((sent) =>
      sent.flush({
        content: [{ stockCode: sent.request.params.get('stockCodes') }],
        page: { number: 0, totalPages: 1, totalElements: 1 },
      }),
    );
    expect(onFile).toEqual(['S&P0', 'S&P100']);

    const none = vi.fn();
    service.getInstrumentsByCode([]).subscribe(none);
    expect(none).toHaveBeenCalledWith([]);
  });

  it('refuses a registry with a page missing', () => {
    const base = `${BASE}/api/v1/admin/portfolio/instruments`;
    const failed = vi.fn();
    const rows = vi.fn();
    service
      .getInstrumentsByCode(['INFY'])
      .subscribe({ next: rows, error: failed });
    http.expectOne(`${base}?page=0&size=200&stockCodes=INFY`).flush({
      content: [{ stockCode: 'INFY' }],
      page: { number: 0, totalPages: 1, totalElements: 2 },
    });
    expect(failed).toHaveBeenCalledTimes(1);
    expect(rows).not.toHaveBeenCalled();
  });

  it('pages instruments, sends lists as repeated files and confirms as one batch', () => {
    service.getInstruments(1).subscribe();
    http
      .expectOne(`${BASE}/api/v1/admin/portfolio/instruments?page=1&size=200`)
      .flush({ content: [], page: { number: 1, totalPages: 2 } });

    const lists = [new File(['a'], 'nse.csv'), new File(['b'], 'amfi.txt')];
    service.proposeInstruments(lists).subscribe();
    const proposals = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instruments/proposals`,
    );
    expect(proposals.request.method).toBe('POST');
    expect((proposals.request.body as FormData).getAll('files')).toHaveLength(
      2,
    );
    proposals.flush({ proposals: [], unsettled: [], unchanged: 0 });

    const row: InstrumentConfirmation = {
      stockCode: 'INFY',
      name: 'Infosys Limited',
      kind: 'COMPANY_SHARE',
      category: null,
      identifiers: [],
      bondFacts: null,
      maturesOn: null,
    };
    service.confirmInstruments([row]).subscribe();
    const confirmed = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instruments/confirmations`,
    );
    expect(confirmed.request.method).toBe('POST');
    expect(confirmed.request.body).toEqual({ instruments: [row] });
    confirmed.flush([]);
  });

  it('calls StockCodeAdminController fold with an encoded code', () => {
    service
      .foldStockCode('INFY/OLD', {
        toStockCode: 'INFY',
        toStockName: 'Infosys Limited',
      })
      .subscribe();
    const fReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/stock-codes/INFY%2FOLD/fold`,
    );
    expect(fReq.request.method).toBe('POST');
    expect(fReq.request.body).toEqual({
      toStockCode: 'INFY',
      toStockName: 'Infosys Limited',
    });
    fReq.flush({
      lots: 2,
      transactions: 4,
      heldTrades: 0,
      saleOutcomes: 1,
      aliases: 1,
      fundShares: 0,
      chargeProfiles: 0,
      recordedCharges: 4,
      corporateActions: 1,
      guards: 1,
    });
  });

  it('calls InstrumentFundSharesAdminController endpoints', () => {
    service.getFundShares(0, 10).subscribe();
    http
      .expectOne(
        `${BASE}/api/v1/admin/portfolio/instrument-fund-shares?page=0&size=10`,
      )
      .flush({
        content: [],
        page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
      });

    service
      .registerFundShares({
        funds: [
          {
            stockCode: 'PARAG_FLEXI',
            taxYear: '2025-2026',
            listedEquityBasisPoints: 6500,
            debtAndMoneyMarketBasisPoints: 2000,
            exchangeTradedFundUnitsBasisPoints: 0,
            exchangeTradedFundEquityBasisPoints: 0,
            debtFundUnitsBasisPoints: 0,
          },
        ],
      })
      .subscribe();
    const fReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instrument-fund-shares`,
    );
    expect(fReq.request.method).toBe('POST');
    fReq.flush({ created: ['PARAG_FLEXI 2025-2026'], skipped: [] });
  });
});

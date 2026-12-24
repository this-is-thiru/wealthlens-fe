import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  isValidBasisPoints,
  isValidDateRange,
  isValidFinancialYear,
  isValidIsinFormat,
} from '../models/admin-instruments.model';
import { AdminInstrumentsService } from './admin-instruments.service';

describe('AdminInstrumentsService (10 Holdings & Instruments @AdminApi endpoints)', () => {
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

  it('registers maturity dates as a list and pages the registry', () => {
    const url = BASE + '/api/v1/admin/portfolio/instrument-maturities';
    const maturity = { stockCode: 'SGB-1', maturesOn: '2032-02-28' };
    service.registerMaturity(maturity).subscribe();
    const req = http.expectOne(url);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ maturities: [maturity] });
    req.flush({ created: ['SGB-1'], skipped: [] });
    service.getMaturities(1).subscribe();
    http.expectOne(url + '?page=1&size=10').flush({ content: [maturity] });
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

  it('calls InstrumentAliasAdminController endpoints (GET paginated & POST with null brokerName for ISIN)', () => {
    service.getAliases(1, 20).subscribe();
    const gReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instrument-aliases?page=1&size=20`,
    );
    expect(gReq.request.method).toBe('GET');
    gReq.flush({
      content: [],
      page: { size: 20, number: 1, totalElements: 0, totalPages: 0 },
    });

    service
      .registerAliases({
        aliases: [
          {
            kind: 'ISIN',
            brokerName: null,
            value: 'INE009A01021',
            stockCode: 'INFY',
          },
        ],
      })
      .subscribe();
    const pReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instrument-aliases`,
    );
    expect(pReq.request.method).toBe('POST');
    expect(pReq.request.body.aliases[0].brokerName).toBeNull();
    pReq.flush({ created: ['ISIN INE009A01021 -> INFY'], skipped: [] });

    service
      .setIsinValidity('INE009A01021', {
        validFrom: '2024-01-01',
        validTo: null,
      })
      .subscribe();
    const vReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instrument-aliases/isins/INE009A01021/validity`,
    );
    expect(vReq.request.method).toBe('PUT');
    expect(vReq.request.body).toEqual({
      validFrom: '2024-01-01',
      validTo: null,
    });
    vReq.flush({
      kind: 'ISIN',
      brokerName: null,
      value: 'INE009A01021',
      stockCode: 'INFY',
      validFrom: '2024-01-01',
      validTo: null,
    });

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
      bondFacts: 0,
      chargeProfiles: 0,
      recordedCharges: 4,
      corporateActions: 1,
      guards: 1,
    });
  });

  it('calls InstrumentBondFactsAdminController & InstrumentFundSharesAdminController endpoints', () => {
    service.getBondFacts(0, 10).subscribe();
    http
      .expectOne(
        `${BASE}/api/v1/admin/portfolio/instrument-bond-facts?page=0&size=10`,
      )
      .flush({
        content: [],
        page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
      });

    service
      .registerBondFacts({
        bonds: [{ stockCode: 'BOND1', listed: true, marketLinked: false }],
      })
      .subscribe();
    const bReq = http.expectOne(
      `${BASE}/api/v1/admin/portfolio/instrument-bond-facts`,
    );
    expect(bReq.request.method).toBe('POST');
    bReq.flush({ created: ['BOND1'], skipped: [] });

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

import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@services/auth.service';
import { BaseurlService } from '@services/baseurl.service';
import {
  PortfolioAnalyticsApiService,
  extractDownloadFilename,
} from './portfolio-analytics-api.service';

describe('PortfolioAnalyticsApiService', () => {
  const BASE = 'http://api.test';
  let service: PortfolioAnalyticsApiService;
  let httpMock: HttpTestingController;
  let isDemoSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    isDemoSpy = vi.fn().mockReturnValue(false);
    TestBed.configureTestingModule({
      providers: [
        PortfolioAnalyticsApiService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
        { provide: AuthService, useValue: { isDemo: isDemoSpy } },
      ],
    });
    service = TestBed.inject(PortfolioAnalyticsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests activity with both inclusive dates or neither', () => {
    const url = BASE + '/api/v1/me/portfolio/analytics/trade-activity';
    service.getTradeActivity().subscribe();
    httpMock.expectOne({ url, method: 'GET' }).flush({});
    service
      .getTradeActivity({ from: '2026-01-01', to: '2026-02-01' })
      .subscribe();
    httpMock
      .expectOne({ url: url + '?from=2026-01-01&to=2026-02-01', method: 'GET' })
      .flush({});
  });

  it('calls verified /api/v1/me/portfolio/analytics/* endpoints for authenticated users', () => {
    let summaryCalled = false;
    service.getPortfolioSummary().subscribe((res) => {
      summaryCalled = true;
      expect(res.totalInvested).toBe(100000);
      expect(res.currentPortfolioValue).toBeNull();
    });
    const req1 = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/analytics/portfolio-summary`,
    );
    expect(req1.request.method).toBe('GET');
    req1.flush({
      totalInvested: 100000,
      currentPortfolioValue: null,
      totalRealizedProfit: 12000,
      totalUnrealizedProfit: null,
      overallReturnPercentage: null,
      totalTrades: 10,
      buyTrades: 7,
      sellTrades: 3,
      holdingCount: 4,
      lastUpdated: '2026-12-06T00:00:00',
    });
    expect(summaryCalled).toBe(true);

    service.getAssetAllocation().subscribe();
    httpMock
      .expectOne(`${BASE}/api/v1/me/portfolio/analytics/asset-allocation`)
      .flush([]);

    service.getPerformanceMetrics().subscribe();
    httpMock
      .expectOne(`${BASE}/api/v1/me/portfolio/analytics/performance-metrics`)
      .flush({
        totalTrades: 0,
        winCount: 0,
        lossCount: 0,
        breakevenCount: 0,
        averageProfitPerWin: 0,
        averageLossPerLoss: 0,
        winLossRatio: null,
        averageHoldingPeriodDays: 0,
        portfolioTurnover: 0,
        bestPerformingStock: null,
        worstPerformingStock: null,
      });

    service.calculateXirr({ currentPrices: [] }).subscribe();
    const xirrReq = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/analytics/xirr`,
    );
    expect(xirrReq.request.method).toBe('POST');
    expect(xirrReq.request.body).toEqual({ currentPrices: [] });
    xirrReq.flush({
      xirr: 0.14,
      xirrPercentage: 14,
      calculationDate: '2026-12-06',
      cashFlowsCount: 4,
      converged: true,
      includesOpenPositions: false,
      message: null,
    });
  });

  it('POSTs EntityExportRequest to /api/v1/me/portfolio/stocks/download and parses filename', () => {
    let filename = '';
    service.exportPortfolio('assets').subscribe((res) => {
      filename = res.filename;
      expect(res.blob).toBeInstanceOf(Blob);
    });

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/stocks/download`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.body).toEqual({
      entityName: 'assets',
      emailAddresses: [],
      selectedColumns: [],
      queryFilters: [],
    });
    req.flush(new Blob(['xlsx']), {
      headers: {
        'Content-Disposition':
          'attachment; filename="portfolio-06-December-2026.xlsx"',
      },
    });
    expect(filename).toBe('portfolio-06-December-2026.xlsx');
  });

  it('POSTs multipart FormData to /api/v1/me/portfolio/holdings/reconciliations', () => {
    const file = new File(['isin,qty'], 'holdings.csv', { type: 'text/csv' });
    let broker = '';
    service
      .reconcileHoldings('ZERODHA', ' Self ', file)
      .subscribe((res) => (broker = res.brokerName));

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/holdings/reconciliations`,
    );
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body.get('brokerName')).toBe('ZERODHA');
    expect(body.get('accountHolder')).toBe('Self');
    expect(body.get('file')).toBe(file);

    req.flush({
      brokerName: 'ZERODHA',
      accountHolder: 'Self',
      statementDate: '2026-12-01',
      recordedThrough: '2026-12-01',
      tradeDatesAfterStatement: [],
      lines: [],
    });
    expect(broker).toBe('ZERODHA');
  });

  it('returns deterministic demo fixtures without HTTP calls in Demo mode', () => {
    isDemoSpy.mockReturnValue(true);
    let summaryTotal = 0;
    service
      .getPortfolioSummary()
      .subscribe((s) => (summaryTotal = s.totalInvested));
    expect(summaryTotal).toBeGreaterThan(0);

    let xirrIncludesOpen = true;
    service
      .calculateXirr({ currentPrices: [] })
      .subscribe((x) => (xirrIncludesOpen = x.includesOpenPositions));
    expect(xirrIncludesOpen).toBe(false);
  });

  it('extracts filenames safely from Content-Disposition headers', () => {
    expect(
      extractDownloadFilename('attachment; filename="report.xlsx"', 'fb.xlsx'),
    ).toBe('report.xlsx');
    expect(
      extractDownloadFilename('attachment; filename=plain.xlsx', 'fb.xlsx'),
    ).toBe('plain.xlsx');
    expect(extractDownloadFilename(null, 'fb.xlsx')).toBe('fb.xlsx');
  });
});

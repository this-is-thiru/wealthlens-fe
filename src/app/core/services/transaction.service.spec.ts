import { TestBed } from '@angular/core/testing';
import {
  HttpErrorResponse,
  HttpEventType,
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TransactionService } from './transaction.service';
import { BaseurlService } from './baseurl.service';
import { AssetRequest } from '../../shared/models/asset-request.model';

const DEMO_EMAIL = 'demo@wealthlens.com';
const USER_EMAIL = 'investor@wealthlens.com';
const BASE = 'http://api.test';

const SAMPLE_ASSET_REQUEST: AssetRequest = {
  stockCode: 'RELIANCE',
  stockName: 'Reliance Industries',
  exchangeName: 'NSE',
  brokerName: 'ZERODHA',
  assetType: 'EQUITY',
  price: 2500,
  quantity: 10,
  transactionType: 'BUY',
  transactionDate: '2026-03-15',
};

describe('TransactionService (demo account)', () => {
  let service: TransactionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(TransactionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function refusal(call: Promise<unknown>): Promise<HttpErrorResponse> {
    try {
      await call;
    } catch (error) {
      return error as HttpErrorResponse;
    }
    throw new Error('expected the call to be refused');
  }

  it('refuses adding a transaction with 403 when the user is the demo account', async () => {
    const error = await refusal(
      firstValueFrom(service.addTransaction(DEMO_EMAIL, SAMPLE_ASSET_REQUEST)),
    );
    expect(error.status).toBe(403);
    expect(error.error.message).toBe(
      'Adding transactions is disabled in read-only guest session.',
    );
  });

  it('refuses a file import with 403 when the user is the demo account', async () => {
    const file = new File(['x'], 'transactions.xlsx');
    const error = await refusal(
      firstValueFrom(service.uploadTransactions(DEMO_EMAIL, file, 'Q1')),
    );
    expect(error.status).toBe(403);
    expect(error.error.message).toBe(
      'File import is disabled in read-only guest session.',
    );
  });

  it('refuses clearing records with 403 when the user is the demo account', async () => {
    const error = await refusal(
      firstValueFrom(service.clearAllRecords(DEMO_EMAIL)),
    );
    expect(error.status).toBe(403);
    expect(error.error.message).toBe(
      'Clearing records is disabled in read-only guest session.',
    );
  });

  it('returns only the asked stock from sample data when the user is the demo account', async () => {
    const quant = await firstValueFrom(
      service.getTransactionsByStock(DEMO_EMAIL, 'QUANT_SMALL'),
    );
    const sbi = await firstValueFrom(
      service.getTransactionsByStock(DEMO_EMAIL, 'SBI_BLUE'),
    );

    expect(quant).toHaveLength(10);
    expect(quant.every((row) => row.stockCode === 'QUANT_SMALL')).toBe(true);
    expect(sbi).toHaveLength(9);
    expect(sbi.every((row) => row.stockCode === 'SBI_BLUE')).toBe(true);
  });
});

describe('TransactionService (API v1 contracts)', () => {
  let service: TransactionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(TransactionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('paginates GET /api/v1/me/portfolio/transactions across multiple pages', () => {
    let rows: unknown[] = [];
    service.getUserTransactions(USER_EMAIL).subscribe((r) => (rows = r));

    const p0 = http.expectOne(
      `${BASE}/api/v1/me/portfolio/transactions?page=0&size=200`,
    );
    expect(p0.request.method).toBe('GET');
    p0.flush({
      content: [{ id: '1', stockCode: 'INFY' }],
      page: { number: 0, size: 200, totalElements: 2, totalPages: 2 },
    });

    const p1 = http.expectOne(
      `${BASE}/api/v1/me/portfolio/transactions?page=1&size=200`,
    );
    p1.flush({
      content: [{ id: '2', stockCode: 'TCS' }],
      page: { number: 1, size: 200, totalElements: 2, totalPages: 2 },
    });

    expect(rows).toHaveLength(2);
  });

  it('POSTs queryFilters (not filters) to /api/v1/me/portfolio/transactions/search', () => {
    let rows: unknown[] = [];
    const queryFilters = [
      { filterKey: 'stock_code', operation: 'EQUALS', value: 'INFY' },
    ];
    service
      .getCurrentTransactions(USER_EMAIL, queryFilters)
      .subscribe((r) => (rows = r));

    const req = http.expectOne(
      `${BASE}/api/v1/me/portfolio/transactions/search?page=0&size=200`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ queryFilters });
    req.flush({
      content: [{ id: '1', stockCode: 'INFY' }],
      page: { number: 0, size: 200, totalElements: 1, totalPages: 1 },
    });

    expect(rows).toHaveLength(1);
  });

  it('D1: POSTs addTransaction to /api/v1/me/portfolio/transaction/v2 with text responseType', () => {
    let text = '';
    service
      .addTransaction(USER_EMAIL, SAMPLE_ASSET_REQUEST)
      .subscribe((r) => (text = r));

    const req = http.expectOne(`${BASE}/api/v1/me/portfolio/transaction/v2`);
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('text');
    expect(req.request.body).toEqual(SAMPLE_ASSET_REQUEST);
    req.flush('Transaction recorded');

    expect(text).toBe('Transaction recorded');
  });

  it('D5: POSTs uploadTransactions to /api/v1/me/portfolio/transactions/uploads?quarter=Q2 as text', () => {
    const file = new File(['xlsx'], 'q2.xlsx');
    let responseBody: string | null = null;

    service.uploadTransactions(USER_EMAIL, file, 'Q2').subscribe((ev) => {
      if (ev.type === HttpEventType.Response) {
        responseBody = ev.body;
      }
    });

    const req = http.expectOne(
      `${BASE}/api/v1/me/portfolio/transactions/uploads?quarter=Q2`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('text');
    req.flush(
      'From q2.xlsx, quarter Q2: 5 recorded, 0 already recorded by an earlier send of this file',
    );

    expect(responseBody).toContain('5 recorded');
  });

  it('DELETEs /api/v1/me/portfolio as text for clearAllRecords', () => {
    let msg = '';
    service.clearAllRecords(USER_EMAIL).subscribe((r) => (msg = r));

    const req = http.expectOne(`${BASE}/api/v1/me/portfolio`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.responseType).toBe('text');
    req.flush('User records deleted successfully');

    expect(msg).toBe('User records deleted successfully');
  });

  it('GETs /api/v1/public/templates as blob with Content-Disposition filename for downloadTemplate (B1, G4)', () => {
    let result: { blob: Blob; filename: string } | undefined;
    service.downloadTemplate().subscribe((r) => (result = r));

    const req = http.expectOne(`${BASE}/api/v1/public/templates`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['excel']), {
      headers: {
        'Content-Disposition':
          'attachment; filename="transactions-template.xlsx"',
      },
    });

    expect(result?.blob).toBeInstanceOf(Blob);
    expect(result?.filename).toBe('transactions-template.xlsx');
  });

  it('POSTs raw broker tradebook to /api/v1/me/portfolio/transactions/broker-imports (omits accountHolderId when unselected, sends it when selected, never sends accountType)', () => {
    const zFile = new File(['xlsx'], 'zerodha.xlsx');
    let zBody: string | null = null;
    service
      .importBrokerTradebook(USER_EMAIL, {
        file: zFile,
        brokerName: 'ZERODHA',
        accountHolderId: '',
        exchangeName: 'NSE',
      })
      .subscribe((ev) => {
        if (ev.type === HttpEventType.Response) zBody = ev.body;
      });

    const zReq = http.expectOne(
      `${BASE}/api/v1/me/portfolio/transactions/broker-imports`,
    );
    expect(zReq.request.method).toBe('POST');
    expect(zReq.request.responseType).toBe('text');
    const zForm = zReq.request.body as FormData;
    expect(zForm.get('brokerName')).toBe('ZERODHA');
    expect(zForm.has('accountHolderId')).toBe(false);
    expect(zForm.has('accountHolder')).toBe(false);
    expect(zForm.has('accountType')).toBe(false);
    expect(zForm.get('exchangeName')).toBeNull();
    zReq.flush(
      'From zerodha.xlsx: 4 recorded, 0 already recorded by an earlier import or upload',
    );
    expect(zBody).toContain('4 recorded');

    const fFile = new File(['csv'], 'fyers.csv');
    service
      .importBrokerTradebook(USER_EMAIL, {
        file: fFile,
        brokerName: 'FYERS',
        accountHolderId: ' holder-spouse ',
        exchangeName: 'BSE',
      })
      .subscribe();

    const fReq = http.expectOne(
      `${BASE}/api/v1/me/portfolio/transactions/broker-imports`,
    );
    const fForm = fReq.request.body as FormData;
    expect(fForm.get('brokerName')).toBe('FYERS');
    expect(fForm.get('accountHolderId')).toBe('holder-spouse');
    expect(fForm.has('accountType')).toBe(false);
    expect(fForm.get('exchangeName')).toBe('BSE');
    fReq.flush(
      'From fyers.csv: 2 recorded, 0 already recorded by an earlier import or upload',
    );
  });

  it('rejects broker tradebook import for demo user with 403 and Fyers without exchange with 400', async () => {
    const file = new File(['csv'], 'fyers.csv');
    let demoErr: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(
        service.importBrokerTradebook(DEMO_EMAIL, {
          file,
          brokerName: 'ZERODHA',
          accountHolderId: null,
        }),
      );
    } catch (e) {
      demoErr = e as HttpErrorResponse;
    }
    expect(demoErr?.status).toBe(403);

    let fyersErr: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(
        service.importBrokerTradebook(USER_EMAIL, {
          file,
          brokerName: 'FYERS',
          accountHolderId: 'holder-1',
        }),
      );
    } catch (e) {
      fyersErr = e as HttpErrorResponse;
    }
    expect(fyersErr?.status).toBe(400);
  });

  it('PUTs /api/v1/me/portfolio/broker-import-starts with accountHolderId (selected vs null) and refuses demo user with 403', async () => {
    let response = '';
    service
      .setBrokerImportStart(USER_EMAIL, {
        brokerName: 'ZERODHA',
        accountHolderId: ' holder-1 ',
        startsOn: '2025-04-01',
      })
      .subscribe((r) => (response = r));

    const req = http.expectOne(
      `${BASE}/api/v1/me/portfolio/broker-import-starts`,
    );
    expect(req.request.method).toBe('PUT');
    expect(req.request.responseType).toBe('text');
    expect(req.request.body).toEqual({
      brokerName: 'ZERODHA',
      accountHolderId: 'holder-1',
      startsOn: '2025-04-01',
    });
    req.flush('Imports from ZERODHA start on 2025-04-01');
    expect(response).toContain('2025-04-01');

    // Empty string must normalize to null, never ''
    service
      .setBrokerImportStart(USER_EMAIL, {
        brokerName: 'UPSTOX',
        accountHolderId: '',
        startsOn: '2025-04-01',
      })
      .subscribe();
    const ownReq = http.expectOne(
      `${BASE}/api/v1/me/portfolio/broker-import-starts`,
    );
    expect(ownReq.request.body).toEqual({
      brokerName: 'UPSTOX',
      accountHolderId: null,
      startsOn: '2025-04-01',
    });
    ownReq.flush('Imports from UPSTOX start on 2025-04-01');

    let demoErr: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(
        service.setBrokerImportStart(DEMO_EMAIL, {
          brokerName: 'ZERODHA',
          accountHolderId: null,
          startsOn: '2025-04-01',
        }),
      );
    } catch (e) {
      demoErr = e as HttpErrorResponse;
    }
    expect(demoErr?.status).toBe(403);
  });

  it('GETs open held-trades count from /api/v1/me/portfolio/held-trades?page=0&size=1 (0 in demo mode)', async () => {
    const demoCount = await firstValueFrom(
      service.getOpenHeldTradesCount(DEMO_EMAIL),
    );
    expect(demoCount).toBe(0);

    let count = -1;
    service.getOpenHeldTradesCount(USER_EMAIL).subscribe((c) => (count = c));
    const req = http.expectOne(
      `${BASE}/api/v1/me/portfolio/held-trades?page=0&size=1`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [{ id: 'ht-1', status: 'HELD' }],
      page: { number: 0, size: 1, totalElements: 3, totalPages: 3 },
    });
    expect(count).toBe(3);
  });

  it('GETs paginated held trades and POSTs answer to /api/v1/me/portfolio/held-trades/{id}/answers (WI-2.1)', async () => {
    const demoPage = await firstValueFrom(
      service.getHeldTradesPage(DEMO_EMAIL, 0, 20),
    );
    expect(demoPage.content).toEqual([]);

    let pageRes:
      | { content: unknown[]; page: { totalElements: number } }
      | undefined;
    service
      .getHeldTradesPage(USER_EMAIL, 1, 20)
      .subscribe((r) => (pageRes = r));
    const listReq = http.expectOne(
      `${BASE}/api/v1/me/portfolio/held-trades?page=1&size=20`,
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({
      content: [{ id: 'ht-9', status: 'HELD' }],
      page: { number: 1, size: 20, totalElements: 21, totalPages: 2 },
    });
    expect(pageRes?.page.totalElements).toBe(21);

    let answerMsg = '';
    service
      .answerHeldTrade(USER_EMAIL, 'ht-9', 'DIFFERENT_TRADE')
      .subscribe((m) => (answerMsg = m));
    const ansReq = http.expectOne(
      `${BASE}/api/v1/me/portfolio/held-trades/ht-9/answers`,
    );
    expect(ansReq.request.method).toBe('POST');
    expect(ansReq.request.responseType).toBe('text');
    expect(ansReq.request.body).toEqual({ answer: 'DIFFERENT_TRADE' });
    ansReq.flush('INFY recorded; 0 waiting rows recorded');
    expect(answerMsg).toContain('recorded');

    let demoErr: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(
        service.answerHeldTrade(DEMO_EMAIL, 'ht-9', 'SAME_TRADE'),
      );
    } catch (e) {
      demoErr = e as HttpErrorResponse;
    }
    expect(demoErr?.status).toBe(403);
  });

  it('GETs holdings with X-Held-Trades header via getAllHoldingsWithMeta (WI-2.2, P3)', () => {
    let meta: { holdings: unknown[]; heldTradesCount: number } | undefined;
    service.getAllHoldingsWithMeta(USER_EMAIL).subscribe((r) => (meta = r));

    const req = http.expectOne(`${BASE}/api/v1/me/portfolio/stocks`);
    expect(req.request.method).toBe('GET');
    req.flush(
      [
        {
          stockCode: 'INFY',
          stockName: 'Infosys',
          assetType: 'EQUITY',
          price: 1500,
          quantity: 10,
          totalValue: 15000,
        },
      ],
      {
        headers: { 'X-Held-Trades': '4' },
      },
    );

    expect(meta?.holdings).toHaveLength(1);
    expect(meta?.heldTradesCount).toBe(4);
  });

  it('interprets backend upload & broker-import summaries including corporate-action holds and held trades (B5)', () => {
    const ok = service.interpretUploadResponse(
      'From trades.xlsx, quarter Q1: 12 recorded, 2 already recorded by an earlier send of this file',
    );
    expect(ok.tone).toBe('success');
    expect(ok.message).toContain('12 recorded');

    const corpHeld = service.interpretUploadResponse(
      'From trades.xlsx, quarter Q1: 8 recorded, 0 already recorded by an earlier send of this file; held back for a corporate action: [tx-1, tx-2]',
    );
    expect(corpHeld.tone).toBe('warn');
    expect(corpHeld.details[0]).toContain('2 transactions are held');

    const heldForAnswer = service.interpretUploadResponse(
      'From zerodha.xlsx: 3 recorded, 1 already recorded by an earlier import or upload, 2 held for your answer at GET /api/v1/me/portfolio/held-trades',
    );
    expect(heldForAnswer.tone).toBe('warn');
    expect(heldForAnswer.title).toBe('Completed with rows on hold');
    expect(heldForAnswer.details[0]).toContain(
      '2 trades are held for your answer',
    );

    const allDuplicates = service.interpretUploadResponse(
      'From FYERS_tradebook_YM00915_2025-04-21_to_2025-04-21.csv: 0 recorded, 4 already recorded by an earlier import or upload',
    );
    expect(allDuplicates.tone).toBe('warn');
    expect(allDuplicates.title).toBe('Already imported');
    expect(allDuplicates.message).toContain('0 recorded, 4 already recorded');

    const noneRecorded = service.interpretUploadResponse(
      'From fyers.csv: 0 recorded, 0 already recorded by an earlier import or upload',
    );
    expect(noneRecorded.tone).toBe('warn');
    expect(noneRecorded.title).toBe('No new transactions recorded');
  });

  it('classifies RFC 9457 ProblemDetail, 409 collision (G2), 20 MB too-large (D3), and 5xx request ID (G7)', () => {
    const pdErr = new HttpErrorResponse({
      status: 400,
      error: JSON.stringify({
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid quarter: Q5',
      }),
    });
    expect(service.classifyUploadError(pdErr)).toMatchObject({
      category: 'bad-request',
      message: 'Invalid quarter: Q5',
    });

    const conflictErr = new HttpErrorResponse({
      status: 409,
      error: JSON.stringify({
        status: 409,
        detail:
          'Another trade was being recorded at the same moment; this one was not recorded — send it again',
      }),
    });
    expect(service.classifyUploadError(conflictErr)).toMatchObject({
      category: 'conflict',
      title: 'Concurrent trade collision',
    });

    const serverErr = new HttpErrorResponse({
      status: 500,
      error: JSON.stringify({
        status: 500,
        detail: 'Internal error. Quote X-Request-Id req-abc-123',
      }),
    });
    expect(service.classifyUploadError(serverErr)).toMatchObject({
      category: 'server',
      message: 'Internal error. Quote X-Request-Id req-abc-123',
    });

    expect(
      service.classifyUploadError({ category: 'too-large' }).message,
    ).toContain('20 MB');
  });

  it('fetches official template columns from GET /api/v1/public/templates/fields', () => {
    let fields: string[] = [];
    service.getTemplateFields().subscribe((res) => (fields = res));

    const req = http.expectOne(`${BASE}/api/v1/public/templates/fields`);
    expect(req.request.method).toBe('GET');
    req.flush(['Stock Name', 'Stock Code', 'Asset Type', 'Broker']);

    expect(fields).toEqual([
      'Stock Name',
      'Stock Code',
      'Asset Type',
      'Broker',
    ]);
  });

  it('POSTs dateRange to /api/v1/me/portfolio/stocks/search and reads X-Held-Trades', () => {
    let result: { holdings: unknown[]; heldTradesCount: number } | undefined;
    service
      .searchStocksByDateRangeWithMeta(USER_EMAIL, '2025-04-01', '2026-03-31')
      .subscribe((r) => (result = r));

    const req = http.expectOne(`${BASE}/api/v1/me/portfolio/stocks/search`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      dateRange: { startDate: '2025-04-01', endDate: '2026-03-31' },
    });
    req.flush([{ stockCode: 'INFY' }], {
      headers: { 'X-Held-Trades': '2' },
    });

    expect(result?.holdings).toHaveLength(1);
    expect(result?.heldTradesCount).toBe(2);
  });

  it('POSTs snake_case queryFilters with isDateField to /api/v1/me/portfolio/assets/search', () => {
    let result: { holdings: unknown[]; heldTradesCount: number } | undefined;
    const filters = [
      {
        filterKey: 'broker_name' as const,
        operation: 'EQUALS' as const,
        value: 'ZERODHA',
        isDateField: false,
      },
    ];
    service
      .searchAssetsWithMeta(USER_EMAIL, filters)
      .subscribe((r) => (result = r));

    const req = http.expectOne(`${BASE}/api/v1/me/portfolio/assets/search`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ queryFilters: filters });
    req.flush([{ stockCode: 'INFY', brokerName: 'ZERODHA' }], {
      headers: { 'X-Held-Trades': '1' },
    });

    expect(result?.holdings).toHaveLength(1);
    expect(result?.heldTradesCount).toBe(1);
  });
});

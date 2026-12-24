import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  PORTFOLIO_DEMO_MUTATION_ERROR,
  PortfolioWorkflowsService,
} from './portfolio-workflows.service';
import { requiresPreviousOwner } from '../models/portfolio-workflows.model';

describe('PortfolioWorkflowsService', () => {
  let service: PortfolioWorkflowsService;
  let httpMock: HttpTestingController;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const dummyFile = new File(['symbol,qty'], 'tradebook.csv', {
    type: 'text/csv',
  });

  beforeEach(() => {
    isDemoSignal = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        PortfolioWorkflowsService,
        {
          provide: BaseurlService,
          useValue: { getBaseUrl: () => 'http://localhost:8080' },
        },
        {
          provide: AuthService,
          useValue: { isDemo: isDemoSignal },
        },
      ],
    });

    service = TestBed.inject(PortfolioWorkflowsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  it('loads a linked acquisition by its ledger id', () => {
    service
      .getHoldingEntry('movement/42')
      .subscribe((entry) => expect(entry.kind).toBe('MOVEMENT'));
    const req = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/portfolio/holding-entries/movement%2F42',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ kind: 'MOVEMENT', id: 'movement/42' });
  });
  it('pages through the signed-in holding ledger and keeps demo local', () => {
    service.getHoldingEntries(2, 10).subscribe();
    const req = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/portfolio/holding-entries?page=2&size=10',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], page: { number: 2, totalPages: 3 } });
    isDemoSignal.set(true);
    service
      .getHoldingEntries()
      .subscribe((result) => expect(result.content[0].id).toBe('demo-entry-1'));
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('identifies acquisition modes requiring previousOwner accurately', () => {
    expect(requiresPreviousOwner('PURCHASE')).toBe(false);
    expect(requiresPreviousOwner('GIFT')).toBe(true);
    expect(requiresPreviousOwner('WILL')).toBe(true);
    expect(requiresPreviousOwner('INHERITANCE')).toBe(true);
  });

  it('calls broker import, start date, and property sales endpoints with exact paths and response types', () => {
    const base = 'http://localhost:8080/api/v1/me/portfolio';

    let importMsg = '';
    service
      .importBrokerTradebook(dummyFile, 'FYERS', 'holder-1', 'nse')
      .subscribe((res) => (importMsg = res));
    const impReq = httpMock.expectOne(`${base}/transactions/broker-imports`);
    expect(impReq.request.method).toBe('POST');
    expect(impReq.request.responseType).toBe('text');
    expect(impReq.request.body instanceof FormData).toBe(true);
    impReq.flush('Imported 12 trades');
    expect(importMsg).toBe('Imported 12 trades');

    service
      .setBrokerImportStart({
        brokerName: 'ZERODHA',
        accountHolderId: 'holder-1',
        startsOn: '2025-04-01',
      })
      .subscribe();
    const startReq = httpMock.expectOne(`${base}/broker-import-starts`);
    expect(startReq.request.method).toBe('PUT');
    expect(startReq.request.body).toEqual({
      brokerName: 'ZERODHA',
      accountHolderId: 'holder-1',
      startsOn: '2025-04-01',
    });
    startReq.flush('Start date saved');

    service.listPropertySales(0, 10).subscribe();
    httpMock
      .expectOne(`${base}/properties/sales?page=0&size=10`)
      .flush({ content: [] });

    service
      .recordPropertySale({
        propertyName: 'Plot A',
        acquiredOn: '2020-01-01',
        acquisitionMode: 'PURCHASE',
        costRupees: 1000000,
        acquisitionExpenses: {},
        transferredOn: '2025-05-01',
        considerationRupees: 2000000,
        transferExpenses: {},
        stampDutyValueRupees: 2000000,
        improvements: [],
      })
      .subscribe();
    const postProp = httpMock.expectOne(`${base}/properties/sales`);
    expect(postProp.request.method).toBe('POST');
    expect(postProp.request.responseType).toBe('text');
    postProp.flush('Recorded');

    service.removePropertySale('sale-1').subscribe();
    const delProp = httpMock.expectOne(`${base}/properties/sales/sale-1`);
    expect(delProp.request.method).toBe('DELETE');
    expect(delProp.request.responseType).toBe('text');
    delProp.flush('Removed');
  });

  it('serves static property sales fixture and blocks all mutations in Demo mode', () => {
    isDemoSignal.set(true);

    let count = 0;
    service
      .listPropertySales()
      .subscribe((res) => (count = res.content.length));
    expect(count).toBe(1);

    const blocked: Observable<unknown>[] = [
      service.importBrokerTradebook(dummyFile, 'ZERODHA'),
      service.setBrokerImportStart({
        brokerName: 'ZERODHA',
        startsOn: '2025-04-01',
      }),
      service.recordPropertySale({
        propertyName: 'Plot A',
        acquiredOn: '2020-01-01',
        costRupees: 1000000,
        acquisitionExpenses: {},
        transferredOn: '2025-05-01',
        considerationRupees: 2000000,
        transferExpenses: {},
        stampDutyValueRupees: 2000000,
        improvements: [],
      }),
      service.removePropertySale('demo-prop-1'),
    ];

    for (const obs of blocked) {
      let msg = '';
      obs.subscribe({ error: (e: Error) => (msg = e.message) });
      expect(msg).toBe(PORTFOLIO_DEMO_MUTATION_ERROR);
    }
  });
});

import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController,
} from '@angular/common/http/testing';
import { BaseurlService } from '@services/baseurl.service';
import { CustodyTransferService } from './custody-transfer.service';

describe('CustodyTransferService', () => {
  let service: CustodyTransferService;
  let httpMock: HttpTestingController;
  const BASE = 'http://localhost:8080';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(CustodyTransferService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('POSTs a custody transfer and DELETEs to undo it', () => {
    service
      .record({
        fromBroker: 'ZERODHA',
        toBroker: 'FYERS',
        assetType: 'EQUITY',
        stockCode: 'INFY',
        quantity: 20,
        transferDate: '2025-03-10',
      })
      .subscribe((res) => expect(res.id).toBe('ct-1'));

    const postReq = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/custody-transfers`,
    );
    expect(postReq.request.method).toBe('POST');
    postReq.flush({ id: 'ct-1', lots: [] });

    service.undo('ct-1').subscribe((res) => expect(res.voided).toBe(true));
    const delReq = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/custody-transfers/ct-1`,
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ id: 'ct-1', voided: true, lots: [] });
  });

  it('GETs custody transfers with includeVoided and stockCode query params', () => {
    service
      .list({ stockCode: 'infy', includeVoided: true })
      .subscribe((rows) => expect(rows.length).toBe(1));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${BASE}/api/v1/me/portfolio/custody-transfers` &&
        r.params.get('stockCode') === 'INFY' &&
        r.params.get('includeVoided') === 'true',
    );
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'ct-1', lots: [] }]);
  });
});

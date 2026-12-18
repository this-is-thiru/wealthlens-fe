import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController,
} from '@angular/common/http/testing';
import { BaseurlService } from '@services/baseurl.service';
import { SecurityMovementService } from './security-movement.service';

describe('SecurityMovementService', () => {
  let service: SecurityMovementService;
  let httpMock: HttpTestingController;
  const BASE = 'http://localhost:8080';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
      ],
    });
    service = TestBed.inject(SecurityMovementService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('POSTs a security movement to /api/v1/me/portfolio/movements', () => {
    service
      .record({
        stockCode: 'INFY',
        direction: 'CREDIT',
        reasonCode: 'IPO_CREDIT',
        quantity: 15,
        movementDate: '2025-03-01',
        unitCost: 1500,
      })
      .subscribe((res) => {
        expect(res.id).toBe('mov-1');
      });

    const req = httpMock.expectOne(`${BASE}/api/v1/me/portfolio/movements`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.reasonCode).toBe('IPO_CREDIT');
    req.flush({ id: 'mov-1', stockCode: 'INFY' });
  });

  it('GETs filtered movements with query params', () => {
    service
      .list({ stockCode: 'infy', reasonCode: 'GIFT', brokerName: 'ZERODHA' })
      .subscribe((rows) => expect(rows.length).toBe(1));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${BASE}/api/v1/me/portfolio/movements` &&
        r.params.get('stockCode') === 'INFY' &&
        r.params.get('reasonCode') === 'GIFT' &&
        r.params.get('brokerName') === 'ZERODHA',
    );
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'mov-2', stockCode: 'INFY' }]);
  });

  it('POSTs void to /api/v1/me/portfolio/movements/{id}/void (W-574)', () => {
    service.voidMovement('mov-9').subscribe((res) => {
      expect(res.voided).toBe(true);
    });

    const req = httpMock.expectOne(
      `${BASE}/api/v1/me/portfolio/movements/mov-9/void`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush({ id: 'mov-9', stockCode: 'INFY', voided: true });
  });
});

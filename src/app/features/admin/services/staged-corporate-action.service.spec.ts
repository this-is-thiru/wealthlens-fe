import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController,
} from '@angular/common/http/testing';
import { BaseurlService } from '@services/baseurl.service';
import { CorporateActionDto } from '@models/corporate-action.model';
import { StagedCorporateActionService } from './staged-corporate-action.service';

describe('StagedCorporateActionService', () => {
  let service: StagedCorporateActionService;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://api.test/api/v1/admin/corporate-actions/staged';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        {
          provide: BaseurlService,
          useValue: { getBaseUrl: () => 'http://api.test' },
        },
      ],
    });
    service = TestBed.inject(StagedCorporateActionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('imports exchange CSV as multipart FormData with heldOnly flag', () => {
    const file = new File(['SYMBOL,PURPOSE\nINFY,BONUS 1:1'], 'nse.csv', {
      type: 'text/csv',
    });

    service.importCsv('NSE', file, true).subscribe((res) => {
      expect(res.staged).toBe(1);
    });

    const req = httpMock.expectOne(`${baseUrl}/import`);
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body.get('exchange')).toBe('NSE');
    expect(body.get('heldOnly')).toBe('true');
    expect((body.get('file') as File).name).toBe('nse.csv');
    req.flush({
      staged: 1,
      skippedDuplicate: 0,
      skippedNotHeld: 2,
      skippedNonStructural: 3,
    });
  });

  it('lists staged corporate actions with status, page, and size params', () => {
    service.list('PENDING_REVIEW', 1, 10).subscribe((page) => {
      expect(page.totalElements).toBe(1);
    });

    const req = httpMock.expectOne(
      `${baseUrl}?page=1&size=10&status=PENDING_REVIEW`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [],
      totalElements: 1,
      totalPages: 1,
      number: 1,
      size: 10,
    });
  });

  it('promotes a staged corporate action with CorporateActionDto payload', () => {
    const dto: CorporateActionDto = {
      stockCode: 'INFY',
      stockName: 'Infosys Ltd',
      type: 'BONUS',
      assetType: 'EQUITY',
      ratio: '1:1',
      exDate: '2025-06-01',
      recordDate: '2025-06-01',
      allotmentDate: '2025-06-05',
      priority: 0,
    };

    service.promote('stg-1', dto).subscribe((res) => {
      expect(res.status).toBe('PROMOTED');
    });

    const req = httpMock.expectOne(`${baseUrl}/stg-1/promote`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({
      id: 'stg-1',
      sourceExchange: 'NSE',
      stockCode: 'INFY',
      status: 'PROMOTED',
      promotedActionId: 'ca-99',
    });
  });

  it('rejects a staged corporate action with reviewNote', () => {
    service.reject('stg-2', { reviewNote: 'Duplicate filing' }).subscribe();

    const req = httpMock.expectOne(`${baseUrl}/stg-2/reject`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ reviewNote: 'Duplicate filing' });
    req.flush({
      id: 'stg-2',
      sourceExchange: 'BSE',
      stockCode: 'TCS',
      status: 'REJECTED',
      reviewNote: 'Duplicate filing',
    });
  });
});

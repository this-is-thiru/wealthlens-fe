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
import { ItrWorkspaceM2Service } from './itr-workspace-m2.service';
import { ITR_DEMO_MUTATION_ERROR } from './itr-workspace.service';
import {
  BANK_MASKED_NUMBER_PATTERN,
  isPlainTextDocumentType,
} from '../models/itr-workspace-m2.model';

describe('ItrWorkspaceM2Service', () => {
  let service: ItrWorkspaceM2Service;
  let httpMock: HttpTestingController;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const dummyFile = new File(['hello'], 'salary.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  beforeEach(() => {
    isDemoSignal = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ItrWorkspaceM2Service,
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

    service = TestBed.inject(ItrWorkspaceM2Service);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('validates bank masked number regex and plain-text document types', () => {
    expect(BANK_MASKED_NUMBER_PATTERN.test('XXXX1234')).toBe(true);
    expect(BANK_MASKED_NUMBER_PATTERN.test('****99')).toBe(true);
    expect(BANK_MASKED_NUMBER_PATTERN.test('123456789012')).toBe(false);
    expect(isPlainTextDocumentType('TRACES_STATEMENT')).toBe(true);
    expect(isPlainTextDocumentType('FORM_16')).toBe(false);
  });

  it('calls all 15 TaxProfileReferenceController endpoints', () => {
    const base = 'http://localhost:8080/api/v1/me/tax/profiles/p-1';

    service.listFamilyMembers('p-1').subscribe();
    httpMock.expectOne(`${base}/family-members`).flush([]);
    service
      .createFamilyMember('p-1', {
        name: 'Anita',
        relationship: 'SPOUSE',
        dateOfBirth: '1993-08-14',
      })
      .subscribe();
    httpMock.expectOne(`${base}/family-members`).flush({});
    service
      .replaceFamilyMember('p-1', 'f-1', {
        name: 'Anita',
        relationship: 'SPOUSE',
        dateOfBirth: '1993-08-14',
      })
      .subscribe();
    httpMock.expectOne(`${base}/family-members/f-1`).flush({});

    service.listEmployers('p-1').subscribe();
    httpMock.expectOne(`${base}/employers`).flush([]);
    service
      .createEmployer('p-1', {
        name: 'Acme',
        tan: 'BLRA12345B',
        type: 'PRIVATE',
      })
      .subscribe();
    httpMock.expectOne(`${base}/employers`).flush({});
    service
      .replaceEmployer('p-1', 'e-1', {
        name: 'Acme',
        tan: 'BLRA12345B',
        type: 'PRIVATE',
      })
      .subscribe();
    httpMock.expectOne(`${base}/employers/e-1`).flush({});

    service.listLandlords('p-1').subscribe();
    httpMock.expectOne(`${base}/landlords`).flush([]);
    service.createLandlord('p-1', { name: 'Ramesh' }).subscribe();
    httpMock.expectOne(`${base}/landlords`).flush({});
    service.replaceLandlord('p-1', 'l-1', { name: 'Ramesh' }).subscribe();
    httpMock.expectOne(`${base}/landlords/l-1`).flush({});

    service.listLenders('p-1').subscribe();
    httpMock.expectOne(`${base}/lenders`).flush([]);
    service.createLender('p-1', { name: 'HDFC', kind: 'BANK' }).subscribe();
    httpMock.expectOne(`${base}/lenders`).flush({});
    service
      .replaceLender('p-1', 'ln-1', { name: 'HDFC', kind: 'BANK' })
      .subscribe();
    httpMock.expectOne(`${base}/lenders/ln-1`).flush({});

    service.listBankAccounts('p-1').subscribe();
    httpMock.expectOne(`${base}/bank-accounts`).flush([]);
    service
      .createBankAccount('p-1', {
        bankName: 'HDFC',
        kind: 'SAVINGS',
        maskedNumber: 'XXXX1234',
      })
      .subscribe();
    httpMock.expectOne(`${base}/bank-accounts`).flush({});
    service
      .replaceBankAccount('p-1', 'b-1', {
        bankName: 'HDFC',
        kind: 'SAVINGS',
        maskedNumber: 'XXXX1234',
      })
      .subscribe();
    httpMock.expectOne(`${base}/bank-accounts/b-1`).flush({});
  });

  it('sends multipart preview and If-Match apply on SalaryImportController', () => {
    service.previewSalaryImport('draft-1', dummyFile).subscribe();
    const prevReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1/salary-import',
    );
    expect(prevReq.request.method).toBe('POST');
    expect(prevReq.request.body instanceof FormData).toBe(true);
    prevReq.flush({
      draftId: 'draft-1',
      taxYear: '2025-26',
      matched: [],
      returned: [],
      matchedTotal: { amountInRupees: 0 },
      components: [],
    });

    // Reject malformed ETag client-side
    let badEtagErr = '';
    service
      .applySalaryImport('draft-1', 'rev-2', dummyFile, {
        mappings: [],
        leftOut: [],
        employment: {},
      })
      .subscribe({ error: (e: Error) => (badEtagErr = e.message) });
    expect(badEtagErr).toContain('"rev-N"');

    let returnedEtag = '';
    service
      .applySalaryImport('draft-1', '"rev-2"', dummyFile, {
        mappings: [{ row: 4, code: 'BASIC' }],
        leftOut: [],
        employment: { employerName: 'Acme' },
      })
      .subscribe((res) => (returnedEtag = res.etag));

    const applyReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/drafts/draft-1/salary-import/apply',
    );
    expect(applyReq.request.headers.get('If-Match')).toBe('"rev-2"');
    expect(applyReq.request.body instanceof FormData).toBe(true);
    applyReq.flush(
      {
        id: 'draft-1',
        workspaceId: 'ws-1',
        label: 'Original',
        status: 'DRAFT',
        revision: 3,
        regimeElection: null,
        inputs: {},
      },
      { headers: { ETag: '"rev-3"' } },
    );
    expect(returnedEtag).toBe('"rev-3"');
  });

  it('calls DocumentController upload, parse, and confirm endpoints', () => {
    const pdf = new File(['%PDF'], 'form16.pdf', { type: 'application/pdf' });
    service.uploadDocument('p-1', 2025, 'FORM_16', pdf).subscribe();
    const upReq = httpMock.expectOne(
      'http://localhost:8080/api/v1/me/tax/documents',
    );
    expect(upReq.request.body instanceof FormData).toBe(true);
    upReq.flush({
      documentId: 'doc-1',
      profileId: 'p-1',
      taxYear: '2025-26',
      documentType: 'FORM_16',
      pages: 2,
      uploadedAt: '2026-03-10T10:00:00',
      newlyStored: true,
    });

    service.getDocumentParse('doc-1').subscribe();
    httpMock
      .expectOne('http://localhost:8080/api/v1/me/tax/documents/doc-1/parse')
      .flush({
        documentId: 'doc-1',
        state: 'READ',
        reading: null,
        employeePan: 'MATCHES',
        confirmed: false,
      });

    service
      .confirmDocumentParse('doc-1', {
        attemptId: 'att-1',
        accepted: ['salary.gross'],
        corrected: {},
        rejected: [],
      })
      .subscribe();
    httpMock
      .expectOne('http://localhost:8080/api/v1/me/tax/documents/doc-1/confirm')
      .flush({
        documentId: 'doc-1',
        state: 'READ',
        reading: null,
        employeePan: 'MATCHES',
        confirmed: true,
      });
  });

  it('blocks all mutations and uploads in Demo mode with 0 HTTP calls', () => {
    isDemoSignal.set(true);

    let famCount = 0;
    service.listFamilyMembers('demo-1').subscribe((r) => (famCount = r.length));
    expect(famCount).toBe(1);

    const blocked: Observable<unknown>[] = [
      service.createFamilyMember('demo-1', {
        name: 'A',
        relationship: 'SPOUSE',
        dateOfBirth: '1990-01-01',
      }),
      service.createEmployer('demo-1', {
        name: 'A',
        tan: 'BLR123456A',
        type: 'PRIVATE',
      }),
      service.createLandlord('demo-1', { name: 'L' }),
      service.createLender('demo-1', { name: 'B', kind: 'BANK' }),
      service.createBankAccount('demo-1', { bankName: 'B', kind: 'SAVINGS' }),
      service.previewSalaryImport('draft-1', dummyFile),
      service.applySalaryImport('draft-1', '"rev-1"', dummyFile, {
        mappings: [],
        leftOut: [],
        employment: {},
      }),
      service.uploadDocument('demo-1', 2025, 'FORM_16', dummyFile),
      service.getDocumentParse('doc-1'),
      service.confirmDocumentParse('doc-1', {
        attemptId: 'a',
        accepted: [],
        corrected: {},
        rejected: [],
      }),
    ];

    for (const obs of blocked) {
      let msg = '';
      obs.subscribe({ error: (e: Error) => (msg = e.message) });
      expect(msg).toBe(ITR_DEMO_MUTATION_ERROR);
    }
  });
});

import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { map, Observable, of, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  DraftView,
  DraftWithEtag,
  isValidRevisionEtag,
  resolveDraftEtag,
} from '../models/itr-workspace.model';
import {
  BankAccountRequest,
  BankAccountResponse,
  ConfirmationRequest,
  DocumentType,
  DocumentView,
  EmployerRequest,
  EmployerResponse,
  FamilyMemberRequest,
  FamilyMemberResponse,
  LandlordRequest,
  LandlordResponse,
  LenderRequest,
  LenderResponse,
  ParseView,
  SalaryImportDecisions,
  SalaryImportPreview,
} from '../models/itr-workspace-m2.model';
import { ITR_DEMO_MUTATION_ERROR } from './itr-workspace.service';

const DEMO_FAMILY: FamilyMemberResponse[] = [
  {
    id: 'demo-fam-1',
    name: 'Anita (Demo)',
    relationship: 'SPOUSE',
    dateOfBirth: '1993-08-14',
    dependant: false,
    disability: null,
    dateOfDeath: null,
    multipleBirthAfterFirstChild: false,
    residentInIndia: true,
    maskedPan: 'XXXXX5678K',
  },
];

const DEMO_EMPLOYERS: EmployerResponse[] = [
  {
    id: 'demo-emp-1',
    name: 'Acme Tech Pvt Ltd (Demo)',
    maskedTan: 'BLRXXXXXXX',
    maskedPan: 'XXXXX9012C',
    type: 'PRIVATE',
    address: 'Bengaluru, Karnataka',
  },
];

const DEMO_LANDLORDS: LandlordResponse[] = [
  {
    id: 'demo-ll-1',
    name: 'Ramesh Rao (Demo)',
    address: 'Indiranagar, Bengaluru',
    maskedPan: 'XXXXX3456P',
    relationshipToTaxpayer: null,
  },
];

const DEMO_LENDERS: LenderResponse[] = [
  {
    id: 'demo-lend-1',
    name: 'HDFC Bank (Demo)',
    address: 'Mumbai',
    maskedPan: null,
    kind: 'BANK',
  },
];

const DEMO_BANK_ACCOUNTS: BankAccountResponse[] = [
  {
    id: 'demo-bank-1',
    bankName: 'HDFC Bank (Demo)',
    ifsc: 'HDFC0000123',
    maskedNumber: 'XXXX1234',
    kind: 'SAVINGS',
    nominatedForRefund: true,
  },
];

@Injectable({
  providedIn: 'root',
})
export class ItrWorkspaceM2Service {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/tax`;
  }

  // -------------------------------------------------------------------------
  // 1. TaxProfileReferenceController (15 endpoints)
  // -------------------------------------------------------------------------

  listFamilyMembers(profileId: string): Observable<FamilyMemberResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_FAMILY.map((m) => ({ ...m })));
    }
    return this.http.get<FamilyMemberResponse[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/family-members`,
    );
  }

  createFamilyMember(
    profileId: string,
    request: FamilyMemberRequest,
  ): Observable<FamilyMemberResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<FamilyMemberResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/family-members`,
      request,
    );
  }

  replaceFamilyMember(
    profileId: string,
    id: string,
    request: FamilyMemberRequest,
  ): Observable<FamilyMemberResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.put<FamilyMemberResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/family-members/${encodeURIComponent(id)}`,
      request,
    );
  }

  listEmployers(profileId: string): Observable<EmployerResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_EMPLOYERS.map((e) => ({ ...e })));
    }
    return this.http.get<EmployerResponse[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/employers`,
    );
  }

  createEmployer(
    profileId: string,
    request: EmployerRequest,
  ): Observable<EmployerResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<EmployerResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/employers`,
      request,
    );
  }

  replaceEmployer(
    profileId: string,
    id: string,
    request: EmployerRequest,
  ): Observable<EmployerResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.put<EmployerResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/employers/${encodeURIComponent(id)}`,
      request,
    );
  }

  listLandlords(profileId: string): Observable<LandlordResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_LANDLORDS.map((l) => ({ ...l })));
    }
    return this.http.get<LandlordResponse[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/landlords`,
    );
  }

  createLandlord(
    profileId: string,
    request: LandlordRequest,
  ): Observable<LandlordResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<LandlordResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/landlords`,
      request,
    );
  }

  replaceLandlord(
    profileId: string,
    id: string,
    request: LandlordRequest,
  ): Observable<LandlordResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.put<LandlordResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/landlords/${encodeURIComponent(id)}`,
      request,
    );
  }

  listLenders(profileId: string): Observable<LenderResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_LENDERS.map((l) => ({ ...l })));
    }
    return this.http.get<LenderResponse[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/lenders`,
    );
  }

  createLender(
    profileId: string,
    request: LenderRequest,
  ): Observable<LenderResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<LenderResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/lenders`,
      request,
    );
  }

  replaceLender(
    profileId: string,
    id: string,
    request: LenderRequest,
  ): Observable<LenderResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.put<LenderResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/lenders/${encodeURIComponent(id)}`,
      request,
    );
  }

  listBankAccounts(profileId: string): Observable<BankAccountResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_BANK_ACCOUNTS.map((b) => ({ ...b })));
    }
    return this.http.get<BankAccountResponse[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/bank-accounts`,
    );
  }

  createBankAccount(
    profileId: string,
    request: BankAccountRequest,
  ): Observable<BankAccountResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<BankAccountResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/bank-accounts`,
      request,
    );
  }

  replaceBankAccount(
    profileId: string,
    id: string,
    request: BankAccountRequest,
  ): Observable<BankAccountResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.put<BankAccountResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/bank-accounts/${encodeURIComponent(id)}`,
      request,
    );
  }

  // -------------------------------------------------------------------------
  // 2. SalaryImportController (2 multipart endpoints)
  // -------------------------------------------------------------------------

  previewSalaryImport(
    draftId: string,
    file: File,
  ): Observable<SalaryImportPreview> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<SalaryImportPreview>(
      `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/salary-import`,
      form,
    );
  }

  applySalaryImport(
    draftId: string,
    ifMatchEtag: string,
    file: File,
    decisions: SalaryImportDecisions,
  ): Observable<DraftWithEtag> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    const trimmedEtag = ifMatchEtag?.trim();
    if (!isValidRevisionEtag(trimmedEtag)) {
      return throwError(
        () =>
          new Error(
            'Invalid revision ETag. Expected quoted format "rev-N". Reload the draft and try again.',
          ),
      );
    }
    const form = new FormData();
    form.append('file', file, file.name);
    form.append(
      'decisions',
      new Blob([JSON.stringify(decisions)], { type: 'application/json' }),
    );
    const headers = new HttpHeaders({ 'If-Match': trimmedEtag });
    return this.http
      .post<DraftView>(
        `${this.baseUrl}/drafts/${encodeURIComponent(draftId)}/salary-import/apply`,
        form,
        { headers, observe: 'response' },
      )
      .pipe(map((res) => this.extractDraftWithEtag(res)));
  }

  // -------------------------------------------------------------------------
  // 3. DocumentController (3 endpoints)
  // -------------------------------------------------------------------------

  uploadDocument(
    profileId: string,
    taxYear: number,
    documentType: DocumentType,
    file: File,
  ): Observable<DocumentView> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('profileId', profileId);
    form.append('taxYear', String(taxYear));
    form.append('documentType', documentType);
    return this.http.post<DocumentView>(`${this.baseUrl}/documents`, form);
  }

  getDocumentParse(documentId: string): Observable<ParseView> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.get<ParseView>(
      `${this.baseUrl}/documents/${encodeURIComponent(documentId)}/parse`,
    );
  }

  confirmDocumentParse(
    documentId: string,
    request: ConfirmationRequest,
  ): Observable<ParseView> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(ITR_DEMO_MUTATION_ERROR));
    }
    return this.http.post<ParseView>(
      `${this.baseUrl}/documents/${encodeURIComponent(documentId)}/confirm`,
      request,
    );
  }

  private extractDraftWithEtag(res: HttpResponse<DraftView>): DraftWithEtag {
    const draft = res.body as DraftView;
    const etag = resolveDraftEtag(res.headers.get('ETag'), draft.revision);
    return { draft, etag };
  }
}

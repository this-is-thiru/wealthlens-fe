import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth.service';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  CapitalGainsView,
  HeldAssetsView,
  HeldAssetTerm,
  TaxpayerProfileRequest,
  TaxpayerProfileResponse,
} from '../models/tax-filing.model';

const DEMO_MUTATION_ERROR =
  'Changes cannot be saved in Demo mode. Sign in with your account to perform this action.';

const DEMO_PROFILES: TaxpayerProfileResponse[] = [
  {
    id: 'demo-profile-1',
    name: 'Thiru (Demo)',
    maskedPan: 'XXXXX1234F',
    kind: 'INDIVIDUAL',
    dateOfBirth: '1992-05-10',
    residentialStatus: 'RESIDENT',
    disability: null,
    dateOfDeath: null,
    accountHolderId: 'demo-holder-primary',
  },
];

const DEMO_CAPITAL_GAINS: CapitalGainsView = {
  realised: [
    {
      facts: {
        assetKind: 'LISTED_EQUITY',
        sttOnAcquisition: 'PAID',
        sttOnTransfer: 'PAID',
        acquisitionMode: 'PURCHASE',
        acquiredOn: '2024-04-15',
        transferredOn: '2025-09-20',
      },
      gain: { amountInRupees: 42500 },
      charges: [
        {
          side: 'TRANSFER',
          code: 'BROKERAGE',
          amount: { amountInRupees: 20 },
          limb: 'TRANSFER_EXPENDITURE',
        },
      ],
      term: 'LONG_TERM',
      termRow: 'RS-CG-TERM-EQ-12M',
      monthsRead: 12,
      leftOutBy: null,
    },
  ],
  salesWithoutFacts: [],
  heldAsOf: null,
  held: [],
};

const DEMO_HELD_ASSETS: HeldAssetsView = {
  asOf: '2026-03-31',
  lots: [
    {
      stockCode: 'NIFTYBEES',
      broker: 'ZERODHA',
      accountHolder: 'Thiru (Primary)',
      quantity: 25,
      acquiredOn: '2024-04-15',
      term: 'LONG_TERM',
      termRow: 'RS-CG-TERM-EQ-12M',
      monthsRead: 12,
      longTermFrom: '2025-04-16',
      note: null,
      estimatedFromYear: null,
      saleRoutes: null,
    },
    {
      stockCode: 'RELIANCE',
      broker: 'ZERODHA',
      accountHolder: 'Thiru (Primary)',
      quantity: 10,
      acquiredOn: '2025-11-10',
      term: 'SHORT_TERM',
      termRow: 'RS-CG-TERM-EQ-12M',
      monthsRead: 12,
      longTermFrom: '2026-11-11',
      note: null,
      estimatedFromYear: null,
      saleRoutes: null,
    },
  ],
  totals: [
    {
      stockCode: 'NIFTYBEES',
      longTermQuantity: 25,
      shortTermQuantity: 0,
      quantityWithoutTerm: 0,
    },
    {
      stockCode: 'RELIANCE',
      longTermQuantity: 0,
      shortTermQuantity: 10,
      quantityWithoutTerm: 0,
    },
  ],
};

@Injectable({
  providedIn: 'root',
})
export class TaxFilingService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/tax`;
  }

  getProfiles(): Observable<TaxpayerProfileResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_PROFILES.map((p) => ({ ...p })));
    }
    return this.http.get<TaxpayerProfileResponse[]>(`${this.baseUrl}/profiles`);
  }

  createProfile(
    request: TaxpayerProfileRequest,
  ): Observable<TaxpayerProfileResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(DEMO_MUTATION_ERROR));
    }
    return this.http.post<TaxpayerProfileResponse>(
      `${this.baseUrl}/profiles`,
      this.sanitizeProfileRequest(request),
    );
  }

  replaceProfile(
    profileId: string,
    request: TaxpayerProfileRequest,
  ): Observable<TaxpayerProfileResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(DEMO_MUTATION_ERROR));
    }
    return this.http.put<TaxpayerProfileResponse>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}`,
      this.sanitizeProfileRequest(request),
    );
  }

  getCapitalGains(
    profileId: string,
    taxYear: number,
    asOf?: string,
  ): Observable<CapitalGainsView> {
    if (this.authService.isDemo()) {
      return of({
        ...DEMO_CAPITAL_GAINS,
        heldAsOf: asOf || null,
      });
    }
    let params = new HttpParams();
    if (asOf) {
      params = params.set('asOf', asOf);
    }
    return this.http.get<CapitalGainsView>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/capital-gains/${encodeURIComponent(String(taxYear))}`,
      { params },
    );
  }

  getHeldAssets(
    profileId: string,
    asOf?: string,
    term?: HeldAssetTerm,
  ): Observable<HeldAssetsView> {
    if (this.authService.isDemo()) {
      const lots = term
        ? DEMO_HELD_ASSETS.lots.filter((l) => l.term === term)
        : DEMO_HELD_ASSETS.lots;
      return of({
        asOf: asOf || DEMO_HELD_ASSETS.asOf,
        lots: lots.map((l) => ({ ...l })),
        totals: DEMO_HELD_ASSETS.totals.map((t) => ({ ...t })),
      });
    }
    let params = new HttpParams();
    if (asOf) {
      params = params.set('asOf', asOf);
    }
    if (term) {
      params = params.set('term', term);
    }
    return this.http.get<HeldAssetsView>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/held-assets`,
      { params },
    );
  }

  downloadHeldAssetsWorkbook(
    profileId: string,
    asOf?: string,
    term?: HeldAssetTerm,
  ): Observable<Blob> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(DEMO_MUTATION_ERROR));
    }
    let params = new HttpParams();
    if (asOf) {
      params = params.set('asOf', asOf);
    }
    if (term) {
      params = params.set('term', term);
    }
    return this.http.get(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/held-assets/excel`,
      { params, responseType: 'blob' },
    );
  }

  private sanitizeProfileRequest(
    request: TaxpayerProfileRequest,
  ): TaxpayerProfileRequest {
    const holderId = request.accountHolderId?.trim();
    return {
      name: request.name.trim(),
      pan: request.pan.trim().toUpperCase(),
      kind: request.kind,
      dateOfBirth: request.dateOfBirth?.trim() || null,
      residentialStatus: request.residentialStatus,
      disability: request.disability || null,
      dateOfDeath: request.dateOfDeath?.trim() || null,
      accountHolderId: holderId || null,
    };
  }
}

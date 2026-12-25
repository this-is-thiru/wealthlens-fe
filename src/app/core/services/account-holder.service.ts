import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError, defer, finalize, share, tap } from 'rxjs';
import { BaseurlService } from './baseurl.service';
import { AuthService } from './auth.service';

export interface AccountHolderResponse {
  id: string;
  name: string;
  own: boolean;
}

export interface AccountHolderRequest {
  name: string;
}

export interface AccountHolderMergeRequest {
  intoId: string;
}

const DEMO_ACCOUNT_HOLDERS: AccountHolderResponse[] = [
  { id: 'demo-holder-primary', name: 'Thiru (Primary)', own: true },
  { id: 'demo-holder-spouse', name: 'Priya (Spouse)', own: false },
];

const DEMO_MUTATION_ERROR =
  'Changes cannot be saved in Demo mode. Sign in with your account to perform this action.';

@Injectable({
  providedIn: 'root',
})
export class AccountHolderService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);
  private readonly authService = inject(AuthService);

  private get baseUrl(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/me/portfolio/account-holders`;
  }

  private inFlight?: {
    email: string | null;
    request: Observable<AccountHolderResponse[]>;
  };

  getAccountHolders(): Observable<AccountHolderResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_ACCOUNT_HOLDERS.map((h) => ({ ...h })));
    }
    return defer(() => {
      const email = this.authService.getUserEmail();
      if (this.inFlight && this.inFlight.email === email)
        return this.inFlight.request;
      const request = this.http.get<AccountHolderResponse[]>(this.baseUrl).pipe(
        finalize(() => {
          if (this.inFlight?.request === request) this.inFlight = undefined;
        }),
        share(),
      );
      this.inFlight = { email, request };
      return request;
    });
  }

  registerAccountHolder(name: string): Observable<AccountHolderResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(DEMO_MUTATION_ERROR));
    }
    const payload: AccountHolderRequest = { name: name.trim() };
    return this.http
      .post<AccountHolderResponse>(this.baseUrl, payload)
      .pipe(tap(() => (this.inFlight = undefined)));
  }

  renameAccountHolder(
    id: string,
    name: string,
  ): Observable<AccountHolderResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(DEMO_MUTATION_ERROR));
    }
    const payload: AccountHolderRequest = { name: name.trim() };
    return this.http
      .put<AccountHolderResponse>(
        `${this.baseUrl}/${encodeURIComponent(id)}`,
        payload,
      )
      .pipe(tap(() => (this.inFlight = undefined)));
  }

  mergeAccountHolder(
    id: string,
    intoId: string,
  ): Observable<AccountHolderResponse> {
    if (this.authService.isDemo()) {
      return throwError(() => new Error(DEMO_MUTATION_ERROR));
    }
    const payload: AccountHolderMergeRequest = { intoId };
    return this.http
      .post<AccountHolderResponse>(
        `${this.baseUrl}/${encodeURIComponent(id)}/merge`,
        payload,
      )
      .pipe(tap(() => (this.inFlight = undefined)));
  }
}

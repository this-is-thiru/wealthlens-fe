import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { BaseurlService } from './baseurl.service';
import { AuthService } from './auth.service';

export interface AccountHolderResponse {
  id: string;
  name: string;
  own: boolean;
}

const DEMO_ACCOUNT_HOLDERS: AccountHolderResponse[] = [
  { id: 'demo-holder-primary', name: 'Thiru (Primary)', own: true },
  { id: 'demo-holder-spouse', name: 'Priya (Spouse)', own: false },
];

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

  getAccountHolders(): Observable<AccountHolderResponse[]> {
    if (this.authService.isDemo()) {
      return of(DEMO_ACCOUNT_HOLDERS.map((h) => ({ ...h })));
    }
    return this.http.get<AccountHolderResponse[]>(this.baseUrl);
  }
}

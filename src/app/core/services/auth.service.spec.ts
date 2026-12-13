import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { BaseurlService } from './baseurl.service';
import { NotificationService } from './notification.service';
import { StorageKey, UserRole } from '@core/enums';

function makeJwt(
  email: string,
  expOffsetSec = 900,
  authorities = ['FACTOR_PASSWORD', 'ROLE_USER'],
): string {
  const payload = {
    sub: email,
    exp: Math.floor(Date.now() / 1000) + expOffsetSec,
    authorities,
  };
  const encoded = btoa(JSON.stringify(payload))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return `eyJhbGciOiJIUzI1NiJ9.${encoded}.sig`;
}

describe('AuthService (API v1)', () => {
  const BASE = 'http://api.test';
  let service: AuthService;
  let httpMock: HttpTestingController;
  let routerSpy: { url: string; navigate: ReturnType<typeof vi.fn> };
  let notificationServiceSpy: {
    addNotification: ReturnType<typeof vi.fn>;
    syncForUser: ReturnType<typeof vi.fn>;
    clearSessionNotifications: ReturnType<typeof vi.fn>;
  };

  function initService(): void {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BaseurlService, useValue: { getBaseUrl: () => BASE } },
        { provide: Router, useValue: routerSpy },
        {
          provide: NotificationService,
          useValue: notificationServiceSpy,
        },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    routerSpy = { url: '/portfolio-analytics', navigate: vi.fn() };
    notificationServiceSpy = {
      addNotification: vi.fn(),
      syncForUser: vi.fn(),
      clearSessionNotifications: vi.fn(),
    };
    initService();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('POSTs login to /api/v1/public/auth/login, stores JWT & refresh_token, extracts email from sub and filters FACTOR_PASSWORD', () => {
    const jwt = makeJwt('user@example.com', 900, [
      'FACTOR_PASSWORD',
      'ROLE_USER',
    ]);
    let result: unknown;

    service
      .login({ email: 'user@example.com', password: 'secret' })
      .subscribe((r) => (result = r));

    const req = httpMock.expectOne(`${BASE}/api/v1/public/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({
      access_token: jwt,
      expires_in: 900,
      refresh_token: 'refresh-1',
      tokenType: 'Bearer',
      privacy_notice: '/privacy',
      privacy_notice_version: 'a'.repeat(64),
    });

    expect(result).toBeTruthy();
    expect(localStorage.getItem(StorageKey.JWT_TOKEN)).toBe(jwt);
    expect(sessionStorage.getItem(StorageKey.REFRESH_TOKEN)).toBe('refresh-1');
    expect(localStorage.getItem(StorageKey.REFRESH_TOKEN)).toBeNull();
    expect(service.userEmail()).toBe('user@example.com');
    expect(service.userRoles()).toEqual([UserRole.USER]);
    expect(service.userRole()).toBe(UserRole.USER);
    expect(service.isLoggedIn()).toBe(true);
  });

  it('POSTs register to /api/v1/public/auth/register strictly without role field', () => {
    let responseText = '';
    const versionHash = 'b'.repeat(64);

    service
      .register({
        email: 'new@example.com',
        password: 'password123',
        privacyNoticeVersion: versionHash,
      })
      .subscribe((res) => (responseText = res));

    const req = httpMock.expectOne(`${BASE}/api/v1/public/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('text');
    expect(req.request.body).toEqual({
      email: 'new@example.com',
      password: 'password123',
      privacyNoticeVersion: versionHash,
    });
    expect(Object.keys(req.request.body)).not.toContain('role');
    req.flush('user with username new@example.com added to system ');

    expect(responseText).toBe(
      'user with username new@example.com added to system ',
    );
  });

  it('deduplicates concurrent refreshToken() calls (single-flight) and rotates both tokens', () => {
    sessionStorage.setItem(StorageKey.REFRESH_TOKEN, 'refresh-old');
    const newJwt = makeJwt('user@example.com');
    const results: string[] = [];

    service.refreshToken().subscribe((r) => results.push(r.access_token));
    service.refreshToken().subscribe((r) => results.push(r.access_token));

    const req = httpMock.expectOne(`${BASE}/api/v1/public/auth/token/refresh`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ refresh_token: 'refresh-old' });
    req.flush({
      access_token: newJwt,
      expires_in: 900,
      refresh_token: 'refresh-rotated',
      tokenType: 'Bearer',
    });

    expect(results).toEqual([newJwt, newJwt]);
    expect(localStorage.getItem(StorageKey.JWT_TOKEN)).toBe(newJwt);
    expect(sessionStorage.getItem(StorageKey.REFRESH_TOKEN)).toBe(
      'refresh-rotated',
    );
  });

  it('calls POST /api/v1/public/auth/logout (204) and clears localStorage + sessionStorage on logOut()', () => {
    localStorage.setItem(StorageKey.JWT_TOKEN, makeJwt('user@example.com'));
    sessionStorage.setItem(StorageKey.REFRESH_TOKEN, 'refresh-to-revoke');

    service.logOut(true);

    const req = httpMock.expectOne(`${BASE}/api/v1/public/auth/logout`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ refresh_token: 'refresh-to-revoke' });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(localStorage.getItem(StorageKey.JWT_TOKEN)).toBeNull();
    expect(sessionStorage.getItem(StorageKey.REFRESH_TOKEN)).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('PUTs changePassword to /api/v1/me/auth/password strictly without email field', () => {
    let text = '';
    service.changePassword('oldPass', 'newPass').subscribe((r) => (text = r));

    const req = httpMock.expectOne(`${BASE}/api/v1/me/auth/password`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.responseType).toBe('text');
    expect(req.request.body).toEqual({
      password: 'oldPass',
      newPassword: 'newPass',
    });
    expect(Object.keys(req.request.body)).not.toContain('email');
    req.flush("user@example.com's password changed successfully");
    expect(text).toBe("user@example.com's password changed successfully");
  });

  it('clearSessionAfterPasswordChange() clears local tokens without calling /logout', () => {
    localStorage.setItem(StorageKey.JWT_TOKEN, makeJwt('user@example.com'));
    localStorage.setItem(StorageKey.USER_EMAIL, 'user@example.com');
    sessionStorage.setItem(StorageKey.REFRESH_TOKEN, 'revoked-by-backend');

    service.clearSessionAfterPasswordChange();

    httpMock.expectNone(`${BASE}/api/v1/public/auth/logout`);
    expect(localStorage.getItem(StorageKey.JWT_TOKEN)).toBeNull();
    expect(localStorage.getItem(StorageKey.USER_EMAIL)).toBeNull();
    expect(sessionStorage.getItem(StorageKey.REFRESH_TOKEN)).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.userRoles()).toEqual([]);
  });

  it('silently refreshes session on cold reload when access token is expired and refresh token exists', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      StorageKey.JWT_TOKEN,
      makeJwt('reload@example.com', -120),
    );
    localStorage.setItem(StorageKey.USER_EMAIL, 'reload@example.com');
    sessionStorage.setItem(StorageKey.REFRESH_TOKEN, 'refresh-on-reload');

    initService();

    const freshJwt = makeJwt('reload@example.com', 900, [
      'FACTOR_PASSWORD',
      'ROLE_SUPER_USER',
    ]);
    const req = httpMock.expectOne(`${BASE}/api/v1/public/auth/token/refresh`);
    expect(req.request.body).toEqual({ refresh_token: 'refresh-on-reload' });
    req.flush({
      access_token: freshJwt,
      expires_in: 900,
      refresh_token: 'refresh-rotated-reload',
      tokenType: 'Bearer',
    });

    expect(service.isLoggedIn()).toBe(true);
    expect(service.userEmail()).toBe('reload@example.com');
    expect(service.userRole()).toBe(UserRole.SUPER_USER);
    expect(service.isSuperUser()).toBe(true);
  });

  it('syncs cross-tab logout via storage event without firing duplicate /logout HTTP calls', () => {
    const jwt = makeJwt('tab@example.com');
    service.login({ email: 'tab@example.com', password: 'secret' }).subscribe();
    httpMock.expectOne(`${BASE}/api/v1/public/auth/login`).flush({
      access_token: jwt,
      expires_in: 900,
      refresh_token: 'rt-tab',
      tokenType: 'Bearer',
      privacy_notice: '/privacy',
      privacy_notice_version: 'a'.repeat(64),
    });
    expect(service.isLoggedIn()).toBe(true);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: StorageKey.JWT_TOKEN,
        oldValue: jwt,
        newValue: null,
      }),
    );

    httpMock.expectNone(`${BASE}/api/v1/public/auth/logout`);
    expect(service.isLoggedIn()).toBe(false);
    expect(service.userEmail()).toBeNull();
    expect(service.userRoles()).toEqual([]);
    expect(sessionStorage.getItem(StorageKey.REFRESH_TOKEN)).toBeNull();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('syncs cross-tab login when another tab writes a valid JWT to localStorage', () => {
    expect(service.isLoggedIn()).toBe(false);
    const otherTabJwt = makeJwt('other@example.com', 900, [
      'FACTOR_PASSWORD',
      'ROLE_SUPER_USER',
    ]);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: StorageKey.JWT_TOKEN,
        oldValue: null,
        newValue: otherTabJwt,
      }),
    );

    expect(service.isLoggedIn()).toBe(true);
    expect(service.userEmail()).toBe('other@example.com');
    expect(service.userRole()).toBe(UserRole.SUPER_USER);
  });

  it('clears local session on cross-tab localStorage.clear() (key === null) and removes listener on destroy', () => {
    const jwt = makeJwt('clear@example.com');
    service
      .login({ email: 'clear@example.com', password: 'secret' })
      .subscribe();
    httpMock.expectOne(`${BASE}/api/v1/public/auth/login`).flush({
      access_token: jwt,
      expires_in: 900,
      refresh_token: 'rt-clear',
      tokenType: 'Bearer',
      privacy_notice: '/privacy',
      privacy_notice_version: 'a'.repeat(64),
    });

    window.dispatchEvent(
      new StorageEvent('storage', { key: null, newValue: null }),
    );
    expect(service.isLoggedIn()).toBe(false);

    service.ngOnDestroy();
    const afterDestroyJwt = makeJwt('ignored@example.com');
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: StorageKey.JWT_TOKEN,
        newValue: afterDestroyJwt,
      }),
    );
    expect(service.isLoggedIn()).toBe(false);
  });

  it('syncs and clears notifications across login, demo login, logout, password change, and cross-tab events', () => {
    // Signed-out boot clears any leftover notifications
    expect(
      notificationServiceSpy.clearSessionNotifications,
    ).toHaveBeenCalledTimes(1);

    // Login syncs notifications for the authenticated user
    const jwt = makeJwt('alice@example.com');
    service
      .login({ email: 'alice@example.com', password: 'secret' })
      .subscribe();
    httpMock.expectOne(`${BASE}/api/v1/public/auth/login`).flush({
      access_token: jwt,
      expires_in: 900,
      refresh_token: 'rt-alice',
      tokenType: 'Bearer',
      privacy_notice: '/privacy',
      privacy_notice_version: 'a'.repeat(64),
    });
    expect(notificationServiceSpy.syncForUser).toHaveBeenCalledWith(
      'alice@example.com',
    );

    // Password change clears session notifications
    service.clearSessionAfterPasswordChange();
    expect(
      notificationServiceSpy.clearSessionNotifications,
    ).toHaveBeenCalledTimes(2);

    // Demo login binds notifications to the demo account
    service.loginAsDemo();
    expect(notificationServiceSpy.syncForUser).toHaveBeenCalledWith(
      AuthService.DEMO_EMAIL,
    );

    // Logout clears session notifications
    service.logOut(false);
    expect(
      notificationServiceSpy.clearSessionNotifications,
    ).toHaveBeenCalledTimes(3);

    // Cross-tab login binds notifications to the new tab's user
    const bobJwt = makeJwt('bob@example.com');
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: StorageKey.JWT_TOKEN,
        newValue: bobJwt,
      }),
    );
    expect(notificationServiceSpy.syncForUser).toHaveBeenCalledWith(
      'bob@example.com',
    );

    // Cross-tab logout clears notifications
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: StorageKey.JWT_TOKEN,
        oldValue: bobJwt,
        newValue: null,
      }),
    );
    expect(
      notificationServiceSpy.clearSessionNotifications,
    ).toHaveBeenCalledTimes(4);
  });

  it('clears cached broker import start-date state on sign-out', () => {
    localStorage.setItem(
      'wealthlens_broker_import_starts',
      JSON.stringify({
        owner: 'alice@example.com',
        entries: { 'ZERODHA::SELF': '2025-04-01' },
      }),
    );

    service.logOut(false);

    expect(localStorage.getItem('wealthlens_broker_import_starts')).toBeNull();
  });
});

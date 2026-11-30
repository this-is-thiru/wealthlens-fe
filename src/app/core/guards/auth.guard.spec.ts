import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { authGuard } from './auth.guard';
import { AuthService } from '@services/auth.service';
import { StorageService } from '@services/storage.service';
import { StorageKey } from '@core/enums';

describe('authGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;
  let storageSpy: {
    getItem: ReturnType<typeof vi.fn>;
    isTokenValid: ReturnType<typeof vi.fn>;
  };
  let authSpy: {
    hasRefreshToken: ReturnType<typeof vi.fn>;
    refreshToken: ReturnType<typeof vi.fn>;
    logOut: ReturnType<typeof vi.fn>;
  };
  let router: Router;

  beforeEach(() => {
    storageSpy = {
      getItem: vi.fn(),
      isTokenValid: vi.fn(),
    };
    authSpy = {
      hasRefreshToken: vi.fn(),
      refreshToken: vi.fn(),
      logOut: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: StorageService, useValue: storageSpy },
        { provide: AuthService, useValue: authSpy },
      ],
    });

    router = TestBed.inject(Router);
  });

  it('allows activation when a valid access token is present', () => {
    storageSpy.getItem.mockReturnValue('valid-jwt');
    storageSpy.isTokenValid.mockReturnValue(true);

    const result = TestBed.runInInjectionContext(() =>
      authGuard(dummyRoute, {
        url: '/portfolio-analytics',
      } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
    expect(storageSpy.getItem).toHaveBeenCalledWith(StorageKey.JWT_TOKEN);
  });

  it('silently refreshes when access token is expired and refresh token exists', () => {
    storageSpy.getItem.mockReturnValue('expired-jwt');
    storageSpy.isTokenValid.mockReturnValue(false);
    authSpy.hasRefreshToken.mockReturnValue(true);
    authSpy.refreshToken.mockReturnValue(
      of({
        access_token: 'new-jwt',
        expires_in: 900,
        refresh_token: 'new-rt',
        tokenType: 'Bearer',
      }),
    );

    const result$ = TestBed.runInInjectionContext(() =>
      authGuard(dummyRoute, {
        url: '/portfolio-analytics',
      } as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>;

    let emitted: boolean | UrlTree | undefined;
    result$.subscribe((val) => (emitted = val));

    expect(emitted).toBe(true);
    expect(authSpy.refreshToken).toHaveBeenCalledOnce();
  });

  it('clears session and redirects to sign-in with modal outlet stripped when refresh fails', () => {
    storageSpy.getItem.mockReturnValue(null);
    storageSpy.isTokenValid.mockReturnValue(false);
    authSpy.hasRefreshToken.mockReturnValue(true);
    authSpy.refreshToken.mockReturnValue(
      throwError(() => new Error('revoked')),
    );

    const result$ = TestBed.runInInjectionContext(() =>
      authGuard(dummyRoute, {
        url: '/settings(modal:change-password)',
      } as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>;

    let emitted: boolean | UrlTree | undefined;
    result$.subscribe((val) => (emitted = val));

    expect(authSpy.logOut).toHaveBeenCalledWith(false);
    expect(emitted).toBeInstanceOf(UrlTree);
    const serialized = router.serializeUrl(emitted as UrlTree);
    expect(serialized).toContain('(modal:sign-in)');
    expect(serialized).toContain('returnUrl=%2Fsettings');
    expect(serialized).not.toContain('change-password');
  });
});

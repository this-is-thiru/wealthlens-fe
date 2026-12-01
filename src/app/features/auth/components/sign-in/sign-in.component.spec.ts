import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SignInComponent } from './sign-in.component';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';

describe('SignInComponent', () => {
  let component: SignInComponent;
  let fixture: ComponentFixture<SignInComponent>;
  let authSpy: { login: ReturnType<typeof vi.fn> };
  let notificationSpy: { addNotification: ReturnType<typeof vi.fn> };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
    navigateByUrl: ReturnType<typeof vi.fn>;
    routerState: {
      root: unknown;
      snapshot: { root: { queryParamMap: { get: ReturnType<typeof vi.fn> } } };
    };
  };

  beforeEach(async () => {
    authSpy = {
      login: vi.fn(() =>
        of({
          access_token: 'jwt',
          expires_in: 900,
          refresh_token: 'rt',
          tokenType: 'Bearer',
          privacy_notice: '/privacy',
          privacy_notice_version: 'a'.repeat(64),
        }),
      ),
    };
    notificationSpy = { addNotification: vi.fn() };
    routerMock = {
      navigate: vi.fn(),
      navigateByUrl: vi.fn(),
      routerState: {
        root: {},
        snapshot: {
          root: {
            queryParamMap: { get: vi.fn(() => null) },
          },
        },
      },
    };

    await TestBed.configureTestingModule({
      imports: [SignInComponent],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: Router, useValue: routerMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SignInComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('allows non-blank passwords shorter than 6 characters to match backend @NotBlank', () => {
    component.loginForm.setValue({
      email: 'user@example.com',
      password: 'abc',
    });
    expect(component.loginForm.valid).toBe(true);

    component.loginForm.setValue({
      email: 'user@example.com',
      password: '   ',
    });
    expect(component.loginForm.valid).toBe(false);
  });

  it('submits LoginRequest to AuthService and navigates on success', () => {
    component.loginForm.setValue({
      email: 'user@example.com',
      password: 'secret',
    });

    component.onLogin();

    expect(authSpy.login).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'secret',
    });
    expect(routerMock.navigate).toHaveBeenCalledWith([
      { outlets: { primary: ['home'], modal: null } },
    ]);
  });

  it('surfaces uniform 401 ProblemDetail message on bad credentials', () => {
    authSpy.login.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            error: { detail: 'The email or password is not correct' },
          }),
      ),
    );

    component.loginForm.setValue({
      email: 'user@example.com',
      password: 'wrong',
    });
    component.onLogin();

    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Login Failed',
      'The email or password is not correct',
      'error',
    );
  });

  it('starts a live 429 countdown, locks submit until 0s, and clears timer on destroy', () => {
    vi.useFakeTimers();
    try {
      authSpy.login.mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 429,
              error: { detail: 'Too many attempts; try again in 3 seconds' },
            }),
        ),
      );

      component.loginForm.setValue({
        email: 'user@example.com',
        password: 'wrong',
      });
      component.onLogin();

      expect(component.rateLimitSecondsRemaining).toBe(3);
      expect(component.rateLimitMessage).toContain('3 seconds');
      expect(notificationSpy.addNotification).toHaveBeenCalledWith(
        'Login Failed',
        expect.stringContaining('3 seconds'),
        'error',
      );

      // Submit blocked while locked out
      component.onLogin();
      expect(authSpy.login).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1000);
      expect(component.rateLimitSecondsRemaining).toBe(2);

      vi.advanceTimersByTime(2000);
      expect(component.rateLimitSecondsRemaining).toBe(0);
      expect(component.rateLimitMessage).toBeNull();
    } finally {
      component.ngOnDestroy();
      vi.useRealTimers();
    }
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ChangePasswordComponent } from './change-password.component';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { AuthModalRoute } from '@core/enums';

describe('ChangePasswordComponent', () => {
  let component: ChangePasswordComponent;
  let fixture: ComponentFixture<ChangePasswordComponent>;
  let authSpy: {
    isUserAuthenticated: ReturnType<typeof vi.fn>;
    changePassword: ReturnType<typeof vi.fn>;
    clearSessionAfterPasswordChange: ReturnType<typeof vi.fn>;
  };
  let notificationSpy: { addNotification: ReturnType<typeof vi.fn> };
  let routerSpy: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authSpy = {
      isUserAuthenticated: vi.fn(() => true),
      changePassword: vi.fn(() => of('Password changed')),
      clearSessionAfterPasswordChange: vi.fn(),
    };
    notificationSpy = { addNotification: vi.fn() };
    routerSpy = { navigate: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ChangePasswordComponent],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: Router, useValue: routerSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChangePasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('calls AuthService.changePassword(old, new) without email, clears local session, notifies user, and opens Sign-In modal (D1)', () => {
    component.changePasswordForm.setValue({
      oldPassword: 'oldPassword1',
      newPassword: 'newPassword2',
      confirmPassword: 'newPassword2',
    });

    component.onSubmit();

    expect(authSpy.changePassword).toHaveBeenCalledWith(
      'oldPassword1',
      'newPassword2',
    );
    expect(authSpy.clearSessionAfterPasswordChange).toHaveBeenCalledOnce();
    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Password Updated',
      'Your password was changed. Please sign in again with your new password.',
      'success',
    );
    expect(routerSpy.navigate).toHaveBeenCalledWith([
      {
        outlets: {
          primary: ['home'],
          modal: [AuthModalRoute.SIGN_IN],
        },
      },
    ]);
  });

  it('does not clear session when password change fails with 400 Invalid old password', () => {
    authSpy.changePassword.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Invalid old password' },
          }),
      ),
    );

    component.changePasswordForm.setValue({
      oldPassword: 'wrongPassword',
      newPassword: 'newPassword2',
      confirmPassword: 'newPassword2',
    });

    component.onSubmit();

    expect(authSpy.clearSessionAfterPasswordChange).not.toHaveBeenCalled();
    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Password Update Failed',
      'Invalid old password',
      'error',
    );
  });
});

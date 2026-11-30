import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsComponent } from './settings.component';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { LivePriceService } from '@services/live-price.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AuthModalRoute } from '@core/enums';

describe('SettingsComponent', () => {
  let component: SettingsComponent;
  let fixture: ComponentFixture<SettingsComponent>;
  let authSpy: {
    getUserEmail: ReturnType<typeof vi.fn>;
    logOut: ReturnType<typeof vi.fn>;
    changePassword: ReturnType<typeof vi.fn>;
    clearSessionAfterPasswordChange: ReturnType<typeof vi.fn>;
  };
  let notificationSpy: { addNotification: ReturnType<typeof vi.fn> };
  let routerSpy: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authSpy = {
      getUserEmail: vi.fn(() => 'user@example.com'),
      logOut: vi.fn(),
      changePassword: vi.fn(() => of('Password changed')),
      clearSessionAfterPasswordChange: vi.fn(),
    };
    notificationSpy = { addNotification: vi.fn() };
    routerSpy = { navigate: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: Router, useValue: routerSpy },
        {
          provide: TransactionService,
          useValue: { clearAllRecords: vi.fn(() => of('Cleared')) },
        },
        {
          provide: LivePriceService,
          useValue: {
            getGoogleSheetUrl: vi.fn(() => ''),
            saveGoogleSheetUrl: vi.fn(),
          },
        },
        {
          provide: ConfirmDialogService,
          useValue: { confirm: vi.fn(() => Promise.resolve(false)) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('calls AuthService.changePassword(old, new), clears session, notifies user, and opens Sign-In modal (D1)', () => {
    component.oldPassword = 'oldPassword1';
    component.newPassword = 'newPassword2';

    component.changePassword();

    expect(authSpy.changePassword).toHaveBeenCalledWith(
      'oldPassword1',
      'newPassword2',
    );
    expect(authSpy.clearSessionAfterPasswordChange).toHaveBeenCalledOnce();
    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Password changed',
      'Your password was updated. Please sign in again with your new password.',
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
});

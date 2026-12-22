import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthModalRoute } from '@core/enums';
import { AuthService } from '@services/auth.service';
import { LivePriceService } from '@services/live-price.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { PrivacySettingsService } from './services/privacy-settings.service';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  let component: SettingsComponent;
  let fixture: ComponentFixture<SettingsComponent>;
  let authSpy: {
    getUserEmail: ReturnType<typeof vi.fn>;
    isDemo: ReturnType<typeof vi.fn>;
    logOut: ReturnType<typeof vi.fn>;
    changePassword: ReturnType<typeof vi.fn>;
    clearSessionAfterPasswordChange: ReturnType<typeof vi.fn>;
    getPrivacyNotice: ReturnType<typeof vi.fn>;
    getPrivacyNoticeUrl: ReturnType<typeof vi.fn>;
  };
  let notificationSpy: { addNotification: ReturnType<typeof vi.fn> };
  let routerSpy: { navigate: ReturnType<typeof vi.fn> };
  let txnSpy: { clearAllRecords: ReturnType<typeof vi.fn> };
  let confirmSpy: { confirm: ReturnType<typeof vi.fn> };
  let privacySvcSpy: {
    getTimeZone: ReturnType<typeof vi.fn>;
    getBreachNotices: ReturnType<typeof vi.fn>;
    getGrievances: ReturnType<typeof vi.fn>;
    raiseGrievance: ReturnType<typeof vi.fn>;
    requestAccountErasure: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authSpy = {
      getUserEmail: vi.fn(() => 'user@example.com'),
      isDemo: vi.fn(() => false),
      logOut: vi.fn(),
      changePassword: vi.fn(() => of('Password changed')),
      clearSessionAfterPasswordChange: vi.fn(),
      getPrivacyNotice: vi.fn(() =>
        of({
          rights: [],
          identifier: 'WealthLens',
          contact: 'privacy@wealthlens.com',
          grievanceResponseDays: 14,
          purposeLapse: '3 years',
          consent: {
            personalData: [],
            purpose: '',
            withdrawal: '',
            boardComplaint: '',
          },
          version: 'v1',
        }),
      ),
      getPrivacyNoticeUrl: vi.fn(() => 'http://api.test/privacy'),
    };
    notificationSpy = { addNotification: vi.fn() };
    routerSpy = { navigate: vi.fn() };
    txnSpy = { clearAllRecords: vi.fn(() => of('Cleared')) };
    confirmSpy = { confirm: vi.fn(() => Promise.resolve(false)) };
    privacySvcSpy = {
      getTimeZone: vi.fn(() => of({ zone: 'Asia/Kolkata' })),
      getBreachNotices: vi.fn(() => of([])),
      getGrievances: vi.fn(() => of([])),
      raiseGrievance: vi.fn(),
      requestAccountErasure: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: Router, useValue: routerSpy },
        { provide: TransactionService, useValue: txnSpy },
        {
          provide: LivePriceService,
          useValue: {
            getGoogleSheetUrl: vi.fn(() => ''),
            saveGoogleSheetUrl: vi.fn(),
          },
        },
        { provide: ConfirmDialogService, useValue: confirmSpy },
        { provide: PrivacySettingsService, useValue: privacySvcSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create, load business time zone, and avoid hard-coded header hex', () => {
    expect(component).toBeTruthy();
    expect(component.businessTimeZone()).toBe('Asia/Kolkata');
    expect(component.timeZoneFallback()).toBe(false);

    const html = (fixture.nativeElement as HTMLElement).innerHTML;
    expect(html).not.toContain('#0F0F0F');
    expect(html).not.toContain('#121212');
  });

  it('calls AuthService.changePassword(old, new), clears session, notifies user, and opens Sign-In modal (D1)', () => {
    component.oldPassword.set('oldPassword1');
    component.newPassword.set('newPassword2');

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

  it('switches between all 3 tabs and blocks mutations defensively in Demo mode', async () => {
    component.setActiveTab('privacy');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('privacy');

    component.setActiveTab('danger');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('danger');

    authSpy.isDemo.mockReturnValue(true);
    component.oldPassword.set('old');
    component.newPassword.set('new');
    component.changePassword();
    await component.resetPortfolio();
    expect(authSpy.changePassword).not.toHaveBeenCalled();
    expect(txnSpy.clearAllRecords).not.toHaveBeenCalled();
  });

  it('surfaces RFC 9457 error detail when resetPortfolio fails', async () => {
    confirmSpy.confirm.mockResolvedValueOnce(true);
    txnSpy.clearAllRecords.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Portfolio lock active' } })),
    );

    await component.resetPortfolio();

    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Reset failed',
      'Portfolio lock active',
      'error',
    );
  });
});

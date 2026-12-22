import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { PrivacySettingsService } from '../../services/privacy-settings.service';
import { AccountErasurePanelComponent } from './account-erasure-panel.component';

describe('AccountErasurePanelComponent', () => {
  let component: AccountErasurePanelComponent;
  let fixture: ComponentFixture<AccountErasurePanelComponent>;
  let privacySvcSpy: { requestAccountErasure: ReturnType<typeof vi.fn> };
  let authSpy: {
    isDemo: ReturnType<typeof vi.fn>;
    clearSessionAfterPasswordChange: ReturnType<typeof vi.fn>;
  };
  let confirmSpy: { confirm: ReturnType<typeof vi.fn> };
  let routerSpy: { navigate: ReturnType<typeof vi.fn> };

  const mockReceipt = {
    email: 'investor@wealthlens.com',
    requestedAt: '2026-12-06T07:00:00',
    erasedFrom: '2027-12-06T07:00:00',
    erasedAt: null,
    contact: 'privacy@wealthlens.com',
  };

  beforeEach(async () => {
    privacySvcSpy = {
      requestAccountErasure: vi.fn().mockReturnValue(of(mockReceipt)),
    };
    authSpy = {
      isDemo: vi.fn().mockReturnValue(false),
      clearSessionAfterPasswordChange: vi.fn(),
    };
    confirmSpy = {
      confirm: vi.fn().mockResolvedValue(true),
    };
    routerSpy = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [AccountErasurePanelComponent],
      providers: [
        { provide: PrivacySettingsService, useValue: privacySvcSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: ConfirmDialogService, useValue: confirmSpy },
        { provide: Router, useValue: routerSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AccountErasurePanelComponent);
    component = fixture.componentInstance;
    component.email = 'investor@wealthlens.com';
    fixture.detectChanges();
  });

  it('blocks erasure until exact email is typed and Danger dialog is confirmed', async () => {
    expect(component.canSubmit).toBe(false);
    await component.requestErasure();
    expect(confirmSpy.confirm).not.toHaveBeenCalled();
    expect(privacySvcSpy.requestAccountErasure).not.toHaveBeenCalled();

    component.confirmationEmail = 'wrong@wealthlens.com';
    expect(component.canSubmit).toBe(false);

    component.confirmationEmail = '  INVESTOR@WEALTHLENS.COM ';
    expect(component.canSubmit).toBe(true);

    confirmSpy.confirm.mockResolvedValueOnce(false);
    await component.requestErasure();
    expect(confirmSpy.confirm).toHaveBeenCalledTimes(1);
    expect(privacySvcSpy.requestAccountErasure).not.toHaveBeenCalled();
  });

  it('displays full AccountErasureReceipt without clearing session until explicit sign-out', async () => {
    component.confirmationEmail = 'investor@wealthlens.com';
    await component.requestErasure();
    fixture.detectChanges();

    expect(privacySvcSpy.requestAccountErasure).toHaveBeenCalledTimes(1);
    expect(component.receipt()).toEqual(mockReceipt);
    // Session MUST NOT be cleared before the user saves the receipt
    expect(authSpy.clearSessionAfterPasswordChange).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Account Erasure Requested — Save Your Receipt');
    expect(text).toContain('investor@wealthlens.com');
    expect(text).toContain('privacy@wealthlens.com');
    expect(text).toContain('I have saved my receipt — Sign out');

    // Copy receipt
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });
    await component.copyReceipt();
    expect(writeTextSpy).toHaveBeenCalledWith(
      expect.stringContaining('investor@wealthlens.com'),
    );
    expect(component.copied()).toBe(true);

    // Explicit sign-out
    component.completeSignOut();
    expect(authSpy.clearSessionAfterPasswordChange).toHaveBeenCalledTimes(1);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('preserves active session and displays RFC 9457 error on API failure', async () => {
    privacySvcSpy.requestAccountErasure.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Erasure temporarily blocked' } })),
    );
    component.confirmationEmail = 'investor@wealthlens.com';
    await component.requestErasure();
    fixture.detectChanges();

    expect(component.receipt()).toBeNull();
    expect(component.errorMessage()).toContain('Erasure temporarily blocked');
    expect(authSpy.clearSessionAfterPasswordChange).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('blocks erasure mutation in Demo mode', async () => {
    authSpy.isDemo.mockReturnValue(true);
    component.confirmationEmail = 'investor@wealthlens.com';
    expect(component.canSubmit).toBe(false);
    await component.requestErasure();
    expect(privacySvcSpy.requestAccountErasure).not.toHaveBeenCalled();
  });
});

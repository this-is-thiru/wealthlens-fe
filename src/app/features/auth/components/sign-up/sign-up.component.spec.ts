import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { SignUpComponent } from './sign-up.component';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { PrivacyNotice } from '../../models/privacy-notice.model';

const HASH_V1 =
  '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
const HASH_V2 =
  '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a';

function makeNotice(version: string): PrivacyNotice {
  return {
    rights: [
      {
        right: 'Access and correction',
        section: 'Section 11',
        means: 'Write to the privacy officer.',
        endpoints: [],
      },
    ],
    identifier: 'email',
    contact: 'privacy@example.com',
    grievanceResponseDays: 30,
    purposeLapse: 'P3Y',
    consent: {
      personalData: [{ part: 'account', description: 'Email and password.' }],
      purpose: 'Track investments.',
      withdrawal: 'Request erasure.',
      boardComplaint: 'Contact the Data Protection Board of India.',
    },
    version,
  };
}

describe('SignUpComponent (DPDP consent & API v1 alignment)', () => {
  let component: SignUpComponent;
  let fixture: ComponentFixture<SignUpComponent>;
  let authServiceMock: {
    getPrivacyNotice: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authServiceMock = {
      getPrivacyNotice: vi.fn(() => of(makeNotice(HASH_V1))),
      register: vi.fn(() => of('user with username user@example.com added')),
    };

    await TestBed.configureTestingModule({
      imports: [SignUpComponent],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: NotificationService,
          useValue: { addNotification: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SignUpComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('stores full privacyNoticeVersion internally, keeps checkbox unchecked, and NEVER renders the hash in DOM', () => {
    expect(component.privacyNoticeVersion).toBe(HASH_V1);
    expect(component.registrationForm.get('acceptPrivacyNotice')?.value).toBe(
      false,
    );
    expect(component.canSubmit).toBe(false);

    const text = document.body.textContent ?? '';
    const html = document.body.innerHTML;
    expect(text).toContain('I have read and agree to the');
    expect(text).toContain('Privacy Notice');
    expect(text).not.toContain(HASH_V1);
    expect(text).not.toContain(HASH_V1.slice(0, 8));
    expect(html).not.toContain(HASH_V1);
    expect(html).not.toContain(HASH_V1.slice(0, 8));
  });

  it('opens and closes the in-app Privacy Notice viewer modal without extra API calls', () => {
    expect(authServiceMock.getPrivacyNotice).toHaveBeenCalledTimes(1);

    component.openPrivacyNotice();
    fixture.detectChanges();
    expect(component.isPrivacyModalOpen).toBe(true);
    expect(authServiceMock.getPrivacyNotice).toHaveBeenCalledTimes(1);

    component.closePrivacyNotice();
    fixture.detectChanges();
    expect(component.isPrivacyModalOpen).toBe(false);
  });

  it('submits strict RegisterRequest without role and with complete privacyNoticeVersion', () => {
    component.registrationForm.patchValue({
      email: 'user@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    });
    expect(component.canSubmit).toBe(false);

    component.registrationForm.patchValue({ acceptPrivacyNotice: true });
    expect(component.canSubmit).toBe(true);

    component.onRegistration();
    expect(authServiceMock.register).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'password123',
      privacyNoticeVersion: HASH_V1,
    });
    const sentPayload = authServiceMock.register.mock.calls[0][0];
    expect(Object.keys(sentPayload)).not.toContain('role');
  });

  it('disables registration when privacyNoticeVersion cannot be retrieved', () => {
    authServiceMock.getPrivacyNotice.mockReturnValueOnce(
      throwError(() => new Error('offline')),
    );
    component.loadPrivacyNotice(true);

    component.registrationForm.patchValue({
      email: 'user@example.com',
      password: 'password123',
      confirmPassword: 'password123',
      acceptPrivacyNotice: true,
    });

    expect(component.privacyNoticeError()).toBe(true);
    expect(component.privacyNoticeVersion).toBeNull();
    expect(component.canSubmit).toBe(false);
  });

  it('auto-refreshes privacy notice and resets consent on stale privacyNoticeVersion 400 error', () => {
    authServiceMock.register.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              detail:
                'Read the privacy notice at GET /privacy and register with its version',
            },
          }),
      ),
    );
    authServiceMock.getPrivacyNotice.mockReturnValueOnce(
      of(makeNotice(HASH_V2)),
    );

    component.registrationForm.patchValue({
      email: 'user@example.com',
      password: 'password123',
      confirmPassword: 'password123',
      acceptPrivacyNotice: true,
    });

    component.onRegistration();

    expect(component.privacyNoticeVersion).toBe(HASH_V2);
    expect(component.registrationForm.get('acceptPrivacyNotice')?.value).toBe(
      false,
    );
    expect(component.noticeUpdatedMessage()).toBeTruthy();
  });

  it('starts a live 429 countdown, disables canSubmit until 0s, and clears timer on destroy', () => {
    vi.useFakeTimers();
    try {
      authServiceMock.register.mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 429,
              error: {
                detail: 'Too many attempts; try again in 2 seconds',
              },
            }),
        ),
      );

      component.registrationForm.patchValue({
        email: 'user@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        acceptPrivacyNotice: true,
      });

      component.onRegistration();
      expect(component.rateLimitSecondsRemaining).toBe(2);
      expect(component.rateLimitMessage).toContain('2 seconds');
      expect(component.canSubmit).toBe(false);

      vi.advanceTimersByTime(2000);
      expect(component.rateLimitSecondsRemaining).toBe(0);
      expect(component.rateLimitMessage).toBeNull();
      expect(component.canSubmit).toBe(true);
    } finally {
      component.ngOnDestroy();
      vi.useRealTimers();
    }
  });
});

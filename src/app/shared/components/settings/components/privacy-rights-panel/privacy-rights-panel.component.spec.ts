import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { PrivacySettingsService } from '../../services/privacy-settings.service';
import { PrivacyRightsPanelComponent } from './privacy-rights-panel.component';

describe('PrivacyRightsPanelComponent', () => {
  let component: PrivacyRightsPanelComponent;
  let fixture: ComponentFixture<PrivacyRightsPanelComponent>;
  let privacySvcSpy: {
    getBreachNotices: ReturnType<typeof vi.fn>;
    getGrievances: ReturnType<typeof vi.fn>;
    raiseGrievance: ReturnType<typeof vi.fn>;
  };
  let authSpy: {
    isDemo: ReturnType<typeof vi.fn>;
    getPrivacyNotice: ReturnType<typeof vi.fn>;
    getPrivacyNoticeUrl: ReturnType<typeof vi.fn>;
  };
  let notificationSpy: { addNotification: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    privacySvcSpy = {
      getBreachNotices: vi.fn().mockReturnValue(of([])),
      getGrievances: vi.fn().mockReturnValue(of([])),
      raiseGrievance: vi.fn().mockReturnValue(
        of({
          id: 'grv-42',
          email: 'investor@wealthlens.com',
          text: 'Correction needed',
          receivedAt: '2026-12-06T07:00:00',
          respondBy: '2026-12-20T07:00:00',
          answer: null,
          contact: 'privacy@wealthlens.com',
        }),
      ),
    };
    authSpy = {
      isDemo: vi.fn().mockReturnValue(false),
      getPrivacyNotice: vi.fn().mockReturnValue(
        of({
          rights: [
            {
              right: 'Right to Erasure',
              section: 's.12(3)',
              means: 'Request full erasure from Settings',
              endpoints: ['/api/v1/me/privacy/erasure'],
            },
          ],
          identifier: 'WealthLens',
          contact: 'privacy@wealthlens.com',
          grievanceResponseDays: 14,
          purposeLapse: '3 years',
          consent: {
            personalData: [],
            purpose: 'Portfolio tracking',
            withdrawal: 'Anytime',
            boardComplaint: 'DPB India',
          },
          version: 'abcdef1234567890',
        }),
      ),
      getPrivacyNoticeUrl: vi.fn().mockReturnValue('http://api.test/privacy'),
    };
    notificationSpy = { addNotification: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [PrivacyRightsPanelComponent],
      providers: [
        { provide: PrivacySettingsService, useValue: privacySvcSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notificationSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PrivacyRightsPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads Privacy Notice, empty Breach Notices, and empty Grievances', () => {
    expect(authSpy.getPrivacyNotice).toHaveBeenCalledTimes(1);
    expect(privacySvcSpy.getBreachNotices).toHaveBeenCalledTimes(1);
    expect(privacySvcSpy.getGrievances).toHaveBeenCalledTimes(1);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('privacy@wealthlens.com');
    expect(text).toContain('No personal data breach notices');
    expect(text).toContain('No grievances raised yet');
  });

  it('validates blank grievances and prepends created GrievanceReceipt on submit', () => {
    component.grievanceText.set('   ');
    component.submitGrievance();
    expect(component.grievanceValidationError).toContain('Please enter');
    expect(privacySvcSpy.raiseGrievance).not.toHaveBeenCalled();

    component.grievanceText.set('Correction needed');
    component.submitGrievance();
    fixture.detectChanges();

    expect(privacySvcSpy.raiseGrievance).toHaveBeenCalledWith({
      text: 'Correction needed',
    });
    expect(component.grievances()).toHaveLength(1);
    expect(component.grievances()[0].id).toBe('grv-42');
    expect(component.grievanceText()).toBe('');
    expect(notificationSpy.addNotification).toHaveBeenCalledWith(
      'Grievance submitted',
      'Reference grv-42 recorded.',
      'success',
      '/settings',
    );
  });

  it('renders Breach Notices and surfaces RFC 9457 error on breach load failure', () => {
    privacySvcSpy.getBreachNotices.mockReturnValueOnce(
      of([
        {
          id: 'bn-1',
          text: {
            description: 'Unauthorized read',
            consequences: 'Email exposed',
            mitigation: 'Rotated keys',
            safetyMeasures: 'Update password',
          },
          postedAt: '2026-12-01T10:30:00',
          contact: 'privacy@wealthlens.com',
        },
      ]),
    );
    component.loadBreachNotices();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Unauthorized read',
    );

    privacySvcSpy.getBreachNotices.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'Service unavailable' } })),
    );
    component.loadBreachNotices();
    fixture.detectChanges();
    expect(component.breachesError()).toContain('Service unavailable');
  });

  it('renders a safe external printable /privacy link opening in a new tab', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector(
      'a[href="http://api.test/privacy"]',
    );
    expect(link).toBeTruthy();
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.getAttribute('aria-label')).toContain('opens in a new tab');
  });

  it('renders grievances as soon as the API responds, with no further interaction', async () => {
    const grievances$ = new Subject<unknown[]>();
    privacySvcSpy.getGrievances.mockReturnValue(grievances$);
    const fresh = TestBed.createComponent(PrivacyRightsPanelComponent);
    fresh.detectChanges();
    expect((fresh.nativeElement as HTMLElement).textContent).toContain(
      'Loading your grievances',
    );

    grievances$.next([
      {
        id: 'grv-7',
        email: 'investor@wealthlens.com',
        text: 'Please correct my PAN',
        receivedAt: '2026-12-06T07:00:00',
        respondBy: '2026-12-20T07:00:00',
        answer: null,
        contact: 'privacy@wealthlens.com',
      },
    ]);
    await fresh.whenStable();

    const text = (fresh.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ref: grv-7');
    expect(text).toContain('Please correct my PAN');
    expect(text).not.toContain('Loading your grievances');
  });
});

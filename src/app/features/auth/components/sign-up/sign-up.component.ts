import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';
import { RegisterRequest } from '../../models/register-request.model';
import { PrivacyNotice } from '../../models/privacy-notice.model';
import { AuthModalRoute } from '@core/enums';
import { NotificationService } from '@services/notification.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { ModalComponent } from '@shared/ui/modal/modal.component';
import { InputComponent } from '@shared/ui/input/input.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { PrivacyNoticeModalComponent } from '../privacy-notice-modal/privacy-notice-modal.component';
import {
  extractErrorMessage,
  formatRateLimitMessage,
  parseRetryAfterSeconds,
} from '@core/utils/http-error.util';

function nonBlankValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (
    typeof value === 'string' &&
    value.length > 0 &&
    value.trim().length === 0
  ) {
    return { blank: true };
  }
  return null;
}

@Component({
  selector: 'app-sign-up',
  standalone: true,
  templateUrl: './sign-up.component.html',
  styleUrls: ['./sign-up.component.css'],
  imports: [
    ReactiveFormsModule,
    CommonModule,
    RouterModule,
    LucideIconsModule,
    ModalComponent,
    InputComponent,
    ButtonComponent,
    AlertComponent,
    PrivacyNoticeModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpComponent implements OnInit, OnDestroy {
  registrationForm: FormGroup;
  isLoading = false;
  hideRegistrationP = true;
  hideRegistrationCP = true;

  privacyNotice: PrivacyNotice | null = null;
  privacyNoticeVersion: string | null = null;
  isLoadingPrivacyNotice = false;
  privacyNoticeError = false;
  isPrivacyModalOpen = false;

  rateLimitMessage: string | null = null;
  rateLimitSecondsRemaining = 0;
  noticeUpdatedMessage: string | null = null;

  private rateLimitTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    public router: Router,
    private authService: AuthService,
    private formBuilder: FormBuilder,
    private cd: ChangeDetectorRef,
    private notificationService: NotificationService,
  ) {
    this.registrationForm = this.initForm();
  }

  ngOnInit(): void {
    this.loadPrivacyNotice();
  }

  ngOnDestroy(): void {
    this.clearRateLimitCountdown();
  }

  get canSubmit(): boolean {
    return (
      this.registrationForm.valid &&
      !!this.privacyNoticeVersion &&
      !this.isLoadingPrivacyNotice &&
      !this.isLoading &&
      this.rateLimitSecondsRemaining === 0
    );
  }

  openPrivacyNotice(): void {
    this.isPrivacyModalOpen = true;
    if (!this.privacyNotice && !this.isLoadingPrivacyNotice) {
      this.loadPrivacyNotice(true);
    }
    this.cd.markForCheck();
  }

  closePrivacyNotice(): void {
    this.isPrivacyModalOpen = false;
    this.cd.markForCheck();
  }

  loadPrivacyNotice(forceRefresh = false): void {
    this.isLoadingPrivacyNotice = true;
    this.privacyNoticeError = false;
    this.cd.markForCheck();

    this.authService
      .getPrivacyNotice(forceRefresh)
      .pipe(
        finalize(() => {
          this.isLoadingPrivacyNotice = false;
          this.cd.markForCheck();
        }),
      )
      .subscribe({
        next: (notice) => {
          const version =
            typeof notice?.version === 'string' ? notice.version.trim() : '';
          if (version) {
            this.privacyNotice = notice;
            this.privacyNoticeVersion = version;
            this.privacyNoticeError = false;
          } else {
            this.privacyNotice = null;
            this.privacyNoticeVersion = null;
            this.privacyNoticeError = true;
          }
          this.cd.markForCheck();
        },
        error: () => {
          this.privacyNotice = null;
          this.privacyNoticeVersion = null;
          this.privacyNoticeError = true;
          this.cd.markForCheck();
        },
      });
  }

  private initForm(): FormGroup {
    return this.formBuilder.group(
      {
        email: ['', [Validators.required, Validators.email]],
        password: [
          '',
          [
            Validators.required,
            nonBlankValidator,
            Validators.minLength(6),
            Validators.maxLength(128),
          ],
        ],
        confirmPassword: ['', [Validators.required]],
        // Explicit DPDP consent: never preselected
        acceptPrivacyNotice: [false, [Validators.requiredTrue]],
      },
      { validators: this.passwordMatchValidator },
    );
  }

  private passwordMatchValidator(g: FormGroup) {
    return g.get('password')?.value === g.get('confirmPassword')?.value
      ? null
      : { mismatch: true };
  }

  onRegistration(): void {
    if (this.rateLimitSecondsRemaining > 0) {
      return;
    }
    if (this.registrationForm.invalid || !this.privacyNoticeVersion) {
      Object.values(this.registrationForm.controls).forEach((ctrl) =>
        ctrl.markAsTouched(),
      );
      return;
    }

    this.isLoading = true;
    this.clearRateLimitCountdown();
    this.rateLimitMessage = null;
    this.noticeUpdatedMessage = null;
    this.cd.markForCheck();

    const rawEmail = String(this.registrationForm.get('email')?.value ?? '');
    const signUpData: RegisterRequest = {
      email: rawEmail.trim(),
      password: this.registrationForm.get('password')?.value,
      privacyNoticeVersion: this.privacyNoticeVersion,
    };

    this.authService
      .register(signUpData)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cd.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.notificationService.addNotification(
            'Registration Success',
            'Account created successfully! You can now sign in.',
            'success',
          );
          void this.router.navigate(
            [{ outlets: { modal: [AuthModalRoute.SIGN_IN] } }],
            {
              queryParamsHandling: 'preserve',
            },
          );
        },
        error: (err) => {
          console.error('Registration error:', err);

          let message = 'Registration failed. Please try again later.';
          const detail = extractErrorMessage(err, '');
          const lowerDetail = detail.toLowerCase();

          if (err?.status === 429) {
            message = formatRateLimitMessage(err);
            this.rateLimitMessage = message;
            const retryAfter = parseRetryAfterSeconds(err);
            if (retryAfter && retryAfter > 0) {
              this.startRateLimitCountdown(retryAfter);
            }
          } else if (
            err?.status === 400 &&
            (lowerDetail.includes('privacy notice') ||
              lowerDetail.includes('/privacy'))
          ) {
            // Stale privacyNoticeVersion: refresh latest notice and require re-consent
            this.registrationForm.get('acceptPrivacyNotice')?.setValue(false);
            this.noticeUpdatedMessage =
              'The Privacy Notice was recently updated. Please review it and confirm your consent again.';
            message = this.noticeUpdatedMessage;
            this.loadPrivacyNotice(true);
          } else if (err?.status === 400) {
            message = detail || 'Please check your information and try again.';
          } else if (err?.status === 0) {
            message =
              'Unable to connect to the server. Please check your internet connection.';
          } else if (detail) {
            message = detail;
          }

          this.notificationService.addNotification(
            'Registration Failed',
            message,
            'error',
          );
          this.cd.markForCheck();
        },
      });
  }

  private startRateLimitCountdown(seconds: number): void {
    this.clearRateLimitCountdown();
    this.rateLimitSecondsRemaining = seconds;
    this.rateLimitMessage = this.formatCountdownMessage(seconds);

    this.rateLimitTimer = setInterval(() => {
      this.rateLimitSecondsRemaining -= 1;
      if (this.rateLimitSecondsRemaining <= 0) {
        this.clearRateLimitCountdown();
        this.rateLimitMessage = null;
      } else {
        this.rateLimitMessage = this.formatCountdownMessage(
          this.rateLimitSecondsRemaining,
        );
      }
      this.cd.markForCheck();
    }, 1000);
  }

  private clearRateLimitCountdown(): void {
    if (this.rateLimitTimer) {
      clearInterval(this.rateLimitTimer);
      this.rateLimitTimer = null;
    }
    this.rateLimitSecondsRemaining = 0;
  }

  private formatCountdownMessage(seconds: number): string {
    const unit = seconds === 1 ? 'second' : 'seconds';
    return `Too many attempts. Please try again in ${seconds} ${unit}.`;
  }

  goToSignIn(): void {
    void this.router.navigate(
      [{ outlets: { modal: [AuthModalRoute.SIGN_IN] } }],
      { queryParamsHandling: 'preserve' },
    );
  }

  onClose(): void {
    void this.router.navigate([{ outlets: { modal: null } }]);
  }
}

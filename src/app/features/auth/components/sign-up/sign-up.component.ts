import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  signal,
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
import { RateLimitCountdown } from '../../utils/rate-limit-countdown.util';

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
  readonly isLoading = signal(false);
  hideRegistrationP = true;
  hideRegistrationCP = true;

  readonly privacyNotice = signal<PrivacyNotice | null>(null);
  privacyNoticeVersion: string | null = null;
  readonly isLoadingPrivacyNotice = signal(false);
  readonly privacyNoticeError = signal(false);
  isPrivacyModalOpen = false;

  readonly noticeUpdatedMessage = signal<string | null>(null);
  private readonly rateLimit: RateLimitCountdown;

  get rateLimitMessage(): string | null {
    return this.rateLimit.message();
  }

  get rateLimitSecondsRemaining(): number {
    return this.rateLimit.secondsRemaining();
  }

  constructor(
    public router: Router,
    private authService: AuthService,
    private formBuilder: FormBuilder,
    private notificationService: NotificationService,
  ) {
    this.registrationForm = this.initForm();
    this.rateLimit = new RateLimitCountdown();
  }

  ngOnInit(): void {
    this.loadPrivacyNotice();
  }

  ngOnDestroy(): void {
    this.rateLimit.clear();
  }

  get canSubmit(): boolean {
    return (
      this.registrationForm.valid &&
      !!this.privacyNoticeVersion &&
      !this.isLoadingPrivacyNotice() &&
      !this.isLoading() &&
      this.rateLimitSecondsRemaining === 0
    );
  }

  openPrivacyNotice(): void {
    this.isPrivacyModalOpen = true;
    if (!this.privacyNotice() && !this.isLoadingPrivacyNotice()) {
      this.loadPrivacyNotice(true);
    }
  }

  closePrivacyNotice(): void {
    this.isPrivacyModalOpen = false;
  }

  loadPrivacyNotice(forceRefresh = false): void {
    this.isLoadingPrivacyNotice.set(true);
    this.privacyNoticeError.set(false);

    this.authService
      .getPrivacyNotice(forceRefresh)
      .pipe(
        finalize(() => {
          this.isLoadingPrivacyNotice.set(false);
        }),
      )
      .subscribe({
        next: (notice) => {
          const version =
            typeof notice?.version === 'string' ? notice.version.trim() : '';
          if (version) {
            this.privacyNotice.set(notice);
            this.privacyNoticeVersion = version;
            this.privacyNoticeError.set(false);
          } else {
            this.privacyNotice.set(null);
            this.privacyNoticeVersion = null;
            this.privacyNoticeError.set(true);
          }
        },
        error: () => {
          this.privacyNotice.set(null);
          this.privacyNoticeVersion = null;
          this.privacyNoticeError.set(true);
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

    this.isLoading.set(true);
    this.rateLimit.clear();
    this.rateLimit.message.set(null);
    this.noticeUpdatedMessage.set(null);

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
          this.isLoading.set(false);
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
            this.rateLimit.message.set(message);
            const retryAfter = parseRetryAfterSeconds(err);
            if (retryAfter && retryAfter > 0) {
              this.rateLimit.start(retryAfter);
            }
          } else if (
            err?.status === 400 &&
            (lowerDetail.includes('privacy notice') ||
              lowerDetail.includes('/privacy'))
          ) {
            // Stale privacyNoticeVersion: refresh latest notice and require re-consent
            this.registrationForm.get('acceptPrivacyNotice')?.setValue(false);
            message =
              'The Privacy Notice was recently updated. Please review it and confirm your consent again.';
            this.noticeUpdatedMessage.set(message);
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
        },
      });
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

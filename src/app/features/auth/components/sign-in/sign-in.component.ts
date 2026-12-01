import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';
import { LoginRequest } from '../../models/login-request.model';
import { AuthModalRoute } from '@core/enums';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { NotificationService } from '@services/notification.service';
import { ModalComponent } from '@shared/ui/modal/modal.component';
import { InputComponent } from '@shared/ui/input/input.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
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
  selector: 'app-sign-in',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    CommonModule,
    RouterModule,
    LucideIconsModule,
    ModalComponent,
    InputComponent,
    ButtonComponent,
    AlertComponent,
  ],
  templateUrl: './sign-in.component.html',
  styleUrls: ['./sign-in.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInComponent implements OnDestroy {
  loginForm: FormGroup;
  isLoading = false;
  hideLoginP = true;
  rateLimitMessage: string | null = null;
  rateLimitSecondsRemaining = 0;

  private rateLimitTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    public router: Router,
    private authService: AuthService,
    private formBuilder: FormBuilder,
    private cd: ChangeDetectorRef,
    private notificationService: NotificationService,
  ) {
    this.loginForm = this.initLoginForm();
  }

  private initLoginForm(): FormGroup {
    return this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: [
        '',
        [Validators.required, nonBlankValidator, Validators.maxLength(128)],
      ],
    });
  }

  ngOnDestroy(): void {
    this.clearRateLimitCountdown();
  }

  onLogin(): void {
    if (this.rateLimitSecondsRemaining > 0) {
      return;
    }
    if (this.loginForm.invalid) {
      Object.values(this.loginForm.controls).forEach((ctrl) =>
        ctrl.markAsTouched(),
      );
      return;
    }
    this.isLoading = true;
    this.clearRateLimitCountdown();
    this.rateLimitMessage = null;
    this.cd.markForCheck();

    const rawEmail = String(this.loginForm.get('email')?.value ?? '');
    const loginRequest: LoginRequest = {
      email: rawEmail.trim(),
      password: this.loginForm.get('password')?.value,
    };

    this.authService
      .login(loginRequest)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cd.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.notificationService.addNotification(
            'Login Success',
            'Signed in successfully',
            'success',
          );
          const returnUrl = this.getReturnUrl();
          if (returnUrl) {
            void this.router.navigateByUrl(returnUrl);
          } else {
            void this.router.navigate([
              { outlets: { primary: ['home'], modal: null } },
            ]);
          }
        },
        error: (err) => {
          console.error('Login error:', err);

          let message = 'Something went wrong. Please try again later.';
          if (err?.status === 429) {
            message = formatRateLimitMessage(err);
            this.rateLimitMessage = message;
            const retryAfter = parseRetryAfterSeconds(err);
            if (retryAfter && retryAfter > 0) {
              this.startRateLimitCountdown(retryAfter);
            }
          } else if (err?.status === 401) {
            message = extractErrorMessage(
              err,
              'The email or password is not correct.',
            );
          } else if (err?.status === 0) {
            message =
              'Unable to connect to the server. Please check your internet connection.';
          } else {
            message = extractErrorMessage(err, message);
          }

          this.notificationService.addNotification(
            'Login Failed',
            message,
            'error',
          );
          this.cd.markForCheck();
        },
      });
  }

  onClose(): void {
    void this.router.navigate([{ outlets: { modal: null } }], {
      relativeTo: this.router.routerState.root,
      queryParams: { returnUrl: null },
      queryParamsHandling: 'merge',
    });
  }

  onForgotPassword(): void {
    void this.router.navigate([
      { outlets: { modal: [AuthModalRoute.FORGOT_PASSWORD] } },
    ]);
  }

  goToSignUp(): void {
    void this.router.navigate(
      [{ outlets: { modal: [AuthModalRoute.SIGN_UP] } }],
      { queryParamsHandling: 'preserve' },
    );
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

  // Only allow in-app paths, never protocol-relative or absolute URLs
  private getReturnUrl(): string | null {
    const returnUrl =
      this.router.routerState.snapshot.root.queryParamMap.get('returnUrl');
    return returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')
      ? returnUrl
      : null;
  }
}

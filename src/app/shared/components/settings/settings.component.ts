import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { AuthModalRoute } from '@core/enums';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import {
  extractErrorMessage,
  formatRateLimitMessage,
} from '@core/utils/http-error.util';
import { AuthService } from '@services/auth.service';
import { LivePriceService } from '@services/live-price.service';
import { NotificationService } from '@services/notification.service';
import { TransactionService } from '@services/transaction.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { InputComponent } from '@shared/ui/input/input.component';
import { TabsComponent } from '@shared/ui/tabs/tabs.component';
import { AccountErasurePanelComponent } from './components/account-erasure-panel/account-erasure-panel.component';
import { AccountHoldersPanelComponent } from './components/account-holders-panel/account-holders-panel.component';
import { PrivacyRightsPanelComponent } from './components/privacy-rights-panel/privacy-rights-panel.component';
import {
  DEFAULT_BUSINESS_TIME_ZONE,
  PrivacySettingsService,
} from './services/privacy-settings.service';

type SettingsTab = 'account' | 'privacy' | 'danger';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    FooterComponent,
    BadgeComponent,
    ButtonComponent,
    InputComponent,
    TabsComponent,
    AccountHoldersPanelComponent,
    PrivacyRightsPanelComponent,
    AccountErasurePanelComponent,
  ],
  templateUrl: './settings.component.html',
})
export class SettingsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notificationService = inject(NotificationService);
  private readonly transactionService = inject(TransactionService);
  private readonly livePriceService = inject(LivePriceService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly privacySettingsService = inject(PrivacySettingsService);

  email = this.authService.getUserEmail() ?? '';
  activeTab: SettingsTab = 'account';

  readonly tabItems = [
    { label: 'Account & Preferences', value: 'account', icon: 'User' },
    { label: 'Privacy & DPDP Rights', value: 'privacy', icon: 'Shield' },
    { label: 'Danger Zone', value: 'danger', icon: 'AlertTriangle' },
  ];

  // Server business time zone (read-only)
  businessTimeZone = DEFAULT_BUSINESS_TIME_ZONE;
  timeZoneLoading = false;
  timeZoneFallback = false;

  // Change password
  oldPassword = '';
  newPassword = '';
  isChangingPassword = false;

  // Google Sheets live prices (used by Tax Filing)
  googleSheetCsvUrl = this.livePriceService.getGoogleSheetUrl();

  // Reset portfolio
  isResetting = false;

  get isDemo(): boolean {
    return this.authService.isDemo();
  }

  ngOnInit(): void {
    this.loadTimeZone();
  }

  setActiveTab(tab: string): void {
    if (tab === 'account' || tab === 'privacy' || tab === 'danger') {
      this.activeTab = tab;
    }
  }

  loadTimeZone(): void {
    this.timeZoneLoading = true;
    this.timeZoneFallback = false;
    this.privacySettingsService
      .getTimeZone()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.timeZoneLoading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          const zone = res?.zone?.trim();
          if (zone) {
            this.businessTimeZone = zone;
          } else {
            this.businessTimeZone = DEFAULT_BUSINESS_TIME_ZONE;
            this.timeZoneFallback = true;
          }
        },
        error: () => {
          this.businessTimeZone = DEFAULT_BUSINESS_TIME_ZONE;
          this.timeZoneFallback = true;
        },
      });
  }

  signOut(): void {
    this.authService.logOut();
  }

  changePassword(): void {
    if (
      this.isDemo ||
      this.isChangingPassword ||
      !this.oldPassword.trim() ||
      !this.newPassword.trim()
    ) {
      return;
    }
    this.isChangingPassword = true;

    this.authService
      .changePassword(this.oldPassword, this.newPassword)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.cdr.markForCheck()),
      )
      .subscribe({
        next: () => {
          this.isChangingPassword = false;
          this.oldPassword = '';
          this.newPassword = '';
          this.authService.clearSessionAfterPasswordChange();
          this.notificationService.addNotification(
            'Password changed',
            'Your password was updated. Please sign in again with your new password.',
            'success',
          );
          void this.router.navigate([
            {
              outlets: {
                primary: ['home'],
                modal: [AuthModalRoute.SIGN_IN],
              },
            },
          ]);
        },
        error: (err) => {
          this.isChangingPassword = false;
          const message =
            err?.status === 429
              ? formatRateLimitMessage(err)
              : extractErrorMessage(
                  err,
                  'Password change failed. Please check your current password.',
                );
          this.notificationService.addNotification(
            'Password change failed',
            message,
            'error',
          );
        },
      });
  }

  saveLivePriceUrl(): void {
    this.livePriceService.saveGoogleSheetUrl(this.googleSheetCsvUrl.trim());
    this.notificationService.addNotification(
      'Live prices',
      'Google Sheet URL saved.',
      'success',
    );
  }

  async resetPortfolio(): Promise<void> {
    if (this.isDemo || this.isResetting) {
      return;
    }
    const ok = await this.confirmDialog.confirm({
      title: 'Reset portfolio data',
      message:
        'This permanently deletes all your transactions and holdings. Your account stays. This cannot be undone.',
      tone: 'danger',
      confirmLabel: 'Reset data',
    });
    if (!ok) {
      return;
    }

    this.isResetting = true;
    this.transactionService
      .clearAllRecords(this.email)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.cdr.markForCheck()),
      )
      .subscribe({
        next: () => {
          this.isResetting = false;
          this.notificationService.addNotification(
            'Portfolio reset',
            'All transactions and holdings were deleted.',
            'success',
          );
        },
        error: (err) => {
          this.isResetting = false;
          const message = extractErrorMessage(
            err,
            'Could not clear your portfolio. Please try again.',
          );
          this.notificationService.addNotification(
            'Reset failed',
            message,
            'error',
          );
        },
      });
  }
}

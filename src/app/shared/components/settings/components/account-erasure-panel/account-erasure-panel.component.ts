import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Input, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { AuthService } from '@services/auth.service';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AccountErasureReceipt } from '../../models/privacy-settings.models';
import {
  DEFAULT_BUSINESS_TIME_ZONE,
  PrivacySettingsService,
  formatUtcInZone,
} from '../../services/privacy-settings.service';

@Component({
  selector: 'app-account-erasure-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideIconsModule, ButtonComponent],
  template: `
    <div
      class="rounded-xl border border-danger/40 bg-danger/5 p-4 sm:p-5 space-y-4"
    >
      @if (receipt(); as receipt) {
        <!-- 202 Accepted: Display complete receipt BEFORE signing out -->
        <div
          class="rounded-xl border border-accent/40 bg-surface-alt p-4 sm:p-5 space-y-4"
          role="status"
          aria-live="polite"
        >
          <div class="flex items-start gap-3">
            <lucide-icon
              name="CheckCircle2"
              class="w-5 h-5 text-accent shrink-0 mt-0.5"
              aria-hidden="true"
            ></lucide-icon>
            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-white">
                Account Erasure Requested — Save Your Receipt
              </h3>
              <p class="text-xs text-text-secondary">
                Your account is now locked for erasure. Copy and keep this
                official receipt before signing out — you will not be able to
                sign back in to view it again.
              </p>
            </div>
          </div>

          <dl
            class="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-surface border border-divider p-3.5 text-xs"
          >
            <div>
              <dt class="text-2xs uppercase text-text-muted font-semibold">
                Account Email
              </dt>
              <dd class="text-white font-mono mt-0.5 break-all">
                {{ receipt.email }}
              </dd>
            </div>
            <div>
              <dt class="text-2xs uppercase text-text-muted font-semibold">
                Data Protection Contact
              </dt>
              <dd class="text-white mt-0.5 break-all">
                {{ receipt.contact }}
              </dd>
            </div>
            <div>
              <dt class="text-2xs uppercase text-text-muted font-semibold">
                Requested At
              </dt>
              <dd class="text-text-secondary font-mono mt-0.5">
                {{ formatDate(receipt.requestedAt) }}
              </dd>
            </div>
            <div>
              <dt class="text-2xs uppercase text-text-muted font-semibold">
                Permanent Erasure From (1-year DPDP hold)
              </dt>
              <dd class="text-warning font-mono mt-0.5">
                {{ formatDate(receipt.erasedFrom) }}
              </dd>
            </div>
          </dl>

          <div class="flex flex-wrap items-center gap-3">
            <ui-button variant="secondary" (click)="copyReceipt()">
              <lucide-icon
                [name]="copied() ? 'Check' : 'FileText'"
                class="w-4 h-4"
              ></lucide-icon>
              {{ copied() ? 'Receipt Copied' : 'Copy Receipt' }}
            </ui-button>

            <ui-button variant="primary" (click)="completeSignOut()">
              <lucide-icon name="LogOut" class="w-4 h-4"></lucide-icon>
              I have saved my receipt — Sign out
            </ui-button>
          </div>
        </div>
      } @else {
        <div class="space-y-1.5">
          <div class="flex items-center gap-2">
            <lucide-icon
              name="AlertTriangle"
              class="w-4 h-4 text-danger shrink-0"
              aria-hidden="true"
            ></lucide-icon>
            <h3 class="text-sm font-semibold text-white">
              Request full account erasure (DPDP s.12(3))
            </h3>
          </div>
          <p class="text-xs text-text-secondary leading-relaxed max-w-2xl">
            Requesting account erasure
            <strong class="text-white">immediately locks your account</strong>
            so you can no longer sign in. Your personal data is held for the
            statutory 1-year DPDP retention period (Rules r.8(3)) and then
            permanently erased. This action is irreversible and cannot be
            undone.
          </p>
        </div>

        <div class="space-y-2 max-w-md">
          <label
            for="erasure-confirm-email"
            class="block text-xs font-medium text-text-secondary"
          >
            Type
            <span class="font-mono text-white">
              {{ email || 'your email' }}
            </span>
            to enable account erasure
          </label>
          <input
            id="erasure-confirm-email"
            type="email"
            autocomplete="off"
            [(ngModel)]="confirmationEmail"
            (ngModelChange)="errorMessage.set(null)"
            [placeholder]="email || 'Enter your signed-in email'"
            class="w-full px-3 py-2 text-sm rounded-lg bg-surface-hover border border-border text-white placeholder-text-disabled focus:ring-1 focus:ring-danger focus:outline-none"
          />
        </div>

        @if (errorMessage(); as errorMessage) {
          <div
            class="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger flex items-start gap-2"
            role="alert"
          >
            <lucide-icon
              name="AlertCircle"
              class="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            ></lucide-icon>
            <span>{{ errorMessage }}</span>
          </div>
        }

        <div class="flex flex-wrap items-center gap-3">
          <ui-button
            variant="danger"
            [loading]="isSubmitting()"
            [disabled]="!canSubmit"
            (click)="requestErasure()"
          >
            <lucide-icon name="Trash2" class="w-4 h-4"></lucide-icon>
            Request Account Erasure
          </ui-button>
        </div>
      }
    </div>
  `,
})
export class AccountErasurePanelComponent {
  private readonly privacyService = inject(PrivacySettingsService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @Input() email = '';
  @Input() timeZone = DEFAULT_BUSINESS_TIME_ZONE;

  confirmationEmail = '';
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly receipt = signal<AccountErasureReceipt | null>(null);
  readonly copied = signal(false);

  get isEmailConfirmed(): boolean {
    const expected = this.email.trim().toLowerCase();
    const entered = this.confirmationEmail.trim().toLowerCase();
    return expected.length > 0 && entered === expected;
  }

  get canSubmit(): boolean {
    return (
      this.isEmailConfirmed &&
      !this.isSubmitting() &&
      !this.authService.isDemo()
    );
  }

  async requestErasure(): Promise<void> {
    if (!this.canSubmit) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Permanently lock and erase account?',
      message:
        'Your account will be locked immediately and you will no longer be able to sign in. Permanent erasure will run after the statutory 1-year DPDP retention period. This cannot be undone.',
      tone: 'danger',
      confirmLabel: 'Lock & Request Erasure',
    });
    if (!confirmed) {
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.privacyService
      .requestAccountErasure()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.receipt.set(res);
          this.isSubmitting.set(false);
        },
        error: (err) => {
          // Preserve active session untouched on error
          this.errorMessage.set(
            extractErrorMessage(
              err,
              'Account erasure request failed. Your session has not been changed.',
            ),
          );
          this.isSubmitting.set(false);
        },
      });
  }

  async copyReceipt(): Promise<void> {
    const receipt = this.receipt();
    if (!receipt) {
      return;
    }
    const text = [
      'WealthLens Account Erasure Receipt (DPDP Act s.12(3))',
      `Email: ${receipt.email}`,
      `Requested At: ${this.formatDate(receipt.requestedAt)} (${receipt.requestedAt} UTC)`,
      `Permanent Erasure From: ${this.formatDate(receipt.erasedFrom)} (${receipt.erasedFrom} UTC)`,
      `Contact: ${receipt.contact}`,
    ].join('\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        this.copied.set(true);
      }
    } catch {
      this.copied.set(false);
    }
  }

  completeSignOut(): void {
    this.authService.clearSessionAfterPasswordChange();
    void this.router.navigate(['/home']);
  }

  formatDate(utcIso: string | null | undefined): string {
    return formatUtcInZone(utcIso, this.timeZone);
  }
}

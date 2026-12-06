import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { TaxpayerProfileResponse } from '../../models/tax-filing.model';
import { ErasureReceipt } from '../../models/itr-workspace.model';
import {
  ITR_DEMO_MUTATION_ERROR,
  ItrWorkspaceService,
} from '../../services/itr-workspace.service';

@Component({
  selector: 'app-itr-profile-erasure-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
  ],
  templateUrl: './itr-profile-erasure-panel.component.html',
})
export class ItrProfileErasurePanelComponent implements OnChanges {
  private readonly workspaceService = inject(ItrWorkspaceService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() profile: TaxpayerProfileResponse | null = null;
  @Output() jumpToReports = new EventEmitter<void>();
  @Output() profileErased = new EventEmitter<string>();

  readonly isDemo = this.authService.isDemo;

  readonly typedName = signal<string>('');
  readonly erasing = signal<boolean>(false);
  readonly erasureError = signal<string | null>(null);
  readonly receipt = signal<ErasureReceipt | null>(null);
  readonly copied = signal<boolean>(false);

  readonly nameMatches = computed(() => {
    const target = this.profile?.name ?? '';
    return target.length > 0 && this.typedName() === target;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['profile']) {
      // Preserve an existing receipt so the user can copy it even after profiles refresh.
      const prev = changes['profile'].previousValue as
        | TaxpayerProfileResponse
        | null
        | undefined;
      const curr = changes['profile'].currentValue as
        | TaxpayerProfileResponse
        | null
        | undefined;
      if (prev?.id && curr?.id && prev.id !== curr.id) {
        this.typedName.set('');
        this.erasureError.set(null);
      }
    }
  }

  async requestErasure(): Promise<void> {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const target = this.profile;
    if (!target || !this.nameMatches() || this.erasing()) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Erase taxpayer profile "${target.name}"?`,
      message:
        'Once accepted (202 Accepted), this profile and all of its drafts, revisions, and tax computations become unreadable immediately. Have you downloaded any PDF computation reports you need? Data is held unread for one year under DPDP Rules 2025 r.8(3) before final purge.',
      tone: 'danger',
      confirmLabel: 'Request Profile Erasure',
      cancelLabel: 'Cancel',
    });

    if (!confirmed || this.erasing()) {
      return;
    }

    this.erasing.set(true);
    this.erasureError.set(null);

    // Strictly single-shot POST (zero automatic retries for destructive erasure).
    this.workspaceService
      .requestProfileErasure(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (erasureReceipt) => {
          this.erasing.set(false);
          this.receipt.set(erasureReceipt);
          this.typedName.set('');
          this.copied.set(false);
          this.profileErased.emit(target.id);
          this.notifications.addNotification(
            'Erasure request accepted',
            'Your DPDP profile erasure receipt is ready. Copy and keep it for your records.',
            'info',
          );
        },
        error: (err) => {
          this.erasing.set(false);
          this.erasureError.set(
            extractErrorMessage(
              err,
              'Could not submit profile erasure request.',
            ),
          );
        },
      });
  }

  async copyReceipt(): Promise<void> {
    const r = this.receipt();
    if (!r) {
      return;
    }
    const text = [
      'WealthLens Taxpayer Profile Erasure Receipt (202 Accepted — Scheduled)',
      `Profile ID: ${r.profileId}`,
      `Requested At (UTC): ${r.requestedAt}`,
      `Scheduled Erase On (UTC): ${r.eraseOn}`,
      `Scope to be erased: ${r.erased.join('; ')}`,
      `Retention Notice: ${r.heldUntilThen}`,
      `Grievance Contact: ${r.contact}`,
    ].join('\n');

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        this.copied.set(true);
        this.notifications.addNotification(
          'Receipt copied',
          'Erasure receipt copied to clipboard.',
          'success',
        );
      } else {
        this.notifications.addNotification(
          'Clipboard unavailable',
          'Please select and copy the receipt text manually.',
          'info',
        );
      }
    } catch {
      this.notifications.addNotification(
        'Copy failed',
        'Could not access clipboard. Please select and copy the receipt manually.',
        'error',
      );
    }
  }
}

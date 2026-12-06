import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

export function foldHolderName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}

function sortHolders(
  list: readonly AccountHolderResponse[],
): AccountHolderResponse[] {
  return [...list].sort(
    (a, b) => Number(b.own) - Number(a.own) || a.name.localeCompare(b.name),
  );
}

const DEMO_READ_ONLY_MSG =
  'Demo mode is read-only. Sign in with your account to add, rename, or merge account holders.';

@Component({
  selector: 'app-account-holders-panel',
  standalone: true,
  imports: [
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    BadgeComponent,
    ButtonComponent,
  ],
  templateUrl: './account-holders-panel.component.html',
  host: {
    '(document:keydown.escape)': 'onEscapeKey()',
  },
})
export class AccountHoldersPanelComponent implements OnInit {
  private readonly accountHolderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isDemo = this.authService.isDemo;

  // List state
  readonly holders = signal<AccountHolderResponse[]>([]);
  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);

  // Register form state
  readonly newHolderName = signal<string>('');
  readonly registerError = signal<string | null>(null);
  readonly registering = signal<boolean>(false);

  // Inline rename state
  readonly renamingId = signal<string | null>(null);
  readonly renameDraft = signal<string>('');
  readonly renameError = signal<string | null>(null);
  readonly renaming = signal<boolean>(false);

  // Inline merge state
  readonly mergingSourceId = signal<string | null>(null);
  readonly mergeTargetId = signal<string>('');
  readonly mergeError = signal<string | null>(null);
  readonly merging = signal<boolean>(false);

  // Move outsourced trades state
  readonly movingOutsourcedId = signal<string | null>(null);
  readonly outsourcedMoveSummary = signal<string | null>(null);
  readonly outsourcedMoveError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadHolders();
  }

  onEscapeKey(): void {
    if (this.renamingId()) {
      this.cancelRename();
    } else if (this.mergingSourceId()) {
      this.cancelMerge();
    }
  }

  loadHolders(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.accountHolderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.holders.set(sortHolders(list));
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(
            extractErrorMessage(err, 'Could not load account holders.'),
          );
        },
      });
  }

  registerHolder(): void {
    if (this.isDemo()) {
      this.registerError.set(DEMO_READ_ONLY_MSG);
      return;
    }

    const trimmed = this.newHolderName().trim();
    if (!trimmed) {
      this.registerError.set('Please enter an account holder name.');
      return;
    }

    const folded = foldHolderName(trimmed);
    const duplicate = this.holders().some(
      (h) => foldHolderName(h.name) === folded,
    );
    if (duplicate) {
      this.registerError.set(
        'An account holder with this name already exists.',
      );
      return;
    }

    this.registerError.set(null);
    this.registering.set(true);
    this.accountHolderService
      .registerAccountHolder(trimmed)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.holders.update((list) => sortHolders([...list, created]));
          this.newHolderName.set('');
          this.registering.set(false);
          this.notificationService.addNotification(
            'Account holder registered',
            `Account holder "${created.name}" registered.`,
            'success',
          );
        },
        error: (err) => {
          this.registering.set(false);
          this.registerError.set(
            extractErrorMessage(err, 'Could not register account holder.'),
          );
        },
      });
  }

  startRename(holder: AccountHolderResponse): void {
    if (this.isDemo()) {
      return;
    }
    this.cancelMerge();
    this.renamingId.set(holder.id);
    this.renameDraft.set(holder.name);
    this.renameError.set(null);
  }

  cancelRename(): void {
    this.renamingId.set(null);
    this.renameDraft.set('');
    this.renameError.set(null);
  }

  saveRename(holder: AccountHolderResponse): void {
    if (this.isDemo()) {
      this.renameError.set(DEMO_READ_ONLY_MSG);
      return;
    }

    const trimmed = this.renameDraft().trim();
    if (!trimmed) {
      this.renameError.set('Account holder name cannot be empty.');
      return;
    }

    if (trimmed === holder.name) {
      this.cancelRename();
      return;
    }

    const folded = foldHolderName(trimmed);
    const duplicate = this.holders().some(
      (h) => h.id !== holder.id && foldHolderName(h.name) === folded,
    );
    if (duplicate) {
      this.renameError.set('Another account holder already uses this name.');
      return;
    }

    this.renameError.set(null);
    this.renaming.set(true);
    this.accountHolderService
      .renameAccountHolder(holder.id, trimmed)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.holders.update((list) =>
            sortHolders(
              list.map((item) => (item.id === updated.id ? updated : item)),
            ),
          );
          this.renaming.set(false);
          this.cancelRename();
          this.notificationService.addNotification(
            'Account holder renamed',
            `Renamed account holder to "${updated.name}".`,
            'success',
          );
        },
        error: (err) => {
          this.renaming.set(false);
          this.renameError.set(
            extractErrorMessage(err, 'Could not rename account holder.'),
          );
        },
      });
  }

  canMerge(holder: AccountHolderResponse): boolean {
    return !holder.own && this.holders().length >= 2;
  }

  getMergeTargets(sourceId: string): AccountHolderResponse[] {
    return this.holders().filter((h) => h.id !== sourceId);
  }

  startMerge(holder: AccountHolderResponse): void {
    if (this.isDemo() || !this.canMerge(holder)) {
      return;
    }
    this.cancelRename();
    this.mergingSourceId.set(holder.id);
    this.mergeError.set(null);
    const targets = this.getMergeTargets(holder.id);
    const preferredTarget = targets.find((t) => t.own) ?? targets[0];
    this.mergeTargetId.set(preferredTarget?.id ?? '');
  }

  cancelMerge(): void {
    this.mergingSourceId.set(null);
    this.mergeTargetId.set('');
    this.mergeError.set(null);
  }

  async confirmAndMerge(source: AccountHolderResponse): Promise<void> {
    if (this.isDemo()) {
      this.mergeError.set(DEMO_READ_ONLY_MSG);
      return;
    }

    if (source.own) {
      this.mergeError.set(
        "The account's primary holder cannot be merged into another.",
      );
      return;
    }

    const targetId = this.mergeTargetId().trim();
    if (!targetId) {
      this.mergeError.set('Please select a target account holder.');
      return;
    }

    if (targetId === source.id) {
      this.mergeError.set('A holder cannot be merged into itself.');
      return;
    }

    const target = this.holders().find((h) => h.id === targetId);
    if (!target) {
      this.mergeError.set('Selected target holder is no longer available.');
      return;
    }

    this.mergeError.set(null);
    const confirmed = await this.confirmDialog.confirm({
      title: 'Merge account holder?',
      message: `Permanently merge "${source.name}" into "${target.name}"? All portfolio holdings, transactions, trade outcomes, held trades, broker import starts, linked Demat accounts, and recorded charges will move to "${target.name}", and "${source.name}" will be permanently removed. This action cannot be undone.`,
      tone: 'danger',
      confirmLabel: 'Merge permanently',
      cancelLabel: 'Cancel',
    });

    if (!confirmed) {
      return;
    }

    this.merging.set(true);
    this.accountHolderService
      .mergeAccountHolder(source.id, target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (surviving) => {
          this.holders.update((list) =>
            sortHolders(
              list
                .filter((h) => h.id !== source.id)
                .map((h) => (h.id === surviving.id ? surviving : h)),
            ),
          );
          this.merging.set(false);
          this.cancelMerge();
          this.notificationService.addNotification(
            'Account holders merged',
            `Merged "${source.name}" into "${surviving.name}".`,
            'success',
          );
        },
        error: (err) => {
          this.merging.set(false);
          this.mergeError.set(
            extractErrorMessage(
              err,
              'Could not merge account holders. No changes were applied.',
            ),
          );
        },
      });
  }

  async moveOutsourcedTo(target: AccountHolderResponse): Promise<void> {
    if (this.isDemo()) {
      this.outsourcedMoveError.set(DEMO_READ_ONLY_MSG);
      return;
    }
    if (target.own || this.movingOutsourcedId()) {
      return;
    }

    this.outsourcedMoveError.set(null);
    this.outsourcedMoveSummary.set(null);

    const confirmed = await this.confirmDialog.confirm({
      title: `Move OUTSOURCED trades to "${target.name}"?`,
      message: `Move all OUTSOURCED lots, transactions, and trade outcomes from your primary holder to "${target.name}"? This reassignment cannot be automatically undone.`,
      tone: 'danger',
      confirmLabel: 'Move Outsourced Trades',
      cancelLabel: 'Cancel',
    });

    if (!confirmed) {
      return;
    }

    this.movingOutsourcedId.set(target.id);
    this.accountHolderService
      .moveOutsourcedFromOwn(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.movingOutsourcedId.set(null);
          const summary = `Moved to "${target.name}": ${res.lots} lots, ${res.transactions} transactions, ${res.tradeOutcomes} trade outcomes.`;
          this.outsourcedMoveSummary.set(summary);
          this.notificationService.addNotification(
            'Outsourced trades moved',
            summary,
            'success',
          );
        },
        error: (err) => {
          this.movingOutsourcedId.set(null);
          this.outsourcedMoveError.set(
            extractErrorMessage(
              err,
              'Could not move outsourced trades. No changes were applied.',
            ),
          );
        },
      });
  }
}

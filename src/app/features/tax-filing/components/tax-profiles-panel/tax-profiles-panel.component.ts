import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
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
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  AssesseeKind,
  DisabilitySeverity,
  ResidentialStatus,
  TaxpayerProfileRequest,
  TaxpayerProfileResponse,
} from '../../models/tax-filing.model';
import { TaxFilingService } from '../../services/tax-filing.service';

const PAN_REGEX = /^[A-Z]{5}\d{4}[A-Z]$/;
const DEMO_READ_ONLY_MSG =
  'Demo mode is read-only. Sign in with your account to create or edit taxpayer profiles.';

@Component({
  selector: 'app-tax-profiles-panel',
  standalone: true,
  imports: [
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    BadgeComponent,
    ButtonComponent,
    DatePickerComponent,
    SelectComponent,
  ],
  templateUrl: './tax-profiles-panel.component.html',
})
export class TaxProfilesPanelComponent implements OnInit {
  readonly assesseeKindOptions: SelectOption<AssesseeKind>[] = [
    { label: 'Individual', value: 'INDIVIDUAL' },
    { label: 'HUF', value: 'HUF' },
  ];
  readonly residentialStatusOptions: SelectOption<ResidentialStatus>[] = [
    { label: 'Resident (ROR)', value: 'RESIDENT' },
    {
      label: 'Resident Not Ordinarily Resident (RNOR)',
      value: 'RNOR',
    },
    { label: 'Non-Resident (NRI)', value: 'NON_RESIDENT' },
  ];
  readonly disabilityOptions: SelectOption<DisabilitySeverity | ''>[] = [
    { label: 'None', value: '' },
    { label: 'Certified Disability (80U)', value: 'DISABILITY' },
    { label: 'Severe Disability (80U)', value: 'SEVERE_DISABILITY' },
  ];

  get accountHolderOptions(): SelectOption<string>[] {
    return [
      { label: 'Not linked', value: '' },
      ...this.accountHolders().map((h) => ({
        label: `${h.name}${h.own ? ' (Primary)' : ''}`,
        value: h.id,
      })),
    ];
  }
  private readonly taxFilingService = inject(TaxFilingService);
  private readonly accountHolderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly profiles = input<TaxpayerProfileResponse[]>([]);
  readonly loading = input<boolean>(false);
  readonly loadError = input<string | null>(null);
  readonly profilesChanged = output<void>();
  readonly retryLoad = output<void>();

  readonly isDemo = this.authService.isDemo;

  readonly accountHolders = signal<AccountHolderResponse[]>([]);
  readonly holdersLoading = signal<boolean>(false);
  readonly holdersError = signal<string | null>(null);

  // Form state
  readonly formOpen = signal<boolean>(false);
  readonly editingProfileId = signal<string | null>(null);
  readonly name = signal<string>('');
  readonly pan = signal<string>('');
  readonly kind = signal<AssesseeKind>('INDIVIDUAL');
  readonly dateOfBirth = signal<string>('');
  readonly residentialStatus = signal<ResidentialStatus>('RESIDENT');
  readonly disability = signal<DisabilitySeverity | ''>('');
  readonly dateOfDeath = signal<string>('');
  readonly accountHolderId = signal<string>('');

  readonly saving = signal<boolean>(false);
  readonly formError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadAccountHolders();
  }

  loadAccountHolders(): void {
    this.holdersLoading.set(true);
    this.holdersError.set(null);
    this.accountHolderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.accountHolders.set(list);
          this.holdersLoading.set(false);
        },
        error: (err) => {
          this.holdersLoading.set(false);
          this.holdersError.set(
            extractErrorMessage(err, 'Could not load account holders.'),
          );
        },
      });
  }

  holderNameFor(id: string | null): string {
    if (!id) {
      return 'Not linked';
    }
    return this.accountHolders().find((h) => h.id === id)?.name ?? id;
  }

  openCreateForm(): void {
    if (this.isDemo()) {
      return;
    }
    this.editingProfileId.set(null);
    this.name.set('');
    this.pan.set('');
    this.kind.set('INDIVIDUAL');
    this.dateOfBirth.set('');
    this.residentialStatus.set('RESIDENT');
    this.disability.set('');
    this.dateOfDeath.set('');
    const ownHolder = this.accountHolders().find((h) => h.own);
    this.accountHolderId.set(ownHolder?.id ?? '');
    this.formError.set(null);
    this.formOpen.set(true);
  }

  openEditForm(profile: TaxpayerProfileResponse): void {
    if (this.isDemo()) {
      return;
    }
    this.editingProfileId.set(profile.id);
    this.name.set(profile.name);
    this.pan.set('');
    this.kind.set(profile.kind);
    this.dateOfBirth.set(profile.dateOfBirth ?? '');
    this.residentialStatus.set(profile.residentialStatus);
    this.disability.set(profile.disability ?? '');
    this.dateOfDeath.set(profile.dateOfDeath ?? '');
    this.accountHolderId.set(profile.accountHolderId ?? '');
    this.formError.set(null);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingProfileId.set(null);
    this.formError.set(null);
  }

  saveProfile(): void {
    if (this.isDemo()) {
      this.formError.set(DEMO_READ_ONLY_MSG);
      return;
    }

    const trimmedName = this.name().trim();
    if (!trimmedName) {
      this.formError.set('Please enter a profile name.');
      return;
    }

    const normalizedPan = this.pan().trim().toUpperCase();
    if (!PAN_REGEX.test(normalizedPan)) {
      this.formError.set(
        'Please enter a valid 10-character PAN (e.g. ABCDE1234F).',
      );
      return;
    }

    if (this.kind() === 'INDIVIDUAL' && !this.dateOfBirth().trim()) {
      this.formError.set(
        'Date of birth is required for an Individual profile.',
      );
      return;
    }

    const payload: TaxpayerProfileRequest = {
      name: trimmedName,
      pan: normalizedPan,
      kind: this.kind(),
      dateOfBirth: this.dateOfBirth().trim() || null,
      residentialStatus: this.residentialStatus(),
      disability: this.disability() || null,
      dateOfDeath: this.dateOfDeath().trim() || null,
      accountHolderId: this.accountHolderId().trim() || null,
    };

    this.formError.set(null);
    this.saving.set(true);

    const editId = this.editingProfileId();
    const request$ = editId
      ? this.taxFilingService.replaceProfile(editId, payload)
      : this.taxFilingService.createProfile(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.closeForm();
        this.notificationService.addNotification(
          editId ? 'Taxpayer profile updated' : 'Taxpayer profile created',
          `Saved taxpayer profile "${saved.name}".`,
          'success',
        );
        this.profilesChanged.emit();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(
          extractErrorMessage(err, 'Could not save taxpayer profile.'),
        );
      },
    });
  }
}

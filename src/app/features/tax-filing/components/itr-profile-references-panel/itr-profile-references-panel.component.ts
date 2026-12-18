import {
  Component,
  DestroyRef,
  Input,
  OnChanges,
  SimpleChanges,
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
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { DisabilitySeverity } from '../../models/tax-filing.model';
import {
  AccountKind,
  BANK_MASKED_NUMBER_PATTERN,
  BankAccountResponse,
  EmployerResponse,
  EmployerType,
  FamilyMemberResponse,
  FamilyRelationship,
  LandlordResponse,
  LenderKind,
  LenderResponse,
} from '../../models/itr-workspace-m2.model';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';
import { ITR_DEMO_MUTATION_ERROR } from '../../services/itr-workspace.service';

export type ReferenceEntityTab =
  | 'family'
  | 'employers'
  | 'landlords'
  | 'lenders'
  | 'bank-accounts';

const PAN_REGEX = /^[A-Z]{5}\d{4}[A-Z]$/;

@Component({
  selector: 'app-itr-profile-references-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './itr-profile-references-panel.component.html',
})
export class ItrProfileReferencesPanelComponent implements OnChanges {
  private readonly m2Service = inject(ItrWorkspaceM2Service);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() profileId = '';

  readonly isDemo = this.authService.isDemo;
  readonly activeTab = signal<ReferenceEntityTab>('family');

  readonly entityTabs: {
    id: ReferenceEntityTab;
    label: string;
    icon: string;
  }[] = [
    { id: 'family', label: 'Family Members', icon: 'Users' },
    { id: 'employers', label: 'Employers', icon: 'Briefcase' },
    { id: 'landlords', label: 'Landlords', icon: 'Home' },
    { id: 'lenders', label: 'Lenders', icon: 'Landmark' },
    { id: 'bank-accounts', label: 'Bank Accounts', icon: 'CreditCard' },
  ];

  readonly relationships: FamilyRelationship[] = [
    'SPOUSE',
    'CHILD',
    'PARENT',
    'SIBLING',
    'DEPENDANT_OTHER',
  ];
  readonly relationshipOptions: SelectOption<FamilyRelationship>[] =
    this.relationships.map((r) => ({ label: r, value: r }));
  readonly optionalRelationshipOptions: SelectOption<
    FamilyRelationship | ''
  >[] = [
    { label: 'None', value: '' },
    ...this.relationships.map((r) => ({
      label: r,
      value: r as FamilyRelationship | '',
    })),
  ];
  readonly employerTypes: EmployerType[] = ['PRIVATE', 'GOVT', 'PSU'];
  readonly employerTypeOptions: SelectOption<EmployerType>[] =
    this.employerTypes.map((t) => ({ label: t, value: t }));
  readonly lenderKinds: LenderKind[] = [
    'BANK',
    'HOUSING_FINANCE_COMPANY',
    'EMPLOYER',
    'OTHER',
  ];
  readonly lenderKindOptions: SelectOption<LenderKind>[] = this.lenderKinds.map(
    (k) => ({ label: k, value: k }),
  );
  readonly accountKinds: AccountKind[] = [
    'SAVINGS',
    'TIME_DEPOSIT',
    'CURRENT',
    'POST_OFFICE',
  ];
  readonly accountKindOptions: SelectOption<AccountKind>[] =
    this.accountKinds.map((k) => ({ label: k, value: k }));
  readonly disabilities: DisabilitySeverity[] = [
    'DISABILITY',
    'SEVERE_DISABILITY',
  ];
  readonly disabilityOptions: SelectOption<DisabilitySeverity | ''>[] = [
    { label: 'None', value: '' },
    ...this.disabilities.map((d) => ({
      label: d,
      value: d as DisabilitySeverity | '',
    })),
  ];

  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal<boolean>(false);
  readonly formError = signal<string | null>(null);
  readonly showForm = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);

  readonly familyMembers = signal<FamilyMemberResponse[]>([]);
  readonly employers = signal<EmployerResponse[]>([]);
  readonly landlords = signal<LandlordResponse[]>([]);
  readonly lenders = signal<LenderResponse[]>([]);
  readonly bankAccounts = signal<BankAccountResponse[]>([]);

  // Form fields (shared & entity-specific)
  formName = '';
  formPan = '';
  formTan = '';
  formAddress = '';
  formRelationship: FamilyRelationship = 'SPOUSE';
  formOptionalRelationship: FamilyRelationship | '' = '';
  formDob = '';
  formDateOfDeath = '';
  formDisability: DisabilitySeverity | '' = '';
  formDependant = false;
  formResidentInIndia = true;
  formMultipleBirth = false;
  formEmployerType: EmployerType = 'PRIVATE';
  formLenderKind: LenderKind = 'BANK';
  formAccountKind: AccountKind = 'SAVINGS';
  formIfsc = '';
  formMaskedNumber = '';
  formNominatedForRefund = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['profileId']) {
      this.closeForm();
      if (this.profileId) {
        this.loadActiveEntity();
      }
    }
  }

  selectTab(tab: ReferenceEntityTab): void {
    this.activeTab.set(tab);
    this.closeForm();
    if (this.profileId) {
      this.loadActiveEntity();
    }
  }

  loadActiveEntity(): void {
    if (!this.profileId) {
      return;
    }
    this.loading.set(true);
    this.loadError.set(null);
    const tab = this.activeTab();

    if (tab === 'family') {
      this.m2Service
        .listFamilyMembers(this.profileId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (rows) => {
            this.familyMembers.set(rows);
            this.loading.set(false);
          },
          error: (err) => this.handleLoadError(err),
        });
    } else if (tab === 'employers') {
      this.m2Service
        .listEmployers(this.profileId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (rows) => {
            this.employers.set(rows);
            this.loading.set(false);
          },
          error: (err) => this.handleLoadError(err),
        });
    } else if (tab === 'landlords') {
      this.m2Service
        .listLandlords(this.profileId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (rows) => {
            this.landlords.set(rows);
            this.loading.set(false);
          },
          error: (err) => this.handleLoadError(err),
        });
    } else if (tab === 'lenders') {
      this.m2Service
        .listLenders(this.profileId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (rows) => {
            this.lenders.set(rows);
            this.loading.set(false);
          },
          error: (err) => this.handleLoadError(err),
        });
    } else {
      this.m2Service
        .listBankAccounts(this.profileId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (rows) => {
            this.bankAccounts.set(rows);
            this.loading.set(false);
          },
          error: (err) => this.handleLoadError(err),
        });
    }
  }

  openCreateForm(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    this.resetFormFields();
    this.editingId.set(null);
    this.showForm.set(true);
    this.formError.set(null);
  }

  editFamilyMember(row: FamilyMemberResponse): void {
    if (this.guardDemoEdit()) return;
    this.resetFormFields();
    this.editingId.set(row.id);
    this.formName = row.name;
    this.formRelationship = row.relationship;
    this.formDob = row.dateOfBirth;
    this.formDependant = row.dependant;
    this.formDisability = row.disability ?? '';
    this.formDateOfDeath = row.dateOfDeath ?? '';
    this.formMultipleBirth = row.multipleBirthAfterFirstChild;
    this.formResidentInIndia = row.residentInIndia;
    this.showForm.set(true);
  }

  editEmployer(row: EmployerResponse): void {
    if (this.guardDemoEdit()) return;
    this.resetFormFields();
    this.editingId.set(row.id);
    this.formName = row.name;
    this.formEmployerType = row.type;
    this.formAddress = row.address ?? '';
    this.showForm.set(true);
  }

  editLandlord(row: LandlordResponse): void {
    if (this.guardDemoEdit()) return;
    this.resetFormFields();
    this.editingId.set(row.id);
    this.formName = row.name;
    this.formAddress = row.address ?? '';
    this.formOptionalRelationship = row.relationshipToTaxpayer ?? '';
    this.showForm.set(true);
  }

  editLender(row: LenderResponse): void {
    if (this.guardDemoEdit()) return;
    this.resetFormFields();
    this.editingId.set(row.id);
    this.formName = row.name;
    this.formAddress = row.address ?? '';
    this.formLenderKind = row.kind;
    this.showForm.set(true);
  }

  editBankAccount(row: BankAccountResponse): void {
    if (this.guardDemoEdit()) return;
    this.resetFormFields();
    this.editingId.set(row.id);
    this.formName = row.bankName;
    this.formIfsc = row.ifsc ?? '';
    this.formMaskedNumber = row.maskedNumber ?? '';
    this.formAccountKind = row.kind;
    this.formNominatedForRefund = row.nominatedForRefund;
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.formError.set(null);
  }

  saveEntity(): void {
    if (this.guardDemoEdit() || !this.profileId) {
      return;
    }
    this.formError.set(null);
    const name = this.formName.trim();
    const pan = this.formPan.trim().toUpperCase();
    if (!name) {
      this.formError.set('Name is required.');
      return;
    }
    if (pan && !PAN_REGEX.test(pan)) {
      this.formError.set(
        'PAN must follow the 10-character format (e.g. ABCDE1234F).',
      );
      return;
    }

    const tab = this.activeTab();
    const editId = this.editingId();

    if (tab === 'family') {
      if (!this.formDob) {
        this.formError.set('Date of birth is required for a family member.');
        return;
      }
      if (this.formDateOfDeath && this.formDateOfDeath < this.formDob) {
        this.formError.set('Date of death cannot precede date of birth.');
        return;
      }
      const req = {
        name,
        relationship: this.formRelationship,
        dateOfBirth: this.formDob,
        dependant: this.formDependant,
        disability: this.formDisability || null,
        dateOfDeath: this.formDateOfDeath || null,
        multipleBirthAfterFirstChild: this.formMultipleBirth,
        residentInIndia: this.formResidentInIndia,
        pan: pan || null,
      };
      this.submitSave(
        editId
          ? this.m2Service.replaceFamilyMember(this.profileId, editId, req)
          : this.m2Service.createFamilyMember(this.profileId, req),
        'Family member',
      );
    } else if (tab === 'employers') {
      const tan = this.formTan.trim().toUpperCase();
      if (!tan) {
        this.formError.set('TAN is required for an employer.');
        return;
      }
      const req = {
        name,
        tan,
        pan: pan || null,
        type: this.formEmployerType,
        address: this.formAddress.trim() || null,
      };
      this.submitSave(
        editId
          ? this.m2Service.replaceEmployer(this.profileId, editId, req)
          : this.m2Service.createEmployer(this.profileId, req),
        'Employer',
      );
    } else if (tab === 'landlords') {
      const req = {
        name,
        address: this.formAddress.trim() || null,
        pan: pan || null,
        relationshipToTaxpayer: this.formOptionalRelationship || null,
      };
      this.submitSave(
        editId
          ? this.m2Service.replaceLandlord(this.profileId, editId, req)
          : this.m2Service.createLandlord(this.profileId, req),
        'Landlord',
      );
    } else if (tab === 'lenders') {
      const req = {
        name,
        address: this.formAddress.trim() || null,
        pan: pan || null,
        kind: this.formLenderKind,
      };
      this.submitSave(
        editId
          ? this.m2Service.replaceLender(this.profileId, editId, req)
          : this.m2Service.createLender(this.profileId, req),
        'Lender',
      );
    } else {
      const masked = this.formMaskedNumber.trim();
      if (masked && !BANK_MASKED_NUMBER_PATTERN.test(masked)) {
        this.formError.set(
          'Masked account number must start with 4+ X/x/* followed by at most 4 digits (e.g. XXXX1234).',
        );
        return;
      }
      const req = {
        bankName: name,
        ifsc: this.formIfsc.trim().toUpperCase() || null,
        maskedNumber: masked || null,
        kind: this.formAccountKind,
        nominatedForRefund: this.formNominatedForRefund,
      };
      this.submitSave(
        editId
          ? this.m2Service.replaceBankAccount(this.profileId, editId, req)
          : this.m2Service.createBankAccount(this.profileId, req),
        'Bank account',
      );
    }
  }

  private submitSave(
    obs: import('rxjs').Observable<unknown>,
    label: string,
  ): void {
    this.saving.set(true);
    obs.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.closeForm();
        this.loadActiveEntity();
        this.notifications.addNotification(
          `${label} saved`,
          `${label} details updated for this taxpayer profile.`,
          'success',
        );
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(
          extractErrorMessage(err, `Could not save ${label.toLowerCase()}.`),
        );
      },
    });
  }

  private handleLoadError(err: unknown): void {
    this.loading.set(false);
    this.loadError.set(
      extractErrorMessage(err, 'Could not load profile references.'),
    );
  }

  private guardDemoEdit(): boolean {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return true;
    }
    return false;
  }

  private resetFormFields(): void {
    this.formName = '';
    this.formPan = '';
    this.formTan = '';
    this.formAddress = '';
    this.formRelationship = 'SPOUSE';
    this.formOptionalRelationship = '';
    this.formDob = '';
    this.formDateOfDeath = '';
    this.formDisability = '';
    this.formDependant = false;
    this.formResidentInIndia = true;
    this.formMultipleBirth = false;
    this.formEmployerType = 'PRIVATE';
    this.formLenderKind = 'BANK';
    this.formAccountKind = 'SAVINGS';
    this.formIfsc = '';
    this.formMaskedNumber = '';
    this.formNominatedForRefund = false;
  }
}

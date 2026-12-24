import {
  Component,
  DestroyRef,
  Input,
  OnChanges,
  Output,
  EventEmitter,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Subject, takeUntil, switchMap, map, of } from 'rxjs';
import { FilingDetailsComponent } from './filing-details.component';
import { diffInputs, FilingInputs, REGIMES } from '../../models/filing-inputs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { RadioCardComponent } from '@shared/ui/radio-card/radio-card.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { SampleDataNoticeComponent } from '@shared/ui/sample-data-notice/sample-data-notice.component';
import { TaxpayerProfileResponse } from '../../models/tax-filing.model';
import {
  DraftConflict,
  DraftHoldingsChanged,
  DraftStatus,
  DraftView,
  DraftWithEtag,
  getAllowedStatusTransitions,
  isDraftEditable,
  parseDraftConflict,
  resolveDraftEtag,
  RevisionResponse,
  WorkspaceResponse,
} from '../../models/itr-workspace.model';
import {
  ITR_DEMO_MUTATION_ERROR,
  ItrWorkspaceService,
} from '../../services/itr-workspace.service';
import { ItrComputationPanelComponent } from '../itr-computation-panel/itr-computation-panel.component';
import { ItrProfileErasurePanelComponent } from '../itr-profile-erasure-panel/itr-profile-erasure-panel.component';
import { ItrProfileReferencesPanelComponent } from '../itr-profile-references-panel/itr-profile-references-panel.component';
import { ItrSalaryImportPanelComponent } from '../itr-salary-import-panel/itr-salary-import-panel.component';
import { ItrDocumentsPanelComponent } from '../itr-documents-panel/itr-documents-panel.component';
import { ItrDiagnosticsPanelComponent } from '../itr-diagnostics-panel/itr-diagnostics-panel.component';

export type WorkspaceSectionTab =
  | 'drafts'
  | 'references'
  | 'salary-import'
  | 'documents'
  | 'diagnostics';

@Component({
  selector: 'app-itr-workspace-panel',
  standalone: true,
  imports: [
    FilingDetailsComponent,
    CommonModule,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    AlertComponent,
    ButtonComponent,
    CardComponent,
    RadioCardComponent,
    SelectComponent,
    EmptyStateComponent,
    SampleDataNoticeComponent,
    ItrComputationPanelComponent,
    ItrProfileErasurePanelComponent,
    ItrProfileReferencesPanelComponent,
    ItrSalaryImportPanelComponent,
    ItrDocumentsPanelComponent,
    ItrDiagnosticsPanelComponent,
  ],
  templateUrl: './itr-workspace-panel.component.html',
})
export class ItrWorkspacePanelComponent implements OnChanges {
  private readonly workspaceService = inject(ItrWorkspaceService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() profiles: TaxpayerProfileResponse[] = [];
  @Input() loadingProfiles = false;
  @Input() embedded = false;
  @Input() externalProfileId: string | null = null;
  @Input() externalYears: SelectOption<number>[] = [];
  @Input() externalTaxYear: number | null = null;
  @Output() contextChange = new EventEmitter<{
    profileId: string;
    year: number;
  }>();
  private readonly contextChanged = new Subject<void>();
  private readonly draftChanged = new Subject<void>();
  readonly savedFiling = computed(
    () => this.selectedDraft()?.inputs['filing'] as FilingInputs | undefined,
  );
  @Output() navigateToProfiles = new EventEmitter<void>();
  @Output() profileErased = new EventEmitter<string>();

  @ViewChild(ItrComputationPanelComponent)
  private computationPanel?: ItrComputationPanelComponent;

  readonly isDemo = this.authService.isDemo;

  readonly activeSection = signal<WorkspaceSectionTab>('drafts');
  readonly importSubMode = signal<'salary' | 'documents'>('salary');
  readonly sectionTabs: {
    id: WorkspaceSectionTab;
    label: string;
    icon: string;
  }[] = [
    { id: 'drafts', label: 'Drafts & Compute', icon: 'Layers' },
    { id: 'references', label: 'Profile References', icon: 'Users' },
    { id: 'salary-import', label: 'Salary Import', icon: 'FileSpreadsheet' },
    { id: 'documents', label: 'Documents', icon: 'FileText' },
    { id: 'diagnostics', label: 'Diagnostics & Planning', icon: 'Sliders' },
  ];

  readonly isImportStep = computed(
    () =>
      this.activeSection() === 'salary-import' ||
      this.activeSection() === 'documents',
  );

  selectWorkflowStep(
    step: 'drafts' | 'references' | 'imports' | 'diagnostics',
  ): void {
    if (step === 'imports') {
      this.activeSection.set(
        this.importSubMode() === 'documents' ? 'documents' : 'salary-import',
      );
    } else {
      this.activeSection.set(step);
    }
  }

  setImportSubMode(mode: 'salary' | 'documents'): void {
    this.importSubMode.set(mode);
    this.activeSection.set(
      mode === 'documents' ? 'documents' : 'salary-import',
    );
  }

  readonly availableTaxYears: SelectOption<number>[] = [
    { value: 2026, label: 'TY 2026–27' },
    { value: 2025, label: 'TY 2025–26' },
    { value: 2024, label: 'TY 2024–25' },
  ];

  readonly actedOnRegimeOptions = [...REGIMES];

  get profileOptions(): SelectOption<string>[] {
    return this.profiles.map((p) => ({
      label: p.maskedPan ? `${p.name} (${p.maskedPan})` : p.name,
      value: p.id,
    }));
  }

  readonly selectedProfileId = signal<string>('');
  readonly selectedTaxYear = signal<number>(2025);

  readonly workspace = signal<WorkspaceResponse | null>(null);
  readonly drafts = signal<DraftView[]>([]);
  readonly selectedDraft = signal<DraftView | null>(null);
  readonly selectedDraftEtag = signal<string>('');
  /** Draft id for which the holdingsChanged banner was dismissed this session only. */
  readonly dismissedHoldingsChangedDraftId = signal<string | null>(null);
  /** Draft id for which the rule-change staleness banner was dismissed this session only. */
  readonly dismissedStalenessDraftId = signal<string | null>(null);

  readonly loadingWorkspace = signal<boolean>(false);
  readonly loadingDraft = signal<boolean>(false);
  readonly workspaceError = signal<string | null>(null);

  // Progressive disclosure toggles (keep workspace clean by default)
  readonly showRawJsonEditor = signal<boolean>(false);
  readonly showRevisionHistory = signal<boolean>(false);
  readonly showDangerZone = signal<boolean>(false);

  // Create draft inline form
  readonly showCreateForm = signal<boolean>(false);
  readonly newDraftLabel = signal<string>('');
  readonly creatingDraft = signal<boolean>(false);
  readonly createError = signal<string | null>(null);

  // Draft editor & optimistic concurrency
  readonly draftInputsText = signal<string>('{}');
  readonly editorDirty = signal<boolean>(false);
  readonly editorValidationError = signal<string | null>(null);
  readonly savingDraft = signal<boolean>(false);
  readonly saveError = signal<string | null>(null);
  readonly conflictState = signal<DraftConflict | null>(null);

  // Status transitions & primary draft
  readonly updatingStatus = signal<boolean>(false);
  readonly settingPrimary = signal<boolean>(false);
  readonly actedOnRegimeCode = signal<string>('NEW_TAX_REGIME');

  // Revision history & snapshot viewer
  readonly revisions = signal<RevisionResponse[]>([]);
  readonly loadingRevisions = signal<boolean>(false);
  readonly revisionsPage = signal<number>(0);
  readonly revisionsTotalPages = signal<number>(1);
  readonly snapshotRevision = signal<number | null>(null);
  readonly snapshotContent = signal<string | null>(null);
  readonly loadingSnapshot = signal<boolean>(false);

  selectedProfile() {
    return this.profiles.find((p) => p.id === this.selectedProfileId()) ?? null;
  }

  readonly locked = computed(
    () =>
      this.editorDirty() ||
      this.savingDraft() ||
      this.creatingDraft() ||
      this.updatingStatus() ||
      this.settingPrimary(),
  );
  readonly canEditSelectedDraft = computed(() => {
    const draft = this.selectedDraft();
    return Boolean(draft && isDraftEditable(draft.status));
  });

  readonly allowedTransitions = computed<DraftStatus[]>(() => {
    const draft = this.selectedDraft();
    return draft ? getAllowedStatusTransitions(draft.status) : [];
  });

  ngOnChanges(changes: SimpleChanges): void {
    let shouldReload = false;

    if (changes['externalTaxYear'] && this.externalTaxYear !== null) {
      if (this.selectedTaxYear() !== this.externalTaxYear) {
        this.selectedTaxYear.set(this.externalTaxYear);
        shouldReload = true;
      }
    }

    if (changes['externalProfileId'] && this.externalProfileId) {
      if (this.selectedProfileId() !== this.externalProfileId) {
        this.selectedProfileId.set(this.externalProfileId);
        shouldReload = true;
      }
    } else if (changes['profiles']) {
      const currentId = this.selectedProfileId();
      const exists = this.profiles.some((p) => p.id === currentId);
      if (!exists && this.profiles.length > 0) {
        this.selectedProfileId.set(this.profiles[0].id);
        shouldReload = true;
      } else if (this.profiles.length === 0) {
        this.selectedProfileId.set('');
        this.resetWorkspaceState();
        return;
      }
    }

    if (shouldReload && this.selectedProfileId()) {
      this.resetWorkspaceState();
      this.loadWorkspaceAndDrafts();
    }
  }

  onProfileChange(profileId: string): void {
    if (profileId === this.selectedProfileId()) return;
    this.selectedProfileId.set(profileId);
    this.contextChange.emit({ profileId, year: this.selectedTaxYear() });
    this.resetWorkspaceState();
    this.loadWorkspaceAndDrafts();
  }

  onTaxYearChange(yearValue: string | number): void {
    const parsed = Number(yearValue);
    if (!Number.isNaN(parsed) && parsed !== this.selectedTaxYear()) {
      this.selectedTaxYear.set(parsed);
      this.contextChange.emit({
        profileId: this.selectedProfileId(),
        year: parsed,
      });
      this.resetWorkspaceState();
      this.loadWorkspaceAndDrafts();
    }
  }

  loadWorkspaceAndDrafts(preferredDraftId?: string): void {
    const profileId = this.selectedProfileId();
    if (!profileId) {
      this.resetWorkspaceState();
      return;
    }

    this.contextChanged.next();
    this.loadingWorkspace.set(true);
    this.workspaceError.set(null);
    this.conflictState.set(null);
    this.saveError.set(null);

    const taxYear = this.selectedTaxYear();

    // The backend creates a workspace only on the first draft. Listing is safe for a new year.
    this.workspaceService
      .listDrafts(profileId, taxYear)
      .pipe(
        switchMap((list) =>
          list.length
            ? this.workspaceService
                .getWorkspace(profileId, taxYear)
                .pipe(map((workspace) => ({ list, workspace })))
            : of({ list, workspace: null }),
        ),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ list, workspace }) => {
          this.loadingWorkspace.set(false);
          this.workspace.set(workspace);
          this.drafts.set(list);
          if (!list.length) {
            this.resetWorkspaceState();
            return;
          }
          const preferred = preferredDraftId ?? this.selectedDraft()?.id;
          this.selectDraft(
            list.find((d) => d.id === preferred)?.id ??
              list.find((d) => d.id === workspace?.primaryDraftId)?.id ??
              list[0].id,
          );
        },
        error: (err) => {
          this.resetWorkspaceState();
          this.workspaceError.set(
            extractErrorMessage(err, 'Could not load filing drafts.'),
          );
        },
      });
  }

  selectDraft(draftId: string): void {
    this.draftChanged.next();
    this.selectedDraft.set(null);
    this.selectedDraftEtag.set('');
    this.revisions.set([]);
    this.loadingDraft.set(true);
    this.saveError.set(null);
    this.editorValidationError.set(null);
    this.conflictState.set(null);
    this.snapshotRevision.set(null);
    this.snapshotContent.set(null);

    this.workspaceService
      .getDraft(draftId)
      .pipe(
        takeUntil(this.draftChanged),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ draft, etag }) => {
          this.applyLoadedDraft(draft, etag);
          this.loadingDraft.set(false);
          this.loadRevisions(draft.id, 0);
        },
        error: (err) => {
          this.loadingDraft.set(false);
          this.saveError.set(
            extractErrorMessage(err, 'Could not load selected draft.'),
          );
        },
      });
  }

  toggleCreateForm(): void {
    this.showCreateForm.update((v) => !v);
    this.createError.set(null);
    if (!this.showCreateForm()) {
      this.newDraftLabel.set('');
    }
  }

  createDraft(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const profileId = this.selectedProfileId();
    const label = this.newDraftLabel().trim();
    if (!profileId || !label || label.length > 120) {
      this.createError.set('Enter a draft label between 1 and 120 characters.');
      return;
    }

    this.creatingDraft.set(true);
    this.createError.set(null);

    this.workspaceService
      .createDraft(profileId, this.selectedTaxYear(), { label })
      .pipe(takeUntil(this.contextChanged), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ draft, etag }) => {
          this.creatingDraft.set(false);
          this.showCreateForm.set(false);
          this.newDraftLabel.set('');
          this.draftChanged.next();
          if (!this.workspace())
            this.workspace.set({
              id: draft.workspaceId,
              profileId,
              taxYearStart: this.selectedTaxYear(),
              primaryDraftId: draft.id,
            });
          this.drafts.update((list) => [draft, ...list]);
          this.applyLoadedDraft(draft, etag);
          this.loadRevisions(draft.id, 0);
          this.notifications.addNotification(
            'Draft created',
            `"${draft.label}" created at rev-${draft.revision}.`,
            'success',
          );
        },
        error: (err) => {
          this.creatingDraft.set(false);
          this.createError.set(
            extractErrorMessage(err, 'Could not create filing draft.'),
          );
        },
      });
  }

  onInputsChange(value: string): void {
    this.draftInputsText.set(value);
    this.editorDirty.set(true);
    this.editorValidationError.set(null);
  }

  formatInputsJson(): void {
    try {
      const parsed = this.parseJsonObject(this.draftInputsText());
      this.draftInputsText.set(JSON.stringify(parsed, null, 2));
      this.editorValidationError.set(null);
    } catch (err) {
      this.editorValidationError.set(
        err instanceof Error
          ? err.message
          : 'Inputs must be a valid JSON object.',
      );
    }
  }

  resetInputsToSaved(): void {
    const draft = this.selectedDraft();
    if (!draft) {
      return;
    }
    this.draftInputsText.set(JSON.stringify(draft.inputs ?? {}, null, 2));
    this.editorDirty.set(false);
    this.editorValidationError.set(null);
    this.saveError.set(null);
  }

  saveDraftInputs(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const draft = this.selectedDraft();
    if (!draft || !isDraftEditable(draft.status)) {
      return;
    }

    let parsedInputs: Record<string, unknown>;
    try {
      parsedInputs = this.parseJsonObject(this.draftInputsText());
      const f = parsedInputs['filing'] as FilingInputs | undefined;
      if (
        f?.revisedReturn &&
        (!f.furnishedOn ||
          !f.revisedReturn.furnishedOn ||
          f.revisedReturn.furnishedOn < f.furnishedOn ||
          !f.revisedReturn.firstReturnRegime?.value)
      )
        throw new Error(
          'Enter the first filing date and regime, then a revision date on or after the first filing.',
        );
      if (f?.taxAtSource && f.taxAtSource.amountInRupees < 0)
        throw new Error('Tax at source cannot be negative.');
    } catch (err) {
      this.editorValidationError.set(
        err instanceof Error
          ? err.message
          : 'Inputs must be a valid JSON object.',
      );
      return;
    }

    const changes = diffInputs(draft.inputs, parsedInputs);
    if (!changes.length) {
      this.resetInputsToSaved();
      return;
    }
    const etag =
      this.selectedDraftEtag() || resolveDraftEtag(null, draft.revision);
    this.savingDraft.set(true);
    this.saveError.set(null);
    this.editorValidationError.set(null);

    this.workspaceService
      .patchDraft(draft.id, etag, changes)
      .pipe(
        takeUntil(this.draftChanged),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ draft: updated, etag: nextEtag }) => {
          this.savingDraft.set(false);
          this.conflictState.set(null);
          this.applyLoadedDraft(updated, nextEtag);
          this.upsertDraftInList(updated);
          this.loadRevisions(updated.id, 0);
          this.notifications.addNotification(
            'Draft saved',
            `Saved "${updated.label}" at rev-${updated.revision}.`,
            'success',
          );
        },
        error: (err) => {
          this.savingDraft.set(false);
          const conflict = parseDraftConflict(err);
          if (conflict) {
            // Never overwrite user's unsaved editor text silently on 409.
            this.conflictState.set(conflict);
            return;
          }
          this.saveError.set(
            extractErrorMessage(err, 'Could not save draft inputs.'),
          );
        },
      });
  }

  reloadLatestFromConflict(): void {
    const conflict = this.conflictState();
    if (!conflict) {
      return;
    }
    const nextEtag =
      conflict.etag ?? resolveDraftEtag(null, conflict.current.revision);
    this.applyLoadedDraft(conflict.current, nextEtag);
    this.upsertDraftInList(conflict.current);
    this.conflictState.set(null);
    this.loadRevisions(conflict.current.id, 0);
    this.notifications.addNotification(
      'Latest revision loaded',
      `Reloaded rev-${conflict.current.revision} from the server.`,
      'info',
    );
  }

  dismissConflict(): void {
    this.conflictState.set(null);
  }

  transitionStatus(nextStatus: DraftStatus): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const draft = this.selectedDraft();
    if (!draft) {
      return;
    }

    this.updatingStatus.set(true);
    this.saveError.set(null);
    const regimeCode =
      nextStatus === 'ACTED_ON' ? this.actedOnRegimeCode() : null;

    this.workspaceService
      .updateDraftStatus(draft.id, { status: nextStatus, regimeCode })
      .pipe(
        takeUntil(this.draftChanged),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ draft: updated, etag }) => {
          this.updatingStatus.set(false);
          this.applyLoadedDraft(updated, etag);
          this.upsertDraftInList(updated);
          this.loadRevisions(updated.id, 0);
          this.notifications.addNotification(
            'Draft status updated',
            `"${updated.label}" is now ${updated.status}.`,
            'success',
          );
        },
        error: (err) => {
          this.updatingStatus.set(false);
          this.saveError.set(
            extractErrorMessage(err, 'Could not update draft status.'),
          );
        },
      });
  }

  setPrimaryDraft(draftId: string): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    this.settingPrimary.set(true);
    this.saveError.set(null);

    this.workspaceService
      .setPrimaryDraft(draftId)
      .pipe(takeUntil(this.contextChanged), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ws) => {
          this.settingPrimary.set(false);
          this.workspace.set(ws);
          this.notifications.addNotification(
            'Primary draft updated',
            'Selected draft is now marked as the primary draft for this financial year.',
            'success',
          );
        },
        error: (err) => {
          this.settingPrimary.set(false);
          this.saveError.set(
            extractErrorMessage(err, 'Could not set primary draft.'),
          );
        },
      });
  }

  loadRevisions(draftId: string, page: number): void {
    this.loadingRevisions.set(true);
    this.workspaceService
      .listRevisions(draftId, page, 10)
      .pipe(
        takeUntil(this.draftChanged),
        takeUntil(this.contextChanged),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          this.loadingRevisions.set(false);
          this.revisions.set(res.content ?? []);
          this.revisionsPage.set(res.page?.number ?? res.number ?? page);
          this.revisionsTotalPages.set(
            Math.max(1, res.page?.totalPages ?? res.totalPages ?? 1),
          );
        },
        error: () => {
          this.loadingRevisions.set(false);
          this.revisions.set([]);
        },
      });
  }

  viewRevisionSnapshot(revisionNumber: number): void {
    const draft = this.selectedDraft();
    if (!draft) {
      return;
    }
    this.loadingSnapshot.set(true);
    this.snapshotRevision.set(revisionNumber);
    this.snapshotContent.set(null);

    this.workspaceService
      .getRevisionSnapshot(draft.id, revisionNumber)
      .pipe(takeUntil(this.contextChanged), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (snapshot) => {
          this.loadingSnapshot.set(false);
          this.snapshotContent.set(JSON.stringify(snapshot ?? {}, null, 2));
        },
        error: (err) => {
          this.loadingSnapshot.set(false);
          this.snapshotRevision.set(null);
          this.saveError.set(
            extractErrorMessage(
              err,
              `Could not load snapshot for rev-${revisionNumber}.`,
            ),
          );
        },
      });
  }

  closeSnapshot(): void {
    this.snapshotRevision.set(null);
    this.snapshotContent.set(null);
  }

  jumpToComputationHistory(): void {
    this.activeSection.set('drafts');
    this.computationPanel?.openHistoryView();
    if (typeof document !== 'undefined') {
      document
        .getElementById('itr-computation-history')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  setActiveSection(section: WorkspaceSectionTab): void {
    this.activeSection.set(section);
  }

  /** True while the embedded computation panel's own compute call is in flight. */
  get isRecalculatingForHoldingsChange(): boolean {
    return this.computationPanel?.computing() ?? false;
  }

  dismissHoldingsChangedBanner(draftId: string): void {
    this.dismissedHoldingsChangedDraftId.set(draftId);
  }

  recalculateForHoldingsChange(): void {
    this.computationPanel?.runCompute();
  }

  dismissStalenessBanner(draftId: string): void {
    this.dismissedStalenessDraftId.set(draftId);
  }

  /** e.g. "2 holding corrections and 1 broker reset (ZERODHA)". */
  describeHoldingsChange(change: DraftHoldingsChanged): string {
    const parts: string[] = [];
    const corrections = change.correctionIds?.length ?? 0;
    if (corrections > 0) {
      parts.push(
        `${corrections} holding correction${corrections === 1 ? '' : 's'}`,
      );
    }
    const resets = change.resets ?? [];
    if (resets.length > 0) {
      const brokers = [...new Set(resets.map((r) => r.brokerName))].join(', ');
      parts.push(
        `${resets.length} broker reset${resets.length === 1 ? '' : 's'} (${brokers})`,
      );
    }
    return parts.length > 0 ? parts.join(' and ') : 'A holding change';
  }

  onExternalDraftApplied(updated: DraftWithEtag): void {
    this.applyLoadedDraft(updated.draft, updated.etag);
    this.upsertDraftInList(updated.draft);
    this.loadRevisions(updated.draft.id, 0);
  }

  getStatusTone(
    status: DraftStatus,
  ): 'accent' | 'success' | 'warning' | 'neutral' {
    switch (status) {
      case 'DRAFT':
        return 'accent';
      case 'READY':
        return 'warning';
      case 'ACTED_ON':
        return 'success';
      case 'ARCHIVED':
        return 'neutral';
    }
  }

  getTransitionLabel(status: DraftStatus): string {
    switch (status) {
      case 'READY':
        return 'Mark Ready';
      case 'DRAFT':
        return 'Reopen Draft';
      case 'ACTED_ON':
        return 'Mark Acted On';
      case 'ARCHIVED':
        return 'Archive';
    }
  }

  private applyLoadedDraft(draft: DraftView, etag: string): void {
    this.actedOnRegimeCode.set(draft.regimeElection || REGIMES[0].value);
    this.selectedDraft.set(draft);
    this.selectedDraftEtag.set(etag);
    this.draftInputsText.set(JSON.stringify(draft.inputs ?? {}, null, 2));
    this.editorDirty.set(false);
    this.editorValidationError.set(null);
  }

  private upsertDraftInList(updated: DraftView): void {
    this.drafts.update((list) =>
      list.map((d) => (d.id === updated.id ? updated : d)),
    );
  }

  private parseJsonObject(raw: string): Record<string, unknown> {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Draft inputs must be a valid JSON object ({ ... }).');
    }
    return parsed as Record<string, unknown>;
  }

  private resetWorkspaceState(): void {
    this.loadingRevisions.set(false);
    this.loadingSnapshot.set(false);
    this.settingPrimary.set(false);
    this.creatingDraft.set(false);
    this.newDraftLabel.set('');
    this.showCreateForm.set(false);
    this.createError.set(null);
    this.saveError.set(null);

    this.contextChanged.next();
    this.draftChanged.next();
    this.loadingDraft.set(false);
    this.loadingWorkspace.set(false);
    this.savingDraft.set(false);
    this.updatingStatus.set(false);
    this.editorDirty.set(false);
    this.snapshotContent.set(null);
    this.snapshotRevision.set(null);
    this.workspace.set(null);
    this.drafts.set([]);
    this.selectedDraft.set(null);
    this.selectedDraftEtag.set('');
    this.draftInputsText.set('{}');
    this.revisions.set([]);
    this.conflictState.set(null);
    this.workspaceError.set(null);
  }
}

import {
  Component,
  DestroyRef,
  ElementRef,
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

const FILING_STEPS = [
  {
    id: 'drafts',
    label: 'Draft',
    hint: 'Check the taxpayer and year above. Choose a saved draft or create one to begin.',
  },
  {
    id: 'imports',
    label: 'Imports',
    hint: 'Add a salary workbook or review tax documents if applicable. Skip this step if you already have the information.',
  },
  {
    id: 'details',
    label: 'Return details',
    hint: 'Check the due date, payments, other income and declarations. Save your changes before reviewing the draft.',
  },
  {
    id: 'completeness',
    label: 'Review',
    hint: 'Check missing information and supporting documents. Go back to correct the draft if needed.',
  },
  {
    id: 'regimes',
    label: 'Regimes',
    hint: 'Compare the available regimes and review any restrictions before choosing one for calculation.',
  },
  {
    id: 'compute',
    label: 'Calculate',
    hint: 'Confirm the regime and calculate tax. Review credits, the balance and any exclusions.',
  },
  {
    id: 'itr-form',
    label: 'ITR form',
    hint: 'Check the return type, form eligibility and pre-filled schedules. Resolve unanswered questions in Return details.',
  },
  {
    id: 'history',
    label: 'Reports',
    hint: 'Download the computation PDF for the correct draft, year and revision. Reports include all years for this taxpayer. This workspace does not submit a return.',
  },
] as const;
type FilingStep = (typeof FILING_STEPS)[number]['id'];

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

  readonly importModes = [
    { id: 'salary', label: 'Salary workbook' },
    { id: 'documents', label: 'Tax documents' },
  ] as const;
  readonly steps = FILING_STEPS;
  readonly step = signal<FilingStep>('drafts');
  readonly position = computed(() =>
    this.steps.findIndex((item) => item.id === this.step()),
  );
  readonly current = computed(() => this.steps[this.position()]);
  readonly next = computed(() => this.steps[this.position() + 1]);
  readonly previous = computed(() => this.steps[this.position() - 1]);
  readonly tool = signal<'references' | 'diagnostics' | null>(null);
  readonly importsVisited = signal(false);
  get hasComparison() {
    return !!this.computationPanel?.regimeComparison();
  }
  get needsAction() {
    if (this.isDemo()) return false;
    if (this.step() === 'compute') return !this.computationPanel?.computation();
    if (this.step() === 'itr-form')
      return !this.computationPanel?.itrFormChoice();
    return false;
  }
  readonly importSubMode = signal<'salary' | 'documents'>('salary');
  readonly calculationView = computed(() => {
    const step = this.step();
    return step === 'drafts' || step === 'imports' || step === 'details'
      ? null
      : step;
  });
  @ViewChild('stepHeading') private stepHeading?: ElementRef<HTMLElement>;
  @ViewChild(ItrSalaryImportPanelComponent)
  salaryPanel?: ItrSalaryImportPanelComponent;
  @ViewChild(ItrDocumentsPanelComponent)
  documentPanel?: ItrDocumentsPanelComponent;
  @ViewChild(ItrProfileReferencesPanelComponent)
  referencePanel?: ItrProfileReferencesPanelComponent;
  @ViewChild(ItrDiagnosticsPanelComponent)
  diagnosticsPanel?: ItrDiagnosticsPanelComponent;
  get busy() {
    return (
      this.loadingWorkspace() ||
      this.loadingDraft() ||
      this.savingDraft() ||
      this.creatingDraft() ||
      this.updatingStatus() ||
      this.settingPrimary() ||
      !!(
        this.salaryPanel?.applying() ||
        this.salaryPanel?.previewing() ||
        this.documentPanel?.uploading() ||
        this.documentPanel?.confirming() ||
        this.referencePanel?.saving() ||
        this.diagnosticsPanel?.runningFirstFigure() ||
        this.computationPanel?.computing() ||
        this.computationPanel?.comparingRegimes() ||
        this.computationPanel?.determiningForm()
      )
    );
  }
  canVisit(step: FilingStep) {
    if (this.busy || this.editorDirty()) return false;
    if (step === 'drafts' || step === 'history') return true;
    if (!this.selectedDraft()) return false;
    return (
      step === 'imports' ||
      step === 'details' ||
      this.isDemo() ||
      !!this.savedFiling()?.dueDate
    );
  }
  goTo(step: FilingStep) {
    if (!this.canVisit(step)) return;
    if (step === 'drafts' && this.step() !== 'drafts') {
      this.showDangerZone.set(false);
      this.showCreateForm.set(false);
    }

    this.tool.set(null);
    if (step === 'imports') this.importsVisited.set(true);
    this.step.set(step);
    this.stepHeading?.nativeElement.focus({ preventScroll: true });
    this.stepHeading?.nativeElement.scrollIntoView?.({ block: 'start' });
  }
  advance() {
    const next = this.next();
    if (!next || this.busy || this.needsAction) return;
    if (this.step() === 'details' && this.editorDirty()) {
      this.saveDraftInputs(true);
      return;
    }
    this.goTo(next.id);
  }
  toggleTool(tool: 'references' | 'diagnostics') {
    if (!this.busy && !this.editorDirty())
      this.tool.update((current) => (current === tool ? null : tool));
  }
  onEstimateCreated(id: string) {
    this.step.set('drafts');
    this.loadWorkspaceAndDrafts(id);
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
    this.importsVisited.set(false);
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

  saveDraftInputs(continueToReview = false): void {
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
      if (continueToReview && !f?.dueDate)
        throw new Error(
          'Enter the return due date before continuing to review.',
        );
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
      if (continueToReview) this.goTo('completeness');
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
          if (continueToReview) this.goTo('completeness');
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
    this.goTo('history');
  }
  /** True while the embedded computation panel's own compute call is in flight. */
  get isRecalculatingForHoldingsChange(): boolean {
    return this.computationPanel?.computing() ?? false;
  }

  dismissHoldingsChangedBanner(draftId: string): void {
    this.dismissedHoldingsChangedDraftId.set(draftId);
  }

  recalculateForHoldingsChange(): void {
    if (this.editorDirty() || this.busy) return;
    if (!this.savedFiling()?.dueDate && !this.isDemo()) {
      this.goTo('details');
      return;
    }
    this.goTo('compute');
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
    if (this.selectedDraft()?.id !== draft.id) this.importsVisited.set(false);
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
    this.step.set('drafts');
    this.tool.set(null);
    this.importsVisited.set(false);
    this.importSubMode.set('salary');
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

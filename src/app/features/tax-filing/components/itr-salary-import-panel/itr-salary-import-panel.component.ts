import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { moneyToNumber, TaxMoney } from '../../models/tax-filing.model';
import {
  DraftConflict,
  DraftView,
  DraftWithEtag,
  isDraftEditable,
  parseDraftConflict,
  resolveDraftEtag,
} from '../../models/itr-workspace.model';
import {
  PayLineComponent,
  SalaryImportDecisions,
  SalaryImportPreview,
} from '../../models/itr-workspace-m2.model';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';
import { ITR_DEMO_MUTATION_ERROR } from '../../services/itr-workspace.service';

const MAX_WORKBOOK_BYTES = 1024 * 1024;
const ALLOWED_WORKBOOK_EXTS = ['.xlsx'];

@Component({
  selector: 'app-itr-salary-import-panel',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './itr-salary-import-panel.component.html',
})
export class ItrSalaryImportPanelComponent {
  rowDecisionOptions(components: PayLineComponent[]): SelectOption<string>[] {
    return [
      { label: '-- Choose action --', value: '' },
      { label: 'Leave Out (do not import)', value: '__LEAVE_OUT__' },
      ...components.map((comp) => ({
        label: `Map to ${comp.displayName || comp.name || comp.code} (${comp.code})`,
        value: comp.code,
      })),
    ];
  }
  private readonly m2Service = inject(ItrWorkspaceM2Service);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() draft: DraftView | null = null;
  @Input() etag = '';
  @Output() draftApplied = new EventEmitter<DraftWithEtag>();

  readonly isDemo = this.authService.isDemo;

  readonly selectedFile = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly previewing = signal<boolean>(false);
  readonly preview = signal<SalaryImportPreview | null>(null);
  readonly previewError = signal<string | null>(null);

  // Per-returned-row decision: '' (unset), '__LEAVE_OUT__', or component code
  readonly rowDecisions = signal<Record<number, string>>({});
  employerKind = '';
  termsIncludeDearnessAllowance = false;
  dearnessAllowanceCountsForRetirement = false;
  company = false;
  director = false;
  substantialInterest = false;
  readonly applyError = signal<string | null>(null);
  readonly applying = signal<boolean>(false);
  readonly conflictState = signal<DraftConflict | null>(null);

  get canApply(): boolean {
    return Boolean(this.draft && isDraftEditable(this.draft.status));
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.fileError.set(null);
    this.preview.set(null);
    this.previewError.set(null);
    this.applyError.set(null);
    this.conflictState.set(null);
    this.rowDecisions.set({});

    if (!file) {
      this.selectedFile.set(null);
      return;
    }
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_WORKBOOK_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      this.selectedFile.set(null);
      this.fileError.set('Select a valid salary workbook (.xlsx).');
      return;
    }
    if (file.size === 0 || file.size > MAX_WORKBOOK_BYTES) {
      this.selectedFile.set(null);
      this.fileError.set('Workbook file must be non-empty and at most 1 MiB.');
      return;
    }
    this.selectedFile.set(file);
  }

  runPreview(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const file = this.selectedFile();
    if (!this.draft || !file) {
      this.fileError.set('Choose a salary workbook file first.');
      return;
    }

    this.previewing.set(true);
    this.previewError.set(null);
    this.applyError.set(null);
    this.conflictState.set(null);

    this.m2Service
      .previewSalaryImport(this.draft.id, file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.previewing.set(false);
          this.preview.set(res);
          const initial: Record<number, string> = {};
          for (const row of res.returned) {
            initial[row.row] = '';
          }
          this.rowDecisions.set(initial);
        },
        error: (err) => {
          this.previewing.set(false);
          this.previewError.set(
            extractErrorMessage(err, 'Could not preview salary workbook.'),
          );
        },
      });
  }

  setRowDecision(rowNumber: number, value: string): void {
    this.rowDecisions.update((curr) => ({ ...curr, [rowNumber]: value }));
    this.applyError.set(null);
  }

  applyImport(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const file = this.selectedFile();
    const prev = this.preview();
    if (
      !this.draft ||
      !this.canApply ||
      !file ||
      !prev ||
      this.draft.id !== prev.draftId ||
      this.applying()
    ) {
      return;
    }

    const decisionsMap = this.rowDecisions();
    const mappings: { row: number; code: string }[] = [];
    const leftOut: number[] = [];

    for (const row of prev.returned) {
      const choice = decisionsMap[row.row];
      if (!choice) {
        this.applyError.set(
          `Choose a component mapping or "Leave Out" for returned row ${row.row} ("${row.label}").`,
        );
        return;
      }
      if (choice === '__LEAVE_OUT__') {
        leftOut.push(row.row);
      } else {
        mappings.push({ row: row.row, code: choice });
      }
    }

    if (!this.employerKind) {
      this.applyError.set('Select the employer type.');
      return;
    }
    const employment = {
      employerKind: this.employerKind,
      termsIncludeDearnessAllowance: this.termsIncludeDearnessAllowance,
      dearnessAllowanceCountsForRetirement:
        this.dearnessAllowanceCountsForRetirement,
      companyEmployer: this.company
        ? {
            isDirector: this.director,
            hasSubstantialInterest: this.substantialInterest,
          }
        : null,
    };
    const decisions: SalaryImportDecisions = { mappings, leftOut, employment };
    const activeEtag = this.etag || resolveDraftEtag(null, this.draft.revision);

    this.applying.set(true);
    this.applyError.set(null);

    this.m2Service
      .applySalaryImport(this.draft.id, activeEtag, file, decisions)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.applying.set(false);
          this.conflictState.set(null);
          this.preview.set(null);
          this.draftApplied.emit(updated);
          this.notifications.addNotification(
            'Salary import applied',
            `Draft updated to rev-${updated.draft.revision}.`,
            'success',
          );
        },
        error: (err) => {
          this.applying.set(false);
          const conflict = parseDraftConflict(err);
          if (conflict) {
            // Preserve user preview, mappings, and employment facts on 409.
            this.conflictState.set(conflict);
            return;
          }
          this.applyError.set(
            extractErrorMessage(err, 'Could not apply salary workbook import.'),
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
    this.draftApplied.emit({ draft: conflict.current, etag: nextEtag });
    this.conflictState.set(null);
    this.notifications.addNotification(
      'Latest revision synced',
      `Synced rev-${conflict.current.revision}. You can now re-apply your mapped import.`,
      'info',
    );
  }

  dismissConflict(): void {
    this.conflictState.set(null);
  }

  resetPreview(): void {
    this.preview.set(null);
    this.rowDecisions.set({});
    this.applyError.set(null);
    this.conflictState.set(null);
  }

  toNumber(value: TaxMoney | number | null | undefined): number {
    return moneyToNumber(value);
  }
}

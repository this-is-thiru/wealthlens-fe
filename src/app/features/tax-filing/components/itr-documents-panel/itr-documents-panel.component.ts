import { Component, DestroyRef, Input, inject, signal } from '@angular/core';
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
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  ConfirmationRequest,
  DocumentType,
  DocumentView,
  isPlainTextDocumentType,
  PanCheck,
  ParseView,
} from '../../models/itr-workspace-m2.model';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';
import { ITR_DEMO_MUTATION_ERROR } from '../../services/itr-workspace.service';

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

type FieldDecision = '' | 'accept' | 'correct' | 'reject';

@Component({
  selector: 'app-itr-documents-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    SelectComponent,
  ],
  templateUrl: './itr-documents-panel.component.html',
})
export class ItrDocumentsPanelComponent {
  readonly fieldDecisionOptions: SelectOption<FieldDecision>[] = [
    { label: 'Review field', value: '' },
    { label: 'Accept', value: 'accept' },
    { label: 'Correct', value: 'correct' },
    { label: 'Reject', value: 'reject' },
  ];
  private readonly m2Service = inject(ItrWorkspaceM2Service);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() profileId = '';
  @Input() taxYear = 2025;

  readonly isDemo = this.authService.isDemo;

  readonly documentTypes: { value: DocumentType; label: string }[] = [
    {
      value: 'FORM_130',
      label: 'Form 130 (PDF — 2026 Rules Employer Certificate)',
    },

    { value: 'FORM_168', label: 'Form 168 (PDF — AIS, Unencrypted)' },
    {
      value: 'TRACES_STATEMENT',
      label: 'TRACES Annual Tax Statement (.txt — UTF-8 ^-delimited)',
    },
  ];

  readonly selectedType = signal<DocumentType>('FORM_130');
  readonly selectedFile = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly uploading = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);

  // Session uploads + manual lookup (BE-DOC-01: no backend list endpoint)
  readonly sessionDocuments = signal<DocumentView[]>([]);
  readonly lookupDocumentId = signal<string>('');

  // Active Parse inspection & confirmation state
  readonly loadingParse = signal<boolean>(false);
  readonly parseError = signal<string | null>(null);
  readonly activeParse = signal<ParseView | null>(null);
  readonly fieldDecisions = signal<Record<string, FieldDecision>>({});
  readonly correctedValues = signal<Record<string, string>>({});
  readonly confirming = signal<boolean>(false);
  readonly confirmError = signal<string | null>(null);

  get acceptedExtension(): string {
    return isPlainTextDocumentType(this.selectedType()) ? '.txt' : '.pdf';
  }

  get isPlainTextSelected(): boolean {
    return isPlainTextDocumentType(this.selectedType());
  }

  onTypeChange(type: DocumentType): void {
    this.selectedType.set(type);
    this.selectedFile.set(null);
    this.fileError.set(null);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.fileError.set(null);
    this.uploadError.set(null);

    if (!file) {
      this.selectedFile.set(null);
      return;
    }

    const expectedExt = this.acceptedExtension;
    if (!file.name.toLowerCase().endsWith(expectedExt)) {
      this.selectedFile.set(null);
      this.fileError.set(
        `Selected document type requires a ${expectedExt} file.`,
      );
      return;
    }
    if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) {
      this.selectedFile.set(null);
      this.fileError.set('Document file must be non-empty and at most 20 MiB.');
      return;
    }
    this.selectedFile.set(file);
  }

  uploadDocument(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const file = this.selectedFile();
    if (
      this.taxYear < 2026 ||
      !this.documentTypes.some((t) => t.value === this.selectedType())
    ) {
      this.fileError.set('No parser is available for this form and year.');
      return;
    }
    if (!this.profileId || !file) {
      this.fileError.set('Choose a valid document file first.');
      return;
    }

    this.uploading.set(true);
    this.uploadError.set(null);

    this.m2Service
      .uploadDocument(this.profileId, this.taxYear, this.selectedType(), file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (doc) => {
          this.uploading.set(false);
          this.selectedFile.set(null);
          this.sessionDocuments.update((list) => [
            doc,
            ...list.filter((d) => d.documentId !== doc.documentId),
          ]);
          this.notifications.addNotification(
            doc.newlyStored ? 'Document uploaded' : 'Existing document loaded',
            `Document ${doc.documentId} (${doc.documentType}) is ready for parse inspection.`,
            'success',
          );
          this.inspectParse(doc.documentId);
        },
        error: (err) => {
          this.uploading.set(false);
          this.uploadError.set(
            extractErrorMessage(err, 'Could not upload tax document.'),
          );
        },
      });
  }

  lookupParse(): void {
    const id = this.lookupDocumentId().trim();
    if (!id) {
      this.parseError.set('Enter a Document ID to inspect.');
      return;
    }
    this.inspectParse(id);
  }

  inspectParse(documentId: string): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (this.loadingParse() || this.confirming()) return;
    this.activeParse.set(null);
    this.loadingParse.set(true);
    this.parseError.set(null);
    this.confirmError.set(null);

    this.m2Service
      .getDocumentParse(documentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (view) => {
          this.loadingParse.set(false);
          this.activeParse.set(view);
          this.initFieldDecisions(view);
        },
        error: (err) => {
          this.loadingParse.set(false);
          this.parseError.set(
            extractErrorMessage(
              err,
              `Could not load parse status for ${documentId}.`,
            ),
          );
        },
      });
  }

  setFieldDecision(path: string, decision: FieldDecision): void {
    this.fieldDecisions.update((curr) => ({ ...curr, [path]: decision }));
  }

  setCorrectedValue(path: string, value: string): void {
    this.correctedValues.update((curr) => ({ ...curr, [path]: value }));
  }

  submitConfirmation(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        ITR_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const view = this.activeParse();
    const reading = view?.reading;
    if (
      !view ||
      !reading ||
      view.confirmed ||
      reading.outcome === 'FAILED' ||
      this.confirming()
    ) {
      return;
    }

    const decisions = this.fieldDecisions();
    const corrections = this.correctedValues();
    const accepted: string[] = [];
    const corrected: Record<string, string> = {};
    const rejected: string[] = [];

    for (const field of reading.fields) {
      const dec = decisions[field.path];
      if (!dec) {
        this.confirmError.set('Review each extracted field before confirming.');
        return;
      }
      if (dec === 'accept') {
        accepted.push(field.path);
      } else if (dec === 'reject') {
        rejected.push(field.path);
      } else {
        const val = (corrections[field.path] ?? '').trim();
        if (!val) {
          this.confirmError.set(
            `Enter a corrected value for "${field.path}" or choose Accept/Reject.`,
          );
          return;
        }
        corrected[field.path] = val;
      }
    }

    const req: ConfirmationRequest = {
      attemptId: reading.attemptId,
      accepted,
      corrected,
      rejected,
    };

    this.confirming.set(true);
    this.confirmError.set(null);

    this.m2Service
      .confirmDocumentParse(view.documentId, req)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.confirming.set(false);
          this.activeParse.set(updated);
          this.notifications.addNotification(
            'Document confirmed',
            `Confirmed extracted fields for ${updated.documentId}.`,
            'success',
          );
        },
        error: (err) => {
          this.confirming.set(false);
          this.confirmError.set(
            extractErrorMessage(err, 'Could not confirm parsed fields.'),
          );
        },
      });
  }

  getPanTone(pan: PanCheck): 'success' | 'danger' | 'warning' {
    switch (pan) {
      case 'MATCHES':
        return 'success';
      case 'DIFFERS':
        return 'danger';
      case 'NOT_READ':
        return 'warning';
    }
  }

  private initFieldDecisions(view: ParseView): void {
    const decisions: Record<string, FieldDecision> = {};
    const corrections: Record<string, string> = {};
    for (const f of view.reading?.fields ?? []) {
      decisions[f.path] = '';
      corrections[f.path] = f.value ?? '';
    }
    this.fieldDecisions.set(decisions);
    this.correctedValues.set(corrections);
  }
}

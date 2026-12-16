import {
  Component,
  DestroyRef,
  EventEmitter,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { NotificationService } from '@services/notification.service';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { BrokerName } from '../../models/portfolio-workflows.model';
import {
  PORTFOLIO_DEMO_MUTATION_ERROR,
  PortfolioWorkflowsService,
} from '../../services/portfolio-workflows.service';

const MAX_TRADEBOOK_BYTES = 15 * 1024 * 1024;
const ALLOWED_TRADEBOOK_EXTS = ['.csv', '.xlsx', '.xls'];

@Component({
  selector: 'app-broker-import-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    ButtonComponent,
    CardComponent,
    DatePickerComponent,
    SelectComponent,
  ],
  templateUrl: './broker-import-panel.component.html',
})
export class BrokerImportPanelComponent implements OnInit {
  private readonly workflows = inject(PortfolioWorkflowsService);
  private readonly holderService = inject(AccountHolderService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Output() imported = new EventEmitter<void>();

  readonly isDemo = this.authService.isDemo;
  readonly brokers: BrokerName[] = ['ZERODHA', 'UPSTOX', 'FYERS'];
  readonly brokerOptions: SelectOption<BrokerName>[] = this.brokers.map(
    (b) => ({ label: b, value: b }),
  );
  readonly holders = signal<AccountHolderResponse[]>([]);

  get holderOptions(): SelectOption<string>[] {
    return [
      { label: 'Own (Default)', value: '' },
      ...this.holders().map((h) => ({ label: h.name, value: h.id })),
    ];
  }

  // Tradebook import state
  importBroker: BrokerName = 'ZERODHA';
  importHolderId = '';
  importExchange = '';
  readonly selectedFile = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly importing = signal<boolean>(false);
  readonly importError = signal<string | null>(null);
  readonly importSuccess = signal<string | null>(null);

  // Import start date state
  startBroker: BrokerName = 'ZERODHA';
  startHolderId = '';
  startsOn = '';
  readonly savingStart = signal<boolean>(false);
  readonly startError = signal<string | null>(null);
  readonly startSuccess = signal<string | null>(null);

  ngOnInit(): void {
    this.holderService
      .getAccountHolders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.holders.set(list),
        error: () => this.holders.set([]),
      });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.fileError.set(null);
    this.importError.set(null);
    this.importSuccess.set(null);

    if (!file) {
      this.selectedFile.set(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!ALLOWED_TRADEBOOK_EXTS.some((ext) => lower.endsWith(ext))) {
      this.selectedFile.set(null);
      this.fileError.set(
        'Select a .csv, .xlsx, or .xls broker tradebook file.',
      );
      return;
    }
    if (file.size === 0 || file.size > MAX_TRADEBOOK_BYTES) {
      this.selectedFile.set(null);
      this.fileError.set('Tradebook file must be non-empty and at most 15 MB.');
      return;
    }
    this.selectedFile.set(file);
  }

  submitImport(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    const file = this.selectedFile();
    if (!file) {
      this.fileError.set('Choose a broker tradebook file first.');
      return;
    }

    this.importing.set(true);
    this.importError.set(null);
    this.importSuccess.set(null);

    this.workflows
      .importBrokerTradebook(
        file,
        this.importBroker,
        this.importHolderId || null,
        this.importBroker === 'FYERS' ? this.importExchange || null : null,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (message) => {
          this.importing.set(false);
          this.selectedFile.set(null);
          const summary = message?.trim() || 'Broker tradebook imported.';
          this.importSuccess.set(summary);
          this.imported.emit();
          this.notifications.addNotification(
            'Tradebook imported',
            summary,
            'success',
          );
        },
        error: (err) => {
          this.importing.set(false);
          this.importError.set(
            extractErrorMessage(err, 'Could not import broker tradebook.'),
          );
        },
      });
  }

  saveStartDate(): void {
    if (this.isDemo()) {
      this.notifications.addNotification(
        'Demo mode',
        PORTFOLIO_DEMO_MUTATION_ERROR,
        'info',
      );
      return;
    }
    if (!this.startsOn.trim()) {
      this.startError.set('Select a valid start date (YYYY-MM-DD).');
      return;
    }

    this.savingStart.set(true);
    this.startError.set(null);
    this.startSuccess.set(null);

    this.workflows
      .setBrokerImportStart({
        brokerName: this.startBroker,
        accountHolderId: this.startHolderId || null,
        startsOn: this.startsOn.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (message) => {
          this.savingStart.set(false);
          const summary = message?.trim() || 'Broker import start date saved.';
          this.startSuccess.set(summary);
          this.notifications.addNotification(
            'Start date saved',
            summary,
            'success',
          );
        },
        error: (err) => {
          this.savingStart.set(false);
          this.startError.set(
            extractErrorMessage(
              err,
              'Could not save broker import start date.',
            ),
          );
        },
      });
  }
}

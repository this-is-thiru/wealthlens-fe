import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  InstrumentValuation,
  RegistrationReport,
  ValuationBasis,
  ValuationSeedReport,
} from '../../models/admin-instruments.model';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';

/** The unsaved rows and their messages. */
class RegisterState<T> {
  readonly staged = signal<T[]>([]);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly saved = signal<string | null>(null);
}

@Component({
  selector: 'app-admin-valuations-panel',
  standalone: true,
  imports: [
    FormsModule,
    AlertComponent,
    ButtonComponent,
    CardComponent,
    DatePickerComponent,
    SelectComponent,
  ],
  templateUrl: './admin-valuations-panel.component.html',
})
export class AdminValuationsPanelComponent {
  private readonly service = inject(AdminInstrumentsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly basisOptions: SelectOption<ValuationBasis>[] = [
    { label: 'Highest quoted price', value: 'QUOTED_HIGH' },
    { label: 'Net asset value (NAV)', value: 'NAV' },
    { label: 'Not listed on that day', value: 'NOT_LISTED' },
  ];

  readonly valuations = new RegisterState<InstrumentValuation>();
  readonly seeding = signal(false);

  valuationForm = this.emptyValuation();

  addValuation(): void {
    const f = this.valuationForm;
    const listed = f.basis !== 'NOT_LISTED';
    if (!f.valuedOn) {
      this.valuations.formError.set('Enter the date of the value.');
      return;
    }
    if (listed && !(Number(f.value) > 0)) {
      this.valuations.formError.set('Enter a value per unit above zero.');
      return;
    }
    if (f.quotedOn && f.quotedOn > f.valuedOn) {
      this.valuations.formError.set(
        'The quoted date must be on or before the date of the value.',
      );
      return;
    }
    const row: InstrumentValuation = {
      stockCode: f.stockCode,
      valuedOn: f.valuedOn,
      basis: f.basis,
      ...(listed ? { valuePerUnitRupees: Number(f.value) } : {}),
      ...(f.exchange.trim() ? { exchange: f.exchange.trim() } : {}),
      ...(f.quotedOn ? { quotedOn: f.quotedOn } : {}),
    };
    if (this.stage(this.valuations, row)) {
      this.valuationForm = {
        ...this.emptyValuation(),
        valuedOn: f.valuedOn,
        basis: f.basis,
      };
    }
  }

  unstage<T>(state: RegisterState<T>, row: T): void {
    state.staged.update((rows) => rows.filter((r) => r !== row));
  }

  async saveValuations(): Promise<void> {
    const rows = this.valuations.staged();
    if (
      !(await this.confirmPermanent(
        'Save valuations?',
        `${rows.length} valuation(s) will be saved.`,
      ))
    ) {
      return;
    }
    this.save(this.valuations, this.service.registerValuations(rows));
  }

  async seedValuations(): Promise<void> {
    if (
      this.seeding() ||
      !(await this.confirmPermanent(
        'Load the shipped valuations?',
        'The 31 January 2018 values that ship with the backend will be saved. Values entered by hand are kept.',
      ))
    ) {
      return;
    }
    this.seeding.set(true);
    this.valuations.formError.set(null);
    this.valuations.saved.set(null);
    this.service
      .seedValuations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.seeding.set(false);
          this.valuations.saved.set(this.describeSeed(report));
        },
        error: (err: unknown) => {
          this.seeding.set(false);
          this.valuations.formError.set(
            extractErrorMessage(err, 'Could not load the shipped valuations.'),
          );
        },
      });
  }

  private describeSeed(report: ValuationSeedReport): string {
    const kept = report.handEntered.length
      ? ` Kept as entered by hand: ${report.handEntered.join(', ')}.`
      : '';
    return `${report.created} saved, ${report.skipped} already there, ${report.unregistered} with no matching ISIN.${kept}`;
  }

  private emptyValuation() {
    return {
      stockCode: '',
      valuedOn: '2018-01-31',
      value: null as number | null,
      basis: 'QUOTED_HIGH' as ValuationBasis,
      exchange: '',
      quotedOn: '',
    };
  }

  private confirmPermanent(title: string, message: string): Promise<boolean> {
    return this.confirmDialog.confirm({
      title,
      message: `${message} This app cannot remove or change them afterwards.`,
      tone: 'danger',
      confirmLabel: 'Save',
      cancelLabel: 'Cancel',
    });
  }

  /** Adds a row to the unsaved list. The server refuses the whole save if a code appears twice. */
  private stage<T extends { stockCode: string }>(
    state: RegisterState<T>,
    row: T,
  ): boolean {
    const stockCode = row.stockCode.trim();
    state.saved.set(null);
    if (!stockCode) {
      state.formError.set('Enter the stock code.');
      return false;
    }
    if (state.staged().some((r) => r.stockCode === stockCode)) {
      state.formError.set(`${stockCode} is already in the list.`);
      return false;
    }
    state.formError.set(null);
    state.staged.update((rows) => [...rows, { ...row, stockCode }]);
    return true;
  }

  private save<T>(
    state: RegisterState<T>,
    request: Observable<RegistrationReport<unknown>>,
  ): void {
    if (state.saving()) return;
    state.saving.set(true);
    state.formError.set(null);
    state.saved.set(null);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (report) => {
        state.saving.set(false);
        state.staged.set([]);
        state.saved.set(
          `${report.created.length} saved, ${report.skipped.length} already there.`,
        );
      },
      error: (err: unknown) => {
        state.saving.set(false);
        state.formError.set(
          extractErrorMessage(err, 'Nothing was saved. Please try again.'),
        );
      },
    });
  }
}

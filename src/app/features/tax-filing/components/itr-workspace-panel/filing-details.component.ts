import {
  Component,
  computed,
  input,
  output,
  signal,
  inject,
  DestroyRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { KeyValuePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { extractErrorMessage } from '@core/utils/http-error.util';
import {
  FilingInputs,
  REGIMES,
  ReturnInputs,
  DerivativeResult,
} from '../../models/filing-inputs';
import { DeclarationQuestion } from '../../models/itr-workspace-m3.model';
import { ItrDiagnosticsService } from '../../services/itr-diagnostics.service';

@Component({
  selector: 'app-filing-details',
  imports: [FormsModule, KeyValuePipe],
  templateUrl: './filing-details.component.html',
})
export class FilingDetailsComponent {
  readonly inputs = input.required<string>();
  readonly year = input.required<number>();
  readonly disabled = input(false);
  readonly edited = output<string>();
  readonly regimes = REGIMES;
  readonly questions = signal<DeclarationQuestion[]>([]);
  readonly error = signal('');
  readonly loading = signal(false);
  private readonly api = inject(ItrDiagnosticsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly draft = computed(() => {
    try {
      const obj = JSON.parse(this.inputs());
      if (
        obj &&
        typeof obj === 'object' &&
        !Array.isArray(obj) &&
        (obj.filing == null ||
          (typeof obj.filing === 'object' && !Array.isArray(obj.filing)))
      )
        return obj as ReturnInputs;
    } catch {
      return null;
    }
    return null;
  });
  readonly filing = computed(() => this.draft()?.filing ?? {});
  readonly steps = [
    { code: 'PAY', label: 'Gross pay' },
    { code: 'PAY_STRUCTURE_AND_RENT', label: 'Salary components and rent' },
    { code: 'EMPLOYER_FUNDS', label: 'Employer fund contributions' },
    { code: 'INVESTMENTS_AND_INSURANCE', label: 'Investments and insurance' },
    { code: 'OTHER_INCOME_AND_PROPERTY', label: 'Other income and property' },
  ];
  setReviewed(code: string, checked: boolean) {
    const draft = this.draft();
    if (!draft || this.disabled()) return;
    const answered = new Set(draft.onboarding?.answered);
    if (checked) answered.add(code);
    else answered.delete(code);
    this.edited.emit(
      JSON.stringify(
        {
          ...draft,
          onboarding: { ...draft.onboarding, answered: [...answered] },
        },
        null,
        2,
      ),
    );
  }
  readonly paymentTypes = [
    { key: 'advanceTaxPaid', label: 'Advance tax' },
    { key: 'selfAssessmentPaid', label: 'Self-assessment tax' },
  ] as const;
  readonly derivatives = computed(
    () => this.draft()?.entered?.derivativeResults ?? [],
  );
  readonly election = computed(
    () =>
      this.draft()?.brought?.regimeOptionsExercised?.['FIRST_SCHEDULE_RATES'],
  );
  readonly entryError = signal('');
  addPayment(
    key: 'advanceTaxPaid' | 'selfAssessmentPaid',
    date: HTMLInputElement,
    amount: HTMLInputElement,
  ) {
    this.entryError.set('');
    if (!date.value || !amount.checkValidity() || !(amount.valueAsNumber > 0)) {
      this.entryError.set('Enter a payment date and a positive amount.');
      return;
    }
    this.update({
      [key]: [
        ...(this.filing()[key] ?? []),
        {
          paidOn: date.value,
          amount: { amountInRupees: amount.valueAsNumber },
        },
      ],
    });
    date.value = '';
    amount.value = '';
  }
  removePayment(key: 'advanceTaxPaid' | 'selfAssessmentPaid', index: number) {
    this.update({ [key]: this.filing()[key]?.filter((_, i) => i !== index) });
  }
  setResults(derivativeResults: DerivativeResult[]) {
    const draft = this.draft();
    if (!draft || this.disabled()) return;
    this.edited.emit(
      JSON.stringify(
        { ...draft, entered: { ...draft.entered, derivativeResults } },
        null,
        2,
      ),
    );
  }
  removeResult(index: number) {
    this.setResults(this.derivatives().filter((_, i) => i !== index));
  }
  addResult(
    broker: HTMLInputElement,
    profit: HTMLInputElement,
    charges: HTMLTextAreaElement,
  ) {
    this.entryError.set('');
    const name = broker.value.trim();
    if (
      !name ||
      !profit.value ||
      !profit.checkValidity() ||
      this.derivatives().some(
        (r) => r.broker.toUpperCase() === name.toUpperCase(),
      )
    ) {
      this.entryError.set(
        'Enter one result per broker and its profit or loss before charges.',
      );
      return;
    }
    const codes = new Map<string, { amountInRupees: number }>();
    for (const line of charges.value.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.trim().split(/\s+/);
      const code = parts[0].toUpperCase();
      if (
        parts.length !== 2 ||
        codes.has(code) ||
        !/^\d+(\.\d{1,2})?$/.test(parts[1]) ||
        !Number.isFinite(Number(parts[1]))
      ) {
        this.entryError.set(
          'Use a unique charge code and non-negative amount on each line.',
        );
        return;
      }
      codes.set(code, { amountInRupees: Number(parts[1]) });
    }
    this.setResults([
      ...this.derivatives(),
      {
        broker: name,
        resultBeforeCharges: { amountInRupees: profit.valueAsNumber },
        chargesByCode: Object.fromEntries(codes),
      },
    ]);
    broker.value = '';
    profit.value = '';
    charges.value = '';
  }
  setElection(
    chosen: HTMLInputElement,
    withdrawn: HTMLInputElement,
    clear = false,
  ) {
    const draft = this.draft();
    if (!draft || this.disabled()) return;
    this.entryError.set('');
    const start = chosen.valueAsNumber,
      end = withdrawn.valueAsNumber;
    const regimeOptionsExercised = { ...draft.brought?.regimeOptionsExercised };
    if (clear) {
      delete regimeOptionsExercised['FIRST_SCHEDULE_RATES'];
      chosen.value = '';
      withdrawn.value = '';
    } else {
      if (
        !chosen.value ||
        !chosen.checkValidity() ||
        !withdrawn.checkValidity() ||
        (withdrawn.value && end <= start)
      ) {
        this.entryError.set(
          'Choose a prior tax year and, if withdrawn, a later prior year.',
        );
        return;
      }
      regimeOptionsExercised['FIRST_SCHEDULE_RATES'] = {
        chosenFor: { startYear: start },
        withdrawnFor: withdrawn.value ? { startYear: end } : null,
      };
    }
    this.edited.emit(
      JSON.stringify(
        { ...draft, brought: { ...draft.brought, regimeOptionsExercised } },
        null,
        2,
      ),
    );
  }
  loadQuestions() {
    this.error.set('');
    this.loading.set(true);
    this.api
      .getDeclarations(this.year())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.questions.set(items);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(
            extractErrorMessage(err, 'Could not load declarations.'),
          );
          this.loading.set(false);
        },
      });
  }
  update(change: Partial<FilingInputs>) {
    if (this.disabled() || !this.draft()) return;
    this.edited.emit(
      JSON.stringify(
        { ...this.draft(), filing: { ...this.filing(), ...change } },
        null,
        2,
      ),
    );
  }
  revise(day: string, regime: string) {
    this.update({
      revisedReturn: day
        ? { furnishedOn: day, firstReturnRegime: { value: regime } }
        : null,
    });
  }
  answerValue(code: string) {
    const a = this.filing().declarations?.[code];
    if (a?.['@type'] === 'Amount') return a.amount.amountInRupees;
    return a?.['@type'] === 'YesNo' ? (a.yes ? 'yes' : 'no') : '';
  }
  answer(code: string, value: string | number | null) {
    const declarations = { ...this.filing().declarations };
    if (value === null || value === '') delete declarations[code];
    else if (typeof value === 'number')
      declarations[code] = {
        '@type': 'Amount',
        amount: { amountInRupees: value },
      };
    else declarations[code] = { '@type': 'YesNo', yes: value === 'yes' };
    this.update({ declarations });
  }
}

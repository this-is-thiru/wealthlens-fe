import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  ChitDifference,
  ChitMirrStatus,
  ChitMonthlyRequest,
  ChitMonthlyResponse,
  ChitXirrInterpretation,
  ChitXnpvStatus,
} from '../../models/finances.model';
import { FinancesService } from '../../services/finances.service';

/** Longest chit the backend accepts (100 years of monthly instalments). */
export const CHIT_MAX_INSTALMENTS = 1200;

type LengthMode = 'count' | 'duration';
type PayoutMode = 'month' | 'date';

interface AmountRow {
  /** Instalment number (overrides) or month (offsets). */
  number: number | null;
  amount: number | null;
}

interface ChitForm {
  grossAmount: number | null;
  lengthMode: LengthMode;
  instalmentCount: number | null;
  durationYears: number | null;
  durationMonths: number | null;
  firstInstalmentDate: string;
  defaultMonthlyAmount: number | null;
  payoutAmount: number | null;
  payoutMode: PayoutMode;
  payoutMonth: number | null;
  payoutDate: string;
  auctionDiscount: number | null;
  deferredAmount: number | null;
  deferredDate: string;
  offsets: AmountRow[];
  creditMonth: number | null;
  creditAmount: number | null;
  overrides: AmountRow[];
  benchmarkPercent: number | null;
  valuationDate: string;
  mirrFundingPercent: number | null;
  mirrReinvestmentPercent: number | null;
}

/** Plain-language labels for `xirr.status`; unknown values fall back to a generic label. */
const XIRR_LABELS: Record<string, string> = {
  UNIQUE_RATE: 'Effective annual rate',
  MIXED_SIGN_CHANGES: 'More than one possible rate',
  NO_FINITE_RATE: 'No finite rate',
  INSUFFICIENT_DATA: 'Not enough data',
  INCOMPLETE_SETTLEMENT: 'Withheld until the prize gap is explained',
  RATE_NOT_VERIFIED: 'Rate could not be verified',
};

const MIRR_HINTS: Record<ChitMirrStatus, string> = {
  AVAILABLE: '',
  INSUFFICIENT_DATA:
    'Needs both outflows and inflows across at least two dates.',
  INCOMPLETE_SETTLEMENT: 'Withheld until the prize gap is explained.',
  OUTSIDE_NUMERICAL_RANGE: 'Could not be computed for these rates.',
};

function emptyForm(): ChitForm {
  return {
    grossAmount: 1000000,
    lengthMode: 'count',
    instalmentCount: 20,
    durationYears: 1,
    durationMonths: 8,
    firstInstalmentDate: '',
    defaultMonthlyAmount: 50000,
    payoutAmount: null,
    payoutMode: 'month',
    payoutMonth: 10,
    payoutDate: '',
    auctionDiscount: null,
    deferredAmount: null,
    deferredDate: '',
    offsets: [],
    creditMonth: null,
    creditAmount: null,
    overrides: [],
    benchmarkPercent: null,
    valuationDate: '',
    mirrFundingPercent: null,
    mirrReinvestmentPercent: null,
  };
}

/** True when `value` has at most two decimal places (the backend refuses more). */
function isPaise(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}

function isoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Due date of instalment `n` (1-based): same day each month, clamped to the month's last day. */
function dueDate(first: Date, n: number): Date {
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth() + (n - 1);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(first.getUTCDate(), lastDay)));
}

@Component({
  selector: 'app-chit-fund-calculator',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    CardComponent,
    DatePickerComponent,
    ButtonComponent,
    BadgeComponent,
    AlertComponent,
    EmptyStateComponent,
  ],
  templateUrl: './chit-fund-calculator.component.html',
})
export class ChitFundCalculatorComponent {
  private readonly financesService = inject(FinancesService);
  private readonly destroyRef = inject(DestroyRef);

  form: ChitForm = emptyForm();

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<ChitMonthlyResponse | null>(null);

  readonly differenceOpen = signal(false);
  readonly overridesOpen = signal(false);
  readonly benchmarkOpen = signal(false);

  toggle(section: 'difference' | 'overrides' | 'benchmark'): void {
    const target =
      section === 'difference'
        ? this.differenceOpen
        : section === 'overrides'
          ? this.overridesOpen
          : this.benchmarkOpen;
    target.update((open) => !open);
  }

  addOverride(): void {
    this.form.overrides = [
      ...this.form.overrides,
      { number: null, amount: null },
    ];
  }

  removeOverride(index: number): void {
    this.form.overrides = this.form.overrides.filter((_, i) => i !== index);
  }

  addOffset(): void {
    this.form.offsets = [...this.form.offsets, { number: null, amount: null }];
  }

  removeOffset(index: number): void {
    this.form.offsets = this.form.offsets.filter((_, i) => i !== index);
  }

  reset(): void {
    this.form = emptyForm();
    this.error.set(null);
    this.result.set(null);
  }

  dismissError(): void {
    this.error.set(null);
  }

  submit(): void {
    if (this.loading()) return;

    const built = this.buildRequest();
    if (typeof built === 'string') {
      this.error.set(built);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.financesService
      .calculateMonthlyChit(built)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.result.set(response);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(
            extractErrorMessage(
              err,
              'Could not complete the chit calculation. Please verify your inputs and try again.',
            ),
          );
          this.loading.set(false);
        },
      });
  }

  xirrLabel(status: string): string {
    return XIRR_LABELS[status] ?? 'Rate not available';
  }

  xirrInterpretationLabel(
    interpretation?: ChitXirrInterpretation | null,
  ): string | null {
    if (interpretation === 'INVESTMENT_RETURN') return 'Investment return';
    if (interpretation === 'FINANCING_COST') return 'Financing cost';
    return null;
  }

  mirrHint(status: ChitMirrStatus): string {
    return MIRR_HINTS[status] ?? 'MIRR not available.';
  }

  xnpvHint(status: ChitXnpvStatus): string {
    return status === 'OUTSIDE_NUMERICAL_RANGE'
      ? 'Could not be computed for this benchmark.'
      : 'Enter a benchmark rate to see the present value.';
  }

  /** Builds the payload, or returns the first client validation message. */
  private buildRequest(): ChitMonthlyRequest | string {
    const f = this.form;

    if (!this.positiveAmount(f.grossAmount)) {
      return 'Gross chit amount must be at least 0.01, with at most two decimals.';
    }
    if (!this.positiveAmount(f.defaultMonthlyAmount)) {
      return 'Default monthly amount must be at least 0.01, with at most two decimals.';
    }
    const first = isoDate(f.firstInstalmentDate);
    if (!first) return 'Enter a valid first instalment date.';

    const length = this.length();
    if (typeof length === 'string') return length;
    const count = length.total;

    const request: ChitMonthlyRequest = {
      grossAmount: f.grossAmount as number,
      firstInstalmentDate: f.firstInstalmentDate,
      defaultMonthlyAmount: f.defaultMonthlyAmount as number,
      payout: { amount: 0 },
      ...length.fields,
    };

    // Payout
    if (!this.positiveAmount(f.payoutAmount)) {
      return 'Payout amount must be at least 0.01, with at most two decimals.';
    }
    request.payout.amount = f.payoutAmount as number;
    let payoutDate: Date | null;
    if (f.payoutMode === 'month') {
      if (!this.inRange(f.payoutMonth, count)) {
        return `Payout month must be a whole number from 1 to ${count}.`;
      }
      request.payout.monthNumber = f.payoutMonth as number;
      payoutDate = dueDate(first, f.payoutMonth as number);
    } else {
      payoutDate = isoDate(f.payoutDate);
      if (!payoutDate) return 'Enter a valid payout date.';
      request.payout.date = f.payoutDate;
    }

    // Overrides
    const overrides = this.pairs(
      f.overrides,
      count,
      0,
      'Override',
      'instalment',
    );
    if (typeof overrides === 'string') return overrides;
    if (overrides.length) {
      request.overrides = overrides.map((o) => ({
        instalmentNumber: o.number,
        amount: o.amount,
      }));
    }

    // Difference
    const difference = this.difference(count, payoutDate);
    if (typeof difference === 'string') return difference;
    if (difference.explained > (f.grossAmount as number) + 1e-9) {
      return 'The payout and its components cannot exceed the gross chit amount.';
    }
    if (difference.value) request.difference = difference.value;

    // Benchmark
    if (f.benchmarkPercent !== null && f.benchmarkPercent !== undefined) {
      const percent = Number(f.benchmarkPercent);
      if (!Number.isFinite(percent) || percent <= -100) {
        return 'Benchmark rate must be above -100%.';
      }
      request.benchmark = Number((percent / 100).toFixed(8));
      if (f.valuationDate) {
        if (!isoDate(f.valuationDate)) return 'Enter a valid valuation date.';
        request.valuationDate = f.valuationDate;
      }
    }

    // MIRR assumptions (both or neither)
    const hasFunding =
      f.mirrFundingPercent !== null && f.mirrFundingPercent !== undefined;
    const hasReinvestment =
      f.mirrReinvestmentPercent !== null &&
      f.mirrReinvestmentPercent !== undefined;
    if (hasFunding || hasReinvestment) {
      if (!hasFunding || !hasReinvestment) {
        return 'Enter both MIRR funding rate and reinvestment rate, or leave both empty.';
      }
      const funding = Number(f.mirrFundingPercent);
      const reinvestment = Number(f.mirrReinvestmentPercent);
      if (!Number.isFinite(funding) || funding <= -100) {
        return 'MIRR funding rate must be above -100%.';
      }
      if (!Number.isFinite(reinvestment) || reinvestment <= -100) {
        return 'MIRR reinvestment rate must be above -100%.';
      }
      request.mirrAssumptions = {
        fundingRate: Number((funding / 100).toFixed(8)),
        reinvestmentRate: Number((reinvestment / 100).toFixed(8)),
      };
    }

    return request;
  }

  private length():
    | { total: number; fields: Partial<ChitMonthlyRequest> }
    | string {
    const f = this.form;
    if (f.lengthMode === 'count') {
      if (!this.inRange(f.instalmentCount, CHIT_MAX_INSTALMENTS)) {
        return `Number of instalments must be a whole number from 1 to ${CHIT_MAX_INSTALMENTS}.`;
      }
      const total = f.instalmentCount as number;
      return { total, fields: { instalmentCount: total } };
    }
    const years = Number(f.durationYears ?? 0);
    const months = Number(f.durationMonths ?? 0);
    if (
      !Number.isInteger(years) ||
      !Number.isInteger(months) ||
      years < 0 ||
      months < 0
    ) {
      return 'Years and months must be whole numbers, zero or more.';
    }
    const total = years * 12 + months;
    if (total < 1 || total > CHIT_MAX_INSTALMENTS) {
      return `Chit length must be between 1 and ${CHIT_MAX_INSTALMENTS} months.`;
    }
    return {
      total,
      fields: { durationYears: years, durationMonths: months },
    };
  }

  private difference(
    count: number,
    payoutDate: Date,
  ): { value: ChitDifference | null; explained: number } | string {
    const f = this.form;
    const value: ChitDifference = {};
    let explained = Number(f.payoutAmount ?? 0);

    if (f.auctionDiscount !== null && f.auctionDiscount !== undefined) {
      const discount = Number(f.auctionDiscount);
      if (!Number.isFinite(discount) || discount < 0 || !isPaise(discount)) {
        return 'Auction discount must be zero or more, with at most two decimals.';
      }
      if (discount > 0) {
        value.auctionDiscount = discount;
        explained += discount;
      }
    }

    const hasDeferredAmount =
      f.deferredAmount !== null && f.deferredAmount !== undefined;
    if (hasDeferredAmount || f.deferredDate) {
      if (!this.positiveAmount(f.deferredAmount)) {
        return 'Deferred cash amount must be at least 0.01, with at most two decimals.';
      }
      const deferredOn = isoDate(f.deferredDate);
      if (!deferredOn) return 'Enter the date the deferred cash is received.';
      if (deferredOn.getTime() <= payoutDate.getTime()) {
        return 'The deferred cash must be dated after the payout.';
      }
      value.deferred = {
        amount: f.deferredAmount as number,
        date: f.deferredDate,
      };
      explained += f.deferredAmount as number;
    }

    const offsets = this.pairs(f.offsets, count, 0.01, 'Offset', 'month');
    if (typeof offsets === 'string') return offsets;
    if (offsets.length) {
      value.offsets = offsets.map((o) => ({
        month: o.number,
        amount: o.amount,
      }));
      explained += offsets.reduce((sum, o) => sum + o.amount, 0);
    }

    const hasCredit =
      (f.creditMonth !== null && f.creditMonth !== undefined) ||
      (f.creditAmount !== null && f.creditAmount !== undefined);
    if (hasCredit) {
      if (!this.inRange(f.creditMonth, count)) {
        return `Credit month must be a whole number from 1 to ${count}.`;
      }
      if (!this.positiveAmount(f.creditAmount)) {
        return 'Credit amount must be at least 0.01, with at most two decimals.';
      }
      value.subscriberCredit = {
        month: f.creditMonth as number,
        amount: f.creditAmount as number,
      };
    }

    return { value: Object.keys(value).length ? value : null, explained };
  }

  /** Validates repeatable (number, amount) rows; blank rows are ignored. */
  private pairs(
    rows: AmountRow[],
    count: number,
    minAmount: number,
    what: string,
    numberLabel: string,
  ): { number: number; amount: number }[] | string {
    const seen = new Set<number>();
    const out: { number: number; amount: number }[] = [];
    for (const row of rows) {
      const blank =
        (row.number === null || row.number === undefined) &&
        (row.amount === null || row.amount === undefined);
      if (blank) continue;
      if (!this.inRange(row.number, count)) {
        return `${what} ${numberLabel} must be a whole number from 1 to ${count}.`;
      }
      const amount = Number(row.amount);
      if (
        row.amount === null ||
        !Number.isFinite(amount) ||
        amount < minAmount ||
        !isPaise(amount)
      ) {
        return `${what} amount must be ${minAmount === 0 ? 'zero or more' : 'at least 0.01'}, with at most two decimals.`;
      }
      const number = row.number as number;
      if (seen.has(number)) {
        return `${what} ${numberLabel} ${number} is entered twice; keep one per ${numberLabel}.`;
      }
      seen.add(number);
      out.push({ number, amount });
    }
    return out;
  }

  private positiveAmount(value: number | null): boolean {
    if (value === null || value === undefined) return false;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0.01 && isPaise(n);
  }

  private inRange(value: number | null, max: number): boolean {
    if (value === null || value === undefined) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= max;
  }
}

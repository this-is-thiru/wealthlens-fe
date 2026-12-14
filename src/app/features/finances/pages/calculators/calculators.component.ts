import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import {
  CalculationType,
  FinanceRequest,
  FinanceResponse,
  InterestRateResponse,
  StepUpFrequency,
  StepUpSIPRequest,
  percentToFraction,
} from '../../models/finances.model';
import { FinancesService } from '../../services/finances.service';
import { ChitFundCalculatorComponent } from '../../components/chit-fund-calculator/chit-fund-calculator.component';

export type CalculatorTab = 'loan-emi' | 'step-up-sip' | 'chit-fund';

@Component({
  selector: 'app-calculators',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    FooterComponent,
    CardComponent,
    ButtonComponent,
    BadgeComponent,
    TabsComponent,
    EmptyStateComponent,
    SelectComponent,
    ChitFundCalculatorComponent,
  ],
  templateUrl: './calculators.component.html',
})
export class CalculatorsComponent {
  private readonly financesService = inject(FinancesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tabs: TabItem[] = [
    { label: 'Loan / EMI Calculator', value: 'loan-emi', icon: 'Calculator' },
    {
      label: 'Step-Up SIP Rate Calculator',
      value: 'step-up-sip',
      icon: 'TrendingUp',
    },
    { label: 'Chit Fund Calculator', value: 'chit-fund', icon: 'Landmark' },
  ];

  readonly calculationTypeOptions: SelectOption<CalculationType>[] = [
    { value: 'EMI', label: 'Monthly EMI' },
    { value: 'TOTAL_AMOUNT', label: 'Total / Final Amount' },
    { value: 'PRINCIPAL_AMOUNT', label: 'Principal Amount' },
    { value: 'RATE_OF_INTEREST', label: 'Rate of Interest (% p.a.)' },
    { value: 'TIME_PERIOD', label: 'Time Period (Months)' },
  ];

  readonly frequencyOptions: SelectOption<StepUpFrequency>[] = [
    { value: 'MONTHLY', label: 'Monthly' },
    { value: 'QUARTERLY', label: 'Quarterly' },
    { value: 'HALF_YEARLY', label: 'Half-Yearly' },
    { value: 'YEARLY', label: 'Yearly' },
  ];

  activeTab = signal<CalculatorTab>('loan-emi');

  // --- Loan / EMI Calculator state ---
  loanForm = {
    calculationType: 'EMI' as CalculationType,
    principalAmount: 1000000 as number | null,
    rateOfInterest: 10 as number | null,
    timePeriod: 60 as number | null,
    finalAmount: 0 as number | null,
    emiAmount: 0 as number | null,
  };
  loanLoading = signal(false);
  loanError = signal<string | null>(null);
  loanResult = signal<FinanceResponse | null>(null);

  // --- Step-Up SIP Rate Calculator state ---
  sipForm = {
    initialAmount: 10000 as number | null,
    stepUpPercent: 10 as number | null,
    stepUpFrequency: 'YEARLY' as StepUpFrequency,
    months: 120 as number | null,
    targetAmount: 3500000 as number | null,
  };
  sipLoading = signal(false);
  sipError = signal<string | null>(null);
  sipResult = signal<InterestRateResponse | null>(null);

  onTabChange(tab: string): void {
    if (tab === 'loan-emi' || tab === 'step-up-sip' || tab === 'chit-fund') {
      this.activeTab.set(tab);
    }
  }

  onCalculationTypeChange(type: CalculationType): void {
    this.loanForm.calculationType = type;
    if (type === 'EMI') this.loanForm.emiAmount = 0;
    if (type === 'TOTAL_AMOUNT') this.loanForm.finalAmount = 0;
    if (type === 'PRINCIPAL_AMOUNT') this.loanForm.principalAmount = 0;
    if (type === 'RATE_OF_INTEREST') this.loanForm.rateOfInterest = 0;
    if (type === 'TIME_PERIOD') this.loanForm.timePeriod = 0;
    this.loanError.set(null);
  }

  isLoanFieldTarget(field: CalculationType): boolean {
    return this.loanForm.calculationType === field;
  }

  get stepUpFractionPreview(): number {
    return percentToFraction(Number(this.sipForm.stepUpPercent ?? 0));
  }

  submitLoanCalculation(): void {
    const validationError = this.validateLoanForm();
    if (validationError) {
      this.loanError.set(validationError);
      return;
    }

    const type = this.loanForm.calculationType;
    const payload: FinanceRequest = {
      calculationType: type,
      principalAmount:
        type === 'PRINCIPAL_AMOUNT'
          ? 0
          : Number(this.loanForm.principalAmount ?? 0),
      rateOfInterest:
        type === 'RATE_OF_INTEREST'
          ? 0
          : Number(this.loanForm.rateOfInterest ?? 0),
      timePeriod:
        type === 'TIME_PERIOD' ? 0 : Number(this.loanForm.timePeriod ?? 0),
      finalAmount:
        type === 'TOTAL_AMOUNT' ? 0 : Number(this.loanForm.finalAmount ?? 0),
      emiAmount: type === 'EMI' ? 0 : Number(this.loanForm.emiAmount ?? 0),
    };

    this.loanLoading.set(true);
    this.loanError.set(null);

    this.financesService
      .calculate(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.loanResult.set(response);
          this.loanLoading.set(false);
        },
        error: (err: unknown) => {
          this.loanError.set(
            extractErrorMessage(
              err,
              'Could not complete the loan calculation. Please verify your inputs and try again.',
            ),
          );
          this.loanLoading.set(false);
        },
      });
  }

  resetLoanForm(): void {
    this.loanForm = {
      calculationType: 'EMI',
      principalAmount: 1000000,
      rateOfInterest: 10,
      timePeriod: 60,
      finalAmount: 0,
      emiAmount: 0,
    };
    this.loanError.set(null);
    this.loanResult.set(null);
  }

  submitSipCalculation(): void {
    const validationError = this.validateSipForm();
    if (validationError) {
      this.sipError.set(validationError);
      return;
    }

    const payload: StepUpSIPRequest = {
      initialAmount: Number(this.sipForm.initialAmount),
      stepUpRate: percentToFraction(Number(this.sipForm.stepUpPercent ?? 0)),
      stepUpFrequency: this.sipForm.stepUpFrequency,
      months: Math.trunc(Number(this.sipForm.months)),
      targetAmount: Number(this.sipForm.targetAmount),
    };

    this.sipLoading.set(true);
    this.sipError.set(null);

    this.financesService
      .calculateInterestRate(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.sipResult.set(response);
          this.sipLoading.set(false);
        },
        error: (err: unknown) => {
          this.sipError.set(
            extractErrorMessage(
              err,
              'Could not calculate the required Step-Up SIP return rate. Please verify your inputs and try again.',
            ),
          );
          this.sipLoading.set(false);
        },
      });
  }

  resetSipForm(): void {
    this.sipForm = {
      initialAmount: 10000,
      stepUpPercent: 10,
      stepUpFrequency: 'YEARLY',
      months: 120,
      targetAmount: 3500000,
    };
    this.sipError.set(null);
    this.sipResult.set(null);
  }

  private validateLoanForm(): string | null {
    const type = this.loanForm.calculationType;
    const principal = Number(this.loanForm.principalAmount ?? 0);
    const rate = Number(this.loanForm.rateOfInterest ?? 0);
    const time = Number(this.loanForm.timePeriod ?? 0);
    const finalAmt = Number(this.loanForm.finalAmount ?? 0);
    const emi = Number(this.loanForm.emiAmount ?? 0);

    if (
      !Number.isFinite(principal) ||
      !Number.isFinite(rate) ||
      !Number.isFinite(time) ||
      !Number.isFinite(finalAmt) ||
      !Number.isFinite(emi)
    ) {
      return 'All numeric inputs must be valid numbers.';
    }

    if (principal < 0 || rate < 0 || time < 0 || finalAmt < 0 || emi < 0) {
      return 'Values cannot be negative.';
    }

    if (type !== 'PRINCIPAL_AMOUNT' && principal <= 0) {
      return 'Principal amount must be greater than 0.';
    }
    if (type !== 'TIME_PERIOD' && time <= 0) {
      return 'Time period must be greater than 0.';
    }
    if (
      (type === 'PRINCIPAL_AMOUNT' ||
        type === 'RATE_OF_INTEREST' ||
        type === 'TIME_PERIOD') &&
      emi <= 0 &&
      finalAmt <= 0
    ) {
      return 'Provide either a positive EMI Amount or Final Amount to solve for this field.';
    }

    return null;
  }

  private validateSipForm(): string | null {
    const initial = Number(this.sipForm.initialAmount ?? 0);
    const stepUp = Number(this.sipForm.stepUpPercent ?? -1);
    const months = Number(this.sipForm.months ?? 0);
    const target = Number(this.sipForm.targetAmount ?? 0);

    if (
      !Number.isFinite(initial) ||
      !Number.isFinite(stepUp) ||
      !Number.isFinite(months) ||
      !Number.isFinite(target)
    ) {
      return 'All numeric inputs must be valid numbers.';
    }
    if (initial <= 0) {
      return 'Initial monthly SIP amount must be greater than 0.';
    }
    if (stepUp < 0 || stepUp > 100) {
      return 'Step-up rate must be between 0% and 100%.';
    }
    if (!Number.isInteger(months) || months < 1) {
      return 'Duration must be a whole number of months (at least 1).';
    }
    if (target <= 0) {
      return 'Target corpus must be greater than 0.';
    }

    return null;
  }
}

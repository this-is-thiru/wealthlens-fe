import { Component, Input, forwardRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { PrimeNgModule } from '@core/prime-ng.module';

let nextId = 0;

export interface SelectOption<T = unknown> {
  label: string;
  value: T;
  disabled?: boolean;
}

/**
 * Themed dropdown implementing ControlValueAccessor, wrapping PrimeNG's
 * `<p-select>`. Drop-in replacement for the ~45 raw `<select>` tags that
 * each hand-roll the same `bg-surface-alt border border-border rounded-lg ...`
 * class string, mirroring `ui-input`'s CVA pattern.
 *
 * Usage: <ui-select [options]="brokers" placeholder="Choose broker" formControlName="broker" [error]="hasError" />
 */
@Component({
  selector: 'ui-select',
  standalone: true,
  imports: [CommonModule, FormsModule, PrimeNgModule],
  templateUrl: './select.component.html',
  styleUrl: './select.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
})
export class SelectComponent implements ControlValueAccessor {
  @Input() options: SelectOption[] = [];
  @Input() placeholder = 'Select...';
  @Input() error = false;
  @Input() disabled = false;
  @Input() id = `ui-select-${nextId++}`;
  @Input() ariaLabel?: string;
  @Input() appendTo: 'body' | null = 'body';

  value: unknown = null;

  private onChange: (value: unknown) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: unknown): void {
    this.value = value ?? null;
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  handleChange(value: unknown): void {
    this.value = value;
    this.onChange(value);
    this.onTouched();
  }
}

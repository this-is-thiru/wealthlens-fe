import { Component, Input, forwardRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ControlValueAccessor,
  FormsModule,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';

let nextId = 0;

/**
 * Shared WealthLens themed calendar / date picker implementing ControlValueAccessor
 * over ISO `yyyy-MM-dd` strings, wrapping PrimeNG's `<p-datepicker>`.
 *
 * Usage:
 *   <ui-date-picker id="start-date" [(ngModel)]="startDate" placeholder="From date" [error]="!!err" />
 */
@Component({
  selector: 'ui-date-picker',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePickerModule],
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatePickerComponent),
      multi: true,
    },
  ],
})
export class DatePickerComponent implements ControlValueAccessor {
  @Input() placeholder = 'YYYY-MM-DD';
  @Input() id = `ui-date-picker-${nextId++}`;
  @Input() ariaLabel?: string;
  @Input() disabled = false;
  @Input() error = false;
  @Input() showClear = true;
  @Input() showButtonBar = true;
  @Input() size: 'sm' | 'md' = 'md';
  @Input() appendTo: 'body' | null = 'body';
  @Input() minDate?: Date | string | null;
  @Input() maxDate?: Date | string | null;

  dateValue: Date | null = null;

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  get resolvedMinDate(): Date | undefined {
    return this.toDate(this.minDate) ?? undefined;
  }

  get resolvedMaxDate(): Date | undefined {
    return this.toDate(this.maxDate) ?? undefined;
  }

  writeValue(value: string | Date | null | undefined): void {
    this.dateValue = this.toDate(value);
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  handleChange(value: Date | null): void {
    this.dateValue = value;
    this.onChange(this.toIsoDate(value));
    this.onTouched();
  }

  private toDate(value: string | Date | null | undefined): Date | null {
    if (!value) return null;
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : value;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  private toIsoDate(date: Date | null): string {
    if (!date || Number.isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

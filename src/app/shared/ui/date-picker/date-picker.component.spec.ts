import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DatePickerComponent } from './date-picker.component';

describe('DatePickerComponent', () => {
  let fixture: ComponentFixture<DatePickerComponent>;
  let component: DatePickerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatePickerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DatePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('converts ISO yyyy-MM-dd strings to Date and back via ControlValueAccessor', () => {
    const onChange = vi.fn();
    component.registerOnChange(onChange);

    component.writeValue('2025-05-14');
    expect(component.dateValue).toBeInstanceOf(Date);
    expect(component.dateValue?.getFullYear()).toBe(2025);
    expect(component.dateValue?.getMonth()).toBe(4);
    expect(component.dateValue?.getDate()).toBe(14);

    component.handleChange(new Date(2026, 11, 17));
    expect(onChange).toHaveBeenCalledWith('2026-12-17');

    component.handleChange(null);
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('handles disabled state cleanly', () => {
    component.setDisabledState(true);
    expect(component.disabled).toBe(true);
  });
});

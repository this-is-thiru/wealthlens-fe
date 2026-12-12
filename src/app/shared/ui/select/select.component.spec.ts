import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { SelectComponent } from './select.component';

describe('SelectComponent', () => {
  let component: SelectComponent;
  let fixture: ComponentFixture<SelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders with an empty options array without throwing', () => {
    expect(() => {
      fixture.componentRef.setInput('options', []);
      fixture.detectChanges();
    }).not.toThrow();
  });

  it('writeValue sets the value shown by the control', () => {
    component.writeValue('ZERODHA');
    expect(component.value).toBe('ZERODHA');
  });

  it('emits the new value through registerOnChange and marks touched', () => {
    let changed: unknown;
    let touched = false;
    component.registerOnChange((v) => (changed = v));
    component.registerOnTouched(() => (touched = true));

    component.handleChange('UPSTOX');

    expect(changed).toBe('UPSTOX');
    expect(touched).toBe(true);
    expect(component.value).toBe('UPSTOX');
  });

  it('setDisabledState propagates to the disabled input', () => {
    component.setDisabledState(true);
    expect(component.disabled).toBe(true);
  });
});

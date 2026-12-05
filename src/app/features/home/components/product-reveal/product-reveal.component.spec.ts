import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductRevealComponent } from './product-reveal.component';

describe('ProductRevealComponent', () => {
  let component: ProductRevealComponent;
  let fixture: ComponentFixture<ProductRevealComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductRevealComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductRevealComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('cancels pending requestAnimationFrame on destroy', () => {
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockReturnValue(99);
    const cancelSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);

    window.dispatchEvent(new Event('scroll'));
    expect(rafSpy).toHaveBeenCalled();

    fixture.destroy();
    expect(cancelSpy).toHaveBeenCalledWith(99);
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeatureStoryComponent } from './feature-story.component';

describe('FeatureStoryComponent', () => {
  let component: FeatureStoryComponent;
  let fixture: ComponentFixture<FeatureStoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FeatureStoryComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FeatureStoryComponent);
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
      .mockReturnValue(42);
    const cancelSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);

    window.dispatchEvent(new Event('scroll'));
    expect(rafSpy).toHaveBeenCalled();

    fixture.destroy();
    expect(cancelSpy).toHaveBeenCalledWith(42);
  });
});

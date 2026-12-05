import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;
  let disconnectSpy: ReturnType<typeof vi.fn>;
  let originalIntersectionObserver: typeof IntersectionObserver | undefined;

  beforeEach(async () => {
    disconnectSpy = vi.fn();
    originalIntersectionObserver = globalThis.IntersectionObserver;

    class MockIntersectionObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnectSpy;
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalIntersectionObserver) {
      globalThis.IntersectionObserver = originalIntersectionObserver;
    }
    vi.restoreAllMocks();
  });

  it('should create and render semantic <ol> and screen-reader-safe marquee', () => {
    expect(component).toBeTruthy();
    const el = fixture.nativeElement as HTMLElement;

    // <ol> must only contain <li> direct children
    const ol = el.querySelector('ol');
    expect(ol).toBeTruthy();
    const nonLiChildren = Array.from(ol?.children ?? []).filter(
      (child) => child.tagName !== 'LI',
    );
    expect(nonLiChildren).toHaveLength(0);

    // Both visible marquee ribbons are aria-hidden, and a single sr-only list has the 5 questions
    const ribbons = el.querySelectorAll('.ribbon');
    expect(ribbons.length).toBe(2);
    ribbons.forEach((r) => expect(r.getAttribute('aria-hidden')).toBe('true'));
    const srItems = el.querySelectorAll('.ribbons ul.sr-only li');
    expect(srItems.length).toBe(component.questions.length);

    // No hard-coded legacy hex colors in HomeComponent CTA button
    const ctaHtml = el.querySelector('.cta-inner')?.innerHTML ?? '';
    expect(ctaHtml).not.toContain('#0D8A6B');
    expect(ctaHtml).not.toContain('#0B7A5E');
    expect(ctaHtml).toContain('from-accent-hover to-accent');
  });

  it('disconnects IntersectionObserver on destroy', () => {
    fixture.destroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('skips attaching pointermove spotlight listener when prefers-reduced-motion is active', async () => {
    fixture.destroy();
    TestBed.resetTestingModule();

    const addListenerSpy = vi.spyOn(document, 'addEventListener');
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    const reducedFixture = TestBed.createComponent(HomeComponent);
    reducedFixture.detectChanges();

    const pointerMoveCalls = addListenerSpy.mock.calls.filter(
      ([eventName]) => eventName === 'pointermove',
    );
    expect(pointerMoveCalls).toHaveLength(0);
    reducedFixture.destroy();
  });
});

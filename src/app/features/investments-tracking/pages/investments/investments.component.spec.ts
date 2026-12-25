import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { AuthService } from '@services/auth.service';
import { vi } from 'vitest';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { InvestmentsComponent } from './investments.component';

describe('InvestmentsComponent', () => {
  let component: InvestmentsComponent;
  let fixture: ComponentFixture<InvestmentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InvestmentsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    vi.spyOn(TestBed.inject(AuthService), 'getUserEmail').mockReturnValue(
      'investor@example.com',
    );
    fixture = TestBed.createComponent(InvestmentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads the selected trade fixes panel on demand and preserves its refresh binding', async () => {
    const http = TestBed.inject(HttpTestingController);
    const tabs = component.tempCorporateTabs!;
    const amendments = '/transactions/amendments';
    http.expectNone((r) => r.url.endsWith(amendments));
    http.expectNone((r) => r.url.endsWith('/holding-entries'));
    tabs.onTabChange('amendments');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(tabs.tradeAmendmentsPanel).toBeDefined();
    http
      .expectOne((r) => r.url.endsWith(amendments))
      .flush({
        content: [],
        page: { number: 0, totalPages: 0, totalElements: 0 },
      });
    http.expectNone((r) => r.url.endsWith('/holding-entries'));
    const panel: HTMLElement = fixture.nativeElement;
    const history = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('button[role="tab"]'),
    ).find((button) => button.textContent?.trim() === 'Holding History');
    expect(history).toBeDefined();
    history!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(tabs.tradeAmendmentsPanel).toBeUndefined();
    expect(tabs.holdingEntriesPanel).toBeDefined();
    const initial = http.expectOne((r) => r.url.endsWith('/holding-entries'));
    tabs.refresh();
    expect(initial.cancelled).toBe(true);
    http
      .expectOne((r) => r.url.endsWith('/holding-entries'))
      .flush({
        content: [],
        page: { number: 0, totalPages: 0, totalElements: 0 },
      });
  });

  it('uses one pending page and one holder request across the initial panels', () => {
    const http = TestBed.inject(HttpTestingController);
    const pending = http.expectOne((r) => r.url.endsWith('/pending-trades'));
    expect(pending.request.params.get('size')).toBe('20');
    http.expectOne((r) => r.url.endsWith('/account-holders')).flush([]);
    expect(component.uploadTransactions?.hasUploadBlockers).toBe(true);
    pending.flush({
      content: [],
      page: { totalElements: 0, totalPages: 0, number: 0 },
    });
    fixture.detectChanges();
    expect(component.pendingCount()).toBe(0);
    expect(component.uploadTransactions?.hasUploadBlockers).toBe(false);
    component.uploadTransactions?.checkPreUploadBlockers();
    expect(component.uploadTransactions?.hasUploadBlockers).toBe(true);
    const check = http.expectOne((r) => r.url.endsWith('/pending-trades'));
    expect(check.request.params.get('size')).toBe('1');
    check.flush({ content: [], page: { totalElements: 2 } });
    expect(component.pendingCount()).toBe(2);
  });

  it('keeps imports blocked if both the pending page and fallback fail, then allows retry', () => {
    const http = TestBed.inject(HttpTestingController);
    const failPending = () =>
      http
        .expectOne((r) => r.url.endsWith('/pending-trades'))
        .flush(null, { status: 503, statusText: 'Unavailable' });
    failPending();
    failPending();
    expect(component.uploadTransactions?.hasUploadBlockers).toBe(true);
    component.uploadTransactions?.checkPreUploadBlockers();
    http
      .expectOne((r) => r.url.endsWith('/pending-trades'))
      .flush({ content: [], page: { totalElements: 0 } });
    expect(component.uploadTransactions?.hasUploadBlockers).toBe(false);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

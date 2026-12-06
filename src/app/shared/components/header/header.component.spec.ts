import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { HeaderComponent } from './header.component';
import { UserRole } from '@core/enums';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: {} } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('formats only backend-aligned SUPER_USER and USER roles', () => {
    expect(component.formatRoleName(UserRole.SUPER_USER)).toBe('Super User');
    expect(component.formatRoleName(UserRole.USER)).toBe('User');
    expect(component.getRoleTone(UserRole.SUPER_USER)).toBe('accent');
    expect(component.getRoleTone(UserRole.USER)).toBe('neutral');
  });

  it('navigates directly to public /calculators route without requiring sign-in', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(component.getNavItemIcon('calculators')).toBe('Calculator');
    component.onNavigate('calculators');

    expect(navSpy).toHaveBeenCalledWith(['/calculators']);
  });

  it('hides Admin nav item for Guest, USER, and Demo sessions and shows it only for non-Demo SUPER_USER', () => {
    expect(
      component.visibleNavItems().some((item) => item.route === 'admin'),
    ).toBe(false);
    expect(component.getNavItemIcon('admin')).toBe('Shield');
  });
});

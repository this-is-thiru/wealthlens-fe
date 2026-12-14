import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '@services/auth.service';
import { AdminPortalShellComponent } from './admin-portal-shell.component';

describe('AdminPortalShellComponent', () => {
  let fixture: ComponentFixture<AdminPortalShellComponent>;
  let component: AdminPortalShellComponent;
  let mockAuthService: {
    userEmail: ReturnType<typeof signal<string | null>>;
    logOut: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockAuthService = {
      userEmail: signal<string | null>('admin@wealthlens.com'),
      logOut: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AdminPortalShellComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminPortalShellComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders all 7 admin portal navigation links including Corporate Actions and Holding Rebuild', () => {
    expect(component.navItems.map((i) => i.route)).toEqual([
      'tax-jobs',
      'corporate-actions',
      'holdings-instruments',
      'holding-rebuild',
      'charges',
      'gazette-watch',
      'dpdp-privacy',
    ]);
    expect(component.userEmail()).toBe('admin@wealthlens.com');
  });

  it('toggles and closes the mobile navigation drawer', () => {
    expect(component.mobileNavOpen()).toBe(false);
    component.toggleMobileNav();
    expect(component.mobileNavOpen()).toBe(true);
    component.closeMobileNav();
    expect(component.mobileNavOpen()).toBe(false);
  });

  it('signs out via AuthService.logOut(true) and closes the mobile drawer', () => {
    component.toggleMobileNav();
    component.signOut();
    expect(component.mobileNavOpen()).toBe(false);
    expect(mockAuthService.logOut).toHaveBeenCalledWith(true);
  });
});

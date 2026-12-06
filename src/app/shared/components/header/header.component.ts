import { Component, HostListener, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { TooltipDirective } from '@shared/directives/tooltip/tooltip.directive';
import { AuthService } from '@services/auth.service';
import {
  NotificationService,
  Notification,
} from '@services/notification.service';
import { NavItem } from '@models/nav-item.model';
import { map } from 'rxjs/operators';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { UserRole, AuthModalRoute } from '@core/enums';

@Component({
  selector: 'app-header',
  imports: [
    CommonModule,
    LucideIconsModule,
    RouterModule,
    TooltipDirective,
    ButtonComponent,
    BadgeComponent,
  ],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
})
export class HeaderComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);

  // --- UI States ---
  isProfileDropdownOpen = false;
  isNotificationDropdownOpen = false;
  isMobileMenuOpen = false;

  // --- Auth state (signal) ---
  isAuthenticated = this.authService.isLoggedIn;
  isDemo = this.authService.isDemo;
  userEmail = this.authService.userEmail;
  userRole = this.authService.userRole;
  isSuperUser = this.authService.isSuperUser;

  formatRoleName(role: string): string {
    switch (role) {
      case UserRole.SUPER_USER:
        return 'Super User';
      case UserRole.USER:
        return 'User';
      default:
        return role;
    }
  }

  getRoleTone(role: string): 'accent' | 'neutral' {
    return role === UserRole.SUPER_USER ? 'accent' : 'neutral';
  }

  // --- Nav Items ---
  navItems: NavItem[] = [
    {
      id: 'investment-tracking',
      label: 'Investment Tracking',
      route: 'investments-tracking',
    },
    { id: 'tax-filing', label: 'Tax Filing', route: 'tax-filing' },
    {
      id: 'portfolio-analytics',
      label: 'Portfolio Analytics',
      route: 'portfolio-analytics',
    },
    { id: 'broker-charges', label: 'Broker Charges', route: 'broker-charges' },
    { id: 'calculators', label: 'Calculators', route: 'calculators' },
  ];

  // Demo account excludes Investment Tracking; Admin link is strictly SUPER_USER & non-Demo
  visibleNavItems = computed(() => {
    const base = this.authService.isDemo()
      ? this.navItems.filter((item) => item.route !== 'investments-tracking')
      : this.navItems;
    return this.authService.isSuperUser() && !this.authService.isDemo()
      ? [...base, { id: 'admin', label: 'Admin', route: 'admin' }]
      : base;
  });

  getNavItemIcon(id: string): string {
    switch (id) {
      case 'investment-tracking':
        return 'Briefcase';
      case 'tax-filing':
        return 'FileText';
      case 'portfolio-analytics':
        return 'BarChart3';
      case 'broker-charges':
        return 'CreditCard';
      case 'calculators':
        return 'Calculator';
      case 'admin':
        return 'Shield';
      default:
        return 'TrendingUp';
    }
  }

  // --- Notifications ---
  notifications$ = this.notificationService.notifications$.pipe(
    map((list) => list.slice(0, 5)),
  );
  unreadCount$ = this.notificationService.unreadCount$;

  // --- Auth-based navigation ---
  onNavigate(route: string): void {
    if (
      route === 'calculators' ||
      this.authService.isUserAuthenticated() ||
      this.authService.hasRefreshToken()
    ) {
      void this.router.navigate([`/${route}`]);
    } else {
      void this.router.navigate(
        [{ outlets: { modal: [AuthModalRoute.SIGN_IN] } }],
        {
          queryParams: { returnUrl: `/${route}` },
        },
      );
    }
  }

  openSignIn(): void {
    void this.router.navigate([
      { outlets: { modal: [AuthModalRoute.SIGN_IN] } },
    ]);
  }

  openChangePassword(): void {
    void this.router.navigate([
      { outlets: { modal: [AuthModalRoute.CHANGE_PASSWORD] } },
    ]);
  }

  // --- Toggles ---
  toggleProfileDropdown(): void {
    this.isProfileDropdownOpen = !this.isProfileDropdownOpen;
    this.isNotificationDropdownOpen = false;
  }

  toggleNotificationDropdown(): void {
    this.isNotificationDropdownOpen = !this.isNotificationDropdownOpen;
    this.isProfileDropdownOpen = false;
  }

  toggleMobileMenu(): void {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
    this.isNotificationDropdownOpen = false;
  }

  // Leave the demo account and open the sign-up modal on the home page
  signUpFromDemo(): void {
    this.authService.logOut();
    void this.router.navigate([
      { outlets: { primary: ['home'], modal: [AuthModalRoute.SIGN_UP] } },
    ]);
  }

  signOut(): void {
    this.authService.logOut();
    this.closeAllMenus();
  }

  closeAllMenus(): void {
    this.isProfileDropdownOpen = false;
    this.isMobileMenuOpen = false;
    this.isNotificationDropdownOpen = false;
  }

  // --- Notification Actions ---
  markAllAsRead(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.notificationService.markAllAsRead();
  }

  viewAllNotifications(): void {
    this.isNotificationDropdownOpen = false;
    void this.router.navigate(['/notifications']);
  }

  onNotificationClick(notification: Notification): void {
    this.notificationService.markAsRead(notification.id);
    this.isNotificationDropdownOpen = false;
    if (notification.link) {
      void this.router.navigateByUrl(notification.link);
    }
  }

  formatTimestamp(date: Date): string {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  // --- Click outside detection ---
  @HostListener('document:mousedown', ['$event'])
  onGlobalClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    const isInsideProfile = target.closest(
      '.profile-toggle, .profile-dropdown',
    );
    if (!isInsideProfile) this.isProfileDropdownOpen = false;

    const isInsideNotification = target.closest(
      '.notification-toggle, .desktop-notification-dropdown, .mobile-notification-dropdown',
    );
    if (!isInsideNotification) this.isNotificationDropdownOpen = false;

    const isInsideMobileMenu = target.closest(
      '.mobile-menu-toggle, .mobile-menu-dropdown',
    );
    if (!isInsideMobileMenu) this.isMobileMenuOpen = false;
  }
}

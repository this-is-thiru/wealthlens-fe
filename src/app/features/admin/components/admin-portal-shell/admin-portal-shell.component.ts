import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AuthService } from '@services/auth.service';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';

export interface AdminNavItem {
  label: string;
  route: string;
  icon: string;
  description: string;
}

const ADMIN_NAV_ENTRIES: readonly (readonly [
  string,
  string,
  string,
  string,
])[] = [
  ['tax-jobs', 'Tax Jobs', 'PlayCircle', 'Run jobs & failures queue'],
  [
    'corporate-actions',
    'Corporate Actions',
    'Database',
    'Register, prioritize & apply',
  ],
  [
    'holdings-instruments',
    'Holdings & Instruments',
    'Layers',
    'Aliases, ISINs, fold & facts',
  ],
  [
    'holding-rebuild',
    'Holding Rebuild',
    'RefreshCw',
    'Rebuild & amend user trades',
  ],
  ['charges', 'Charges Admin', 'CreditCard', 'Schedules, drift & overrides'],
  ['gazette-watch', 'Gazette Watch', 'Globe', 'Cursors & regulatory leads'],
  ['dpdp-privacy', 'DPDP Privacy', 'Lock', 'Grievances, erasure & breach'],
];

@Component({
  selector: 'app-admin-portal-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
  ],
  templateUrl: './admin-portal-shell.component.html',
})
export class AdminPortalShellComponent {
  private readonly authService = inject(AuthService);

  readonly mobileNavOpen = signal(false);
  readonly userEmail = computed(() => this.authService.userEmail() ?? '');

  readonly navItems: readonly AdminNavItem[] = ADMIN_NAV_ENTRIES.map(
    ([route, label, icon, description]) => ({
      route,
      label,
      icon,
      description,
    }),
  );

  toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
  }

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  signOut(): void {
    this.closeMobileNav();
    this.authService.logOut(true);
  }
}

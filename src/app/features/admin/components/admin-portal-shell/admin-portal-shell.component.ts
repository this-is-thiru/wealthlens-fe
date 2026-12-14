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

  readonly navItems: readonly AdminNavItem[] = [
    {
      label: 'Tax Jobs',
      route: 'tax-jobs',
      icon: 'PlayCircle',
      description: 'Run jobs & failures queue',
    },
    {
      label: 'Corporate Actions',
      route: 'corporate-actions',
      icon: 'Database',
      description: 'Register, prioritize & apply',
    },
    {
      label: 'Holdings & Instruments',
      route: 'holdings-instruments',
      icon: 'Layers',
      description: 'Aliases, ISINs, fold & facts',
    },
    {
      label: 'Holding Rebuild',
      route: 'holding-rebuild',
      icon: 'RefreshCw',
      description: 'Rebuild & amend user trades',
    },
    {
      label: 'Charges Admin',
      route: 'charges',
      icon: 'CreditCard',
      description: 'Schedules, drift & overrides',
    },
    {
      label: 'Gazette Watch',
      route: 'gazette-watch',
      icon: 'Globe',
      description: 'Cursors & regulatory leads',
    },
    {
      label: 'DPDP Privacy',
      route: 'dpdp-privacy',
      icon: 'Lock',
      description: 'Grievances, erasure & breach',
    },
  ];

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

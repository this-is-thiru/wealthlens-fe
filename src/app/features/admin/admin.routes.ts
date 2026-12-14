import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/admin-portal-shell/admin-portal-shell.component').then(
        (m) => m.AdminPortalShellComponent,
      ),
    children: [
      { path: '', redirectTo: 'tax-jobs', pathMatch: 'full' },
      {
        path: 'tax-jobs',
        loadComponent: () =>
          import('./pages/admin-console/admin-console.component').then(
            (m) => m.AdminConsoleComponent,
          ),
        data: { section: 'tax-jobs', portalMode: true },
      },
      {
        path: 'corporate-actions',
        loadComponent: () =>
          import('./pages/admin-corporate-actions/admin-corporate-actions.component').then(
            (m) => m.AdminCorporateActionsComponent,
          ),
      },
      {
        path: 'holdings-instruments',
        loadComponent: () =>
          import('./components/admin-instruments-panel/admin-instruments-panel.component').then(
            (m) => m.AdminInstrumentsPanelComponent,
          ),
      },
      {
        path: 'holding-rebuild',
        loadComponent: () =>
          import('./pages/admin-console/admin-console.component').then(
            (m) => m.AdminConsoleComponent,
          ),
        data: { section: 'holding-rebuild', portalMode: true },
      },
      {
        path: 'charges',
        loadComponent: () =>
          import('./pages/admin-console/admin-console.component').then(
            (m) => m.AdminConsoleComponent,
          ),
        data: { section: 'charges-admin', portalMode: true },
      },
      {
        path: 'gazette-watch',
        loadComponent: () =>
          import('./pages/admin-console/admin-console.component').then(
            (m) => m.AdminConsoleComponent,
          ),
        data: { section: 'gazette-watch', portalMode: true },
      },
      {
        path: 'dpdp-privacy',
        loadComponent: () =>
          import('./components/admin-privacy-panel/admin-privacy-panel.component').then(
            (m) => m.AdminPrivacyPanelComponent,
          ),
      },
      { path: '**', redirectTo: 'tax-jobs' },
    ],
  },
];

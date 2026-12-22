import { Route, Routes } from '@angular/router';

const loadAdminConsole = () =>
  import('./pages/admin-console/admin-console.component').then(
    (m) => m.AdminConsoleComponent,
  );

const consoleRoute = (path: string, section: string): Route => ({
  path,
  loadComponent: loadAdminConsole,
  data: { section, portalMode: true },
});

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/admin-portal-shell/admin-portal-shell.component').then(
        (m) => m.AdminPortalShellComponent,
      ),
    children: [
      { path: '', redirectTo: 'tax-jobs', pathMatch: 'full' },
      consoleRoute('tax-jobs', 'tax-jobs'),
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
      consoleRoute('holding-rebuild', 'holding-rebuild'),
      {
        path: 'charges',
        loadComponent: () =>
          import('./components/admin-charges-panel/admin-charges-panel.component').then(
            (m) => m.AdminChargesPanelComponent,
          ),
      },
      consoleRoute('gazette-watch', 'gazette-watch'),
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

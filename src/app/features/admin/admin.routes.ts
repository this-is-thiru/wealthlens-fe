import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/admin-console/admin-console.component').then(
        (m) => m.AdminConsoleComponent,
      ),
  },
];

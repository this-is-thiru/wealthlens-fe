import { Routes } from '@angular/router';

export const FINANCES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/calculators/calculators.component').then(
        (m) => m.CalculatorsComponent,
      ),
  },
];

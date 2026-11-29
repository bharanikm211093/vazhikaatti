import { Routes } from '@angular/router';

// Standalone mode mounts the remote at the same path it has inside the shell.
export const appRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'grievance' },
  { path: 'grievance', loadChildren: () => import('./remote.routes').then((m) => m.routes) },
];

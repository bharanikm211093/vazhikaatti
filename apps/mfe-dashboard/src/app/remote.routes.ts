import { Routes } from '@angular/router';
import { DashboardPage } from './dashboard.page';

// Exposed to the shell as 'mfe-dashboard/./routes' and mounted at /dashboard.
export const routes: Routes = [{ path: '', component: DashboardPage, title: 'Dashboard · Vazhikaatti' }];

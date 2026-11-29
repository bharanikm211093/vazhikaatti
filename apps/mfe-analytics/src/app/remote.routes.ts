import { Routes } from '@angular/router';
import { AnalyticsPage } from './analytics.page';

// Exposed to the shell as 'mfe-analytics/./routes' and mounted at /analytics.
export const routes: Routes = [{ path: '', component: AnalyticsPage, title: 'Analytics · Vazhikaatti' }];

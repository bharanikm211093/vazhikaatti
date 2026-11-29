import { Routes } from '@angular/router';
import { HealthcarePage } from './healthcare.page';

// Exposed to the shell as 'mfe-healthcare/./routes' and mounted at /healthcare.
export const routes: Routes = [{ path: '', component: HealthcarePage, title: 'Healthcare · Vazhikaatti' }];

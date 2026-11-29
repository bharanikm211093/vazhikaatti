import { Routes } from '@angular/router';
import { LegalPage } from './legal.page';

// Exposed to the shell as 'mfe-legal/./routes' and mounted at /legal.
export const routes: Routes = [{ path: '', component: LegalPage, title: 'Legal · Vazhikaatti' }];

import { Routes } from '@angular/router';
import { LandPage } from './land.page';

// Exposed to the shell as 'mfe-land/./routes' and mounted at /land.
export const routes: Routes = [{ path: '', component: LandPage, title: 'Land · Vazhikaatti' }];

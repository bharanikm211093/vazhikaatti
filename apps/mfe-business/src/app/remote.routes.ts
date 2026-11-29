import { Routes } from '@angular/router';
import { BusinessPage } from './business.page';

// Exposed to the shell as 'mfe-business/./routes' and mounted at /business.
export const routes: Routes = [{ path: '', component: BusinessPage, title: 'Business · Vazhikaatti' }];

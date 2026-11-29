import { Routes } from '@angular/router';
import { ServicesPage } from './services.page';

// Exposed to the shell as 'mfe-services/./routes' and mounted at /services.
export const routes: Routes = [{ path: '', component: ServicesPage, title: 'Services · Vazhikaatti' }];

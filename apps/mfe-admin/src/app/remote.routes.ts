import { Routes } from '@angular/router';
import { AdminPage } from './admin.page';

// Exposed to the shell as 'mfe-admin/./routes' and mounted at /admin.
export const routes: Routes = [{ path: '', component: AdminPage, title: 'Admin · Vazhikaatti' }];

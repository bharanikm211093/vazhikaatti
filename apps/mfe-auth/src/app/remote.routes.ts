import { Routes } from '@angular/router';
import { AuthPage } from './auth.page';

// Exposed to the shell as 'mfe-auth/./routes' and mounted at /auth.
export const routes: Routes = [{ path: '', component: AuthPage, title: 'Auth · Vazhikaatti' }];

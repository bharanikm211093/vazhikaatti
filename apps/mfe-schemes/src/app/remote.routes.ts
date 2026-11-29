import { Routes } from '@angular/router';
import { SchemesPage } from './schemes.page';

// Exposed to the shell as 'mfe-schemes/./routes' and mounted at /schemes.
export const routes: Routes = [{ path: '', component: SchemesPage, title: 'Schemes · Vazhikaatti' }];

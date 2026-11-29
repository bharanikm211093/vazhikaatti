import { Routes } from '@angular/router';
import { CertificatesPage } from './certificates.page';

// Exposed to the shell as 'mfe-certificates/./routes' and mounted at /certificates.
export const routes: Routes = [{ path: '', component: CertificatesPage, title: 'Certificates · Vazhikaatti' }];

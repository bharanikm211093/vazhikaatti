import { Routes } from '@angular/router';
import { FraudPage } from './fraud.page';

// Exposed to the shell as 'mfe-fraud/./routes' and mounted at /fraud.
export const routes: Routes = [{ path: '', component: FraudPage, title: 'Fraud · Vazhikaatti' }];

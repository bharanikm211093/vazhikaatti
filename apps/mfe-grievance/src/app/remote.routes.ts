import { Routes } from '@angular/router';
import { GrievancePage } from './grievance.page';

// Exposed to the shell as 'mfe-grievance/./routes' and mounted at /grievance.
export const routes: Routes = [{ path: '', component: GrievancePage, title: 'Grievance · Vazhikaatti' }];

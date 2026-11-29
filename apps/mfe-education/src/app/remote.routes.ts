import { Routes } from '@angular/router';
import { EducationPage } from './education.page';

// Exposed to the shell as 'mfe-education/./routes' and mounted at /education.
export const routes: Routes = [{ path: '', component: EducationPage, title: 'Education · Vazhikaatti' }];

import { Routes } from '@angular/router';
import { NotificationsPage } from './notifications.page';

// Exposed to the shell as 'mfe-notifications/./routes' and mounted at /notifications.
export const routes: Routes = [{ path: '', component: NotificationsPage, title: 'Notifications · Vazhikaatti' }];

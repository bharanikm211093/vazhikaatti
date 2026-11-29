import { Route, Routes } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { DOMAINS } from '@vk/core';
import { HomePage } from './pages/home.page';
import { EmergencyPage } from './pages/emergency.page';
import { MenuPage } from './pages/menu.page';
import { NotFoundPage } from './pages/not-found.page';
import { RemoteErrorPage } from './pages/remote-error.page';
import { operatorGuard } from './operator.guard';

/**
 * One lazy, federated route per microfrontend. Each remote exposes './routes'.
 * If a remote is down or offline, the citizen gets a friendly retry page instead of a blank screen.
 */
const onServer = typeof window === 'undefined';

const remoteRoute = (id: string, remote: string): Route => ({
  path: id,
  canMatch: id === 'admin' ? [operatorGuard] : [],
  // Remotes render in the browser only (see app.routes.server.ts); on the server, federation is never
  // initialised, so don't wait for it (route extraction at build time walks every lazy route).
  loadChildren: () =>
    onServer
      ? Promise.resolve([] as Routes)
      : loadRemoteModule({ remoteName: remote, exposedModule: './routes' })
      .then((m) => m.routes as Routes)
      .catch((err: unknown) => {
        console.error(`[shell] remote ${remote} failed to load`, err);
        return [{ path: '**', component: RemoteErrorPage, data: { remote } }] as Routes;
      }),
});

export const appRoutes: Routes = [
  { path: '', component: HomePage, title: 'Vazhikaatti | Wayfinder' },
  { path: 'emergency', component: EmergencyPage, title: 'Emergency · Vazhikaatti' },
  { path: 'menu', component: MenuPage, title: 'All sections · Vazhikaatti' },
  ...DOMAINS.map((d) => remoteRoute(d.id, d.remote)),
  { path: '**', component: NotFoundPage, title: 'Not found · Vazhikaatti' },
];

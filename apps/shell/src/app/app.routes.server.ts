import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Hybrid rendering:
 * - Shell pages (home, emergency, menu) render on the server: fast first paint on slow 2G/3G phones.
 * - Microfrontend routes render in the browser: they need speech, storage and runtime federation.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'emergency', renderMode: RenderMode.Server },
  { path: 'menu', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Client },
];

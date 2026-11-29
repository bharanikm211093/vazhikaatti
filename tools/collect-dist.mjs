#!/usr/bin/env node
// Post-build step, run by `npm run build`:
// 1. every app listed in tools/remotes.mjs (and the shell) must have produced a Native Federation build;
// 2. regenerate the shell's service-worker manifest (ngsw.json). Angular writes it before Native Federation
//    adds the shared bundles (Angular, RxJS, @vk/* libraries), so without this they would not be cached offline.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { REMOTES } from './remotes.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist', 'apps');
const missing = ['shell', ...REMOTES.map(([n]) => n)].filter((n) => !fs.existsSync(path.join(dist, n, 'browser', 'remoteEntry.json')));
if (missing.length) {
  console.error(`collect-dist: missing federation builds for: ${missing.join(', ')}`);
  process.exit(1);
}
if (!fs.existsSync(path.join(dist, 'shell', 'server', 'server.mjs'))) {
  console.error('collect-dist: the shell SSR bundle (dist/apps/shell/server/server.mjs) is missing');
  process.exit(1);
}

const require = createRequire(import.meta.url);
const ngswCli = path.join(path.dirname(require.resolve('@angular/service-worker/package.json')), 'ngsw-config.js');
// The CLI resolves both paths relative to the working directory.
execFileSync(process.execPath, [ngswCli, 'dist/apps/shell/browser', 'apps/shell/ngsw-config.json', '/'], { cwd: root, stdio: 'inherit' });

// 3. Add every microfrontend's own files (served from /mfe/<name>/) to the service-worker manifest with
//    content hashes. The own code of remotes the citizen needs offline is prefetched; everything else,
//    including each remote's copies of shared libraries (the import map may resolve e.g. @angular/forms
//    to another remote's copy), is cached on first use. Standalone-only entry files are never needed.
const OFFLINE_FIRST = new Set(['mfe-voice', 'mfe-dashboard', 'mfe-wallet', 'mfe-notifications']);
const skip = (f) => /^(index\.html$|main-|polyfills-|styles-|browser-|importmap\.json$|favicon)/.test(f) || f.endsWith('.map');
const sharedCopy = (f) => /^(_|rxjs|tslib)/.test(f);
const ngswPath = path.join(dist, 'shell', 'browser', 'ngsw.json');
const ngsw = JSON.parse(fs.readFileSync(ngswPath, 'utf8'));
const groups = { prefetch: [], lazy: [] };
for (const [name] of REMOTES) {
  const dir = path.join(dist, name, 'browser');
  for (const file of fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile() && !skip(f))) {
    const url = `/mfe/${name}/${file}`;
    ngsw.hashTable[url] = crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, file))).digest('hex');
    groups[OFFLINE_FIRST.has(name) && !sharedCopy(file) ? 'prefetch' : 'lazy'].push(url);
  }
}
ngsw.assetGroups = ngsw.assetGroups.filter((g) => g.name !== 'microfrontends');
for (const mode of ['prefetch', 'lazy']) {
  ngsw.assetGroups.push({ name: `microfrontends-${mode}`, installMode: mode, updateMode: 'prefetch', cacheQueryOptions: { ignoreVary: true }, urls: groups[mode], patterns: [] });
}
fs.writeFileSync(ngswPath, JSON.stringify(ngsw, null, 2));

console.log(`collect-dist: shell (SSR) + ${REMOTES.length} microfrontends ready in dist/apps; service worker caches ${groups.prefetch.length} offline-first and ${groups.lazy.length} on-demand microfrontend files`);

#!/usr/bin/env node
// Vercel only, after `npm run build`: collect the files the CDN can serve into dist/vercel, at the same
// addresses server/server.js uses. HTML is left out, so pages always come from the server (SSR + CSP).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REMOTES } from './remotes.mjs';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const out = path.join(dist, 'vercel');
const filter = (f) => !f.endsWith('.html');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(dist, 'apps', 'shell', 'browser'), out, { recursive: true, filter });
for (const [name] of REMOTES) fs.cpSync(path.join(dist, 'apps', name, 'browser'), path.join(out, 'mfe', name), { recursive: true, filter });
console.log('vercel-static: dist/vercel is ready');

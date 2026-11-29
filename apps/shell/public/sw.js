/* Vazhikaatti service worker.
   Angular's ngsw-worker.js does the caching (app shell, fonts, data, microfrontends: see ngsw-config.json).
   This file adds Background Sync: form submissions queued offline in IndexedDB (libs/state outbox.store.ts)
   are sent when the connection returns, even if the tab was closed. */
importScripts('./ngsw-worker.js');

const DB = 'vk-offline';
const STORE = 'outbox';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const r = fn(db.transaction(STORE, mode).objectStore(STORE));
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      }),
  );
}

async function flushOutbox() {
  const items = await run('readonly', (s) => s.getAll());
  let sent = 0;
  for (const item of items) {
    const res = await fetch(item.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item.body) });
    if (res.ok || (res.status >= 400 && res.status < 500)) {
      await run('readwrite', (s) => s.delete(item.id));
      sent++;
    }
  }
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  clients.forEach((c) => c.postMessage({ type: 'vk-outbox-sent', sent }));
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'vk-outbox') event.waitUntil(flushOutbox());
});

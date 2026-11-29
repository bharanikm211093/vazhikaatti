import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { uid } from './persist';

export interface OutboxItem {
  id: string;
  url: string;
  body: unknown;
  createdAt: string;
}

const DB = 'vk-offline';
const STORE = 'outbox';
export const SYNC_TAG = 'vk-outbox';

// Tiny IndexedDB helpers. The service worker (apps/shell/public/sw-sync.js) reads the same store
// to send queued items with Background Sync even after the tab is closed.
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/**
 * Offline form submission: POSTs are queued when offline (or when the network fails) and sent
 * automatically when the connection returns, via Background Sync where supported and the
 * "online" event everywhere else.
 */
export const OutboxStore = signalStore(
  { providedIn: 'root' },
  withState({ items: [] as OutboxItem[], lastSent: 0 }),
  withComputed(({ items }) => ({ pending: computed(() => items().length) })),
  withMethods((store) => {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    const refresh = async () => {
      if (!browser) return;
      patchState(store, { items: await tx<OutboxItem[]>('readonly', (s) => s.getAll() as IDBRequest<OutboxItem[]>) });
    };
    const flush = async () => {
      if (!browser || !navigator.onLine) return;
      let sent = 0;
      for (const item of await tx<OutboxItem[]>('readonly', (s) => s.getAll() as IDBRequest<OutboxItem[]>)) {
        try {
          const res = await fetch(item.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item.body) });
          if (res.ok || (res.status >= 400 && res.status < 500)) {
            await tx('readwrite', (s) => s.delete(item.id));
            sent++;
          }
        } catch {
          break; // still offline
        }
      }
      await refresh();
      if (sent) patchState(store, { lastSent: store.lastSent() + sent });
    };
    return {
      refresh,
      flush,
      /** Send now if online; otherwise queue. Resolves to 'sent' or 'queued'. */
      async post(url: string, body: unknown): Promise<'sent' | 'queued'> {
        if (browser && navigator.onLine) {
          try {
            const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            if (res.ok) return 'sent';
          } catch {
            /* fall through to the queue */
          }
        }
        if (!browser) return 'queued';
        await tx('readwrite', (s) => s.put({ id: uid(), url, body, createdAt: new Date().toISOString() }));
        await refresh();
        try {
          const reg = (await navigator.serviceWorker?.ready) as ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } };
          await reg?.sync?.register(SYNC_TAG);
        } catch {
          /* Background Sync not supported: the online listener below covers it */
        }
        return 'queued';
      },
    };
  }),
  withHooks({
    onInit(store) {
      if (!isPlatformBrowser(inject(PLATFORM_ID)) || typeof indexedDB === 'undefined') return;
      store.refresh().then(() => store.flush());
      window.addEventListener('online', () => store.flush());
      navigator.serviceWorker?.addEventListener('message', (e) => {
        if (e.data?.type === 'vk-outbox-sent') store.refresh();
      });
    },
  }),
);

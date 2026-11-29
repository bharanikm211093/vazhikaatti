import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { patchState, watchState, type WritableStateSource } from '@ngrx/signals';

/**
 * Persist a signal store's state to localStorage (browser only; a no-op during SSR).
 * Call inside withHooks' onInit. Data stays on the device: nothing here is sent anywhere.
 */
export function persistState<S extends object>(store: WritableStateSource<S>, key: string) {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
  try {
    const saved = localStorage.getItem(key);
    if (saved) patchState(store, JSON.parse(saved) as Partial<S>);
  } catch {
    /* corrupt or blocked storage: start fresh */
  }
  watchState(store, (state) => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage full or blocked */
    }
  });
}

export const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);

import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { persistState } from './persist';

export type Role = 'citizen' | 'operator';

export interface CitizenUser {
  name: string;
  state: string;
  district: string;
  role: Role;
  /** how the person signed in; the prototype supports a local profile only */
  method: 'local';
  since: string;
}

export interface Consent {
  /** remember answers to personalise suggestions on this device */
  personalise: boolean;
  /** count usage on this device for the Insights page (never uploaded) */
  analytics: boolean;
}

interface SessionState {
  user: CitizenUser | null;
  consent: Consent;
  consentAsked: boolean;
}

const initial: SessionState = {
  user: null,
  consent: { personalise: true, analytics: true },
  consentAsked: false,
};

/**
 * Shared authentication state for the shell and every microfrontend (one instance, shared
 * through Native Federation). The prototype keeps a local, on-device profile; the target design
 * swaps `signInLocal` for OTP / DigiLocker OIDC behind the same API (see docs/FRONTEND_ARCHITECTURE.md).
 */
export const SessionStore = signalStore(
  { providedIn: 'root' },
  withState(initial),
  withComputed(({ user }) => ({
    signedIn: computed(() => !!user()),
    isOperator: computed(() => user()?.role === 'operator'),
    displayName: computed(() => user()?.name || ''),
  })),
  withMethods((store) => ({
    signInLocal(profile: { name: string; state: string; district: string; role: Role }) {
      patchState(store, {
        user: { ...profile, name: profile.name.trim(), method: 'local', since: new Date().toISOString() },
      });
    },
    signOut() {
      patchState(store, { user: null });
    },
    setConsent(consent: Partial<Consent>) {
      patchState(store, { consent: { ...store.consent(), ...consent }, consentAsked: true });
    },
  })),
  withHooks({
    onInit(store) {
      persistState(store, 'vk.session.v1');
    },
  }),
);

import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import type { Profile } from '@vk/core';
import { persistState, uid } from './persist';
import { SessionStore } from './session.store';

export type TaskStatus = 'started' | 'ready' | 'done';

export interface CitizenTask {
  id: string;
  serviceId: string;
  title: string;
  status: TaskStatus;
  nextStep: string;
  documents: string[];
  office?: string;
  link?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  text: string;
  due: string;
  done: boolean;
}

export interface Notice {
  id: string;
  kind: 'reminder' | 'fraud' | 'info' | 'task';
  title: string;
  body: string;
  at: string;
  read: boolean;
  link?: string;
}

interface CitizenState {
  tasks: CitizenTask[];
  reminders: Reminder[];
  documents: Record<string, boolean>;
  notices: Notice[];
  profile: Profile;
  events: Record<string, number>;
  drafts: { id: string; kind: 'grievance'; title: string; body: string; at: string }[];
}

const initial: CitizenState = { tasks: [], reminders: [], documents: {}, notices: [], profile: {}, events: {}, drafts: [] };

/** The citizen's own data on this device: tasks, reminders, documents, notices, insights. */
export const CitizenStore = signalStore(
  { providedIn: 'root' },
  withState(initial),
  withComputed(({ tasks, reminders, notices, documents }) => ({
    activeTasks: computed(() => tasks().filter((t) => t.status !== 'done')),
    dueReminders: computed(() => reminders().filter((r) => !r.done && new Date(r.due) <= new Date())),
    unread: computed(() => notices().filter((n) => !n.read).length),
    ownedDocuments: computed(() => Object.keys(documents()).filter((k) => documents()[k])),
  })),
  withMethods((store) => {
    const session = inject(SessionStore);
    const now = () => new Date().toISOString();
    return {
      /** From the voice assistant: a service answer becomes a task with its checklist. */
      upsertTask(t: { serviceId: string; title: string; nextStep: string; documents: string[]; office?: string; link?: string; status?: TaskStatus }) {
        const existing = store.tasks().find((x) => x.serviceId === t.serviceId && x.status !== 'done');
        if (existing) {
          patchState(store, {
            tasks: store.tasks().map((x) => (x.id === existing.id ? { ...x, ...t, status: t.status ?? x.status, updatedAt: now() } : x)),
          });
          return existing.id;
        }
        const id = uid();
        patchState(store, {
          tasks: [{ id, status: 'started', createdAt: now(), updatedAt: now(), ...t } as CitizenTask, ...store.tasks()],
        });
        return id;
      },
      setTaskStatus(id: string, status: TaskStatus) {
        patchState(store, { tasks: store.tasks().map((t) => (t.id === id ? { ...t, status, updatedAt: now() } : t)) });
      },
      removeTask(id: string) {
        patchState(store, { tasks: store.tasks().filter((t) => t.id !== id) });
      },
      addReminder(r: { title: string; text: string; due: string }) {
        const id = uid();
        patchState(store, { reminders: [...store.reminders().filter((x) => !(x.title === r.title && x.text === r.text)), { id, done: false, ...r }] });
        return id;
      },
      completeReminder(id: string) {
        patchState(store, { reminders: store.reminders().map((r) => (r.id === id ? { ...r, done: true } : r)) });
      },
      setDocument(name: string, owned: boolean) {
        patchState(store, { documents: { ...store.documents(), [name]: owned } });
      },
      notify(n: { kind: Notice['kind']; title: string; body: string; link?: string }) {
        const recent = store.notices().find((x) => x.title === n.title && x.body === n.body && !x.read);
        if (recent) return;
        patchState(store, { notices: [{ id: uid(), at: now(), read: false, ...n }, ...store.notices()].slice(0, 100) });
      },
      markRead(id?: string) {
        patchState(store, { notices: store.notices().map((n) => (id === undefined || n.id === id ? { ...n, read: true } : n)) });
      },
      setProfile(p: Profile) {
        if (!session.consent().personalise) return;
        patchState(store, { profile: { ...store.profile(), ...p } });
      },
      /** On-device usage counter; respects the analytics consent and never leaves the device. */
      track(event: string) {
        if (!session.consent().analytics) return;
        patchState(store, { events: { ...store.events(), [event]: (store.events()[event] || 0) + 1 } });
      },
      saveDraft(d: { title: string; body: string }) {
        patchState(store, { drafts: [{ id: uid(), kind: 'grievance' as const, at: now(), ...d }, ...store.drafts()].slice(0, 20) });
      },
      deleteDraft(id: string) {
        patchState(store, { drafts: store.drafts().filter((d) => d.id !== id) });
      },
      clearAll() {
        patchState(store, initial);
      },
    };
  }),
  withHooks({
    onInit(store) {
      persistState(store, 'vk.citizen.v1');
    },
  }),
);

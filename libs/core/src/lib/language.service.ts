import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { BUILT_IN, LANGUAGES, cachedText, getLanguage, storeTranslations, t as convoText } from './i18n.js';
import { ui, type UiKey } from './ui-strings';
import { DOMAINS, pick, type Lang3 } from './domains';

export interface LanguageInfo {
  code: string;
  english: string;
  native: string;
  speech: string;
  fallback: string;
  script: string;
  names: string[];
}

const RTL = ['ur', 'ks', 'sd'];

/** The citizen's language, shared by the shell and every microfrontend (singleton via federation). */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly all = LANGUAGES as LanguageInfo[];
  readonly code = signal<string>(this.initial());
  readonly info = computed(() => getLanguage(this.code()) as LanguageInfo);
  /** True once the citizen has picked a language at least once. */
  readonly chosen = signal<boolean>(this.browser && localStorage.getItem('vk.lang.chosen') === '1');

  /** goes up when a language's text arrives, so every screen that shows text refreshes */
  private readonly loaded = signal(0);
  private readonly loads = new Map<string, Promise<boolean>>();

  constructor() {
    effect(() => {
      const code = this.code();
      void this.ensure(code);
      const root = this.doc.documentElement;
      root.lang = code;
      root.dir = RTL.includes(code) ? 'rtl' : 'ltr';
      if (this.browser) localStorage.setItem('vk.lang', code);
    });
  }

  /** Load the ready-made text of a language (built by tools/translate.mjs). True if its text is available. */
  ensure(code: string): Promise<boolean> {
    if (!this.browser || BUILT_IN.includes(code)) return Promise.resolve(true);
    let p = this.loads.get(code);
    if (!p) {
      p = fetch(`/data/lang/${code}.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no text'))))
        .then((text) => {
          storeTranslations(code, text);
          this.loaded.update((v) => v + 1);
          return true;
        })
        .catch(() => {
          this.loads.delete(code); // try again next time (it may have been offline)
          return false;
        });
      this.loads.set(code, p);
    }
    return p;
  }

  set(code: string) {
    this.code.set(code);
    this.chosen.set(true);
    if (this.browser) localStorage.setItem('vk.lang.chosen', '1');
  }

  /** Platform chrome text */
  ui(key: UiKey, vars?: Record<string, string | number>) {
    this.loaded();
    const own = cachedText(this.code(), `chrome.${key}`);
    if (own) return own.replace(/\{(\w+)\}/g, (_: string, name: string) => String(vars?.[name] ?? `{${name}}`));
    return ui(this.code(), key, vars);
  }
  /** Conversation text (i18n.js) */
  t(key: string, vars?: Record<string, string>) {
    this.loaded();
    return convoText(this.code(), key, vars);
  }
  pick(v: Lang3 | string | undefined) {
    this.loaded();
    if (v && typeof v !== 'string') {
      const d = DOMAINS.find((x) => x.name === v || x.blurb === v || x.name.en === v.en || x.blurb.en === v.en);
      const own = d && cachedText(this.code(), `dom.${d.id}.${d.name.en === v.en ? 'name' : 'blurb'}`);
      if (own) return own;
    }
    return pick(this.code(), v);
  }

  private initial(): string {
    if (!this.browser) return 'en';
    const saved = localStorage.getItem('vk.lang');
    if (saved) return saved;
    for (const tag of navigator.languages || []) {
      const c = tag.toLowerCase().split('-')[0];
      if (LANGUAGES.some((l: LanguageInfo) => l.code === c)) return c;
    }
    return 'en';
  }
}

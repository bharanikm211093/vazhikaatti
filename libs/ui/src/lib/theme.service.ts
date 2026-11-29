import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type TextSize = 'normal' | 'large' | 'xl';
export type CitizenMode = 'general' | 'senior' | 'farmer' | 'student' | 'business';

export interface ThemeState {
  theme: ThemeChoice;
  contrast: 'normal' | 'high';
  text: TextSize;
  motion: 'normal' | 'reduce';
  mode: CitizenMode;
}

const KEY = 'vk.theme';
const DEFAULTS: ThemeState = { theme: 'system', contrast: 'normal', text: 'normal', motion: 'normal', mode: 'general' };

/**
 * Theme engine. One signal holds every visual preference; an effect mirrors it onto
 * <html data-*> attributes, which the design tokens in vazhikaatti.css react to.
 * Elder (senior) mode bundles large text and calmer motion.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly state = signal<ThemeState>(this.load());

  constructor() {
    effect(() => {
      const s = this.state();
      const root = this.doc.documentElement;
      root.setAttribute('data-theme', s.theme);
      this.toggleAttr('data-contrast', s.contrast === 'high' ? 'high' : null);
      this.toggleAttr('data-text', s.text === 'normal' ? null : s.text);
      this.toggleAttr('data-motion', s.motion === 'reduce' ? 'reduce' : null);
      this.toggleAttr('data-mode', s.mode === 'general' ? null : s.mode);
      if (this.browser) localStorage.setItem(KEY, JSON.stringify(s));
    });
  }

  update(patch: Partial<ThemeState>) {
    this.state.update((s) => ({ ...s, ...patch }));
  }

  setMode(mode: CitizenMode) {
    // Senior mode: larger text and less motion by default; other modes only change content.
    if (mode === 'senior') this.update({ mode, text: this.state().text === 'normal' ? 'large' : this.state().text, motion: 'reduce' });
    else this.update({ mode });
  }

  private toggleAttr(name: string, value: string | null) {
    const root = this.doc.documentElement;
    if (value === null) root.removeAttribute(name);
    else root.setAttribute(name, value);
  }

  private load(): ThemeState {
    if (!this.browser) return DEFAULTS;
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      return DEFAULTS;
    }
  }
}

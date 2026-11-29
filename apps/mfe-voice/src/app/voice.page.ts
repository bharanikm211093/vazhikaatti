import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BUILT_IN,
  CatalogService,
  Conversation,
  LanguageService,
  STR,
  cachedText,
  getLanguage,
  hasFullText,
  serviceItems,
  storeTranslations,
  uiItems,
} from '@vk/core';
import { CitizenStore } from '@vk/state';
import { VkIcon, VkSheet } from '@vk/ui';
import { SpeechService, type ListenError } from '@vk/voice';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Action = { type: string; [k: string]: any };

type Entry =
  | { kind: 'bot'; id: number; text: string }
  | { kind: 'user'; id: number; text: string }
  | { kind: 'notice'; id: number; text: string; icon: string }
  | { kind: 'home'; id: number; items: { label: string; value: string; icon: string }[] }
  | { kind: 'card'; id: number; card: any }
  | { kind: 'eligible'; id: number; card: any }
  | { kind: 'form'; id: number; form: any; interactive: boolean; final: boolean };

const shortName = (name: string) => name.replace(/\s*[(（].*[)）]\s*$/, '');

/**
 * The Voice Assistant microfrontend. The conversation logic is the framework-free engine in @vk/core
 * (tested headless); this component turns its actions into speech, cards, forms, tasks and reminders.
 */
@Component({
  selector: 'vk-voice',
  imports: [FormsModule, VkIcon, VkSheet],
  templateUrl: './voice.page.html',
  styleUrl: './voice.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-voice]': 'speech.status()' },
})
export class VoicePage {
  /** ?ask=... from "Ask by voice" buttons anywhere in the platform */
  readonly ask = input<string>('');

  protected readonly lang = inject(LanguageService);
  protected readonly speech = inject(SpeechService);
  private readonly catalog = inject(CatalogService);
  private readonly citizen = inject(CitizenStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly entries = signal<Entry[]>([]);
  protected readonly chips = signal<{ label: string; value: string; icon?: string }[]>([]);
  protected readonly progress = signal<{ title: string; step: number; total: number } | null>(null);
  protected readonly thinking = signal(false);
  protected readonly ready = signal(false);
  protected readonly checked = signal<Record<string, boolean>>({});
  protected readonly printingId = signal<number | null>(null);
  protected text = '';

  protected readonly status = computed(() => (this.thinking() ? 'thinking' : this.speech.status()));
  protected readonly statusLabel = computed(() => {
    const s = this.status();
    return s === 'starting' ? this.lang.t('micStarting') : s === 'listening' ? this.lang.t('listeningBtn', { lang: this.lang.info().native }) : s === 'speaking' ? this.lang.t('speakingBtn') : s === 'thinking' ? this.lang.t('thinking') : this.lang.t('tapToSpeak');
  });
  protected readonly voices = computed(() => this.speech.voicesFor(this.lang.code()));
  protected readonly voiceTip = computed(() => {
    const name = this.lang.info().native;
    if (!this.voices().length) return `${this.lang.t('noVoiceFor', { lang: name })}. ${this.lang.t('voiceTip', { lang: name })}`;
    return this.speech.hasNaturalVoice(this.lang.code()) ? '' : this.lang.t('voiceTip', { lang: name });
  });

  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  protected readonly voiceSheet = viewChild.required<VkSheet>('voiceSheet');
  private convo: any = null;
  private convoLang = '';
  private ai = { enabled: false };
  private lastSpoken: string[] = [];
  private micBlocked = false;
  private silent = 0;
  /** why nothing was heard; shown as a banner that stays until speech works */
  protected readonly soundProblem = signal<'no-voice' | 'silent' | null>(null);
  private nextId = 1;
  private sub: { unsubscribe(): void } | null = null;

  constructor() {
    if (!this.browser) return;
    this.init();
    // Language changed in the shell (or by voice): switch the conversation too.
    effect(() => {
      const code = this.lang.code();
      untracked(() => {
        if (this.convo && code !== this.convoLang) this.switchLanguage(code);
      });
    });
    this.destroyRef.onDestroy(() => {
      this.sub?.unsubscribe();
      this.speech.abortListening();
      this.speech.stopSpeaking();
    });
  }

  // ---------- setup ----------
  private async init() {
    await this.catalog.load();
    const data = this.catalog.services();
    if (!data) {
      this.notice(this.lang.ui('moduleFailed'), 'wifiOff');
      return;
    }
    const health = await fetch('/api/health')
      .then((r) => r.json())
      .catch(() => ({}));
    this.ai = health.ai ?? { enabled: false };
    // Wispr Flow speech-to-text when the server has a key; otherwise the browser's recogniser.
    this.speech.useWispr(Boolean(health.stt?.wispr));

    const self = this;
    const aiClient = {
      get enabled() {
        return Boolean(self.ai.enabled) && navigator.onLine;
      },
      interpret: (text: string, expecting: unknown) => this.postJson('/api/interpret', { text, lang: this.lang.code(), expecting }),
      ensureService: async (svc: unknown) => {
        const code = this.lang.code();
        if (BUILT_IN.includes(code) || !aiClient.enabled) return;
        const items = serviceItems(svc).filter((i: { key: string }) => !cachedText(code, i.key));
        if (!items.length) return;
        const res = await this.postJson('/api/translate', { lang: code, languageName: getLanguage(code).english, items });
        storeTranslations(code, res.translations);
      },
    };
    this.convoLang = this.lang.code();
    await this.ensureLanguageText(this.convoLang);
    this.convo = new Conversation({
      data,
      ai: aiClient,
      getLang: () => this.lang.code(),
      setLang: async (code: string) => {
        this.convoLang = code;
        this.lang.set(code);
        await this.ensureLanguageText(code);
      },
    });
    this.ready.set(true);
    this.citizen.track('voice:open');
    const ask = this.ask();
    // Greet aloud, then listen, when the person tapped to get here (browsers block sound before any tap).
    await this.run(this.convo.start(), { speak: !ask && (navigator.userActivation?.hasBeenActive ?? false) });
    if (ask) await this.handleUser(ask);
  }

  private async postJson(url: string, body: unknown) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || res.statusText);
    return res.json();
  }

  private async ensureLanguageText(code: string) {
    if (BUILT_IN.includes(code)) return;
    const name = getLanguage(code).native;
    // Ready-made text shipped with the app: no key needed.
    if (await this.lang.ensure(code)) return;
    if (hasFullText(code)) return; // saved earlier on this device
    if (!this.ai.enabled || !navigator.onLine) {
      this.notice(this.lang.t('aiNeeded', { lang: name }), 'sparkle');
      return;
    }
    try {
      const items = uiItems(STR.en, this.catalog.services()).filter((i: { key: string }) => !cachedText(code, i.key));
      const res = await this.postJson('/api/translate', { lang: code, languageName: getLanguage(code).english, items });
      storeTranslations(code, res.translations);
    } catch {
      this.notice(this.lang.t('aiNeeded', { lang: name }), 'sparkle');
    }
  }

  private async switchLanguage(code: string) {
    this.convoLang = code;
    this.soundProblem.set(null);
    this.stopAll();
    await this.ensureLanguageText(code);
    if (!this.entries().some((e) => e.kind === 'user')) {
      // Nothing said yet: greet again in the new language instead of leaving the old greeting on screen.
      await this.convo.switchLanguage(code, []);
      this.entries.set([]);
      await this.run(this.convo.start());
      return;
    }
    const actions = await this.convo.changeLanguage(code);
    // Service tiles already on screen change language too.
    this.entries.update((list) => list.map((e) => (e.kind === 'home' ? { ...e, items: this.convo.serviceChips() } : e)));
    await this.run(actions);
  }

  // ---------- voice ----------
  protected toggleMic() {
    this.micBlocked = false; // a tap is an explicit retry
    if (this.speech.status() === 'speaking') {
      this.speech.stopSpeaking();
      this.listen();
      return;
    }
    if (this.speech.isListening) {
      this.speech.finishListening();
      return;
    }
    this.listen();
  }

  private listen() {
    this.showLatest(true);
    if (this.thinking() || !this.convo) return;
    this.sub?.unsubscribe();
    this.sub = this.speech.listen(this.lang.code()).subscribe({
      next: (heard) => {
        this.silent = 0;
        this.handleUser(this.convo.bestHeard([heard.text, ...(heard.alternatives ?? [])]), heard.confidence);
      },
      error: (err: ListenError) => this.onListenError(err),
    });
  }

  private onListenError(err: ListenError) {
    const info = this.lang.info();
    switch (err) {
      case 'unsupported':
        this.notice(this.lang.t('noSpeechSupport'), 'keyboard');
        return;
      case 'language-fallback':
        this.notice(this.lang.t('recogFallback', { lang: info.native, fallback: this.speech.fallbackName(info.code) }), 'globe');
        this.listen();
        return;
      case 'not-allowed':
        if (!this.micBlocked) this.notice(this.lang.t('micBlocked'), 'mic');
        this.micBlocked = true;
        return;
      case 'network':
        this.notice(this.lang.t('offline'), 'wifiOff');
        return;
      case 'cloud-unavailable':
        // Wispr Flow failed (service down or key problem): carry on with the browser's recogniser.
        this.notice('Wispr Flow is not available right now, so I am using this device’s speech recognition.', 'speaker');
        this.listen();
        return;
      case 'aborted':
        return;
      default:
        this.silent++;
        if (this.silent === 2) this.notice(this.lang.t('micHint'), 'mic');
        this.run(this.convo.noSpeech());
    }
  }

  private async speak(texts: string[], remember = true) {
    if (remember) this.lastSpoken = texts;
    const result = await this.speech.speak(texts, this.lang.code());
    if (result === 'done') this.soundProblem.set(null);
    if (result === 'no-voice' || result === 'silent') this.soundProblem.set(result);
    return result;
  }

  protected replay(text: string) {
    this.speech.abortListening();
    this.speak([text], false);
  }

  private stopAll() {
    this.sub?.unsubscribe();
    this.speech.abortListening();
    this.speech.stopSpeaking();
  }

  // ---------- conversation loop ----------
  protected async handleUser(value: string, confidence = 0, shownAs?: string) {
    if (!this.convo) return;
    this.speech.stopSpeaking();
    this.push({ kind: 'user', id: 0, text: shownAs || value });
    this.thinking.set(true);
    this.citizen.track('voice:turn');
    let actions: Action[];
    try {
      actions = await this.convo.input(value, { confidence });
    } catch (err) {
      console.error(err);
      actions = [{ type: 'say', text: this.lang.t('notUnderstood'), listen: true }];
    }
    this.thinking.set(false);
    await this.run(actions);
  }

  protected send() {
    const text = this.text.trim();
    if (!text) return;
    this.text = '';
    this.handleUser(text);
  }

  private async run(actions: Action[], { speak = true } = {}) {
    const speech: string[] = [];
    let listenAfter = false;
    let stopAuto = false;
    if (actions.some((a) => a.type === 'say')) this.chips.set([]);

    for (const a of actions) {
      switch (a.type) {
        case 'say':
          if (a['show'] !== false) this.push({ kind: 'bot', id: 0, text: a['text'] });
          speech.push(a['text']);
          listenAfter = a['listen'];
          break;
        case 'chips':
          this.chips.set(a['chips']);
          this.showLatest();
          break;
        case 'services':
          this.push({ kind: 'home', id: 0, items: a['items'] });
          break;
        case 'progress':
          this.progress.set(a['done'] ? null : { title: a['title'], step: a['step'], total: a['total'] });
          break;
        case 'card':
          this.push(a['card'].kind === 'eligible' ? { kind: 'eligible', id: 0, card: a['card'] } : { kind: 'card', id: 0, card: a['card'] });
          if (a['card'].have) {
            const entryId = this.nextId - 1;
            for (const [doc, ok] of Object.entries(a['card'].have as Record<string, boolean>)) {
              this.checked.update((c) => ({ ...c, [`${entryId}:${doc}`]: ok }));
              this.citizen.setDocument(doc, ok);
            }
          }
          if (a['card'].kind !== 'eligible') this.citizen.track(`service:${a['card'].id}`);
          break;
        case 'form':
          this.entries.update((list) => list.map((e) => (e.kind === 'form' ? { ...e, interactive: false } : e)));
          this.push({ kind: 'form', id: 0, form: a['form'], interactive: true, final: false });
          break;
        case 'formFinal':
          this.entries.update((list) => list.map((e) => (e.kind === 'form' ? { ...e, final: true } : e)));
          this.citizen.track('form:ready');
          break;
        case 'saveResult': {
          const c = a['card'];
          localStorage.setItem('vk.lastResult', JSON.stringify({ card: c, lang: this.lang.code(), at: Date.now() }));
          this.citizen.upsertTask({ serviceId: c.id, title: c.title, nextStep: c.nextStep, documents: c.documents, office: c.office, link: c.link });
          break;
        }
        case 'reminder': {
          const r = a['reminder'];
          this.citizen.addReminder({ title: r.service, text: r.text, due: r.due });
          break;
        }
        case 'slower':
          this.speech.setRate('slow');
          break;
        case 'repeat':
          await this.speak(this.lastSpoken);
          listenAfter = true;
          break;
        case 'stopAuto':
          stopAuto = true;
          break;
      }
    }
    if (!speak) {
      this.lastSpoken = speech;
      return;
    }
    // Interrupted (the person tapped the mic or an option): they are in control, don't open the mic again.
    if (speech.length && (await this.speak(speech)) === 'interrupted') return;
    if (listenAfter && this.speech.handsFree() && !this.micBlocked && !stopAuto && !this.speech.isListening && !this.thinking()) this.listen();
  }

  // ---------- rendering helpers ----------
  private push(entry: Entry) {
    entry.id = this.nextId++;
    this.entries.update((list) => [...list, entry]);
    this.showLatest();
  }

  /**
   * Bring the newest message into view, above the mic bar and its quick replies. While an answer or a form is
   * being read out, stay on it; the question that follows is shown when the microphone opens (`question`).
   */
  private showLatest(question = false) {
    clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      const log = this.log()?.nativeElement;
      let last = log?.lastElementChild as HTMLElement | null | undefined;
      const dock = log?.parentElement?.querySelector<HTMLElement>('.dock');
      if (!last || !dock || last.classList.contains('home')) return;
      if (!question) {
        for (let el: Element | null = last; el && !el.matches('.msg.user'); el = el.previousElementSibling) {
          if (el.matches('.card')) {
            last = el as HTMLElement;
            break;
          }
        }
      }
      const top = last.matches('.card');
      last.style.scrollMarginTop = '124px';
      // Measured from where the bar sticks, not from where it happens to be while the page scrolls.
      const stuckAt = parseFloat(getComputedStyle(dock).bottom) || 0;
      last.style.scrollMarginBottom = `${dock.offsetHeight + stuckAt + 8}px`;
      last.scrollIntoView({ behavior: 'smooth', block: top ? 'start' : 'end' });
    }, 80); // after Angular has drawn the message and the quick replies
  }
  private scrollTimer?: ReturnType<typeof setTimeout>;

  private notice(text: string, icon = 'info') {
    this.push({ kind: 'notice', id: 0, text, icon });
  }

  protected short = shortName;

  protected toggleDoc(cardId: number, doc: string) {
    const key = `${cardId}:${doc}`;
    this.checked.update((c) => ({ ...c, [key]: !c[key] }));
    this.citizen.setDocument(doc, !!this.checked()[key]);
  }

  protected readCard(card: any) {
    this.speech.abortListening();
    this.speak(
      [
        ...card.tips,
        this.lang.t('sayWhere', { office: card.office }),
        this.lang.t('sayFee', { fee: card.fee, time: card.time }),
        this.lang.t('sayDocs', { docs: card.documents.join('; ') }),
        ...card.steps.map((s: string, i: number) => `${i + 1}. ${s}`),
      ],
      false,
    );
  }

  protected async share(card: any) {
    const text = [
      card.title,
      '',
      `${this.lang.t('whereLabel')}: ${card.office}`,
      `${this.lang.t('feeLabel')}: ${card.fee}`,
      `${this.lang.t('timeLabel')}: ${card.time}`,
      '',
      `${this.lang.t('docsLabel')}:`,
      ...card.documents.map((d: string) => `• ${d}`),
      '',
      `${this.lang.t('stepsLabel')}:`,
      ...card.steps.map((s: string, i: number) => `${i + 1}. ${s}`),
      '',
      card.link,
      '— Vazhikaatti | Wayfinder',
    ].join('\n');
    try {
      if (navigator.share) await navigator.share({ title: card.title, text });
      else {
        await navigator.clipboard.writeText(text);
        this.notice(this.lang.t('shared'), 'check');
      }
    } catch {
      /* share sheet closed */
    }
  }

  protected print(id: number) {
    this.printingId.set(id);
    requestAnimationFrame(() => {
      window.print();
      this.printingId.set(null);
    });
  }

  protected restart() {
    this.stopAll();
    this.convo.reset();
    this.entries.set([]);
    this.chips.set([]);
    this.progress.set(null);
    this.run(this.convo.start(), { speak: false });
  }

  /** On Windows this opens the same page in Edge, which has natural voices for most Indian languages. */
  protected readonly edgeLink = this.browser && /Windows/.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent) ? `microsoft-edge:${location.origin}/voice` : '';
  protected openEdge() {
    location.href = this.edgeLink;
  }

  protected chooseVoice(uri: string) {
    this.speech.chooseVoice(this.lang.code(), uri);
    this.speak([this.lang.t('voiceSample')], false);
  }
  protected testVoice() {
    this.speak([this.lang.t('voiceSample')], false);
  }
  protected voiceLabel(v: SpeechSynthesisVoice) {
    return v.name.replace(/^Microsoft |^Google /, '').replace(/ - .*$/, '');
  }
  protected source(link: string) {
    return link.replace(/^https?:\/\//, '');
  }
}

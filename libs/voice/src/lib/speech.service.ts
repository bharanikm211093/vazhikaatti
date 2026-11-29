import { isPlatformBrowser } from '@angular/common';
import { Injectable, NgZone, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { LANGUAGES, getLanguage } from '@vk/core';
import { recordUtterance, type RecorderHandle } from './recorder';
import { chunks, speakable } from './speakable';
import { rank, voiceForText } from './voices';

export type VoiceStatus = 'idle' | 'starting' | 'listening' | 'speaking' | 'thinking';
export type Rate = 'slow' | 'normal' | 'fast';
export const RATES: Record<Rate, number> = { slow: 0.8, normal: 1, fast: 1.15 };

export interface Heard {
  text: string;
  confidence: number;
  /** the recogniser's other guesses, best first */
  alternatives?: string[];
}
export type ListenError = 'not-allowed' | 'network' | 'no-speech' | 'language-fallback' | 'aborted' | 'unsupported' | 'cloud-unavailable';
/** Who turns speech into text: Wispr Flow (server key set) or the browser's built-in recogniser. */
export type SpeakResult = 'done' | 'interrupted' | 'no-voice' | 'silent';
export type SttEngine = 'wispr' | 'browser';

/* Minimal typings for the Web Speech API (not in lib.dom for every TS version). */
interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: any) => void) | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onaudiostart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

const norm = (tag: string) => tag.toLowerCase().replace('_', '-');

/**
 * Voice layer shared by every microfrontend: listening (browser speech recognition) and
 * speaking (speech synthesis), with natural-voice ranking, chunked speech, speed and hands-free.
 * Exposes state as signals and recognition as an RxJS Observable.
 */
@Injectable({ providedIn: 'root' })
export class SpeechService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly zone = inject(NgZone);
  private readonly synth: SpeechSynthesis | null = this.browser && 'speechSynthesis' in window ? window.speechSynthesis : null;
  private readonly Recognition: (new () => RecognitionLike) | null = this.browser
    ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null) // eslint-disable-line @typescript-eslint/no-explicit-any
    : null;

  readonly status = signal<VoiceStatus>('idle');
  readonly interim = signal('');
  readonly voices = signal<SpeechSynthesisVoice[]>([]);
  readonly rate = signal<Rate>((this.read('vk.rate') as Rate) || 'normal');
  readonly handsFree = signal(this.read('vk.handsFree') !== 'off');
  readonly engine = signal<SttEngine>('browser');
  /** live microphone level 0..1 while recording for Wispr Flow */
  readonly level = signal(0);
  readonly canListen = computed(() => !!this.Recognition || this.engine() === 'wispr');
  readonly canSpeak = computed(() => !!this.synth);

  private recognizer: RecognitionLike | null = null;
  private recording: RecorderHandle | null = null;
  private speakId = 0; // a newer speak() or stopSpeaking() makes older ones stop
  private listenId = 0;
  private readonly waitedForVoice = new Set<string>();
  private readonly fallbackLangs = new Set<string>();

  constructor() {
    if (!this.synth) return;
    const refresh = () => this.zone.run(() => this.voices.set(this.synth!.getVoices()));
    refresh();
    this.synth.addEventListener?.('voiceschanged', refresh);
    // iOS Safari only allows speech that starts inside a tap: unlock on the first touch.
    window.addEventListener(
      'pointerdown',
      () => {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        this.synth!.speak(u);
      },
      { once: true, capture: true },
    );
  }

  setRate(rate: Rate) {
    this.rate.set(rate);
    this.write('vk.rate', rate);
  }
  setHandsFree(on: boolean) {
    this.handsFree.set(on);
    this.write('vk.handsFree', on ? 'on' : 'off');
  }

  // ---------- voices ----------
  voicesFor(code: string) {
    const base = getLanguage(code).speech.toLowerCase().split('-')[0];
    return this.voices()
      .filter((v) => norm(v.lang).split('-')[0] === base)
      .sort((a, b) => this.score(b, code) - this.score(a, code));
  }
  private score(v: SpeechSynthesisVoice, code: string) {
    return rank(v, getLanguage(code).speech);
  }
  chosenVoice(code: string) {
    return this.read(`vk.voice.${code}`) || '';
  }
  chooseVoice(code: string, uri: string) {
    if (uri) this.write(`vk.voice.${code}`, uri);
    else if (this.browser) localStorage.removeItem(`vk.voice.${code}`);
  }
  voiceFor(code: string): SpeechSynthesisVoice | null {
    const list = this.voicesFor(code);
    const chosen = this.chosenVoice(code);
    return list.find((v) => v.voiceURI === chosen) || list[0] || null;
  }
  hasNaturalVoice(code: string) {
    const best = this.voicesFor(code)[0];
    return !!best && this.isNatural(best);
  }

  // ---------- speaking ----------
  private isNatural(v: SpeechSynthesisVoice) {
    return /natural|neural|google|online/i.test(v.name);
  }

  /**
   * Natural voices arrive a moment after the old local ones. Without this short wait (once per language)
   * the first sentences would be read by the robotic voice.
   */
  private async readyVoice(code: string): Promise<SpeechSynthesisVoice | null> {
    if (!this.chosenVoice(code) && !this.hasNaturalVoice(code) && !this.waitedForVoice.has(code)) {
      this.waitedForVoice.add(code);
      const deadline = Date.now() + 2500; // a fixed deadline: browsers slow repeated timers in covered windows
      while (!this.hasNaturalVoice(code) && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 250));
        this.voices.set(this.synth!.getVoices());
      }
    }
    return this.voiceFor(code);
  }

  async speak(texts: string[], code: string): Promise<SpeakResult> {
    if (!this.synth || !texts.length) return 'done';
    const id = ++this.speakId;
    this.synth.cancel();
    this.synth.resume(); // a paused or stuck queue would otherwise stay silent
    this.status.set('speaking');
    await this.readyVoice(code);
    if (id !== this.speakId) return 'interrupted';
    const preferred = this.chosenVoice(code) ? this.voiceFor(code) : null;
    // Each passage gets a voice that can read its script (see voices.ts). Short passages: Chrome cuts long ones off.
    const parts = chunks(texts.map((x) => speakable(x, code)), 200)
      .map((x) => voiceForText(this.voices(), getLanguage(code).speech, x, preferred))
      .filter((x): x is { voice: SpeechSynthesisVoice; text: string } => !!x);
    if (!parts.length) {
      this.status.set('idle');
      return 'no-voice';
    }
    let started = await this.sayAll(parts, id);
    if (id === this.speakId && !started) {
      // Nothing came out (Chrome's voice queue can get stuck): reset it and try once more.
      this.synth.cancel();
      await new Promise((r) => setTimeout(r, 250));
      if (id !== this.speakId) return 'interrupted';
      started = await this.sayAll(parts.map((x) => this.onDevice(x)), id);
    }
    if (id !== this.speakId) return 'interrupted';
    if (this.status() === 'speaking') this.status.set('idle');
    return started ? 'done' : 'silent';
  }

  /** The same passage with a voice stored on this device, if there is one for it. */
  private onDevice(x: { voice: SpeechSynthesisVoice; text: string }) {
    return voiceForText(this.voices().filter((v) => v.localService), x.voice.lang, x.text) ?? x;
  }

  /** Queue every part; resolves true if sound started, false if nothing started within 6 seconds. */
  private async sayAll(parts: { voice: SpeechSynthesisVoice; text: string }[], id: number): Promise<boolean> {
    let started = false;
    const onStart = () => (started = true);
    let before = 0;
    const all = Promise.all(parts.map((x) => {
      const promise = this.speakOne(x, before, id, onStart);
      before += x.text.length;
      return promise;
    }));
    const watchdog = new Promise<void>((r) => setTimeout(() => !started && r(), 6000));
    await Promise.race([all, watchdog]);
    return started;
  }

  private speakOne(x: { voice: SpeechSynthesisVoice; text: string }, charsBefore: number, id: number, onStart: () => void): Promise<void> {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 6000 + (charsBefore + x.text.length) * 150); // some devices never fire "end"
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      const u = new SpeechSynthesisUtterance(x.text);
      u.voice = x.voice;
      u.lang = x.voice.lang;
      u.rate = RATES[this.rate()] ?? 1;
      u.onstart = onStart;
      u.onend = done;
      u.onerror = (e) => {
        const other = this.onDevice(x);
        // An online voice failed (no network): say it with a voice stored on the device instead.
        if (id !== this.speakId || e.error === 'canceled' || e.error === 'interrupted' || other.voice === x.voice) return done();
        clearTimeout(timer);
        this.speakOne(other, charsBefore, id, onStart).then(resolve);
      };
      this.synth!.speak(u);
    });
  }

  stopSpeaking() {
    this.speakId++;
    this.synth?.cancel();
    if (this.status() === 'speaking') this.status.set('idle');
  }

  // ---------- listening ----------
  get isListening() {
    return !!this.recognizer || !!this.recording || this.status() === 'starting';
  }

  /** Use Wispr Flow for speech-to-text (the server holds the key; see server/stt.js). */
  useWispr(on: boolean) {
    const ok = on && this.browser && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
    this.engine.set(ok ? 'wispr' : 'browser');
  }

  /**
   * Wispr Flow path: record one utterance, send 16 kHz WAV to /api/transcribe, emit the text.
   * On any service failure the engine falls back to the browser recogniser for the rest of the session
   * and the caller gets 'cloud-unavailable' (it can simply listen again).
   */
  private listenWispr(code: string): Observable<Heard> {
    return new Observable<Heard>((sub) => {
      let cancelled = false;
      this.stopSpeaking();
      this.abortListening();
      const id = ++this.listenId;
      this.status.set('starting');
      (async () => {
        let handle: RecorderHandle;
        try {
          handle = await recordUtterance({ endSilenceMs: this.endSilence(), onLevel: (l) => this.level.set(l) });
        } catch (e) {
          if (cancelled) return;
          this.status.set('idle');
          const name = (e as DOMException)?.name;
          const denied = name === 'NotAllowedError' || name === 'SecurityError';
          if (!denied) this.engine.set('browser');
          sub.error((denied ? 'not-allowed' : 'cloud-unavailable') satisfies ListenError);
          return;
        }
        // Cancelled while the permission prompt was open: release the microphone at once.
        if (cancelled || id !== this.listenId) return handle.cancel();
        this.recording = handle;
        this.speakNow();
        const utterance = await handle.done;
        this.recording = null;
        this.level.set(0);
        if (cancelled || id !== this.listenId) return;
        if (!utterance) {
          this.status.set('idle');
          sub.error('no-speech' satisfies ListenError);
          return;
        }
        this.status.set('thinking');
        this.interim.set('…');
        try {
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audio: utterance.wavBase64, lang: getLanguage(code).code }),
          });
          const data = await res.json().catch(() => ({}));
          this.interim.set('');
          this.status.set('idle');
          if (!res.ok) throw new Error(data?.error || res.statusText);
          const text = String(data.text || '').trim();
          if (!text) return sub.error('no-speech' satisfies ListenError);
          // Wispr returns no confidence score; transcripts are formatted and reliable, so treat as confident.
          sub.next({ text, confidence: 0.9 });
          sub.complete();
        } catch {
          this.interim.set('');
          this.status.set('idle');
          this.engine.set('browser');
          sub.error((navigator.onLine ? 'cloud-unavailable' : 'network') satisfies ListenError);
        }
      })();
      return () => {
        cancelled = true;
        this.recording?.cancel();
        this.recording = null;
      };
    });
  }

  /** How long a pause may last before we take it as "finished": longer when the person prefers slow speech. */
  private endSilence() {
    return this.rate() === 'slow' ? 2800 : 2000;
  }

  /** The microphone is really open now: show it, vibrate, and play a short soft tone. */
  private speakNow() {
    this.status.set('listening');
    navigator.vibrate?.(12);
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
      osc.onended = () => void ctx.close();
    } catch {
      /* no audio output: the screen and vibration still say it */
    }
  }

  /**
   * Listen once. Emits what was heard then completes; errors carry a ListenError code.
   * - "starting" until the browser really opens the microphone (it can take seconds), then "listening",
   *   so nobody speaks into a closed microphone;
   * - a pause does not end it: we stop after our own silence timer;
   * - text the browser never finalised is still used, with low confidence, so it is read back.
   * If the browser has no model for the language, retries with the language's fallback recogniser.
   */
  listen(code: string): Observable<Heard> {
    if (this.engine() === 'wispr') return this.listenWispr(code);
    return new Observable<Heard>((sub) => {
      if (!this.Recognition) {
        sub.error('unsupported' satisfies ListenError);
        return;
      }
      const wasSpeaking = this.status() === 'speaking';
      this.stopSpeaking();
      this.abortListening();
      const id = ++this.listenId;
      const lang = getLanguage(code);
      const rec = new this.Recognition();
      rec.lang = this.fallbackLangs.has(lang.code) ? lang.fallback : lang.speech;
      rec.interimResults = true;
      // Phones repeat results in continuous mode (a known Android Chrome bug), so it is for computers only.
      rec.continuous = !/android|iphone|ipad|mobile/i.test(navigator.userAgent);
      rec.maxAlternatives = 5;
      let finals: { transcript: string; confidence: number }[][] = [];
      let interim = '';
      let error: string | null = null;
      let quiet: ReturnType<typeof setTimeout> | undefined;
      const timers: ReturnType<typeof setTimeout>[] = [];
      const clear = () => [quiet, ...timers].forEach((x) => clearTimeout(x));
      const opened = () => {
        if (this.status() !== 'starting' || this.recognizer !== rec) return;
        this.speakNow();
        timers.push(setTimeout(() => !finals.length && !interim && rec.stop(), 9000), setTimeout(() => rec.stop(), 25000));
      };
      rec.onaudiostart = opened;

      rec.onresult = (e) =>
        this.zone.run(() => {
          // Rebuild from the whole list each time, so nothing is counted twice. Edge sends empty finals: skip them.
          finals = [];
          interim = '';
          for (let i = 0; i < e.results.length; i++) {
            const r = e.results[i];
            const alts = [...r].map((x) => ({ transcript: x.transcript.trim(), confidence: x.confidence })).filter((x) => x.transcript);
            if (r.isFinal) alts.length && finals.push(alts);
            else interim += r[0].transcript;
          }
          const soFar = [...finals.map((f) => f[0].transcript), interim.trim()].filter(Boolean).join(' ');
          this.interim.set(soFar);
          if (!soFar) return;
          clearTimeout(quiet);
          quiet = setTimeout(() => rec.stop(), this.endSilence());
        });
      rec.onerror = (e) => (error = e.error);
      rec.onend = () =>
        this.zone.run(() => {
          clear();
          this.recognizer = null;
          this.interim.set('');
          if (this.status() === 'listening' || this.status() === 'starting') this.status.set('idle');
          const pending = interim.trim();
          if (finals.length || pending) {
            const text = [...finals.map((f) => f[0].transcript), pending].filter(Boolean).join(' ');
            const scores = finals.map((f) => f[0].confidence).filter((x) => x > 0);
            const confidence = pending ? 0.5 : scores.length ? Math.min(...scores) : 0;
            const alternatives = finals.length === 1 && !pending ? finals[0].slice(1).map((x) => x.transcript) : [];
            sub.next({ text, confidence, alternatives });
            sub.complete();
            return;
          }
          if (error === 'language-not-supported' && !this.fallbackLangs.has(lang.code)) {
            this.fallbackLangs.add(lang.code);
            sub.error('language-fallback' satisfies ListenError);
            return;
          }
          if (error === 'not-allowed' || error === 'service-not-allowed') return sub.error('not-allowed' satisfies ListenError);
          if (error === 'network') return sub.error('network' satisfies ListenError);
          if (error === 'aborted') return sub.error('aborted' satisfies ListenError);
          sub.error('no-speech' satisfies ListenError);
        });

      this.status.set('starting');
      // After our own voice, wait a moment so the microphone does not hear its tail.
      timers.push(
        setTimeout(() => {
          if (id !== this.listenId) return;
          try {
            rec.start();
            this.recognizer = rec;
            timers.push(setTimeout(opened, 5000)); // browsers that never report "audiostart"
          } catch {
            this.status.set('idle');
            sub.error('aborted' satisfies ListenError);
          }
        }, wasSpeaking ? 350 : 0),
      );
      return () => {
        clear();
        if (id === this.listenId) this.abortListening();
      };
    });
  }

  /** Stop listening and keep what was heard so far. */
  finishListening() {
    this.recognizer?.stop();
    this.recording?.stop();
  }

  abortListening() {
    this.listenId++;
    if (this.recording) {
      this.recording.cancel();
      this.recording = null;
      this.level.set(0);
    }
    if (this.recognizer) {
      this.recognizer.onend = null;
      this.recognizer.abort();
      this.recognizer = null;
    }
    this.interim.set('');
    if (this.status() === 'listening' || this.status() === 'starting') this.status.set('idle');
  }

  fallbackName(code: string) {
    const lang = getLanguage(code);
    const fb = LANGUAGES.find((l: { speech: string }) => l.speech === lang.fallback);
    return fb ? fb.native : 'English';
  }

  private read(key: string) {
    return this.browser ? localStorage.getItem(key) : null;
  }
  private write(key: string, value: string) {
    if (this.browser) localStorage.setItem(key, value);
  }
}

// Which voice can read a piece of text? No browser has a voice for all 23 languages, so:
//   1. a voice of the language itself, if the text is in its script;
//   2. English text (a language whose text is not translated yet) is read by an English voice;
//   3. a voice of another language written in the same script (Maithili by a Hindi voice, Assamese by Bengali);
//   4. any other Indian script is converted to Devanagari letter by letter, which a Hindi voice reads out.

export interface VoiceLike { name: string; lang: string; localService: boolean; voiceURI: string }
export type Script = 'latn' | 'deva' | 'beng' | 'guru' | 'gujr' | 'orya' | 'taml' | 'telu' | 'knda' | 'mlym' | 'arab' | 'olck' | 'mtei' | 'other';

/** Start of each Unicode block; the Indic ones are laid out in parallel, which is what makes step 4 work. */
const INDIC: [Script, number][] = [['deva', 0x900], ['beng', 0x980], ['guru', 0xa00], ['gujr', 0xa80], ['orya', 0xb00], ['taml', 0xb80], ['telu', 0xc00], ['knda', 0xc80], ['mlym', 0xd00]];
const VOICE_LANGS: Partial<Record<Script, string[]>> = {
  latn: ['en'], deva: ['hi', 'mr', 'ne'], beng: ['bn', 'as'], guru: ['pa'], gujr: ['gu'], orya: ['or'], taml: ['ta'], telu: ['te'], knda: ['kn'], mlym: ['ml'], arab: ['ur', 'sd'],
};

function charScript(c: number): Script | null {
  if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) return 'latn';
  for (const [s, start] of INDIC) if (c >= start && c < start + 0x80) return s;
  if (c >= 0x600 && c <= 0x77f) return 'arab';
  if (c >= 0x1c5a && c <= 0x1c7d) return 'olck';
  if ((c >= 0xabc0 && c <= 0xabff) || (c >= 0xaae0 && c <= 0xaaff)) return 'mtei';
  return null;
}

/** The script the text is written in. Web addresses and names in Latin letters don't make a Hindi sentence English. */
export function scriptOf(text: string): Script {
  const n = new Map<Script, number>();
  for (const ch of text) {
    const s = charScript(ch.codePointAt(0)!);
    if (s) n.set(s, (n.get(s) ?? 0) + 1);
  }
  const latin = n.get('latn') ?? 0;
  const [own, count] = [...n.entries()].filter(([s]) => s !== 'latn').sort((a, b) => b[1] - a[1])[0] ?? ['other' as Script, 0];
  if (!latin && !count) return 'other';
  return count > latin * 0.2 ? own : 'latn';
}

/** ਪੰਜਾਬੀ -> पंजाबी. Digits and punctuation stay as they are. */
export function toDevanagari(text: string): string {
  return [...text]
    .map((ch) => {
      const c = ch.codePointAt(0)!;
      const block = INDIC.find(([s, start]) => s !== 'deva' && c >= start && c < start + 0x80);
      if (!block) return ch;
      if (c === 0xa70) return 'ं'; // Gurmukhi tippi
      if (c === 0xa71) return ''; // Gurmukhi addak (doubles the next letter): leave it out
      if (c === 0x9f0) return 'र'; // Assamese ra
      if (c === 0x9f1) return 'व'; // Assamese va
      if (c === 0xb71) return 'व'; // Odia wa
      if (c >= 0xd7a && c <= 0xd7f) return ['ण्', 'न्', 'र्', 'ल्', 'ळ्', 'क्'][c - 0xd7a]; // Malayalam chillu
      return String.fromCodePoint(0x900 + (c - block[1]));
    })
    .join('');
}

// Ol Chiki (Santali) is an alphabet, not laid out like the other blocks: vowels are separate letters.
const OL_CONSONANTS: Record<string, string> = { ᱛ: 'त', ᱜ: 'ग', ᱞ: 'ल', ᱠ: 'क', ᱡ: 'ज', ᱢ: 'म', ᱣ: 'व', ᱥ: 'स', ᱦ: 'ह', ᱧ: 'ञ', ᱨ: 'र', ᱪ: 'च', ᱫ: 'द', ᱬ: 'ण', ᱭ: 'य', ᱯ: 'प', ᱰ: 'ड', ᱱ: 'न', ᱲ: 'ड़', ᱴ: 'ट', ᱵ: 'ब' };
const OL_VOWELS: Record<string, [string, string]> = { ᱚ: ['अ', ''], ᱟ: ['आ', 'ा'], ᱤ: ['इ', 'ि'], ᱩ: ['उ', 'ु'], ᱮ: ['ए', 'े'], ᱳ: ['ओ', 'ो'] };
const ASPIRATED: Record<string, string> = { क: 'ख', ग: 'घ', च: 'छ', ज: 'झ', ट: 'ठ', ड: 'ढ', त: 'थ', द: 'ध', प: 'फ', ब: 'भ' };

export function olChikiToDevanagari(text: string): string {
  let out = '';
  let open = false; // the last letter is a consonant still waiting for its vowel
  for (const ch of text) {
    if (OL_CONSONANTS[ch]) {
      out += (open ? '्' : '') + OL_CONSONANTS[ch];
      open = true;
    } else if (OL_VOWELS[ch]) {
      out += OL_VOWELS[ch][open ? 1 : 0];
      open = false;
    } else if (ch === 'ᱷ') {
      const last = out.at(-1) ?? '';
      if (open && ASPIRATED[last]) out = out.slice(0, -1) + ASPIRATED[last];
      else out += 'ह';
      open = true;
    } else if (ch === 'ᱝ' || ch === 'ᱸ' || ch === 'ᱶ') {
      out += 'ं';
      open = false;
    } else if (/[᱐-᱙]/.test(ch)) {
      out += String(ch.codePointAt(0)! - 0x1c50);
      open = false;
    } else if (/[ᱹᱺᱻᱼᱽ]/.test(ch)) continue;
    else {
      out += ch === '᱾' || ch === '᱿' ? '।' : ch;
      open = false;
    }
  }
  return out;
}

const base = (lang: string) => lang.toLowerCase().replace('_', '-').split('-')[0];

export function rank(v: VoiceLike, speech: string): number {
  let s = 0;
  if (/natural|neural/i.test(v.name)) s += 8; // Edge / Android neural voices: by far the best
  if (/google/i.test(v.name)) s += 5;
  if (/online/i.test(v.name)) s += 2;
  if (!v.localService) s += 1;
  if (v.lang.toLowerCase().replace('_', '-') === speech.toLowerCase()) s += 3;
  if (/-in$/i.test(v.lang.replace('_', '-'))) s += 4; // an Indian accent first
  return s;
}

const bestOf = <V extends VoiceLike>(voices: V[], langs: string[]): V | null => {
  for (const l of langs) {
    const list = voices.filter((v) => base(v.lang) === l).sort((a, b) => rank(b, `${l}-IN`) - rank(a, `${l}-IN`));
    if (list.length) return list[0];
  }
  return null;
};

/** The voice for this text and the text as that voice should receive it; null if nothing here can read it. */
export function voiceForText<V extends VoiceLike>(voices: V[], speechLang: string, text: string, preferred?: V | null): { voice: V; text: string } | null {
  const script = scriptOf(text);
  const langs = VOICE_LANGS[script] ?? [];
  const own = base(speechLang);
  if (preferred && (langs.includes(base(preferred.lang)) || script === 'other')) return { voice: preferred, text };
  const voice = bestOf(voices, script === 'other' ? [own, 'en'] : langs.includes(own) ? [own, ...langs] : langs);
  if (voice) return { voice, text };
  if (script === 'olck' || INDIC.some(([s]) => s === script)) {
    const hindi = bestOf(voices, ['hi', 'mr', 'ne']);
    if (hindi) return { voice: hindi, text: script === 'olck' ? olChikiToDevanagari(text) : toDevanagari(text) };
  }
  return null;
}

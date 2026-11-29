// Text on screen is written for eyes ("₹6,000", "7–15 days", "crsorgi.gov.in"). Voices read symbols badly,
// so turn them into what a person would say before speaking.

const RUPEES: Record<string, string> = { en: 'rupees', hi: 'रुपये', ta: 'ரூபாய்', te: 'రూపాయలు', kn: 'ರೂಪಾಯಿ', ml: 'രൂപ', bn: 'টাকা', mr: 'रुपये', gu: 'રૂપિયા', ur: 'روپے' };
const TO: Record<string, string> = { en: ' to ', hi: ' से ', ta: ' முதல் ', mr: ' ते ' };

export function speakable(text: string, lang: string): string {
  const rupees = RUPEES[lang] ?? RUPEES['en'];
  return text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/(?:₹|\bRs\.?\s?)\s*([\d,]+(?:\.\d+)?)(\s*(?:lakh|crore|लाख|करोड़|லட்சம்|கோடி))?/gi, (_, n, unit) => `${n.replace(/,/g, '')}${unit ?? ''} ${rupees}`)
    .replace(/(\d)\s*[–—-]\s*(\d)/g, `$1${TO[lang] ?? ', '}$2`)
    .replace(/\bPM-KISAN\b/gi, 'PM Kisan')
    .replace(/\be-?KYC\b/g, 'e K Y C')
    .replace(/\be-(?=[A-Za-z])/g, 'e ')
    .replace(/[“”"•*_#|]/g, ' ')
    .replace(/\s*[·—–]\s*/g, ', ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s*[(（]\s*/g, ', ')
    .replace(/\s*[)）]\s*/g, ', ')
    .replace(/\s+([,.!?।])/g, '$1')
    .replace(/,\s*(?=[,.!?।])/g, '')
    .replace(/,\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Group sentences into passages up to `max` characters, never splitting inside a sentence. */
export function chunks(texts: string[], max = 180): string[] {
  const out: string[] = [];
  let cur = '';
  for (const sentence of texts.filter(Boolean).join(' ').split(/(?<=[.!?।॥۔؟᱾])\s+/)) {
    if (cur && (cur + ' ' + sentence).length > max) {
      out.push(cur);
      cur = sentence;
    } else cur = cur ? `${cur} ${sentence}` : sentence;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

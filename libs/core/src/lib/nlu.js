// Rule-based, multilingual understanding. Runs on the device, no network needed.
// Covers yes/no and numbers across Indian languages, plus dates, options, services,
// language switching and voice commands. Anything it can't settle goes to the AI layer.

// ---------- normalising ----------

const DIGIT_BLOCKS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0660, 0x06f0, 0x1c50, 0xabf0];

export function normalize(text) {
  let s = String(text || "").normalize("NFC").toLowerCase();
  // Indian-script digits -> ASCII digits
  s = s.replace(/[٠-٩۰-۹०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯᱐-᱙꯰-꯹]/g, (ch) => {
    const code = ch.codePointAt(0);
    const base = DIGIT_BLOCKS.find((b) => code >= b && code <= b + 9);
    return String(code - base);
  });
  s = s.replace(/[^\p{L}\p{M}\p{N}\s/.-]/gu, " ").replace(/[.]+(?!\d)/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

export const tokens = (text) => normalize(text).split(" ").filter(Boolean);

const isLatin = (word) => /^[a-z0-9\s-]+$/.test(word);

// A keyword matches if: multi-word -> appears as a phrase; Latin -> whole word;
// Indian scripts -> a token starts with it (handles suffixes like வீட்டில் / घर-पर).
export function keywordHit(text, keyword) {
  const t = ` ${normalize(text)} `;
  const k = normalize(keyword);
  if (!k) return false;
  if (k.includes(" ")) return t.includes(` ${k} `) || (!isLatin(k) && t.includes(` ${k}`));
  if (isLatin(k) || k.length <= 2) return t.includes(` ${k} `);
  return tokens(text).some((w) => w.startsWith(k));
}

// ---------- yes / no in any language ----------

const YES = new Set([
  // English & romanised
  "yes", "yeah", "yep", "yup", "ya", "ok", "okay", "correct", "right", "sure", "true",
  "haan", "han", "haa", "ha", "hã", "hān", "hãn", "hāṁ", "hanji", "haanji", "ji", "theek", "thik", "sahi", "bilkul",
  "aama", "aamaa", "aam", "aamam", "amam", "aamanga", "sari", "seri", "avunu", "avnu", "houdu", "haudu",
  "athe", "ate", "hya", "hyan", "ho", "hoy", "hoi", "hau", "hoye", "ha",
  // Devanagari (Hindi, Marathi, Nepali, Maithili, Konkani, Dogri, Bodo, Sanskrit)
  "हाँ", "हां", "हा", "जी", "ठीक", "सही", "बिल्कुल", "हो", "होय", "हजुर",
  // Tamil
  "ஆமா", "ஆம்", "ஆமாம்", "சரி", "ஆமாங்க", "ஆமாம்ங்க", "சரிங்க",
  // Telugu, Kannada, Malayalam
  "అవును", "సరే", "అవునండి", "ಹೌದು", "ಸರಿ", "ಹೂಂ", "അതെ", "ശരി", "ഉവ്വ്",
  // Bengali, Assamese, Manipuri (Bengali script)
  "হ্যাঁ", "হ্যা", "হাঁ", "ঠিক", "হয়", "হয়", "হৈ",
  // Gujarati, Punjabi, Odia
  "હા", "બરાબર", "હાજી", "ਹਾਂ", "ਹਾਂਜੀ", "ਠੀਕ", "ਜੀ", "ହଁ", "ହଁ", "ହଉ", "ଠିକ୍", "ଠିକ",
  // Urdu, Kashmiri, Sindhi
  "ہاں", "جی", "ٹھیک",
]);

const NO = new Set([
  "no", "nope", "nah", "not", "wrong", "incorrect", "never",
  "nahi", "nahin", "nai", "na", "nako", "naahi", "illa", "illai", "ille", "venda", "vendam", "ledu", "kadu", "kaadu", "beda", "alla", "nehi",
  "नहीं", "नही", "ना", "नको", "नाही", "होइन", "छैन", "मत", "गलत", "ग़लत",
  "இல்லை", "இல்ல", "வேண்டாம்", "வேணாம்", "தப்பு", "இல்லங்க", "இல்லீங்க",
  "కాదు", "లేదు", "వద్దు", "ಇಲ್ಲ", "ಬೇಡ", "ಅಲ್ಲ", "ഇല്ല", "വേണ്ട", "അല്ല",
  "না", "নাহ", "নয়", "নয়", "নহয়", "নাই", "নহয়",
  "ના", "નહીં", "નહિ", "ਨਹੀਂ", "ਨਾ", "ਨਹੀ", "ନା", "ନାହିଁ", "ନାହିଁ",
  "نہیں", "نا", "نئیں", "نه",
]);

export function parseYesNo(text) {
  const words = tokens(text);
  if (!words.length) return null;
  const hasNo = words.some((w) => NO.has(w));
  const hasYes = words.some((w) => YES.has(w));
  if (hasNo) return "no";
  if (hasYes) return "yes";
  // whole-phrase forms
  const t = normalize(text);
  if (/^(ठीक है|that s right|thats right|go ahead|do it|कर दो|பண்ணுங்க|செய்யுங்க)$/.test(t)) return "yes";
  return null;
}

// ---------- numbers ----------

const NUMBER_WORDS = {
  // English
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, eleven: 11, twelve: 12,
  // Hindi / Urdu romanised + Devanagari
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, saat: 7, aath: 8, nau: 9, das: 10,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
  "पहला": 1, "पहले": 1, "दूसरा": 2, "दूसरे": 2, "तीसरा": 3, "चौथा": 4, "पाँचवाँ": 5,
  "दोन": 2, "पाच": 5,
  // Tamil
  onnu: 1, ondru: 1, rendu: 2, irandu: 2, moonu: 3, moondru: 3, naalu: 4, naangu: 4, anju: 5, aindhu: 5,
  "ஒன்று": 1, "ஒண்ணு": 1, "ஒன்னு": 1, "இரண்டு": 2, "ரெண்டு": 2, "மூன்று": 3, "மூணு": 3, "நான்கு": 4, "நாலு": 4,
  "ஐந்து": 5, "அஞ்சு": 5, "ஆறு": 6, "ஏழு": 7, "எட்டு": 8, "ஒன்பது": 9, "பத்து": 10, "முதல்": 1, "முதலாவது": 1, "இரண்டாவது": 2,
  // Telugu, Kannada, Malayalam
  "ఒకటి": 1, "రెండు": 2, "మూడు": 3, "నాలుగు": 4, "ఐదు": 5,
  "ಒಂದು": 1, "ಎರಡು": 2, "ಮೂರು": 3, "ನಾಲ್ಕು": 4, "ಐದು": 5,
  "ഒന്ന്": 1, "രണ്ട്": 2, "മൂന്ന്": 3, "നാല്": 4, "അഞ്ച്": 5,
  // Bengali/Assamese, Gujarati, Punjabi, Odia, Urdu
  "এক": 1, "দুই": 2, "তিন": 3, "চার": 4, "পাঁচ": 5,
  "એક": 1, "બે": 2, "ત્રણ": 3, "ચાર": 4, "પાંચ": 5,
  "ਇੱਕ": 1, "ਦੋ": 2, "ਤਿੰਨ": 3, "ਚਾਰ": 4, "ਪੰਜ": 5,
  "ଏକ": 1, "ଦୁଇ": 2, "ତିନି": 3, "ଚାରି": 4, "ପାଞ୍ଚ": 5,
  "ایک": 1, "دو": 2, "تین": 3, "چار": 4, "پانچ": 5,
};
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };

export function parseNumber(text) {
  const t = normalize(text);
  const digits = t.match(/\d+/);
  if (digits) return Number(digits[0]);
  const words = t.split(" ");
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (EN_TENS[w] !== undefined) {
      const next = NUMBER_WORDS[words[i + 1]];
      return EN_TENS[w] + (next && next < 10 ? next : 0);
    }
    if (NUMBER_WORDS[w] !== undefined) return NUMBER_WORDS[w];
  }
  return null;
}

// ---------- dates ----------

const MONTHS = [
  ["january", "jan", "जनवरी", "ஜனவரி", "ஜனவரி"],
  ["february", "feb", "फ़रवरी", "फरवरी", "பிப்ரவரி"],
  ["march", "mar", "मार्च", "மார்ச்"],
  ["april", "apr", "अप्रैल", "ஏப்ரல்"],
  ["may", "मई", "மே"],
  ["june", "jun", "जून", "ஜூன்"],
  ["july", "jul", "जुलाई", "ஜூலை"],
  ["august", "aug", "अगस्त", "ஆகஸ்ட்"],
  ["september", "sep", "sept", "सितंबर", "सितम्बर", "செப்டம்பர்"],
  ["october", "oct", "अक्टूबर", "அக்டோபர்"],
  ["november", "nov", "नवंबर", "नवम्बर", "நவம்பர்"],
  ["december", "dec", "दिसंबर", "दिसम्बर", "டிசம்பர்"],
];

const DAY = 86_400_000;
const RELATIVE = [
  { words: ["today", "aaj", "आज", "இன்று", "இன்னைக்கு", "இன்னிக்கு"], days: 0 },
  { words: ["yesterday", "நேற்று", "நேத்து", "बीते कल"], days: 1 },
  { words: ["last week", "pichle hafte", "पिछले हफ़्ते", "पिछले हफ्ते", "போன வாரம்", "கடந்த வாரம்", "pona vaaram"], days: 7 },
  { words: ["last month", "pichle mahine", "पिछले महीने", "पिछले माह", "போன மாசம்", "போன மாதம்", "கடந்த மாதம்", "pona maasam", "pona masam"], days: 30 },
  { words: ["last year", "pichle saal", "पिछले साल", "போன வருஷம்", "போன வருடம்", "கடந்த ஆண்டு"], days: 365 },
];
const UNIT_WORDS = [
  { words: ["day", "days", "din", "दिन", "நாள்", "நாட்கள்", "நாளுக்கு", "நாட்களுக்கு"], days: 1 },
  { words: ["week", "weeks", "hafte", "हफ़्ते", "हफ्ते", "सप्ताह", "வாரம்", "வாரங்கள்", "வாரத்துக்கு"], days: 7 },
  { words: ["month", "months", "mahine", "महीने", "महीना", "மாதம்", "மாசம்", "மாதங்கள்", "மாதத்துக்கு"], days: 30 },
  { words: ["year", "years", "saal", "साल", "வருடம்", "வருஷம்", "ஆண்டு"], days: 365 },
];

export function parseDate(text, now = new Date()) {
  const t = normalize(text);
  if (!t) return null;
  let m = t.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return makeDate(+m[1], +m[2], +m[3], false);
  m = t.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) return makeDate(fullYear(+m[3]), +m[2], +m[1], false);

  const monthIndex = MONTHS.findIndex((names) => names.some((n) => keywordHit(t, n)));
  if (monthIndex >= 0) {
    const nums = (t.match(/\d+/g) || []).map(Number);
    const year = nums.find((n) => n > 1900) ?? guessYear(monthIndex, now);
    const day = nums.find((n) => n >= 1 && n <= 31) ?? 15;
    return makeDate(year, monthIndex + 1, day, !nums.some((n) => n >= 1 && n <= 31));
  }

  for (const r of RELATIVE) {
    if (r.words.some((w) => keywordHit(t, w))) return { date: new Date(now - r.days * DAY), approx: r.days >= 7 };
  }
  // "3 days ago" / "3 दिन पहले" / "3 நாள் முன்பு"
  const n = parseNumber(t);
  if (n !== null) {
    const unit = UNIT_WORDS.find((u) => u.words.some((w) => keywordHit(t, w)));
    if (unit) return { date: new Date(now - n * unit.days * DAY), approx: unit.days > 1 };
  }
  return null;
}

function fullYear(y) {
  return y < 100 ? 2000 + y : y;
}
function guessYear(monthIndex, now) {
  return monthIndex > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear();
}
function makeDate(y, mo, d, approx) {
  const date = new Date(y, mo - 1, d);
  if (Number.isNaN(date.getTime()) || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { date, approx };
}

export function daysSince(date, now = new Date()) {
  return Math.floor((now - date) / DAY);
}

// ---------- options, services ----------

// Which words of each group are in the text. A short word inside a longer word of another group does not
// count: Gujarati "ના" (no) must not win over "નામંજૂર" (rejected).
function groupHits(text, groups) {
  const hits = groups.map((words) => [...new Set(words.map(normalize))].filter((k) => keywordHit(text, k)));
  return hits.map((own, i) => own.filter((k) => !hits.some((other, j) => j !== i && other.some((o) => o.length > k.length && o.includes(k)))));
}

export function matchOption(text, options) {
  const hits = groupHits(text, options.map((o) => [...(o.keywords || []), ...Object.values(o.label || {})]));
  const scores = hits.map((own) => own.reduce((sum, k) => sum + (k.includes(" ") ? 2 : 1), 0));
  const best = Math.max(...scores);
  if (best > 0 && scores.filter((s) => s === best).length === 1) return scores.indexOf(best);
  const n = parseNumber(text);
  if (n !== null && n >= 1 && n <= options.length) return n - 1;
  return -1;
}

export function detectServices(text, services) {
  const hits = groupHits(text, services.map((s) => s.keywords));
  return services
    .map((s, i) => ({ service: s, score: hits[i].reduce((sum, k) => sum + (k.includes(" ") ? 3 : 1), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}

// ---------- language ----------

const SCRIPT_RANGES = [
  ["taml", /[஀-௿]/], ["telu", /[ఀ-౿]/], ["knda", /[ಀ-೿]/], ["mlym", /[ഀ-ൿ]/],
  ["gujr", /[઀-૿]/], ["guru", /[਀-੿]/], ["orya", /[଀-୿]/], ["beng", /[ঀ-৿]/],
  ["deva", /[ऀ-ॿ]/], ["arab", /[؀-ۿ]/], ["olck", /[᱐-᱿]/], ["mtei", /[ꯀ-꯿]/],
];

export function detectScript(text) {
  for (const [script, re] of SCRIPT_RANGES) if (re.test(text)) return script;
  return /[a-z]/i.test(text) ? "latn" : null;
}

const SWITCH_WORDS = ["language", "bhasha", "भाषा", "மொழி", "speak", "talk", "बात", "बोलो", "बोलिए", "பேசு", "பேசுங்க", "பேசலாம்", "में", "ভাষা", "భాష", "ಭಾಷೆ", "ഭാഷ", "ભાષા", "ਭਾਸ਼ਾ", "ଭାଷା", "زبان"];

// Returns a language code if the user asked to change language.
export function detectLanguageSwitch(text, languages, { allowBareName = true } = {}) {
  const words = tokens(text);
  if (!words.length || words.length > 6) return null;
  // "Tamil Nadu" is a state, not a language request
  if (/nadu|नाडु|नाडू|நாடு/.test(normalize(text))) return null;
  const named = languages.filter((l) => l.names.some((n) => keywordHit(text, n)));
  if (named.length !== 1) return null;
  const hasSwitchWord = SWITCH_WORDS.some((w) => keywordHit(text, w));
  const bare = words.length <= 2;
  return hasSwitchWord || (allowBareName && bare) ? named[0].code : null;
}

// ---------- commands ----------

const COMMANDS = {
  repeat: ["repeat", "again", "say again", "once more", "फिर से", "दोबारा", "फिर से बोलो", "மறுபடி", "மறுபடியும்", "திரும்ப சொல்லு", "மீண்டும் சொல்லுங்க"],
  slower: ["slow", "slowly", "slower", "धीरे", "धीरे बोलो", "धीरे बोलिए", "மெதுவா", "மெதுவாக", "மெல்ல"],
  restart: ["start again", "start over", "restart", "शुरू से", "फिर से शुरू", "முதல்ல இருந்து", "முதலிலிருந்து", "ஆரம்பத்திலிருந்து"],
};

export function detectCommand(text) {
  if (tokens(text).length > 4) return null;
  for (const [cmd, words] of Object.entries(COMMANDS)) {
    if (words.some((w) => keywordHit(text, w))) return cmd;
  }
  return null;
}

/**
 * Keep only the answer of a spoken sentence: "I live in Chennai" -> "Chennai", "her name is Lakshmi" -> "Lakshmi".
 * English, Hindi and Tamil lead-ins; anything else is kept as spoken.
 */
export function answerOnly(text) {
  const full = String(text || "").trim().replace(/[.!?।]+$/u, "").trim();
  const lead = [
    /^(?:(?:i|we|he|she|they)\s+(?:live|lives|stay|stays|reside|resides|am|are|is)\s+(?:in|at|from)|(?:my|our|his|her|their|the)\s+(?:(?:full|mother's|father's|applicant's)\s+)?(?:name|state|district)\s+is|(?:the\s+)?name\s+is|it\s+is|it's|i\s+am|i'm\s+from)\s+(?:the\s+)?/iu,
    /^(?:(?:मेरा|मेरी|मेरे|उनका|उसका|हमारा)\s+(?:पूरा\s+)?(?:नाम|राज्य|ज़िला|जिला)|(?:मैं|हम)\s+)/u,
    /^(?:(?:என்|என்னுடைய|அவர்|அவருடைய|அம்மா)\s+)?(?:முழுப்\s*)?(?:பெயர்|மாநிலம்|மாவட்டம்)\s+/u,
  ];
  let out = full;
  for (const r of lead) out = out.replace(r, "");
  if (out !== full) out = out.replace(/\s+(?:है|में\s+रहता\s+हूँ|में\s+रहती\s+हूँ|में\s+रहते\s+हैं)$/u, "");
  return out.trim() || full;
}

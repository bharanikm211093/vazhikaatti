// Optional AI layer. The app works fully without it (rule-based understanding for
// English, Hindi and Tamil). When ANTHROPIC_API_KEY is set, Claude is used to:
//   1. understand utterances the rules could not (any of the 22 languages, mixed speech, dialects)
//   2. translate UI and scheme text into languages that have no built-in text yet
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

let client = null;
function getClient() {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  return client;
}

export function aiStatus() {
  return { enabled: Boolean(process.env.ANTHROPIC_API_KEY), model: MODEL };
}

export class AiUnavailableError extends Error {}

function assertEnabled() {
  if (!aiStatus().enabled) throw new AiUnavailableError("key not set");
}

// ---------- 1. Understanding ----------

const InterpretSchema = z.object({
  detected_language: z.string(),
  service_id: z.string(),
  service_alternatives: z.array(z.string()),
  yes_no: z.enum(["yes", "no", "none"]),
  choice_number: z.number().int(),
  value: z.string(),
  date_is_approximate: z.boolean(),
  switch_language_to: z.string(),
  english_meaning: z.string(),
});

const INTERPRET_SYSTEM = `You are the understanding layer of Vazhikaatti, a voice assistant that helps people in India with government schemes and services.
Users speak any of India's 22 scheduled languages or English, often mixed (Tanglish, Hinglish), in dialects, with strong accents. You receive one speech-recognition transcript, which may contain recognition errors, plus what the app is currently waiting for.

Fill every field:
- detected_language: the language code (from the given list) the user is speaking, or "unknown".
- service_id: when the app expects a service, the id of the single best matching service from the given list; "" if none fits or it is unclear. Never invent ids.
- service_alternatives: other plausible service ids when it is ambiguous, else [].
- yes_no: "yes"/"no" if the utterance answers yes or no in ANY language ("hã", "na", "aamaa", "illa", "haan", "nahi", "avunu", "ledu", ...), else "none".
- choice_number: when options are given, the 1-based number of the chosen option, else 0.
- value: for type "text" the cleaned answer (e.g. a person's name or place, in the user's script); for "number" the number in digits; for "date" an ISO date YYYY-MM-DD (resolve relative dates like "last month" from today's date); else "".
- date_is_approximate: true when the date was relative or vague.
- switch_language_to: a language code only if the user explicitly asks to change the language, else "".
- english_meaning: a short English gloss of what the user said.
If you are unsure, prefer the empty / "none" / 0 values: the app will ask again. Never guess sensitive data.`;

export async function interpret({ text, lang, expecting, services, languages }) {
  assertEnabled();
  const payload = {
    today: new Date().toISOString().slice(0, 10),
    utterance: text,
    current_ui_language: lang,
    expecting,
    services,
    language_codes: languages,
  };
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system: INTERPRET_SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(payload) }],
    output_config: { effort: "low", format: zodOutputFormat(InterpretSchema) },
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("no usable interpretation");
  }
  const out = response.parsed_output;
  const ids = new Set(services.map((s) => s.id));
  if (!ids.has(out.service_id)) out.service_id = "";
  out.service_alternatives = out.service_alternatives.filter((id) => ids.has(id));
  return out;
}

// ---------- 2. Translation ----------

const TranslateSchema = z.object({
  translations: z.array(z.object({ key: z.string(), text: z.string() })),
});

const translationCache = new Map(); // `${lang}\u0000${english}` -> translated text

function translateSystem(languageName) {
  return `Translate the given app text from English into ${languageName}, in its native script.
The readers are people in rural and semi-urban India, many with limited literacy: use simple, everyday spoken words, short sentences, and a polite tone.
Keep placeholders in curly braces exactly as they are (for example {lang}, {service}, {date}).
Keep URLs, numbers, rupee amounts and these terms as they are or in their common local spelling: CSC, e-Sevai, PM-KISAN, eKYC, BPL, OTP, PDF, URN, CRS, Aadhaar, SC, ST, OBC.
Return one translation for every key you receive, using the same key.`;
}

async function translateBatch(items, languageName) {
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: translateSystem(languageName),
    messages: [{ role: "user", content: JSON.stringify({ items }) }],
    output_config: { effort: "low", format: zodOutputFormat(TranslateSchema) },
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("no usable translation");
  }
  return response.parsed_output.translations;
}

export async function translate({ lang, languageName, items }) {
  assertEnabled();
  const result = {};
  const missing = [];
  for (const item of items) {
    const cached = translationCache.get(`${lang}\u0000${item.text}`);
    if (cached) result[item.key] = cached;
    else missing.push(item);
  }
  const BATCH = 60;
  const batches = [];
  for (let i = 0; i < missing.length; i += BATCH) batches.push(missing.slice(i, i + BATCH));
  const translated = await Promise.all(batches.map((b) => translateBatch(b, languageName)));
  const english = new Map(missing.map((m) => [m.key, m.text]));
  for (const list of translated) {
    for (const { key, text } of list) {
      if (!english.has(key) || !text) continue;
      result[key] = text;
      translationCache.set(`${lang}\u0000${english.get(key)}`, text);
    }
  }
  return result;
}

export function describeAiError(error) {
  if (error instanceof AiUnavailableError) return { status: 503, message: "key not set" };
  if (error instanceof Anthropic.AuthenticationError) return { status: 502, message: "AI key is invalid" };
  if (error instanceof Anthropic.RateLimitError) return { status: 429, message: "AI service is busy, try again" };
  if (error instanceof Anthropic.BadRequestError) return { status: 502, message: "AI request was rejected" };
  if (error instanceof Anthropic.APIError) return { status: 502, message: `AI service error (${error.status ?? "network"})` };
  return { status: 502, message: "AI could not understand this" };
}

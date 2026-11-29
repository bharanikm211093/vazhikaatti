// Speech-to-text through Wispr Flow (optional). The API key stays on the server; the browser sends
// 16 kHz mono WAV audio (base64) to POST /api/transcribe, and this module forwards it to Wispr Flow's
// REST API (https://api-docs.wisprflow.ai). Without WISPR_API_KEY the app uses the browser's own speech
// recognition instead, so it always starts with no keys.
const WISPR_URL = "https://platform-api.wisprflow.ai/api/v1/dash/api";
const MAX_AUDIO_CHARS = 3_000_000; // ~2.2 MB of WAV, about 70 s at 16 kHz (the UI stops at 20 s)

export function sttStatus() {
  return { provider: process.env.WISPR_API_KEY ? "wispr" : "browser", wispr: Boolean(process.env.WISPR_API_KEY) };
}

// Words people say here that a general model often misspells.
const DICTIONARY = ["Vazhikaatti", "PM-KISAN", "Ayushman Bharat", "Aadhaar", "eKYC", "patta", "chitta", "e-Sevai", "tahsildar", "VAO", "panchayat", "taluk", "ration card", "BPL", "PMFBY", "Udyam", "DigiLocker", "CPGRAMS", "scholarship", "income certificate", "caste certificate", "birth certificate"];

const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });

export function validateTranscribe(body) {
  if (typeof body?.audio !== "string" || body.audio.length < 100 || body.audio.length > MAX_AUDIO_CHARS) return "audio must be base64 WAV (16 kHz mono)";
  if (!/^[A-Za-z0-9+/=]+$/.test(body.audio.slice(0, 200))) return "audio must be base64";
  if (body.lang !== undefined && (typeof body.lang !== "string" || !/^[a-z]{2,3}$/.test(body.lang))) return "lang must be a language code";
  return null;
}

export async function transcribe({ audio, lang }) {
  const key = process.env.WISPR_API_KEY;
  if (!key) throw fail(503, "Wispr Flow key not set");
  // Wispr takes ISO 639-1 (two-letter) hints. Languages without one (e.g. Maithili, Santali) use auto-detect.
  const language = lang && /^[a-z]{2}$/.test(lang) ? [lang] : undefined;
  let res;
  try {
    res = await fetch(WISPR_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ audio, ...(language ? { language } : {}), context: { app: { name: "Vazhikaatti", type: "other" }, dictionary_context: DICTIONARY } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw fail(503, "Speech service is not reachable");
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw fail(502, "Wispr Flow key is invalid");
    if (res.status === 413) throw fail(413, "Recording is too long");
    if (res.status === 429) throw fail(429, "Speech service is busy, try again");
    throw fail(502, "Speech service could not transcribe this");
  }
  const data = await res.json().catch(() => ({}));
  return { text: typeof data.text === "string" ? data.text.trim() : "", language: data.detected_language ?? null, ms: data.total_time ?? null };
}

// Platform logic outside the conversation engine: the scheme eligibility rules engine,
// the knowledge data contract, and the scam-report API validation.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluateSchemes } from "../libs/core/src/lib/eligibility.ts";
import { validateReport, addReport, reportSummary } from "../server/reports.js";

const domains = JSON.parse(fs.readFileSync(new URL("../libs/assets/public/data/domains.json", import.meta.url), "utf8"));
const names = (matches, status) => matches.filter((m) => m.status === status).map((m) => m.scheme.id);

test("eligibility: a 45-year-old BPL farmer with land gets PM-KISAN but not the 18–40 farmer pension", () => {
  const m = evaluateSchemes(domains.schemes, { age: 45, occupation: "farmer", landOwner: true, bpl: true, incomeTaxPayer: false, orgSector: false, gender: "male" });
  const eligible = names(m, "eligible");
  for (const id of ["pm-kisan", "pmfby", "pmjay", "eshram"]) assert.ok(eligible.includes(id), `${id} should be eligible`);
  assert.ok(!m.some((x) => x.scheme.id === "pm-kmy"), "PM-KMY is for ages 18–40");
});

test("eligibility: unknown facts give 'maybe' with the missing questions, never a wrong 'eligible'", () => {
  const m = evaluateSchemes(domains.schemes, { occupation: "farmer" });
  const kisan = m.find((x) => x.scheme.id === "pm-kisan");
  assert.equal(kisan.status, "maybe");
  assert.deepEqual(kisan.missing.sort(), ["incomeTaxPayer", "landOwner"]);
});

test("eligibility: everyone aged 70+ gets Ayushman cover regardless of BPL", () => {
  const m = evaluateSchemes(domains.schemes, { age: 72, bpl: false });
  assert.ok(names(m, "eligible").includes("pmjay"));
});

test("eligibility: a pregnant woman is offered maternity benefit; a man is not", () => {
  assert.ok(names(evaluateSchemes(domains.schemes, { gender: "female", pregnant: true }), "eligible").includes("pmmvy"));
  assert.ok(!evaluateSchemes(domains.schemes, { gender: "male" }).some((x) => x.scheme.id === "pmmvy"));
});

test("data contract: every guide and scheme links to an https source; every domain has guides", () => {
  for (const [id, d] of Object.entries(domains.domains)) {
    assert.ok(d.guides.length > 0, `${id} has guides`);
    for (const g of d.guides) assert.match(g.link ?? "https://", /^https:\/\//, `${id}/${g.id} link`);
  }
  for (const s of domains.schemes) assert.match(s.link, /^https:\/\//, `${s.id} link`);
});

test("scam reports: validation rejects bad input, accepts a minimal report, and the summary counts it", () => {
  assert.match(validateReport({ kind: "nope" }), /kind must be one of/);
  assert.match(validateReport({ kind: "job", note: "x".repeat(601) }), /note/);
  assert.equal(validateReport({ kind: "job" }), null);
  const before = reportSummary().total;
  addReport({ kind: "job", where: "+91 00000 00000" });
  assert.equal(reportSummary().total, before + 1);
  assert.equal(reportSummary().byKind.job >= 1, true);
});

test("speech-to-text: Wispr Flow is optional; requests are validated and need a key", async () => {
  const { sttStatus, validateTranscribe, transcribe } = await import("../server/stt.js");
  delete process.env.WISPR_API_KEY;
  assert.deepEqual(sttStatus(), { provider: "browser", wispr: false });
  assert.match(validateTranscribe({}), /audio/);
  assert.match(validateTranscribe({ audio: "UklGR".repeat(40), lang: "Tamil!" }), /lang/);
  assert.equal(validateTranscribe({ audio: "UklGR".repeat(40), lang: "ta" }), null);
  await assert.rejects(transcribe({ audio: "UklGR".repeat(40), lang: "ta" }), (e) => e.status === 503 && /key not set/.test(e.message));
});

test("hearing: the guess that answers the question wins over the recogniser's first guess", async () => {
  const { Conversation } = await import("../libs/core/src/lib/engine.js");
  const data = JSON.parse(fs.readFileSync(new URL("../libs/assets/public/data/services.json", import.meta.url), "utf8"));
  const c = new Conversation({ data, ai: { enabled: false }, getLang: () => "en", setLang: async () => {} });
  c.start();
  assert.equal(c.bestHeard(["I need a bird certificate", "I need a birth certificate"]), "I need a birth certificate");
  assert.equal(c.bestHeard(["", "hello there"]), "hello there", "no guess fits: keep the first");
  await c.input("birth certificate");
  assert.equal(c.state, "confirmService");
  assert.equal(c.bestHeard(["yet", "yes"]), "yes");
  await c.input("yes");
  assert.equal(c.bestHeard([]), "");
});

test("speaking: symbols become words, and sentences are never split", async () => {
  const { speakable, chunks } = await import("../libs/voice/src/lib/speakable.ts");
  assert.equal(speakable("₹6,000 a year", "en"), "6000 rupees a year");
  assert.equal(speakable("Takes 7–15 days", "en"), "Takes 7 to 15 days");
  assert.equal(speakable("PM-KISAN (farmers) · see https://pmkisan.gov.in", "en"), "PM Kisan, farmers, see");
  assert.equal(speakable("₹5 lakh", "en"), "5 lakh rupees");
  assert.match(speakable("₹50", "ta"), /^50 ரூபாய்$/);
  assert.deepEqual(chunks(["One. Two.", "Three."], 9), ["One. Two.", "Three."]);
});

test("voices: every Indian script can be read, with Edge's voices and with only a Hindi voice", async () => {
  const { voiceForText, scriptOf, toDevanagari, olChikiToDevanagari } = await import("../libs/voice/src/lib/voices.ts");
  const v = (lang) => ({ name: "Microsoft X Online (Natural) " + lang, lang, localService: false, voiceURI: lang });
  const edge = ["en-IN", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "ta-IN", "te-IN", "ur-IN", "ne-NP"].map(v);
  const samples = { hi: "नमस्ते", bn: "নমস্কার", te: "నమస్కారం", ta: "வணக்கம்", gu: "નમસ્તે", kn: "ನಮಸ್ಕಾರ", ml: "നമസ്കാരം", pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", or: "ନମସ୍କାର", as: "নমস্কাৰ", mai: "प्रणाम", kok: "नमस्कार", doi: "नमस्ते", brx: "खुलुमबाय", sa: "नमस्ते", ne: "नमस्ते", ur: "سلام", sd: "سلام", ks: "سلام" };
  for (const [code, text] of Object.entries(samples)) assert.ok(voiceForText(edge, code + "-IN", text), "Edge can read " + code);
  for (const code of ["bn", "te", "ta", "gu", "kn", "ml", "pa", "or", "as"]) {
    const r = voiceForText([v("hi-IN"), v("en-IN")], code + "-IN", samples[code]);
    assert.equal(r.voice.lang, "hi-IN");
    assert.equal(scriptOf(r.text), "deva", code + " converted for the Hindi voice");
  }
  assert.equal(toDevanagari("ਪੰਜਾਬੀ"), "पंजाबी");
  assert.equal(olChikiToDevanagari("ᱥᱟᱱᱛᱟᱲᱤ"), "सान्ताड़ि");
  assert.equal(voiceForText(edge, "sat-IN", "ᱡᱚᱦᱟᱨ").voice.lang, "hi-IN");
  assert.equal(voiceForText(edge, "te-IN", "Which state do you live in?").voice.lang, "en-IN", "English text: English voice");
  assert.equal(voiceForText(edge, "ta-IN", "வணக்கம்").voice.lang, "ta-IN");
  assert.equal(voiceForText([v("en-IN")], "ur-IN", "سلام"), null);
});

test("languages: every shipped language file is complete, keeps placeholders and facts, and is in its own script", async () => {
  const { items, problem } = await import("../tools/translate.mjs");
  const { LANGUAGES, BUILT_IN } = await import("../libs/core/src/lib/i18n.js");
  const dir = new URL("../libs/assets/public/data/lang/", import.meta.url);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => f.replace(".json", "")) : [];
  for (const lang of LANGUAGES.filter((l) => !BUILT_IN.includes(l.code) && files.includes(l.code))) {
    const text = JSON.parse(fs.readFileSync(new URL(lang.code + ".json", dir), "utf8"));
    const wrong = items().map((i) => [i.key, problem(lang, i.text, text[i.key])]).filter(([, p]) => p);
    assert.deepEqual(wrong, [], lang.english);
  }
});

// The conversation engine: a small state machine that turns what the user says
// into the next thing Vazhikaatti says and shows. It never touches the DOM or the
// microphone; it returns "actions" that the app renders and speaks.
import { LANGUAGES, getLanguage, t, L, cachedText } from "./i18n.js";
import {
  parseYesNo, parseNumber, parseDate, daysSince, matchOption, detectServices,
  detectLanguageSwitch, detectCommand, detectScript, keywordHit, normalize,
} from "./nlu.js";

const LOW_CONFIDENCE = 0.6;
const SCRIPT_TO_LANG = { taml: "ta", telu: "te", knda: "kn", mlym: "ml", gujr: "gu", guru: "pa", orya: "or", olck: "sat", mtei: "mni", deva: "hi", beng: "bn", arab: "ur" };

const OCCUPATIONS = [
  { id: "farmer", key: "occFarmer", keywords: ["farmer", "farming", "kisan", "kheti", "किसान", "खेती", "விவசாயி", "விவசாயம்", "రైతు", "ರೈತ", "കർഷകൻ", "কৃষক", "ખેડૂત", "ਕਿਸਾਨ", "କୃଷକ"] },
  { id: "student", key: "occStudent", keywords: ["student", "studying", "padhai", "छात्र", "पढ़ाई", "विद्यार्थी", "மாணவர்", "மாணவி", "படிக்கிறேன்", "విద్యార్థి", "ವಿದ್ಯಾರ್ಥಿ", "വിദ്യാർത്ഥി", "ছাত্র"] },
  { id: "worker", key: "occWorker", keywords: ["daily wage", "labour", "labor", "worker", "mazdoor", "मज़दूर", "मजदूर", "दिहाड़ी", "கூலி", "தினக்கூலி", "கூலி வேலை", "కూలీ", "ಕೂಲಿ", "കൂലി", "মজুর"] },
  { id: "other", key: "occOther", keywords: ["other", "something else", "अन्य", "कुछ और", "வேறு"] },
];

export class Conversation {
  constructor({ data, ai, getLang, setLang, now = () => new Date() }) {
    this.data = data;
    this.services = data.services;
    this.questions = data.questions;
    this.ai = ai; // { enabled, interpret(text, expecting), ensureService(service) }
    this.getLang = getLang;
    this.setLang = setLang;
    this.now = now;
    this.reset();
  }

  reset() {
    this.state = "welcome";
    this.resetCount = (this.resetCount || 0) + 1;
    this.service = null;
    this.candidate = null;
    this.choices = [];
    this.slots = {};
    this.queue = [];
    this.profile = {};
    this.retries = 0;
    this.silences = 0;
    this.pending = null;
    this.editing = null;
    this.eligible = [];
    this.form = null;
    this.have = {};
    this.docIndex = 0;
  }

  /** Who it is for and what has happened so far, then the service's own questions. */
  asks(svc) {
    const skip = { birth_certificate: ["for_whom"], death_certificate: ["for_whom"], pm_kisan: ["applied_before"] }[svc.id] || [];
    return [...["for_whom", "applied_before"].filter((q) => this.questions[q] && !skip.includes(q)), ...svc.questions];
  }

  // ---------- helpers ----------

  get lang() {
    return this.getLang();
  }
  tr(key, vars) {
    return t(this.lang, key, vars);
  }
  txt(obj, key) {
    return L(this.lang, obj, key);
  }
  svcText(svc, field, i) {
    const obj = i === undefined ? svc[field] : svc[field][i];
    return this.txt(obj, `svc.${svc.id}.${field}${i === undefined ? "" : "." + i}`);
  }
  qAsk(id) {
    return this.txt(this.questions[id].ask, `q.${id}.ask`);
  }
  qLabel(id) {
    return this.txt(this.questions[id].label, `q.${id}.label`);
  }
  optLabel(qid, opt) {
    return this.txt(opt.label, `q.${qid}.opt.${opt.id}`);
  }
  serviceName(svc) {
    return this.txt(svc.name, `svc.${svc.id}.name`);
  }
  formatDate(date) {
    try {
      return new Intl.DateTimeFormat(`${this.lang}-IN`, { day: "numeric", month: "long", year: "numeric" }).format(date);
    } catch {
      return date.toDateString();
    }
  }
  display(qid) {
    const slot = this.slots[qid];
    if (!slot) return "";
    const q = this.questions[qid];
    if (q.type === "choice") return this.optLabel(qid, q.options.find((o) => o.id === slot.value));
    if (q.type === "yesno") return this.tr(slot.value);
    if (q.type === "date") {
      const d = this.formatDate(new Date(slot.value));
      return slot.approx ? this.tr("approxDate", { date: d }) : d;
    }
    return String(slot.value);
  }

  yesNoChips() {
    return [{ label: this.tr("yes"), value: "yes" }, { label: this.tr("no"), value: "no" }];
  }
  serviceChips() {
    return this.services.map((s) => ({ label: this.serviceName(s), value: `#svc:${s.id}`, icon: s.id }));
  }
  numberedChips(labels) {
    return labels.map((label, i) => ({ label: `${i + 1}. ${label}`, value: String(i + 1) }));
  }

  /** Words people say for something in their own language (from the language's text file), plus its label. */
  spoken(key, label) {
    return [...String(cachedText(this.lang, `kw.${key}`) || "").split("|"), label].map((w) => w.trim()).filter(Boolean);
  }
  /** Services, with the current language's own words added to their keywords. */
  get heardServices() {
    return this.services.map((s) => ({ ...s, keywords: [...s.keywords, ...this.spoken(`svc.${s.id}`, this.serviceName(s))] }));
  }
  optionsOf(qid) {
    return this.questions[qid].options.map((o) => ({ ...o, keywords: [...o.keywords, ...this.spoken(`opt.${qid}.${o.id}`, this.optLabel(qid, o))] }));
  }
  ruleYesNo(text) {
    const longest = (words) => Math.max(0, ...words.filter((w) => keywordHit(text, w)).map((w) => normalize(w).length));
    const no = longest(this.spoken("no", this.tr("no")));
    const yes = longest(this.spoken("yes", this.tr("yes")));
    if (no || yes) return no >= yes ? "no" : "yes";
    return parseYesNo(text);
  }
  /** Yes/no, and "I have it" / "I don't" for documents. */
  haveDoc(text) {
    const longest = (words) => Math.max(0, ...words.filter((w) => keywordHit(text, w)).map((w) => normalize(w).length));
    const not = longest(this.spoken("haveNot", ""));
    const yes = longest(this.spoken("have", ""));
    if (not || yes) return not >= yes ? "no" : "yes";
    return haveIt(text) ?? this.ruleYesNo(text);
  }

  // ---------- entry points ----------

  start() {
    const out = [];
    this.state = "need";
    say(out, this.tr("welcome"), { show: false });
    out.push({ type: "services", items: this.serviceChips() });
    return out;
  }

  noSpeech() {
    const out = [];
    this.silences += 1;
    if (this.silences === 1) {
      say(out, this.tr("listening"));
    } else {
      say(out, this.tr("tapOption"), { listen: false });
      out.push({ type: "chips", chips: this.chipsForState() }, { type: "stopAuto" });
    }
    return out;
  }

  /** Does this transcript answer what we just asked? Used to choose between the recogniser's guesses. */
  fits(text) {
    if (!text) return false;
    if (detectCommand(text)) return true;
    switch (this.state) {
      case "welcome":
      case "need":
      case "done":
        return detectServices(text, this.heardServices).length > 0;
      case "confirmLang":
      case "heardConfirm":
      case "confirmService":
      case "confirmSummary":
      case "offerForm":
      case "reminderAsk":
      case "eligBpl":
        return Boolean(this.ruleYesNo(text));
      case "docs":
        return Boolean(this.haveDoc(text));
      case "eligAge":
        return parseNumber(text) !== null && parseNumber(text) !== undefined;
      case "eligOcc":
        return OCCUPATIONS.some((o) => o.keywords.some((k) => keywordHit(text, k)));
      case "chooseService":
        return matchOption(text, this.choices.map((s) => ({ id: s.id, label: s.name, keywords: s.keywords }))) >= 0;
      case "question": {
        const q = this.questions[this.queue[0]];
        if (q?.type === "yesno") return Boolean(this.ruleYesNo(text));
        if (q?.type === "number") return parseNumber(text) !== null && parseNumber(text) !== undefined;
        if (q?.type === "date") return Boolean(parseDate(text, this.now()));
        if (q?.type === "choice") return matchOption(text, this.optionsOf(this.queue[0])) >= 0;
        return false; // free text (names, places): trust the recogniser's first guess
      }
      default:
        return false;
    }
  }

  /** The first guess that makes sense here; otherwise the recogniser's own first choice. */
  bestHeard(alternatives) {
    const list = [...new Set(alternatives.map((a) => String(a || "").trim()).filter(Boolean))];
    return list.find((a) => this.fits(a)) ?? list[0] ?? "";
  }

  async input(rawText, { confidence = 0 } = {}) {
    const text = String(rawText || "").trim();
    const out = [];
    if (!text) return this.noSpeech();
    this.silences = 0;

    // Direct taps on a service chip
    if (text.startsWith("#svc:")) {
      const svc = this.services.find((s) => s.id === text.slice(5));
      if (svc) await this.startService(svc, out);
      return out;
    }

    // Voice commands work in every state
    const command = detectCommand(text);
    if (command === "repeat") return [{ type: "repeat" }];
    if (command === "slower") return [{ type: "slower" }, { type: "repeat" }];
    if (command === "restart") {
      this.reset();
      this.state = "need";
      out.push({ type: "progress", done: true });
      say(out, this.tr("askNeed"));
      out.push({ type: "chips", chips: this.serviceChips() });
      return out;
    }

    // "Talk in Odia" / "தமிழ்ல பேசலாம்" — but not while answering a free-text question
    const answeringText = this.state === "question" && this.questions[this.queue[0]]?.type === "text";
    // While answering a free-text question only an explicit request counts ("Tamil language", "தமிழ்ல பேசலாம்").
    const wanted = detectLanguageSwitch(text, LANGUAGES, { allowBareName: !answeringText && this.state !== "question" });
    if (wanted && wanted !== this.lang) return this.changeLanguage(wanted);

    // User started speaking another language (typed or recognised in another script)
    if (["need", "done", "welcome"].includes(this.state) && this.state !== "confirmLang") {
      const scriptLang = SCRIPT_TO_LANG[detectScript(text)];
      if (scriptLang && getLanguage(scriptLang).script !== getLanguage(this.lang).script) {
        this.pending = { text, state: this.state, lang: scriptLang };
        this.state = "confirmLang";
        say(out, `${t(scriptLang, "langConfirm", { lang: getLanguage(scriptLang).native })} / ${this.tr("langConfirm", { lang: getLanguage(scriptLang).native })}`);
        out.push({ type: "chips", chips: this.yesNoChips() });
        return out;
      }
    }

    // Unsure what we heard: read it back instead of guessing
    if (confidence > 0 && confidence < LOW_CONFIDENCE && this.state !== "heardConfirm") {
      this.pending = { text, state: this.state };
      this.state = "heardConfirm";
      say(out, this.tr("heardConfirm", { text }));
      out.push({ type: "chips", chips: this.yesNoChips() });
      return out;
    }

    await this.handle(text, out);
    return out;
  }

  async handle(text, out) {
    switch (this.state) {
      case "welcome":
      case "need":
      case "done":
        return this.onNeed(text, out);
      case "confirmLang":
        return this.onConfirmLang(text, out);
      case "heardConfirm":
        return this.onHeardConfirm(text, out);
      case "confirmService":
        return this.onConfirmService(text, out);
      case "chooseService":
        return this.onChooseService(text, out);
      case "question":
        return this.onQuestion(text, out);
      case "confirmSummary":
        return this.onConfirmSummary(text, out);
      case "docs":
        return this.onDocs(text, out);
      case "offerForm":
        return this.onOfferForm(text, out);
      case "formReview":
        return this.onFormReview(text, out);
      case "editField":
        return this.onEditField(text, out);
      case "eligAge":
      case "eligOcc":
      case "eligBpl":
        return this.onEligibility(text, out);
      case "eligPick":
        return this.onEligPick(text, out);
      case "reminderAsk":
        return this.onReminder(text, out);
      default:
        return this.onNeed(text, out);
    }
  }

  // ---------- understanding with AI fallback ----------

  async yesNo(text, question) {
    const rule = this.ruleYesNo(text);
    if (rule) return rule;
    const ai = await this.askAi(text, { type: "yesno", question });
    return ai && ai.yes_no !== "none" ? ai.yes_no : null;
  }

  async askAi(text, expecting) {
    if (!this.ai?.enabled) return null;
    try {
      return await this.ai.interpret(text, expecting);
    } catch {
      return null;
    }
  }

  // ---------- states ----------

  async onNeed(text, out) {
    this.state = "need";
    let matches = detectServices(text, this.heardServices);
    if (!matches.length) {
      const ai = await this.askAi(text, { type: "service", question: "What does the user need help with?" });
      const ids = ai ? [ai.service_id, ...ai.service_alternatives].filter(Boolean) : [];
      matches = ids.map((id, i) => ({ service: this.services.find((s) => s.id === id), score: ids.length - i })).filter((m) => m.service);
    }
    if (!matches.length) {
      this.retries += 1;
      if (this.retries >= 2) {
        say(out, `${this.tr("unknownService")} ${this.tr("tapOption")}`);
        out.push({ type: "chips", chips: this.serviceChips() });
        this.retries = 0;
      } else {
        say(out, this.tr("retryNeed"));
      }
      return;
    }
    this.retries = 0;
    const top = matches[0].score;
    const tied = matches.filter((m) => m.score === top);
    if (tied.length > 1) {
      this.choices = tied.slice(0, 3).map((m) => m.service);
      this.pending = { text };
      this.state = "chooseService";
      const names = this.choices.map((s, i) => `${i + 1}. ${this.serviceName(s)}`).join(", ");
      say(out, this.tr("chooseBetween", { options: names }));
      out.push({ type: "chips", chips: this.numberedChips(this.choices.map((s) => this.serviceName(s))) });
      return;
    }
    this.candidate = matches[0].service;
    this.pending = { text };
    this.state = "confirmService";
    say(out, this.tr("confirmService", { service: this.serviceName(this.candidate) }));
    out.push({ type: "chips", chips: this.yesNoChips() });
  }

  async onConfirmLang(text, out) {
    const { text: original, state, lang } = this.pending;
    const answer = this.ruleYesNo(text);
    this.state = state;
    if (answer === "yes") {
      await this.switchLanguage(lang, out);
      say(out, this.tr("langSet", { lang: getLanguage(lang).native }));
    }
    if (answer === null) return this.handle(text, out);
    return this.handle(original, out);
  }

  async onHeardConfirm(text, out) {
    const { text: heard, state } = this.pending;
    this.state = state;
    const answer = this.ruleYesNo(text);
    if (answer === "yes") return this.handle(heard, out);
    if (answer === "no") {
      say(out, this.tr("retryNeed"));
      this.reprompt(out, { silent: true });
      return;
    }
    return this.handle(text, out); // they simply said something new
  }

  async onConfirmService(text, out) {
    const answer = await this.yesNo(text, `Do you need help with ${this.candidate.name.en}?`);
    if (answer === "yes") return this.startService(this.candidate, out, this.pending?.text);
    if (answer === "no") {
      this.state = "need";
      say(out, this.tr("retryNeed"));
      return;
    }
    return this.onNeed(text, out); // a fresh description of the need
  }

  async onChooseService(text, out) {
    let index = matchOption(text, this.choices.map((s) => ({ id: s.id, label: s.name, keywords: s.keywords })));
    if (index < 0) {
      const ai = await this.askAi(text, { type: "choice", question: "Which service?", options: this.choices.map((s) => s.name.en) });
      index = ai ? ai.choice_number - 1 : -1;
    }
    if (index >= 0 && index < this.choices.length) return this.startService(this.choices[index], out, this.pending?.text);
    if (this.ruleYesNo(text) === "no") {
      this.state = "need";
      say(out, this.tr("retryNeed"));
      return;
    }
    say(out, this.tr("notUnderstood"));
    out.push({ type: "chips", chips: this.numberedChips(this.choices.map((s) => this.serviceName(s))) });
  }

  async startService(svc, out, firstUtterance = "") {
    // Keep what we already know (state, district, age...) when moving to another service
    const keep = ["state", "district", "applicant_name", "age", "bpl"];
    this.slots = Object.fromEntries(Object.entries(this.slots).filter(([k]) => keep.includes(k)));
    if (this.profile.age !== undefined && !this.slots.age) this.slots.age = { value: this.profile.age };
    if (this.profile.bpl !== undefined && !this.slots.bpl) this.slots.bpl = { value: this.profile.bpl };
    this.service = svc;
    this.prefill(firstUtterance);
    this.have = {};
    this.docIndex = 0;
    this.queue = this.asks(svc).filter((q) => !this.slots[q]);
    this.retries = 0;
    if (this.ai?.ensureService) await this.ai.ensureService(svc).catch(() => {});
    if (this.queue.length) say(out, this.tr("intakeIntro"), { listen: false });
    this.askNext(out);
  }

  // Pick up answers the user already gave in their first sentence ("born at home last month")
  prefill(text) {
    if (!text) return;
    for (const qid of this.asks(this.service)) {
      if (qid === "applied_before" && !/(reject|refus|already applied|waiting|pending|नामंज|खारिज|इंतज|லंबित|நிராகரி|காத்திரு|நிலுவை)/i.test(text)) continue;
      const q = this.questions[qid];
      if (this.slots[qid]) continue;
      if (q.type === "choice") {
        const hits = this.optionsOf(qid).map((o) => o.keywords.some((k) => keywordHit(text, k)));
        if (hits.filter(Boolean).length === 1) this.slots[qid] = { value: q.options[hits.indexOf(true)].id };
      } else if (q.type === "date") {
        const parsed = parseDate(text, this.now());
        if (parsed) this.slots[qid] = { value: parsed.date.toISOString(), approx: parsed.approx };
      } else if (qid === "age" && /(years|year old|saal|साल|वर्ष|வயது|வயசு|ವಯಸ್ಸು|వయస్సు)/.test(normalize(text))) {
        const n = parseNumber(text);
        if (n && n > 0 && n < 120) this.slots.age = { value: n };
      }
    }
  }

  askNext(out) {
    if (!this.queue.length) return this.confirmSummary(out);
    this.state = "question";
    const qid = this.queue[0];
    const q = this.questions[qid];
    const total = this.asks(this.service).length;
    out.push({ type: "progress", step: total - this.queue.length + 1, total, title: this.serviceName(this.service), id: this.service.id });
    say(out, this.qAsk(qid));
    if (q.type === "yesno") out.push({ type: "chips", chips: this.yesNoChips() });
    if (q.type === "choice") out.push({ type: "chips", chips: this.numberedChips(q.options.map((o) => this.optLabel(qid, o))) });
  }

  async parseAnswer(qid, text) {
    const q = this.questions[qid];
    const expecting = { type: q.type, question: q.ask.en, options: (q.options || []).map((o) => o.label.en) };
    if (q.type === "text") {
      const cleaned = text.replace(/^(my name is|name is|it is|it's|मेरा नाम|नाम|என் பெயர்|பெயர்)\s*/i, "").trim();
      return cleaned ? { value: cleaned } : null;
    }
    if (q.type === "yesno") {
      const v = await this.yesNo(text, q.ask.en);
      return v ? { value: v } : null;
    }
    if (q.type === "number") {
      const n = parseNumber(text);
      if (n !== null) return { value: n };
      const ai = await this.askAi(text, expecting);
      const v = ai && parseNumber(ai.value);
      return v !== null && v !== undefined && ai ? { value: v } : null;
    }
    if (q.type === "date") {
      const parsed = parseDate(text, this.now());
      if (parsed) return { value: parsed.date.toISOString(), approx: parsed.approx };
      const ai = await this.askAi(text, expecting);
      if (ai && /^\d{4}-\d{2}-\d{2}$/.test(ai.value)) return { value: new Date(`${ai.value}T12:00:00`).toISOString(), approx: ai.date_is_approximate };
      return null;
    }
    if (q.type === "choice") {
      let index = matchOption(text, this.optionsOf(qid));
      if (index < 0) {
        const ai = await this.askAi(text, expecting);
        index = ai ? ai.choice_number - 1 : -1;
      }
      return index >= 0 && index < q.options.length ? { value: q.options[index].id } : null;
    }
    return null;
  }

  async onQuestion(text, out) {
    const qid = this.queue[0];
    const parsed = await this.parseAnswer(qid, text);
    if (!parsed) {
      this.retries += 1;
      say(out, this.retries >= 2 ? this.tr("noisy") : this.tr("notUnderstood"), { listen: false });
      this.askNext(out);
      return;
    }
    this.retries = 0;
    this.slots[qid] = parsed;
    if (qid === "age") this.profile.age = parsed.value;
    if (qid === "bpl") this.profile.bpl = parsed.value === "yes";
    const type = this.questions[qid].type;
    if (type === "text" || type === "date" || type === "number") say(out, this.tr("gotIt", { value: this.display(qid) }), { listen: false });
    this.queue.shift();
    this.askNext(out);
  }

  // ---------- check we understood, then go through the documents ----------

  confirmSummary(out) {
    this.state = "confirmSummary";
    const facts = this.asks(this.service).filter((q) => this.slots[q]).map((q) => `${this.qLabel(q)}: ${this.display(q)}`).join(", ");
    out.push({ type: "progress", done: true });
    say(out, this.tr("summaryConfirm", { service: this.serviceName(this.service), facts }));
    out.push({ type: "chips", chips: this.yesNoChips() });
  }

  async onConfirmSummary(text, out) {
    const answer = await this.yesNo(text, "Did I understand correctly?");
    if (answer === "yes") {
      say(out, this.tr("docsIntro", { count: String(this.service.documents.length) }), { listen: false });
      return this.askDoc(out);
    }
    if (answer === "no") {
      say(out, this.tr("summaryFix"), { listen: false });
      this.slots = {};
      this.queue = this.asks(this.service);
      return this.askNext(out);
    }
    say(out, this.tr("notUnderstood"), { listen: false });
    this.confirmSummary(out);
  }

  docName(i) {
    return this.svcText(this.service, "documents", i);
  }

  askDoc(out) {
    const total = this.service.documents.length;
    if (this.docIndex >= total) return this.docsDone(out);
    this.state = "docs";
    out.push({ type: "progress", step: this.docIndex + 1, total, title: this.tr("docsLabel"), id: this.service.id });
    say(out, this.tr("docAsk", { n: String(this.docIndex + 1), total: String(total), doc: this.docName(this.docIndex) }));
    out.push({ type: "chips", chips: [...this.yesNoChips(), { label: this.tr("skipDocs"), value: "#docs" }] });
  }

  async onDocs(text, out) {
    if (text === "#docs") {
      const rest = this.service.documents.map((_, i) => i).filter((i) => i >= this.docIndex);
      say(out, this.tr("sayDocs", { docs: rest.map((i) => this.docName(i)).join("; ") }), { listen: false });
      return this.answer(out);
    }
    const answer = this.haveDoc(text) ?? (await this.yesNo(text, `Do you have this document: ${this.service.documents[this.docIndex].en}?`));
    if (!answer) {
      say(out, this.tr("notUnderstood"), { listen: false });
      return this.askDoc(out);
    }
    this.have[this.docIndex] = answer === "yes";
    this.docIndex += 1;
    this.askDoc(out);
  }

  docsDone(out) {
    const missing = Object.entries(this.have).filter(([, ok]) => !ok).map(([i]) => this.docName(Number(i)));
    if (!missing.length) say(out, this.tr("docsAll"), { listen: false });
    else {
      say(out, this.tr("docsMissing", { docs: missing.join("; ") }), { listen: false });
      say(out, this.tr("docsHelp"), { listen: false });
    }
    this.answer(out);
  }

  // ---------- the answer ----------

  personalTips() {
    const svc = this.service;
    const tips = [];
    const before = this.slots.applied_before?.value;
    if (before === "waiting") tips.push(this.tr("tipWaiting"));
    if (before === "rejected") tips.push(this.tr("tipRejected"));
    if (svc.dateRules && this.slots[svc.dateRules.slot]) {
      const days = daysSince(new Date(this.slots[svc.dateRules.slot].value), this.now());
      const i = svc.dateRules.rules.findIndex((r) => days <= r.maxDays);
      if (i >= 0) tips.push(this.txt(svc.dateRules.rules[i].text, `svc.${svc.id}.dateRules.${i}`));
    }
    (svc.tips || []).forEach((tip, i) => {
      const slot = this.slots[tip.when.slot];
      if (!slot) return;
      const v = slot.value;
      const ok =
        (tip.when.equals !== undefined && v === tip.when.equals) ||
        (tip.when.lt !== undefined && v < tip.when.lt) ||
        (tip.when.gte !== undefined && v >= tip.when.gte);
      if (ok) tips.push(this.txt(tip.text, `svc.${svc.id}.tips.${i}`));
    });
    return tips;
  }

  answer(out) {
    const svc = this.service;
    const docs = svc.documents.map((_, i) => this.svcText(svc, "documents", i));
    out.push({ type: "progress", done: true });
    const card = {
      kind: "service",
      id: svc.id,
      title: this.serviceName(svc),
      office: this.svcText(svc, "office"),
      fee: this.svcText(svc, "fee"),
      time: this.svcText(svc, "time"),
      documents: docs,
      steps: svc.steps.map((_, i) => this.svcText(svc, "steps", i)),
      tips: this.personalTips(),
      nextStep: this.svcText(svc, "nextStep"),
      link: svc.link,
      lastVerified: this.data.lastVerified,
      have: Object.fromEntries(Object.entries(this.have).map(([i, ok]) => [docs[i], ok])),
    };
    say(out, this.tr("explainIntro"), { listen: false });
    out.push({ type: "card", card }, { type: "saveResult", card });
    // Explain everything aloud, in order; the same text is on the card, so it is not repeated as messages.
    const aloud = (text) => say(out, text, { listen: false, show: false });
    card.tips.forEach(aloud);
    aloud(this.tr("sayWhere", { office: card.office }));
    aloud(this.tr("sayFee", { fee: card.fee, time: card.time }));
    card.steps.forEach((step, i) => aloud(this.tr("stepSay", { n: String(i + 1), step })));
    aloud(this.tr("nextSay", { next: card.nextStep }));
    this.state = "offerForm";
    say(out, this.tr("offerForm"));
    out.push({ type: "chips", chips: this.yesNoChips() });
  }

  // ---------- the form ----------

  buildForm() {
    const svc = this.service;
    return {
      title: this.serviceName(svc),
      kind: this.tr("formTitle"),
      id: svc.id,
      fields: svc.form.map((f, i) => {
        const label = f.label ? this.txt(f.label, `svc.${svc.id}.form.${i}`) : this.qLabel(f.slot);
        const custom = this.form?.custom?.[i];
        const value = custom ?? (f.slot ? this.display(f.slot) : "");
        return { number: i + 1, label, value, sensitive: Boolean(f.sensitive), slot: f.slot || null };
      }),
      custom: this.form?.custom || {},
      checklist: this.service.documents.map((_, i) => this.svcText(svc, "documents", i)),
      office: this.svcText(svc, "office"),
      nextStep: this.svcText(svc, "nextStep"),
      link: svc.link,
      date: this.formatDate(this.now()),
    };
  }

  showForm(out) {
    this.form = this.buildForm();
    out.push({ type: "form", form: this.form });
    this.state = "formReview";
    say(out, this.tr("formReady"));
    out.push({ type: "chips", chips: this.yesNoChips() });
  }

  async onOfferForm(text, out) {
    const answer = await this.yesNo(text, "Shall I prepare your application form?");
    if (answer === "yes") return this.showForm(out);
    if (answer === "no") return this.startEligibility(out);
    say(out, this.tr("notUnderstood"), { listen: false });
    say(out, this.tr("offerForm"));
    out.push({ type: "chips", chips: this.yesNoChips() });
  }

  async onFormReview(text, out) {
    const n = parseNumber(text);
    const fields = this.form.fields;
    if (n !== null && n >= 1 && n <= fields.length) {
      const field = fields[n - 1];
      if (field.sensitive) {
        say(out, this.tr("sensitiveField", { field: field.label }), { listen: false });
        say(out, this.tr("formReady"));
        return;
      }
      this.editing = field;
      this.state = "editField";
      say(out, this.tr("formFieldChange", { field: field.label }), { listen: false });
      if (field.slot) {
        say(out, this.qAsk(field.slot));
        const q = this.questions[field.slot];
        if (q.type === "yesno") out.push({ type: "chips", chips: this.yesNoChips() });
        if (q.type === "choice") out.push({ type: "chips", chips: this.numberedChips(q.options.map((o) => this.optLabel(field.slot, o))) });
      } else {
        say(out, this.tr("askField", { field: field.label }));
      }
      return;
    }
    const answer = await this.yesNo(text, "Is everything in the form correct?");
    if (answer === "yes") {
      out.push({ type: "formFinal" });
      say(out, this.tr("formDone"), { listen: false });
      return this.startEligibility(out);
    }
    say(out, this.tr("formReady"));
  }

  async onEditField(text, out) {
    const field = this.editing;
    if (field.slot) {
      const parsed = await this.parseAnswer(field.slot, text);
      if (!parsed) {
        say(out, this.tr("notUnderstood"), { listen: false });
        say(out, this.qAsk(field.slot));
        return;
      }
      this.slots[field.slot] = parsed;
    } else {
      this.form.custom[field.number - 1] = text;
    }
    this.editing = null;
    this.showForm(out);
  }

  // ---------- discovering other schemes ----------

  startEligibility(out) {
    if (this.slots.age) this.profile.age = this.slots.age.value;
    if (this.slots.bpl) this.profile.bpl = this.slots.bpl.value === "yes";
    say(out, this.tr("eligIntro"), { listen: false });
    this.nextEligibilityQuestion(out);
  }

  nextEligibilityQuestion(out) {
    if (this.profile.age === undefined) {
      this.state = "eligAge";
      say(out, this.tr("eligAge"));
    } else if (this.profile.occupation === undefined) {
      this.state = "eligOcc";
      say(out, this.tr("eligOcc"));
      out.push({ type: "chips", chips: this.numberedChips(OCCUPATIONS.map((o) => this.tr(o.key))) });
    } else if (this.profile.bpl === undefined) {
      this.state = "eligBpl";
      say(out, this.tr("eligBpl"));
      out.push({ type: "chips", chips: this.yesNoChips() });
    } else {
      this.showEligible(out);
    }
  }

  async onEligibility(text, out) {
    if (this.state === "eligAge") {
      const n = parseNumber(text) ?? parseNumber((await this.askAi(text, { type: "number", question: "How old is the applicant?" }))?.value ?? "");
      if (n === null || n <= 0 || n > 120) return this.retryElig(out);
      this.profile.age = n;
    } else if (this.state === "eligOcc") {
      const options = OCCUPATIONS.map((o) => ({ id: o.id, keywords: o.keywords, label: { [this.lang]: this.tr(o.key) } }));
      let i = matchOption(text, options);
      if (i < 0) {
        const ai = await this.askAi(text, { type: "choice", question: "What work do you do?", options: ["Farmer", "Student", "Daily-wage worker", "Other"] });
        i = ai ? ai.choice_number - 1 : -1;
      }
      if (i < 0 || i >= OCCUPATIONS.length) return this.retryElig(out);
      this.profile.occupation = OCCUPATIONS[i].id;
    } else {
      const answer = await this.yesNo(text, "Do you have a BPL or priority ration card?");
      if (!answer) return this.retryElig(out);
      this.profile.bpl = answer === "yes";
    }
    this.nextEligibilityQuestion(out);
  }

  retryElig(out) {
    say(out, this.tr("notUnderstood"), { listen: false });
    this.nextEligibilityQuestion(out);
  }

  showEligible(out) {
    const p = this.profile;
    const rules = [
      ["old_age_pension", p.age >= 60 && p.bpl],
      ["ayushman_card", p.age >= 70 || p.bpl],
      ["pm_kisan", p.occupation === "farmer"],
      ["scholarship", p.occupation === "student"],
      ["income_certificate", p.occupation === "student"],
      ["ration_card", !p.bpl],
    ];
    this.eligible = rules
      .filter(([id, ok]) => ok && id !== this.service?.id)
      .map(([id]) => this.services.find((s) => s.id === id))
      .slice(0, 3);
    if (!this.eligible.length) {
      say(out, this.tr("eligNone"), { listen: false });
      return this.askReminder(out);
    }
    const names = this.eligible.map((s) => this.serviceName(s));
    out.push({ type: "card", card: { kind: "eligible", title: this.tr("eligibleTitle"), items: this.eligible.map((s, i) => ({ id: s.id, name: this.serviceName(s), value: String(i + 1) })) } });
    this.state = "eligPick";
    say(out, this.tr("eligResult", { list: names.map((n, i) => `${i + 1}. ${n}`).join(", ") }));
    out.push({ type: "chips", chips: [...this.numberedChips(names), { label: this.tr("no"), value: "no" }] });
  }

  async onEligPick(text, out) {
    const n = parseNumber(text);
    if (n !== null && n >= 1 && n <= this.eligible.length) return this.startService(this.eligible[n - 1], out);
    const answer = this.ruleYesNo(text);
    if (answer === "no") return this.askReminder(out);
    const matches = detectServices(text, this.eligible);
    if (matches.length) return this.startService(matches[0].service, out);
    return this.askReminder(out);
  }

  askReminder(out) {
    this.state = "reminderAsk";
    say(out, this.tr("reminderAsk"));
    out.push({ type: "chips", chips: this.yesNoChips() });
  }

  async onReminder(text, out) {
    const answer = await this.yesNo(text, "Shall I remind you in 3 days?");
    if (answer === "yes" && this.service) {
      const due = new Date(this.now().getTime() + 3 * 86_400_000);
      out.push({ type: "reminder", reminder: { due: due.toISOString(), text: this.svcText(this.service, "nextStep"), service: this.serviceName(this.service) } });
      say(out, this.tr("reminderSet", { date: this.formatDate(due) }), { listen: false });
    }
    if (!answer) {
      say(out, this.tr("notUnderstood"), { listen: false });
      return this.askReminder(out);
    }
    this.state = "done";
    say(out, this.tr("bye"), { listen: false });
    out.push({ type: "chips", chips: this.serviceChips() }, { type: "stopAuto" });
  }

  // ---------- language ----------

  async switchLanguage(code, out) {
    await this.setLang(code);
    out.push({ type: "language", code });
    if (this.service && this.ai?.ensureService) await this.ai.ensureService(this.service).catch(() => {});
  }

  async changeLanguage(code) {
    const out = [];
    await this.switchLanguage(code, out);
    say(out, this.tr("langSet", { lang: getLanguage(code).native }), { listen: false });
    this.reprompt(out);
    return out;
  }

  // ---------- re-asking after a language switch or "no, that's not what I said" ----------

  reprompt(out, { silent = false } = {}) {
    switch (this.state) {
      case "question":
        return this.askNext(out);
      case "confirmService":
        say(out, this.tr("confirmService", { service: this.serviceName(this.candidate) }));
        return out.push({ type: "chips", chips: this.yesNoChips() });
      case "confirmSummary":
        return this.confirmSummary(out);
      case "docs":
        return this.askDoc(out);
      case "offerForm":
        say(out, this.tr("offerForm"));
        return out.push({ type: "chips", chips: this.yesNoChips() });
      case "formReview":
        return this.showForm(out);
      case "eligAge":
      case "eligOcc":
      case "eligBpl":
        return this.nextEligibilityQuestion(out);
      case "reminderAsk":
        return this.askReminder(out);
      default:
        this.state = "need";
        if (!silent) say(out, this.tr("askNeed"));
        return out.push({ type: "chips", chips: this.serviceChips() });
    }
  }

  chipsForState() {
    if (this.state === "question") {
      const q = this.questions[this.queue[0]];
      if (q.type === "yesno") return this.yesNoChips();
      if (q.type === "choice") return this.numberedChips(q.options.map((o) => this.optLabel(this.queue[0], o)));
      return [];
    }
    if (["confirmService", "confirmSummary", "docs", "offerForm", "formReview", "eligBpl", "reminderAsk", "confirmLang", "heardConfirm"].includes(this.state)) return this.yesNoChips();
    if (this.state === "eligOcc") return this.numberedChips(OCCUPATIONS.map((o) => this.tr(o.key)));
    if (this.state === "chooseService") return this.numberedChips(this.choices.map((s) => this.serviceName(s)));
    if (this.state === "eligPick") return this.numberedChips(this.eligible.map((s) => this.serviceName(s)));
    return this.serviceChips();
  }
}

/** "I have it" / "don't have" said without a plain yes or no. */
function haveIt(text) {
  if (/(don'?t have|do not have|not with me|no i|missing|lost|नहीं|नही|இல்ல|లేదు|ಇಲ್ಲ|ഇല്ല|নেই|નથી|ਨਹੀਂ|ନାହିଁ|నహీ)/i.test(text)) return "no";
  if (/(i have|have it|got it|with me|है|மிருக்கு|இருக்கு|இருக்கிறது|உள்ளது|ఉంది|ಇದೆ|ഉണ്ട്|আছে|છે|ਹੈ|ଅଛି)/i.test(text)) return "yes";
  return null;
}

function say(out, text, { listen = true, show = true } = {}) {
  out.push({ type: "say", text, listen, show });
}

// Everything that needs translating for a language without built-in text.
export function uiItems(STR_EN, data) {
  const items = Object.entries(STR_EN).map(([key, text]) => ({ key: `ui.${key}`, text }));
  for (const [qid, q] of Object.entries(data.questions)) {
    items.push({ key: `q.${qid}.ask`, text: q.ask.en }, { key: `q.${qid}.label`, text: q.label.en });
    (q.options || []).forEach((o) => items.push({ key: `q.${qid}.opt.${o.id}`, text: o.label.en }));
  }
  data.services.forEach((s) => items.push({ key: `svc.${s.id}.name`, text: s.name.en }));
  return items;
}

export function serviceItems(svc) {
  const items = [];
  for (const field of ["office", "fee", "time", "nextStep"]) items.push({ key: `svc.${svc.id}.${field}`, text: svc[field].en });
  svc.documents.forEach((d, i) => items.push({ key: `svc.${svc.id}.documents.${i}`, text: d.en }));
  svc.steps.forEach((d, i) => items.push({ key: `svc.${svc.id}.steps.${i}`, text: d.en }));
  (svc.tips || []).forEach((tip, i) => items.push({ key: `svc.${svc.id}.tips.${i}`, text: tip.text.en }));
  (svc.dateRules?.rules || []).forEach((r, i) => items.push({ key: `svc.${svc.id}.dateRules.${i}`, text: r.text.en }));
  svc.form.forEach((f, i) => f.label && items.push({ key: `svc.${svc.id}.form.${i}`, text: f.label.en }));
  return items;
}

// Whole conversations, every service, every language: answers are given in the words a speaker of that
// language would use, and everything the assistant says must be in that language's own script.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Conversation } from "../libs/core/src/lib/engine.js";
import { LANGUAGES, BUILT_IN, STR, storeTranslations, cachedText } from "../libs/core/src/lib/i18n.js";
import { scriptOf } from "../libs/voice/src/lib/voices.ts";
import { misheard } from "../tools/check-speech.mjs";

const data = JSON.parse(fs.readFileSync(new URL("../libs/assets/public/data/services.json", import.meta.url), "utf8"));
const file = (code) => new URL(`../libs/assets/public/data/lang/${code}.json`, import.meta.url);
const spoken = (code, key, fallback) => (cachedText(code, "kw." + key) || "").split("|")[0] || fallback;

test("the spoken-phrase checker really fails when two answers sound the same", () => {
  const te = JSON.parse(fs.readFileSync(file("te"), "utf8"));
  const broken = { ...te, "kw.opt.for_whom.other": te["kw.opt.for_whom.self"] };
  assert.ok(misheard("te", broken).length > 0);
  storeTranslations("te", te);
});

for (const lang of LANGUAGES) {
  test(`${lang.english}: all 10 services, start to finish, in ${lang.native}`, async () => {
    const code = lang.code;
    if (!BUILT_IN.includes(code)) {
      const text = JSON.parse(fs.readFileSync(file(code), "utf8"));
      assert.deepEqual(misheard(code, text), [], "spoken phrases are understood");
      storeTranslations(code, text);
    }
    const yes = spoken(code, "yes", STR[code]?.yes);
    const no = spoken(code, "no", STR[code]?.no);
    for (const svc of data.services) {
      const c = new Conversation({ data, ai: { enabled: false }, getLang: () => code, setLang: async () => {}, now: () => new Date("2026-11-30T10:00:00") });
      const said = [];
      const hear = async (text) => {
        const out = await c.input(text);
        said.push(...out.filter((a) => a.type === "say").map((a) => a.text));
        return out;
      };
      said.push(...c.start().filter((a) => a.type === "say").map((a) => a.text));
      await hear(spoken(code, `svc.${svc.id}`, c.serviceName(svc)));
      assert.equal(c.state, "confirmService", `${svc.id}: understood`);
      await hear(yes);
      for (let i = 0; c.state === "question" && i < 12; i++) {
        const qid = c.queue[0];
        const q = data.questions[qid];
        const before = c.queue.length;
        const o = q.options?.[0];
        await hear(o ? spoken(code, `opt.${qid}.${o.id}`, c.optLabel(qid, o)) : q.type === "yesno" ? no : q.type === "number" ? "65" : q.type === "date" ? "10/11/2026" : c.serviceName(svc));
        assert.ok(c.queue.length < before || c.state !== "question", `${svc.id}: answer to ${qid} understood`);
      }
      assert.equal(c.state, "confirmSummary", svc.id);
      let out = await hear(yes);
      for (let i = 0; c.state === "docs" && i < 12; i++) out = await hear(i ? spoken(code, "have", yes) : spoken(code, "haveNot", no));
      assert.equal(c.state, "offerForm", svc.id);
      const card = out.find((a) => a.type === "card").card;
      assert.equal(Object.values(card.have).filter((x) => !x).length, 1, `${svc.id}: one missing document`);
      for (const step of card.steps) assert.ok(said.some((s) => s.includes(step)), `${svc.id}: step spoken`);
      await hear(yes);
      for (const s of said) assert.ok(code === "en" ? scriptOf(s) === "latn" : scriptOf(s) !== "latn", `${svc.id}: still English -> ${s.slice(0, 80)}`);
    }
  });
}

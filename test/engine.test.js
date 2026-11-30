// Runs whole conversations through the engine without a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Conversation } from "../libs/core/src/lib/engine.js";

const data = JSON.parse(fs.readFileSync(new URL("../libs/assets/public/data/services.json", import.meta.url), "utf8"));
const NOW = new Date("2026-11-27T10:00:00");

function make(lang = "en") {
  let current = lang;
  const c = new Conversation({ data, ai: { enabled: false }, getLang: () => current, setLang: async (l) => { current = l; }, now: () => NOW });
  c.start();
  return { c, lang: () => current };
}
const said = (actions) => actions.filter((a) => a.type === "say").map((a) => a.text).join(" | ");
const find = (actions, type) => actions.find((a) => a.type === type);

// After the questions: confirm the summary, then say whether we have each document. Returns the final actions.
async function finish(c, yes = "yes", docAnswers = []) {
  assert.equal(c.state, "confirmSummary");
  let out = await c.input(yes);
  for (let i = 0; c.state === "docs"; i++) out = await c.input(docAnswers[i] ?? yes);
  return out;
}

test("Tamil speaker: birth certificate, home birth last month, prefilled from first sentence", async () => {
  const { c } = make("ta");
  let out = await c.input("என் குழந்தை போன மாசம் வீட்ல பொறந்துச்சு, பிறப்புச் சான்றிதழ் எப்படி வாங்குறது?");
  assert.equal(c.state, "confirmService");
  assert.match(said(out), /பிறப்புச் சான்றிதழ்/);
  out = await c.input("ஆமா");
  assert.equal(c.slots.birth_place.value, "home");          // picked up "வீட்ல"
  assert.ok(c.slots.date_of_birth.approx);                   // picked up "போன மாசம்"
  assert.deepEqual(c.queue, ["applied_before", "state", "district", "mother_name"]);
  await c.input("இல்லை");                                    // not applied yet
  await c.input("தமிழ்நாடு");                                 // must NOT switch language
  assert.equal(c.slots.state.value, "தமிழ்நாடு");
  await c.input("மதுரை");
  out = await c.input("லட்சுமி");
  assert.match(said(out), /லட்சுமி/);                         // reads the summary back
  out = await finish(c, "ஆமா");
  const card = find(out, "card").card;
  assert.ok(card.tips.some((t) => t.includes("தாமதக் கட்டணம்")), "late-fee advice for a birth ~30 days ago");
  assert.equal(c.state, "offerForm");
  out = await c.input("சரி");
  assert.equal(c.state, "formReview");
  const form = find(out, "form").form;
  assert.equal(form.fields.find((f) => f.slot === "mother_name").value, "லட்சுமி");
});

test("Odia 'hã' / 'ନା' answers work while UI is English", async () => {
  const { c } = make("en");
  await c.input("pension for my father");
  assert.equal(c.state, "confirmService");
  await c.input("hã");
  assert.equal(c.state, "question");
  assert.equal(c.slots.for_whom.value, "family");             // picked up "my father"
  await c.input("not yet");
  await c.input("Odisha"); await c.input("Cuttack"); await c.input("Ramesh Das");
  await c.input("sixty five");
  assert.equal(c.slots.age.value, 65);
  await c.input("ନା");                                        // Odia "no" to BPL card
  assert.equal(c.slots.bpl.value, "no");
  const out = await finish(c, "hã");
  assert.ok(find(out, "card").card.tips.some((t) => /BPL/.test(t)));
});

test("Hindi farmer whose PM-KISAN money stopped gets the four reasons", async () => {
  const { c } = make("hi");
  await c.input("PM kisan ka paisa nahi aaya");
  await c.input("हाँ");
  await c.input("अपने लिए");
  await c.input("बिहार"); await c.input("गया");
  assert.equal(c.slots.kisan_need.value, "stopped");          // understood from the first sentence
  await c.input("हाँ");                                         // land is in my name
  const out = await finish(c, "हाँ");
  const tips = find(out, "card").card.tips.join(" ");
  assert.match(tips, /eKYC/);
});

test("unclear answers re-ask, then show options; low confidence is read back", async () => {
  const { c } = make("en");
  await c.input("ration card");
  await c.input("yes");
  await c.input("myself"); await c.input("not yet");
  let out = await c.input("Kerala", { confidence: 0.3 });
  assert.equal(c.state, "heardConfirm");
  assert.match(said(out), /Kerala/);
  await c.input("yes");
  assert.equal(c.slots.state.value, "Kerala");
  await c.input("Ernakulam"); await c.input("Anitha");
  out = await c.input("blah");
  assert.equal(c.state, "question");
  out = await c.input("blah blah");
  assert.match(said(out), /noisy/);
});

test("switching language mid-conversation re-asks in the new language", async () => {
  const { c, lang } = make("en");
  await c.input("income certificate");
  await c.input("yes");
  const out = await c.input("Tamil la pesalaam, Tamil language");
  assert.equal(lang(), "ta");
  assert.match(said(out), /இது யாருக்கு/);
});

test("form review: sensitive fields are never asked by voice; editing a field works", async () => {
  const { c } = make("en");
  await c.input("aadhaar address change");
  await c.input("yes");
  for (const a of ["1", "1", "Tamil Nadu", "Chennai", "yes", "no"]) await c.input(a);
  await finish(c);
  await c.input("yes"); // prepare form
  let out = await c.input("2"); // Aadhaar number
  assert.match(said(out), /by hand/);
  out = await c.input("3"); // new address (free text)
  assert.equal(c.state, "editField");
  out = await c.input("12 Gandhi Street, Chennai");
  assert.equal(find(out, "form").form.fields[2].value, "12 Gandhi Street, Chennai");
});

test("eligibility discovery suggests other schemes and sets a reminder", async () => {
  const { c } = make("en");
  await c.input("scholarship");
  await c.input("yes");
  for (const a of ["2", "1", "Assam", "Kamrup", "3", "1"]) await c.input(a);
  await finish(c);
  await c.input("no"); // no form
  assert.equal(c.state, "eligAge");
  await c.input("19");
  await c.input("student");
  let out = await c.input("no"); // no BPL card
  assert.equal(c.state, "eligPick");
  assert.match(said(out), /Income certificate/);
  out = await c.input("no");
  assert.equal(c.state, "reminderAsk");
  out = await c.input("yes");
  assert.ok(find(out, "reminder"));
  assert.equal(c.state, "done");
});

test("commands: repeat, slower, start over", async () => {
  const { c } = make("hi");
  assert.equal((await c.input("फिर से"))[0].type, "repeat");
  assert.equal((await c.input("धीरे बोलिए"))[0].type, "slower");
  await c.input("ration card"); await c.input("yes");
  await c.input("start over");
  assert.equal(c.state, "need");
});

test("guided flow: asks first, confirms, checks every document, then explains every step aloud", async () => {
  const { c } = make("en");
  await c.input("income certificate");
  let out = await c.input("yes");
  assert.match(said(out), /Who is this for/);
  for (const a of ["for my daughter", "it was rejected", "Kerala", "Kollam", "Anitha"]) await c.input(a);
  out = await c.input("1");
  assert.match(said(out), /Let me check I understood.*Family member.*rejected.*Kerala.*Kollam.*Anitha/);
  out = await c.input("yes");
  assert.match(said(out), /Document 1 of 5: Aadhaar card/);
  out = await c.input("I don't have it");
  assert.match(said(out), /Document 2 of 5/);
  for (let i = 0; i < 3; i++) out = await c.input("yes I have it");
  out = await c.input("yes");
  assert.match(said(out), /You still need: Aadhaar card/);
  const card = find(out, "card").card;
  assert.equal(card.have["Aadhaar card"], false);
  assert.ok(card.tips.some((t) => /reason in writing/.test(t)));
  for (const step of card.steps) assert.ok(said(out).includes(step), "spoken: " + step);
  assert.ok(said(out).includes(card.office) && said(out).includes(card.fee) && said(out).includes(card.nextStep));
  assert.equal(c.state, "offerForm");
});

test("guided flow: 'no' to the summary asks again; documents can be read together", async () => {
  const { c } = make("ta");
  await c.input("வருமானச் சான்றிதழ்");
  await c.input("ஆமா");
  for (const a of ["1", "1", "தமிழ்நாடு", "மதுரை", "முருகன்", "1"]) await c.input(a);
  await c.input("இல்லை");
  assert.equal(c.state, "question");
  for (const a of ["1", "1", "தமிழ்நாடு", "சேலம்", "முருகன்", "1"]) await c.input(a);
  await c.input("ஆமா");
  const out = await c.input("#docs");
  assert.ok(find(out, "card"));
  assert.match(said(out), /எடுத்துச் செல்லுங்கள்/);
});

test("late registration follows the law in force since 1 October 2026", async () => {
  const birth = data.services.find((x) => x.id === "birth_certificate").dateRules.rules;
  const rule = (days) => birth.find((x) => days <= x.maxDays).text.en;
  assert.match(rule(10), /free/);
  assert.match(rule(500), /District Magistrate/);
  assert.match(rule(800), /Judicial Magistrate/);
});

test("'have you applied already?' understands full sentences, not only the option words", async () => {
  const { Conversation } = await import("../libs/core/src/lib/engine.js");
  const fs = await import("node:fs");
  const data = JSON.parse(fs.readFileSync(new URL("../libs/assets/public/data/services.json", import.meta.url), "utf8"));
  for (const [said, id] of [["We have not applied yet", "no"], ["we haven't applied", "no"], ["no we didn't apply", "no"], ["yes we have applied", "waiting"], ["it was rejected", "rejected"]]) {
    const c = new Conversation({ data, ai: { enabled: false }, getLang: () => "en", setLang: async () => {}, now: () => new Date("2026-11-30T10:00:00") });
    c.start();
    await c.input("My mother needs the old age pension");
    await c.input("yes");
    await c.input(said);
    assert.equal(c.slots.applied_before?.value ?? c.slots.applied_before, id, said);
  }
});

test("a spoken sentence leaves only the answer on the form", async () => {
  const { answerOnly } = await import("../libs/core/src/lib/nlu.js");
  for (const [said, kept] of [
    ["I live in Chennai", "Chennai"], ["we live in Tamil Nadu.", "Tamil Nadu"], ["her name is Lakshmi", "Lakshmi"], ["My mother's name is Lakshmi", "Lakshmi"], ["it's Madurai", "Madurai"],
    ["Coimbatore", "Coimbatore"], ["Lakshmi Murugan", "Lakshmi Murugan"], ["Isha", "Isha"], ["The Nilgiris", "The Nilgiris"],
    ["मेरा नाम लक्ष्मी है", "लक्ष्मी"], ["हम चेन्नई में रहते हैं", "चेन्नई"], ["हेमा", "हेमा"], ["என் பெயர் லட்சுமி", "லட்சுமி"], ["என் மாவட்டம் சென்னை", "சென்னை"], ["பெயரன்", "பெயரன்"], ["my name is", "my name is"],
  ]) assert.equal(answerOnly(said), kept, said);
});

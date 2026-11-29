#!/usr/bin/env node
// Says every spoken phrase of every language to the conversation engine and checks it is understood as intended.
//   node tools/check-speech.mjs          report
//   node tools/check-speech.mjs --fix    drop phrases that could be mistaken for something else
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Conversation } from '../libs/core/src/lib/engine.js';
import { LANGUAGES, BUILT_IN, storeTranslations } from '../libs/core/src/lib/i18n.js';
import { detectServices, matchOption } from '../libs/core/src/lib/nlu.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'libs/assets/public/data/lang');
const data = JSON.parse(fs.readFileSync(path.join(root, 'libs/assets/public/data/services.json'), 'utf8'));

export function misheard(code, text) {
  storeTranslations(code, text);
  const c = new Conversation({ data, ai: { enabled: false }, getLang: () => code, setLang: async () => {} });
  const wrong = [];
  for (const [key, value] of Object.entries(text)) {
    if (!key.startsWith('kw.')) continue;
    for (const phrase of value.split('|').map((x) => x.trim()).filter(Boolean)) {
      let ok;
      if (key.startsWith('kw.svc.')) {
        const m = detectServices(phrase, c.heardServices);
        ok = m[0]?.service.id === key.slice(7) && (m[1]?.score ?? -1) < m[0].score;
      } else if (key.startsWith('kw.opt.')) {
        const [, , q, id] = key.split('.');
        ok = matchOption(phrase, c.optionsOf(q)) === data.questions[q].options.findIndex((o) => o.id === id);
      } else if (key === 'kw.yes' || key === 'kw.no') ok = c.ruleYesNo(phrase) === key.slice(3);
      else ok = c.haveDoc(phrase) === (key === 'kw.have' ? 'yes' : 'no');
      if (!ok) wrong.push([key, phrase]);
    }
  }
  return wrong;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fix = process.argv.includes('--fix');
  for (const lang of LANGUAGES.filter((l) => !BUILT_IN.includes(l.code))) {
    const file = path.join(dir, `${lang.code}.json`);
    if (!fs.existsSync(file)) continue;
    const text = JSON.parse(fs.readFileSync(file, 'utf8'));
    const total = Object.entries(text).filter(([k]) => k.startsWith('kw.')).reduce((n, [, v]) => n + v.split('|').length, 0);
    let wrong = misheard(lang.code, text);
    const first = wrong.length;
    for (let round = 0; fix && wrong.length && round < 8; round++) {
      for (const [key, phrase] of wrong) text[key] = text[key].split('|').map((x) => x.trim()).filter((x) => x !== phrase).join('|');
      wrong = misheard(lang.code, text);
    }
    if (fix) fs.writeFileSync(file, JSON.stringify(text, null, 1) + '\n');
    const empty = Object.entries(text).filter(([k, v]) => k.startsWith('kw.') && !v).map(([k]) => k);
    console.log(lang.english.padEnd(10), `${total} phrases, ${first} could be misheard${fix ? `, ${wrong.length} left` : ''}${empty.length ? '  no own words left for: ' + empty.join(' ') : ''}`);
  }
}

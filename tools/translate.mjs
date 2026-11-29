#!/usr/bin/env node
// Builds the ready-made text for every language without built-in text: libs/assets/public/data/lang/<code>.json
//   node --env-file=.env tools/translate.mjs            all languages (only what is missing)
//   node --env-file=.env tools/translate.mjs te kn      only these
// Needs ANTHROPIC_API_KEY once, on the developer's machine; the app then needs no key for this text.
// Every translation is checked: placeholders like {service} kept, and written in the language's own script.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILT_IN, LANGUAGES, STR } from '../libs/core/src/lib/i18n.js';
import { serviceItems, uiItems } from '../libs/core/src/lib/engine.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'libs/assets/public/data/services.json'), 'utf8'));
const chrome = fs.readFileSync(path.join(root, 'libs/core/src/lib/ui-strings.ts'), 'utf8');
const enBlock = chrome.slice(chrome.indexOf('const en = {'), chrome.indexOf('export type UiKey'));
const { DOMAINS } = await import('../libs/core/src/lib/domains.ts');

/** Everything shown or spoken, plus ("kw.") the words people say, separated by "|". */
export const items = () => [
  ...uiItems(STR.en, data),
  ...data.services.flatMap((s) => serviceItems(s)),
  ...[...enBlock.matchAll(/^ {2}(\w+): (?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"),$/gm)].map(([, key, a, b]) => ({ key: `chrome.${key}`, text: a ?? b })),
  ...DOMAINS.flatMap((d) => [{ key: `dom.${d.id}.name`, text: d.name.en }, { key: `dom.${d.id}.blurb`, text: d.blurb.en }]),
  { key: 'kw.yes', text: 'yes|yes it is|correct|okay' },
  { key: 'kw.no', text: 'no|not correct|not needed' },
  { key: 'kw.have', text: 'I have it|it is with me' },
  { key: 'kw.haveNot', text: "I don't have it|not with me|lost" },
  ...data.services.map((s) => ({ key: `kw.svc.${s.id}`, text: s.keywords.filter((k) => /^[\x20-\x7e]+$/.test(k)).slice(0, 6).join('|') || s.name.en })),
  ...Object.entries(data.questions).filter(([, q]) => q.options).flatMap(([id, q]) => q.options.map((o) => ({ key: `kw.opt.${id}.${o.id}`, text: o.keywords.filter((k) => /^[\x20-\x7e]+$/.test(k)).slice(0, 5).join('|') || o.label.en }))),
];

const SCRIPT = { deva: /[\u0900-\u097f]/, beng: /[\u0980-\u09ff]/, guru: /[\u0a00-\u0a7f]/, gujr: /[\u0a80-\u0aff]/, orya: /[\u0b00-\u0b7f]/, taml: /[\u0b80-\u0bff]/, telu: /[\u0c00-\u0c7f]/, knda: /[\u0c80-\u0cff]/, mlym: /[\u0d00-\u0d7f]/, arab: /[\u0600-\u077f]/, olck: /[\u1c50-\u1c7f]/, mtei: /[\uabc0-\uabff\u0980-\u09ff]/ };
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

/** null if fine, otherwise what is wrong */
export function problem(lang, source, text) {
  if (!text || !text.trim()) return 'empty';
  if (holes(source) !== holes(text)) return 'placeholders changed';
  const words = source.replace(/\{\w+\}/g, '').replace(/[^A-Za-z]/g, '');
  if (words.length > 12 && !SCRIPT[lang.script].test(text)) return 'not in ' + lang.script;
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('ANTHROPIC_API_KEY is not set. Put it in .env and run: node --env-file=.env tools/translate.mjs');
    process.exit(1);
  }
  const { translate } = await import('../server/ai.js');
  const only = process.argv.slice(2);
  const dir = path.join(root, 'libs/assets/public/data/lang');
  fs.mkdirSync(dir, { recursive: true });
  let bad = 0;
  for (const lang of LANGUAGES.filter((l) => !BUILT_IN.includes(l.code) && (!only.length || only.includes(l.code)))) {
    const file = path.join(dir, `${lang.code}.json`);
    const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    for (let attempt = 0; attempt < 3; attempt++) {
      const todo = items().filter((i) => problem(lang, i.text, done[i.key]));
      if (!todo.length) break;
      console.log(`${lang.english}: translating ${todo.length}`);
      const out = await translate({ lang: lang.code, languageName: lang.english, items: todo });
      for (const i of todo) if (!problem(lang, i.text, out[i.key])) done[i.key] = out[i.key];
      fs.writeFileSync(file, JSON.stringify(done, null, 1) + '\n');
    }
    const left = items().filter((i) => problem(lang, i.text, done[i.key]));
    bad += left.length;
    console.log(`${lang.english}: ${items().length - left.length}/${items().length} ready`);
  }
  process.exit(bad ? 2 : 0);
}

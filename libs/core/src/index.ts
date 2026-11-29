// @vk/core: conversation engine, multilingual understanding, languages, data contracts.
// engine.js, nlu.js and i18n.js are framework-free and also run headless in Node tests.
export { Conversation, uiItems, serviceItems } from './lib/engine.js';
export * from './lib/nlu.js';
export { LANGUAGES, BUILT_IN, STR, getLanguage, t, L, cachedText, storeTranslations, hasFullText } from './lib/i18n.js';
export * from './lib/domains';
export * from './lib/models';
export * from './lib/eligibility';
export * from './lib/helplines';
export * from './lib/ui-strings';
export * from './lib/language.service';
export * from './lib/catalog.service';

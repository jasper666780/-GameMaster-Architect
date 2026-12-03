// Translation engine. Flat keys ("nav.home"), {placeholder} interpolation, plural
// forms via Intl.PluralRules ("key_one", "key_few", "key_other" ...). English is
// bundled; other languages are fetched from locales/<code>.json on demand.
import en from './locales/en.json';
import { getLanguage } from './languages.js';

const dicts = { en };
let current = 'en';
const listeners = new Set();
const warned = new Set();
const pluralCache = {};

export const getLang = () => current;
export const getDir = () => getLanguage(current).dir;
export const getIntlLocale = () => getLanguage(current).intl;
export function onLanguageChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function plural(code, n) {
  const pr = (pluralCache[code] ||= new Intl.PluralRules(getLanguage(code).intl));
  return pr.select(n);
}
function lookup(code, key) { return dicts[code]?.[key]; }

export function t(key, params) {
  let s;
  if (params && typeof params.count === 'number') {
    const cat = plural(current, params.count);
    s = lookup(current, `${key}_${cat}`) ?? lookup(current, `${key}_other`);
    if (s == null) { const ecat = plural('en', params.count); s = en[`${key}_${ecat}`] ?? en[`${key}_other`]; if (s != null) warnMissing(key); }
  }
  if (s == null) s = lookup(current, key);
  if (s == null) { s = en[key]; if (s == null || current !== 'en') warnMissing(key); }
  if (s == null) return key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
  return s;
}
function warnMissing(key) {
  const id = `${current}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  try { console.warn(`[i18n] missing key "${key}" for "${current}"`); } catch { /* ignore */ }
}
export function hasKey(key) { return lookup(current, key) != null || en[key] != null; }

const fontLoaded = new Set();
function loadFonts(lang) {
  for (const fam of getLanguage(lang).fonts || []) {
    if (fontLoaded.has(fam)) continue;
    fontLoaded.add(fam);
    try {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`;
      document.head.appendChild(link);
    } catch { /* fonts are a nicety */ }
  }
}
export function applyDocumentLanguage(code) {
  const l = getLanguage(code);
  try {
    document.documentElement.lang = l.intl;
    document.documentElement.dir = l.dir;
  } catch { /* ignore */ }
}
/** Load (if needed) and switch language. Rejects with {code:'load_failed'} on failure; the current language stays. */
export async function setLanguage(code, { fetcher = (u) => fetch(u) } = {}) {
  const lang = getLanguage(code).code;
  if (!dicts[lang]) {
    let res;
    try { res = await fetcher(`locales/${lang}.json`); } catch { throw { code: 'load_failed' }; }
    if (!res || !res.ok) throw { code: 'load_failed' };
    try { dicts[lang] = await res.json(); } catch { throw { code: 'load_failed' }; }
  }
  current = lang;
  loadFonts(lang);
  applyDocumentLanguage(lang);
  listeners.forEach(fn => fn(lang));
  return lang;
}
/** For tests/tools: register a dictionary without fetching. */
export function registerDictionary(code, dict) { dicts[code] = dict; }
export const englishKeys = () => Object.keys(en);

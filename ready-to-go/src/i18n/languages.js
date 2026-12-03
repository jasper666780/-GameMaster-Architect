// Language registry. Adding a language = one locales/<code>.json file + one line here.
// `fonts` are Google Fonts families loaded only when the language is chosen.
export const LANGUAGES = [
  { code: 'en', name: 'English', dir: 'ltr', intl: 'en-GB' },
  { code: 'ar', name: 'العربية', dir: 'rtl', intl: 'ar', fonts: ['Noto+Naskh+Arabic:wght@500;600;700', 'Noto+Sans+Arabic:wght@400;500;600;700'] },
  { code: 'zh', name: '中文（简体）', dir: 'ltr', intl: 'zh-CN' },
  { code: 'fr', name: 'Français', dir: 'ltr', intl: 'fr-FR' },
  { code: 'es', name: 'Español', dir: 'ltr', intl: 'es-ES' },
  { code: 'de', name: 'Deutsch', dir: 'ltr', intl: 'de-DE' },
  { code: 'ja', name: '日本語', dir: 'ltr', intl: 'ja-JP' },
  { code: 'ko', name: '한국어', dir: 'ltr', intl: 'ko-KR' },
  { code: 'hi', name: 'हिन्दी', dir: 'ltr', intl: 'hi-IN', fonts: ['Noto+Sans+Devanagari:wght@400;500;600;700'] },
  { code: 'pt', name: 'Português (Brasil)', dir: 'ltr', intl: 'pt-BR' },
  { code: 'ru', name: 'Русский', dir: 'ltr', intl: 'ru-RU' },
  { code: 'it', name: 'Italiano', dir: 'ltr', intl: 'it-IT' },
  { code: 'tr', name: 'Türkçe', dir: 'ltr', intl: 'tr-TR' },
  { code: 'he', name: 'עברית', dir: 'rtl', intl: 'he-IL', fonts: ['Noto+Sans+Hebrew:wght@400;500;600;700', 'Noto+Serif+Hebrew:wght@500;600;700'] },
  { code: 'nl', name: 'Nederlands', dir: 'ltr', intl: 'nl-NL' },
  { code: 'id', name: 'Bahasa Indonesia', dir: 'ltr', intl: 'id-ID' },
  { code: 'ro', name: 'Română', dir: 'ltr', intl: 'ro-RO' },
];
export const LANGUAGE_CODES = LANGUAGES.map(l => l.code);
export const getLanguage = code => LANGUAGES.find(l => l.code === code) || LANGUAGES[0];
/** Best match for the device language, used before any settings are loaded. */
export function detectLanguage() {
  try {
    for (const tag of navigator.languages || [navigator.language]) {
      const base = String(tag || '').toLowerCase().split('-')[0];
      if (LANGUAGE_CODES.includes(base)) return base;
    }
  } catch { /* ignore */ }
  return 'en';
}

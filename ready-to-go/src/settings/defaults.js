export const DATE_FORMATS = ['locale', 'dmy', 'mdy', 'ymd', 'long'];
export const TIME_FORMATS = ['locale', '24h', '12h'];
export const THEMES = ['system', 'light', 'dark'];
export const UNITS = ['metric', 'imperial'];
export const PACES = ['relaxed', 'balanced', 'packed'];
export const BUDGET_STYLES = ['budget', 'moderate', 'premium', 'luxury'];
export const FOOD_PREFS = ['local', 'vegetarian', 'vegan', 'halal', 'kosher', 'gluten_free', 'street_food', 'fine_dining'];
export const ACCOMMODATION_PREFS = ['hotel', 'boutique', 'resort', 'apartment', 'villa', 'bnb', 'hostel'];
export const ACCESSIBILITY_PREFS = ['step_free', 'wheelchair', 'limited_walking', 'accessible_toilets', 'visual_support', 'hearing_support'];
export const ACTIVITY_PREFS = ['sightseeing', 'museums', 'outdoors', 'beaches', 'food_tours', 'shopping', 'nightlife', 'wellness'];
export const CROWD_PREFS = ['avoid', 'neutral', 'lively'];

export function guessCurrency() {
  try {
    const region = new Intl.Locale(navigator.language || 'en-GB').maximize().region;
    const map = { GB: 'GBP', US: 'USD', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY', KR: 'KRW', IN: 'INR', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', AE: 'AED', SA: 'SAR', TR: 'TRY', RU: 'RUB', BR: 'BRL', MX: 'MXN', SG: 'SGD', HK: 'HKD', ZA: 'ZAR', IL: 'ILS', ID: 'IDR', TH: 'THB', PL: 'PLN', RO: 'RON', EG: 'EGP' };
    const euro = ['FR', 'DE', 'ES', 'IT', 'PT', 'NL', 'BE', 'IE', 'AT', 'FI', 'GR', 'HR', 'SK', 'SI', 'LU', 'MT', 'CY', 'EE', 'LV', 'LT'];
    return map[region] || (euro.includes(region) ? 'EUR' : 'USD');
  } catch { return 'USD'; }
}
export function defaultSettings(language = 'en') {
  return {
    language,
    currency: guessCurrency(),
    units: (() => { try { return ['US', 'LR', 'MM'].includes(new Intl.Locale(navigator.language || 'en').maximize().region) ? 'imperial' : 'metric'; } catch { return 'metric'; } })(),
    dateFormat: 'locale',
    timeFormat: 'locale',
    theme: 'system',
    travel: { pace: 'balanced', budgetStyle: 'moderate', food: [], foodNotes: '', accommodation: [], accessibility: [], accessibilityNotes: '', activities: [], crowds: 'neutral' },
  };
}
/** Fill gaps from defaults so older or partial settings documents still work. */
export function normalizeSettings(s, language) {
  const d = defaultSettings(language);
  if (!s || typeof s !== 'object') return d;
  const pick = (v, list, def) => (list.includes(v) ? v : def);
  return {
    language: typeof s.language === 'string' ? s.language : d.language,
    currency: /^[A-Z]{3}$/.test(s.currency || '') ? s.currency : d.currency,
    units: pick(s.units, UNITS, d.units),
    dateFormat: pick(s.dateFormat, DATE_FORMATS, d.dateFormat),
    timeFormat: pick(s.timeFormat, TIME_FORMATS, d.timeFormat),
    theme: pick(s.theme, THEMES, d.theme),
    travel: { ...d.travel, ...(s.travel || {}) },
  };
}

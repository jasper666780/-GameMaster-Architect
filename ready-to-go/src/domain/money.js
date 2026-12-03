// Money is stored as whole minor units (cents; 0 decimals for JPY, 3 for KWD) so sums
// are exact. Currencies are never combined without a conversion rate.
const digitCache = new Map();
export function currencyDigits(ccy) {
  if (digitCache.has(ccy)) return digitCache.get(ccy);
  let d = 2;
  try { d = new Intl.NumberFormat('en', { style: 'currency', currency: ccy }).resolvedOptions().maximumFractionDigits; } catch { d = 2; }
  digitCache.set(ccy, d);
  return d;
}
export function isValidCurrency(ccy) {
  if (!/^[A-Z]{3}$/.test(ccy || '')) return false;
  try { new Intl.NumberFormat('en', { style: 'currency', currency: ccy }); return true; } catch { return false; }
}
export function toMajor(minor, ccy) { return minor / 10 ** currencyDigits(ccy); }
export function majorToMinor(major, ccy) { return Math.round(major * 10 ** currencyDigits(ccy)); }

/** Normalise digits from Arabic-Indic / Persian / full-width forms to ASCII. */
export function asciiDigits(s) {
  return String(s).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6F0)
    .replace(/[０-９]/g, c => c.charCodeAt(0) - 0xFF10)
    .replace(/[٫]/g, '.').replace(/[٬]/g, ',');
}
export function decimalSeparator(locale) {
  try { return new Intl.NumberFormat(locale).formatToParts(1.5).find(p => p.type === 'decimal')?.value || '.'; } catch { return '.'; }
}
/**
 * Parse a typed amount using the viewer's locale decimal separator.
 * Returns {ok:true, minor} or {ok:false, reason: empty|invalid|negative|decimals|too_large|zero}.
 */
export function parseAmount(input, ccy, locale = 'en', { allowZero = true } = {}) {
  let s = asciiDigits(String(input ?? '')).trim().replace(/[\s  '’]/g, '');
  if (s === '') return { ok: false, reason: 'empty' };
  let neg = false;
  if (/^[-−]/.test(s)) { neg = true; s = s.slice(1); }
  const dec = decimalSeparator(locale);
  const group = dec === ',' ? '.' : ',';
  // Accept the other separator as decimal only when it is unambiguous (single, not 3 trailing digits).
  if (s.includes(dec)) s = s.split(group).join('');
  else if (s.includes(group)) {
    const parts = s.split(group);
    const groupLike = parts.length > 1 && parts.slice(1).every(p => p.length === 3);
    s = groupLike ? parts.join('') : (parts.length === 2 ? parts.join(dec) : s);
  }
  s = s.replace(dec, '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, reason: 'invalid' };
  if (neg && Number(s) !== 0) return { ok: false, reason: 'negative' };
  const [, frac = ''] = s.split('.');
  const digits = currencyDigits(ccy);
  if (frac.length > digits) return { ok: false, reason: 'decimals', digits };
  const major = Number(s);
  if (!Number.isFinite(major) || major > 1e10) return { ok: false, reason: 'too_large' };
  const minor = Math.round(major * 10 ** digits);
  if (!allowZero && minor === 0) return { ok: false, reason: 'zero' };
  return { ok: true, minor };
}
/** Format minor units for an input field (no grouping, locale decimal). */
export function minorToInput(minor, ccy, locale = 'en') {
  if (minor == null) return '';
  const d = currencyDigits(ccy);
  const s = (minor / 10 ** d).toFixed(d);
  return decimalSeparator(locale) === ',' ? s.replace('.', ',') : s;
}
const RTL_LOCALE = /^(ar|he|fa|ur)\b/i;
// In right-to-left text a symbol such as "UK£" or "JP¥" is split by the bidi algorithm and shows as "£UK".
// Isolating the currency part as left-to-right keeps it whole; nothing changes for left-to-right locales.
function joinParts(nf, major, rtl) {
  if (!rtl) return nf.format(major);
  return nf.formatToParts(major).map(p => (p.type === 'currency' && /[A-Za-z]/.test(p.value) ? `\u2066${p.value}\u2069` : p.value)).join('');
}
export function formatMoney(minor, ccy, locale = 'en', opts = {}) {
  const major = toMajor(minor || 0, ccy);
  const rtl = RTL_LOCALE.test(locale);
  try {
    return joinParts(new Intl.NumberFormat(locale, { style: 'currency', currency: ccy, currencyDisplay: 'narrowSymbol', ...opts }), major, rtl);
  } catch {
    try { return joinParts(new Intl.NumberFormat(locale, { style: 'currency', currency: ccy, ...opts }), major, rtl); } catch { return `${major.toFixed(2)} ${ccy}`; }
  }
}
/**
 * Convert minor units using a user-entered rate (1 unit of `from` = `rate` units of `to`).
 * Rounds half away from zero to the target currency's minor unit.
 */
export function convertMinor(minor, from, to, rate) {
  if (from === to) return minor;
  if (!(rate > 0) || !Number.isFinite(rate)) throw new Error('invalid rate');
  const major = (minor / 10 ** currencyDigits(from)) * rate;
  const scaled = major * 10 ** currencyDigits(to);
  return Math.sign(scaled) * Math.round(Math.abs(scaled) + 1e-9);
}
export function parseRate(input, locale = 'en') {
  let s = asciiDigits(String(input ?? '')).trim().replace(/\s/g, '');
  if (!s) return { ok: false, reason: 'empty' };
  const dec = decimalSeparator(locale);
  if (dec === ',') s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, reason: 'invalid' };
  const r = Number(s);
  if (!(r > 0) || r > 1e7) return { ok: false, reason: 'range' };
  return { ok: true, rate: r };
}

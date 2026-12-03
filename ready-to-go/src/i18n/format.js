// Locale-aware formatting helpers that honour the user's date/time/unit settings.
import { getIntlLocale, getLang, t } from './engine.js';
import { isoToUTCDate } from '../domain/dates.js';
import { formatMoney as fm } from '../domain/money.js';
import { formatDistance as fd } from '../domain/geo.js';

const pad = n => String(n).padStart(2, '0');
export function formatDate(iso, settings, style = 'medium') {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const fmt = settings?.dateFormat || 'locale';
  if (fmt === 'dmy') return `${pad(d)}/${pad(m)}/${y}`;
  if (fmt === 'mdy') return `${pad(m)}/${pad(d)}/${y}`;
  if (fmt === 'ymd') return `${y}-${pad(m)}-${pad(d)}`;
  const opts = fmt === 'long' || style === 'long'
    ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : style === 'short' ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' };
  try { return new Intl.DateTimeFormat(getIntlLocale(), { ...opts, timeZone: 'UTC' }).format(isoToUTCDate(iso)); } catch { return iso; }
}
export function formatDateRange(start, end, settings) {
  if (!end || start === end) return formatDate(start, settings);
  const fmt = settings?.dateFormat || 'locale';
  if (fmt === 'locale') {
    try { return new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).formatRange(isoToUTCDate(start), isoToUTCDate(end)); } catch { /* fall through */ }
  }
  return `${formatDate(start, settings)} – ${formatDate(end, settings)}`;
}
export function formatWeekday(iso, style = 'short') {
  try { return new Intl.DateTimeFormat(getIntlLocale(), { weekday: style, timeZone: 'UTC' }).format(isoToUTCDate(iso)); } catch { return ''; }
}
export function formatDayMonth(iso) {
  try { return new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(isoToUTCDate(iso)); } catch { return iso; }
}
export function formatTime(hm, settings) {
  if (!hm) return '';
  const [h, m] = hm.split(':').map(Number);
  const fmt = settings?.timeFormat || 'locale';
  const opts = { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' };
  if (fmt === '24h') { opts.hourCycle = 'h23'; opts.hour = '2-digit'; }
  if (fmt === '12h') opts.hourCycle = 'h12';
  try { return new Intl.DateTimeFormat(getIntlLocale(), opts).format(new Date(Date.UTC(2000, 0, 1, h, m))); } catch { return hm; }
}
export function formatNowIn(timeZone, settings, now = new Date()) {
  const fmt = settings?.timeFormat || 'locale';
  const opts = { hour: 'numeric', minute: '2-digit', weekday: 'short', timeZone };
  if (fmt === '24h') { opts.hourCycle = 'h23'; opts.hour = '2-digit'; }
  if (fmt === '12h') opts.hourCycle = 'h12';
  try { return new Intl.DateTimeFormat(getIntlLocale(), opts).format(now); } catch { return ''; }
}
/** Offset (minutes) of a time zone from the viewer's zone, at `now`. */
export function zoneOffsetFromViewer(timeZone, now = new Date()) {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map(p => [p.type, p.value]));
    const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    const there = Math.round((asUTC - now.getTime()) / 60000);
    const here = -now.getTimezoneOffset();
    return Math.round((there - here) / 15) * 15;
  } catch { return null; }
}
export const money = (minor, ccy, opts) => fm(minor, ccy, getIntlLocale(), opts);
export const distance = (km, units) => fd(km, units, getIntlLocale());
export function number(n, opts) { try { return new Intl.NumberFormat(getIntlLocale(), opts).format(n); } catch { return String(n); } }
export function percent(p) { return number(p / 100, { style: 'percent', maximumFractionDigits: p < 10 ? 1 : 0 }); }
export function regionName(cc) { try { return new Intl.DisplayNames([getIntlLocale()], { type: 'region' }).of(cc) || cc; } catch { return cc; } }
export function currencyName(ccy) { try { return new Intl.DisplayNames([getIntlLocale()], { type: 'currency' }).of(ccy) || ccy; } catch { return ccy; } }
export function languageName(code) { try { return new Intl.DisplayNames([getIntlLocale()], { type: 'language' }).of(code) || code; } catch { return code; } }
export function monthName(m, style = 'long') { try { return new Intl.DateTimeFormat(getIntlLocale(), { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2001, m - 1, 1))); } catch { return String(m); } }
export function list(items, type = 'conjunction') { try { return new Intl.ListFormat(getIntlLocale(), { style: 'long', type }).format(items); } catch { return items.join(', '); } }
export function collator() { return new Intl.Collator(getIntlLocale(), { sensitivity: 'base', numeric: true }); }
/** "3 days · 2 nights" / "5.5 hours" */
export function durationText(dur) {
  if (dur.unit === 'hours') return dur.value == null ? '—' : t('duration.hours', { count: dur.value, n: number(dur.value) });
  const days = t('duration.days', { count: dur.value, n: number(dur.value) });
  return dur.nights ? `${days} · ${t('duration.nights', { count: dur.nights, n: number(dur.nights) })}` : days;
}
export function travellersText(tr) {
  const a = t('travellers.adults', { count: tr.adults, n: number(tr.adults) });
  return tr.children ? `${a}, ${t('travellers.children', { count: tr.children, n: number(tr.children) })}` : a;
}
export { getLang };

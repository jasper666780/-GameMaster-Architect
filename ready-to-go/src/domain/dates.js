// Calendar dates are YYYY-MM-DD strings and times are HH:MM strings. All arithmetic
// goes through UTC so that daylight-saving changes never shift a date.
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidISO(s) {
  const m = ISO.exec(s || '');
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}
export function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
export function isValidTime(s) { return HM.test(s || ''); }

function toUTC(iso) { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); }
function fromUTC(ms) { const dt = new Date(ms); return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`; }

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function nowMinutes(now = new Date()) { return now.getHours() * 60 + now.getMinutes(); }
export function addDays(iso, n) { return fromUTC(toUTC(iso) + n * 86400000); }
/** Whole days from a to b (b - a). */
export function diffDays(a, b) { return Math.round((toUTC(b) - toUTC(a)) / 86400000); }
export function eachDay(start, end) {
  const out = []; const n = diffDays(start, end);
  for (let i = 0; i <= n && i < 400; i++) out.push(addDays(start, i));
  return out;
}
export function timeToMin(t) { if (!isValidTime(t)) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; }
export function minToTime(min) { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
export function weekdayIndex(iso) { return new Date(toUTC(iso)).getUTCDay(); }
export function isoToUTCDate(iso) { return new Date(toUTC(iso)); }
export function monthOf(iso) { return Number(iso.slice(5, 7)); }

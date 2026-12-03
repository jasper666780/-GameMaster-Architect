// Detects overlapping or unreasonable schedules. Produces warnings only — it never
// edits times. Transfer times are ESTIMATES from direct distance and are labelled so.
import { timeToMin } from './dates.js';
import { haversineKm, hasCoords, estimateTransferMinutes } from './geo.js';
import { isDayTrip } from './trips.js';

function interval(a) {
  const s = timeToMin(a.startTime);
  if (s == null) return null;
  let e = timeToMin(a.endTime);
  if (e == null) return { s, e: s, point: true };
  if (a.endsNextDay || e <= s) e += 1440;
  return { s, e, point: false };
}
const push = (map, id, w) => { (map[id] ||= []).push(w); };

/** Warnings for one day's items. Returns {byActivity:{id:[{type,params}]}, day:[{type,params}]} */
export function checkDay(items, { trip } = {}) {
  const byActivity = {}, day = [];
  const iv = items.map(a => ({ a, i: interval(a) }));
  for (let x = 0; x < iv.length; x++) {
    const A = iv[x];
    if (!A.i) continue;
    if (!A.i.point && A.i.e - A.i.s > 12 * 60 && !['accommodation', 'rest', 'transport'].includes(A.a.category)) push(byActivity, A.a.id, { type: 'long', params: { hours: Math.round((A.i.e - A.i.s) / 60) } });
    if (A.a.category === 'breakfast' && A.i.s >= 12 * 60) push(byActivity, A.a.id, { type: 'mealTime', params: { meal: 'breakfast' } });
    if (A.a.category === 'dinner' && A.i.s < 16 * 60) push(byActivity, A.a.id, { type: 'mealTime', params: { meal: 'dinner' } });
    if (trip && isDayTrip(trip)) {
      const ts = timeToMin(trip.startTime), te = timeToMin(trip.endTime);
      if (ts != null && te != null && (A.i.s < ts || (A.i.point ? A.i.s : A.i.e) > te)) push(byActivity, A.a.id, { type: 'outsideWindow', params: { start: trip.startTime, end: trip.endTime } });
    }
    for (let y = x + 1; y < iv.length; y++) {
      const B = iv[y];
      if (!B.i || A.i.point || B.i.point) continue;
      if (A.i.s < B.i.e && B.i.s < A.i.e) {
        push(byActivity, A.a.id, { type: 'overlap', params: { name: B.a.name, id: B.a.id, start: B.a.startTime, end: B.a.endTime } });
        push(byActivity, B.a.id, { type: 'overlap', params: { name: A.a.name, id: A.a.id, start: A.a.startTime, end: A.a.endTime } });
      }
    }
  }
  // Tight transfers between consecutive timed activities in different places.
  const timed = iv.filter(v => v.i).sort((p, q) => p.i.s - q.i.s);
  for (let k = 1; k < timed.length; k++) {
    const P = timed[k - 1], Q = timed[k];
    if (!hasCoords(P.a.location) || !hasCoords(Q.a.location)) continue;
    const km = haversineKm(P.a.location, Q.a.location);
    if (km < 1) continue;
    const gap = Q.i.s - (P.i.point ? P.i.s : P.i.e);
    const need = estimateTransferMinutes(km);
    if (gap >= 0 && gap < need) push(byActivity, Q.a.id, { type: 'tightTransfer', params: { from: P.a.name, gap, need, km: Math.round(km * 10) / 10 } });
  }
  // Packed day: union of scheduled time over 14 hours.
  const spans = timed.filter(v => !v.i.point && !['accommodation'].includes(v.a.category)).map(v => [v.i.s, v.i.e]).sort((p, q) => p[0] - q[0]);
  let total = 0, cs = null, ce = null;
  for (const [s, e] of spans) { if (cs == null || s > ce) { if (cs != null) total += ce - cs; cs = s; ce = e; } else ce = Math.max(ce, e); }
  if (cs != null) total += ce - cs;
  if (total > 14 * 60) day.push({ type: 'packedDay', params: { hours: Math.round(total / 6) / 10 } });
  return { byActivity, day };
}
/** Warnings a candidate activity WOULD cause (used to ask before saving). */
export function overlapsFor(candidate, dayItemsExcludingSelf) {
  const ci = interval(candidate);
  if (!ci || ci.point) return [];
  return dayItemsExcludingSelf.filter(b => { const bi = interval(b); return bi && !bi.point && ci.s < bi.e && bi.s < ci.e; });
}

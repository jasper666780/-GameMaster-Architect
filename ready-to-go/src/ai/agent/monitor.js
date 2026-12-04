// Live Reality Monitor — the part that needs no AI. While the page is open it gathers
// what needs attention on a trip: activities flagged for replanning, schedule problems,
// activities outside the trip dates, and assistant facts whose "valid until" has passed.
// There is no background job: it runs only while Ready to Go is open, and says so.
import { itineraryDays, groupByDay } from '../../domain/itinerary.js';
import { checkDay } from '../../domain/schedule-checks.js';
import { tripStatus } from '../../domain/trips.js';
import { on } from '../events.js';

/** Items needing attention for a trip, newest problems first. */
export function attentionFor(state, tripId, now = new Date()) {
  const trip = state.trips[tripId];
  if (!trip) return [];
  const acts = state.itins[tripId] || [];
  const out = [];
  for (const a of acts) if (a.status === 'needs_replan') out.push({ type: 'flagged', activity: a });
  const days = groupByDay(acts.filter(a => a.status !== 'replaced'), itineraryDays(trip));
  const today = now.toISOString().slice(0, 10);
  const status = tripStatus(trip, now);
  for (const d of days.days) {
    if (status === 'in_progress' && d.date < today) continue; // past days of a running trip don't need fixing
    const res = checkDay(d.items, { trip });
    for (const a of d.items) for (const w of res.byActivity[a.id] || []) if (['overlap', 'tightTransfer', 'outsideWindow'].includes(w.type)) out.push({ type: 'schedule', date: d.date, activity: a, warning: w });
  }
  if (days.outside.length) out.push({ type: 'outside', count: days.outside.length });
  for (const a of acts) {
    if (a.status === 'replaced') continue;
    for (const f of a.provenance?.facts || []) if (f.validUntil && Date.parse(f.validUntil) < now.getTime()) out.push({ type: 'expired', activity: a, fact: f });
  }
  // Overlaps are reported once per pair.
  const seen = new Set();
  return out.filter(x => {
    if (x.type !== 'schedule' || x.warning.type !== 'overlap') return true;
    const k = [x.activity.id, x.warning.params.id].sort().join('|');
    if (seen.has(k)) return false;
    seen.add(k); return true;
  }).slice(0, 20);
}

/** Calls fn whenever a change could alter what needs attention. Returns an unsubscribe. */
export function watchAttention(fn) {
  const offs = ['activity.flagged', 'itinerary.updated', 'trip.updated'].map(t => on(t, fn));
  return () => offs.forEach(off => off());
}

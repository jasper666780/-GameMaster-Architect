// Proposals → previews → confirmed changes → revisions (Undo).
// A proposal from the assistant is turned into concrete records with the SAME domain
// validators the forms use; nothing invalid can be applied. Applying needs the user's
// confirmation in the UI, checks the trip hasn't changed since the proposal was made,
// stores a revision snapshot first, and then saves through the normal actions.
import { validateActivity, validateExpense, validateTrip } from '../../domain/validation.js';
import { itineraryDays, upsertActivity, removeActivity, dayItems } from '../../domain/itinerary.js';
import { checkDay } from '../../domain/schedule-checks.js';
import { currencyDigits, isValidCurrency, majorToMinor } from '../../domain/money.js';
import { DAY_TRIP_TYPES, LIMITS } from '../../domain/constants.js';
import { newId } from '../../domain/ids.js';
import { warningText } from './tools.js';

const MAX_REVISIONS = 5;
const amountStr = (amount, ccy) => { const d = currencyDigits(ccy); return (Math.round(amount * 10 ** d) / 10 ** d).toFixed(d); };

/** A short, stable fingerprint of a value (used to notice that the trip changed). */
export function fingerprint(v) {
  const s = JSON.stringify(v ?? null);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + ':' + s.length;
}
const tripBasis = (state, tripId) => ({
  trip: fingerprint(state.trips[tripId] ? { ...state.trips[tripId], lastOpenedAt: null, updatedAt: null } : null),
  itin: fingerprint(state.itins[tripId] || []),
  exp: fingerprint(state.expenses[tripId] || []),
});
export function basisFor(state, tripId) { return tripBasis(state, tripId); }

/** Facts (already labelled) that support an item, compacted for provenance. */
function provFacts(facts, refs) {
  return (refs || []).map(i => facts[i]).filter(Boolean).slice(0, 6).map(f => ({ claim: f.claim.slice(0, 200), status: f.status, ...(f.validUntil ? { validUntil: f.validUntil } : {}), sources: (f.sources || []).slice(0, 3).map(s => ({ name: s.name, url: s.url || null, retrievedAt: s.retrievedAt })) }));
}

function draftToActivity(d, { trip, days, facts, proposalId, base = null }) {
  const errs = [];
  const costCurrency = d.costCurrency || trip.budget?.currency;
  const input = {
    name: d.name, category: d.category, date: d.date, startTime: d.startTime || '', endTime: d.endTime || '', endsNextDay: false,
    cost: d.costAmount != null && costCurrency && isValidCurrency(costCurrency) ? amountStr(d.costAmount, costCurrency) : '', costCurrency,
    description: d.description || '', notes: '', locationName: d.locationName || '',
  };
  const res = validateActivity(input, { tripDays: days, locale: 'en' });
  if (!res.ok) for (const [field, e] of Object.entries(res.errors)) errs.push({ field, ...e, item: d.name });
  const act = {
    ...(base || {}),
    id: base?.id || newId('a'), tripId: trip.id, date: d.date, name: d.name.trim(), category: d.category,
    startTime: d.startTime || null, endTime: d.endTime || null, endsNextDay: false,
    location: { name: (d.locationName || '').trim(), ...(Number.isFinite(d.lat) && Number.isFinite(d.lon) ? { lat: d.lat, lon: d.lon } : {}) },
    estCost: res.estMinor != null ? { amountMinor: res.estMinor, currency: costCurrency } : null,
    description: (d.description || '').trim(), notes: base?.notes || '',
    status: 'planned', replanReason: null, replanNote: '',
    provenance: { source: 'assistant', proposalId, facts: provFacts(facts, d.factRefs), ...(base?.provenance?.source ? { previous: base.provenance.source } : {}) },
    createdAt: base?.createdAt || new Date().toISOString(),
  };
  return { act, errs };
}

/**
 * Turn a validated proposal into a concrete change for one trip.
 * Returns { ok, errors[], kind, before, after, diff, warnings[], basis, destructive }
 */
export function buildChange(proposal, { state, tripId, facts = [], proposalId = newId('p') }) {
  const trip = state.trips[tripId];
  const errors = [];
  if (!trip) return { ok: false, errors: [{ key: 'assistant.err.noTrip' }], kind: proposal.kind };
  const days = itineraryDays(trip);
  const acts = state.itins[tripId] || [];
  const exps = state.expenses[tripId] || [];
  const diff = { added: [], replaced: [], updated: [], moved: [], removed: [], trip: [], budget: null, estimates: [] };
  let nextActs = acts, nextTrip = trip, nextExps = exps;
  const target = proposal.targetId ? acts.find(a => a.id === proposal.targetId) : null;
  const needTarget = ['replace_activity', 'update_activity', 'move_activity', 'remove_activity'].includes(proposal.kind);
  if (needTarget && !target) errors.push({ key: 'assistant.err.targetMissing' });
  if (needTarget && target?.status === 'replaced' && proposal.kind !== 'remove_activity') errors.push({ key: 'assistant.err.targetReplaced' });
  const one = proposal.activities[0];
  if (['replace_activity', 'update_activity', 'move_activity'].includes(proposal.kind) && !one) errors.push({ key: 'assistant.err.noActivities' });

  if (!errors.length) {
    switch (proposal.kind) {
      case 'add_activities': {
        if (!proposal.activities.length) { errors.push({ key: 'assistant.err.noActivities' }); break; }
        for (const d of proposal.activities) {
          const { act, errs } = draftToActivity(d, { trip, days, facts, proposalId });
          errors.push(...errs);
          nextActs = upsertActivity(nextActs, act);
          diff.added.push(act);
        }
        break;
      }
      case 'replace_activity': {
        const { act, errs } = draftToActivity(one, { trip, days, facts, proposalId });
        errors.push(...errs);
        act.replaces = target.id;
        const old = { ...target, status: 'replaced', replacedBy: act.id, replacedAt: new Date().toISOString() };
        nextActs = upsertActivity(upsertActivity(nextActs, old), act);
        diff.replaced.push({ from: target, to: act });
        break;
      }
      case 'update_activity':
      case 'move_activity': {
        const { act, errs } = draftToActivity(one, { trip, days, facts, proposalId, base: target });
        errors.push(...errs);
        nextActs = upsertActivity(nextActs, act);
        (proposal.kind === 'move_activity' ? diff.moved : diff.updated).push({ from: target, to: act });
        break;
      }
      case 'remove_activity': {
        nextActs = removeActivity(nextActs, target.id);
        diff.removed.push(target);
        break;
      }
      case 'update_trip':
      case 'set_budget': {
        const p = proposal.tripPatch || {};
        const dayTrip = DAY_TRIP_TYPES.includes(trip.tripType);
        const merged = {
          destinationName: trip.destination?.name || '', originName: trip.origin?.name || '', tripType: trip.tripType,
          startDate: p.startDate || trip.startDate, endDate: p.endDate || trip.endDate || trip.startDate,
          startTime: p.startTime || trip.startTime || '', endTime: p.endTime || trip.endTime || '',
          adults: String(p.adults ?? trip.travellers?.adults ?? 1), children: String(p.children ?? trip.travellers?.children ?? 0),
          currency: proposal.budget?.currency || trip.budget?.currency,
          budget: proposal.budget ? amountStr(proposal.budget.amount, proposal.budget.currency) : (trip.budget?.amountMinor ? amountStr(trip.budget.amountMinor / 10 ** currencyDigits(trip.budget.currency), trip.budget.currency) : ''),
          requirements: p.requirements ?? trip.requirements ?? '',
        };
        if (dayTrip) merged.endDate = merged.startDate;
        const res = validateTrip(merged, { locale: 'en' });
        if (!res.ok) { for (const [field, e] of Object.entries(res.errors)) errors.push({ field, ...e }); break; }
        nextTrip = { ...trip, ...res.value, styles: p.styles || trip.styles || [], interests: p.interests || trip.interests || [], requirements: merged.requirements };
        for (const k of ['startDate', 'endDate', 'startTime', 'endTime', 'travellers', 'budget', 'styles', 'interests', 'requirements']) {
          if (JSON.stringify(trip[k] ?? null) !== JSON.stringify(nextTrip[k] ?? null)) diff.trip.push({ field: k, from: trip[k] ?? null, to: nextTrip[k] ?? null });
        }
        if (proposal.budget) diff.budget = { from: trip.budget, to: nextTrip.budget };
        if (!diff.trip.length) errors.push({ key: 'assistant.err.noChange' });
        break;
      }
      case 'add_estimates': {
        if (!proposal.estimates.length) { errors.push({ key: 'assistant.err.noChange' }); break; }
        const added = [];
        for (const e of proposal.estimates) {
          const v = validateExpense({ kind: 'estimated', category: e.category, currency: e.currency, amount: amountStr(e.amount, e.currency), description: e.description }, { locale: 'en' });
          if (!v.ok) { for (const [field, x] of Object.entries(v.errors)) errors.push({ field, ...x, item: e.description }); continue; }
          added.push({ id: newId('e'), tripId, kind: 'estimated', category: e.category, amountMinor: v.minor ?? majorToMinor(e.amount, e.currency), currency: e.currency, description: e.description, date: null, activityId: null, provenance: { source: 'assistant', proposalId, facts: provFacts(facts, e.factRefs) }, createdAt: new Date().toISOString() });
        }
        nextExps = [...exps, ...added];
        diff.estimates = added;
        break;
      }
      default: errors.push({ key: 'assistant.err.unknownKind' });
    }
  }
  if (nextActs.length > LIMITS.activitiesPerTrip || nextExps.length > LIMITS.expensesPerTrip) errors.push({ key: 'assistant.err.tooMany' });

  // Schedule warnings the change would leave on the days it touches (only new ones are highlighted).
  const touched = new Set([...diff.added, ...diff.replaced.map(x => x.to), ...diff.updated.flatMap(x => [x.from, x.to]), ...diff.moved.flatMap(x => [x.from, x.to])].map(a => a.date));
  const warnings = [];
  for (const date of [...touched].sort()) {
    const before = new Set(dayWarnings(acts, date, trip).map(x => x.text));
    for (const x of dayWarnings(nextActs, date, nextTrip)) warnings.push({ date, ...x, isNew: !before.has(x.text) });
  }
  const touchesActs = nextActs !== acts, touchesTrip = nextTrip !== trip, touchesExps = nextExps !== exps;
  return {
    ok: errors.length === 0, errors, kind: proposal.kind, proposalId, tripId,
    before: { ...(touchesActs ? { activities: acts } : {}), ...(touchesTrip ? { trip } : {}), ...(touchesExps ? { expenses: exps } : {}) },
    after: { ...(touchesActs ? { activities: nextActs } : {}), ...(touchesTrip ? { trip: nextTrip } : {}), ...(touchesExps ? { expenses: nextExps } : {}) },
    diff, warnings, basis: tripBasis(state, tripId),
    destructive: proposal.kind === 'remove_activity',
  };
}
// Each warning keeps the raw check (so the screen can show it in the app language) and an
// English text used to tell new warnings from ones that were already there.
function dayWarnings(acts, date, trip) {
  const items = dayItems(acts, date).filter(a => a.status !== 'replaced');
  const res = checkDay(items, { trip });
  const out = [];
  for (const a of items) for (const w of res.byActivity[a.id] || []) out.push({ text: warningText(w, a.name), warning: w, name: a.name });
  for (const w of res.day) out.push({ text: warningText(w, 'day'), warning: w, name: null });
  return out;
}

/** Has the trip changed since the change was built? */
export function isStale(change, state) {
  const now = tripBasis(state, change.tripId);
  return now.trip !== change.basis.trip || now.itin !== change.basis.itin || now.exp !== change.basis.exp;
}

/**
 * Apply a confirmed change. deps: { saveActivities, saveTrip, saveExpenses, saveRevisions, getState }.
 * Stores a revision snapshot FIRST, then writes. Returns the revision id (for Undo).
 */
export async function applyChange(change, deps) {
  const state = deps.getState();
  if (!change.ok) throw { code: 'invalid' };
  if (isStale(change, state)) throw { code: 'stale' };
  const revId = newId('r');
  const revs = (state.revs?.[change.tripId] || []).slice(-(MAX_REVISIONS - 1));
  const rev = { id: revId, proposalId: change.proposalId, kind: change.kind, at: new Date().toISOString(), before: change.before, afterBasis: null };
  const kept = await saveFitting(deps, change.tripId, revs, rev);
  if (change.after.trip) await deps.saveTrip(change.after.trip);
  if (change.after.activities) await deps.saveActivities(change.tripId, change.after.activities, { source: 'assistant', proposalId: change.proposalId });
  if (change.after.expenses) await deps.saveExpenses(change.tripId, change.after.expenses, { source: 'assistant', proposalId: change.proposalId });
  // Remember what the trip looked like right after, so Undo can tell if it was edited since.
  const after = deps.getState();
  await deps.saveRevisions(change.tripId, [...kept, { ...rev, afterBasis: tripBasis(after, change.tripId) }]).catch(() => {});
  return revId;
}
/** Save revisions, dropping the oldest ones if the document would be too large. */
async function saveFitting(deps, tripId, older, rev) {
  for (let keep = older.length; keep >= 0; keep--) {
    const kept = older.slice(older.length - keep);
    try { await deps.saveRevisions(tripId, [...kept, rev]); return kept; } catch (e) { if (e?.code !== 'too_large') throw e; }
  }
  throw { code: 'too_large' };
}

/** Undo a revision: restores the parts it changed, unless the trip was edited since. */
export async function undoRevision(tripId, revId, deps, { force = false } = {}) {
  const state = deps.getState();
  const revs = state.revs?.[tripId] || [];
  const rev = revs.find(r => r.id === revId);
  if (!rev) throw { code: 'not_found' };
  if (!force && rev.afterBasis) {
    const now = tripBasis(state, tripId);
    if (now.trip !== rev.afterBasis.trip || now.itin !== rev.afterBasis.itin || now.exp !== rev.afterBasis.exp) throw { code: 'changed_since' };
  }
  if (rev.before.trip) await deps.saveTrip(rev.before.trip);
  if (rev.before.activities) await deps.saveActivities(tripId, rev.before.activities, { source: 'undo' });
  if (rev.before.expenses) await deps.saveExpenses(tripId, rev.before.expenses, { source: 'undo' });
  await deps.saveRevisions(tripId, revs.filter(r => r.id !== revId));
  return true;
}

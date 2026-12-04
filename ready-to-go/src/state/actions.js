// User actions. Each validates upstream (in the form), awaits the confirmed write,
// reflects it in the store, then emits a domain event. Errors propagate as
// StorageError {code} so the UI can explain them and keep the user's input.
import { getState, setState } from './store.js';
import { getRepo, applyLocal, switchLanguage, useBrowserStorage } from './data.js';
import { DOC, SCHEMA_VERSION } from '../storage/schema.js';
import { StorageError } from '../storage/errors.js';
import { emit } from '../ai/events.js';
import { normalizeSettings } from '../settings/defaults.js';
import { LIMITS } from '../domain/constants.js';

function repo() { const r = getRepo(); if (!r) throw new StorageError('unavailable'); return r; }
const nowISO = () => new Date().toISOString();

async function write(id, body, fn) {
  try {
    await fn();
  } catch (e) {
    // A viewer who may read but not write account storage: offer browser storage instead.
    if (e?.code === 'not_allowed' && getState().backend.kind === 'account') setState(s => ({ ...s, backend: { ...s.backend, notice: 'not_allowed' } }));
    throw e;
  }
  applyLocal(id, body === null ? null : { ...body, schemaVersion: SCHEMA_VERSION, updatedAt: nowISO() });
}

export async function saveTrip(trip, { isNew = false } = {}) {
  const prev = getState().trips[trip.id];
  const now = nowISO();
  const body = { ...trip, createdAt: trip.createdAt || now, lastOpenedAt: trip.lastOpenedAt || (isNew ? now : null) };
  await write(DOC.trip(trip.id), body, () => repo().saveTrip(body));
  const changes = prev ? ['destination', 'startDate', 'endDate', 'startTime', 'endTime', 'travellers', 'budget', 'styles', 'requirements', 'tripType']
    .filter(k => JSON.stringify(prev[k]) !== JSON.stringify(body[k])) : [];
  emit(prev ? 'trip.updated' : 'trip.created', { tripId: trip.id, changes });
  return body;
}
export async function deleteTrip(id) {
  await repo().deleteTrip(id);
  applyLocal(DOC.trip(id), null);
  applyLocal(DOC.itin(id), null);
  applyLocal(DOC.exp(id), null);
  applyLocal(DOC.chat(id), null);
  applyLocal(DOC.rev(id), null);
  emit('trip.deleted', { tripId: id });
}
/** Remember when a trip was opened (for "Recently opened"); at most once a minute, silently. */
export function touchTrip(id) {
  const trip = getState().trips[id];
  if (!trip) return;
  const last = trip.lastOpenedAt ? Date.parse(trip.lastOpenedAt) : 0;
  if (Date.now() - last < 60000) return;
  const body = { ...trip, lastOpenedAt: nowISO() };
  write(DOC.trip(id), body, () => repo().saveTrip(body)).catch(() => {});
}
export async function saveActivities(tripId, activities, detail = {}) {
  if (activities.length > LIMITS.activitiesPerTrip) throw new StorageError('too_large');
  await write(DOC.itin(tripId), { tripId, activities }, () => repo().saveActivities(tripId, activities));
  emit(detail.flagged ? 'activity.flagged' : 'itinerary.updated', { tripId, ...detail });
}
export async function saveExpenses(tripId, items, detail = {}) {
  if (items.length > LIMITS.expensesPerTrip) throw new StorageError('too_large');
  await write(DOC.exp(tripId), { tripId, items }, () => repo().saveExpenses(tripId, items));
  emit('expenses.updated', { tripId, ...detail });
}
export async function saveSettings(patch) {
  const s = getState();
  const next = normalizeSettings({ ...s.settings, ...patch, travel: { ...s.settings.travel, ...(patch.travel || {}) } }, s.settings.language);
  if (patch.language && patch.language !== s.ui.lang) await switchLanguage(patch.language);
  await write(DOC.settings, next, () => repo().saveSettings(next));
  setState(st => ({ ...st, settingsSaved: true }));
  emit('settings.updated', { keys: Object.keys(patch) });
  return next;
}
export function continueInBrowser() { useBrowserStorage('switched_local'); }

// ---- Data tools -------------------------------------------------------------
export function exportData() {
  const s = getState();
  return {
    app: 'ready-to-go', format: 1, exportedAt: nowISO(),
    settings: s.settings,
    trips: Object.values(s.trips).map(t => ({ trip: t, activities: s.itins[t.id] || [], expenses: s.expenses[t.id] || [] })),
  };
}
/** Validate an import file. Returns {ok, trips:[...], newCount, skipCount} or {ok:false, reason}. */
export function inspectImport(json) {
  let data;
  try { data = typeof json === 'string' ? JSON.parse(json) : json; } catch { return { ok: false, reason: 'not_json' }; }
  if (!data || data.app !== 'ready-to-go' || !Array.isArray(data.trips)) return { ok: false, reason: 'not_ours' };
  const existing = getState().trips;
  const valid = data.trips.filter(x => x && x.trip && typeof x.trip.id === 'string' && /^[\w-]{4,80}$/.test(x.trip.id) && x.trip.destination?.name && x.trip.startDate && x.trip.budget?.currency);
  const fresh = valid.filter(x => !existing[x.trip.id]);
  return { ok: true, trips: fresh, newCount: fresh.length, skipCount: valid.length - fresh.length, invalidCount: data.trips.length - valid.length };
}
export async function importTrips(entries) {
  let done = 0;
  for (const x of entries) {
    await saveTrip(x.trip);
    if (Array.isArray(x.activities) && x.activities.length) await saveActivities(x.trip.id, x.activities);
    if (Array.isArray(x.expenses) && x.expenses.length) await saveExpenses(x.trip.id, x.expenses);
    done++;
  }
  return done;
}
export async function deleteAllData() {
  const ids = Object.keys(getState().trips);
  for (const id of ids) await deleteTrip(id);
  await clearConversations();
}

// ---- Assistant conversations and revisions ------------------------------------
/** Save an assistant conversation (chat-<tripId> or chat-general). */
export async function saveChat(tripId, chat) {
  const body = { ...chat, tripId: tripId || null };
  await write(DOC.chat(tripId), body, () => repo().saveChat(tripId, body));
  return body;
}
/** Delete every assistant conversation (trip data is untouched). */
export async function clearConversations() {
  const ids = Object.keys(getState().chats || {});
  for (const id of ids) {
    const docId = DOC.chat(id === 'general' ? null : id);
    await repo().removeDoc(docId);
    applyLocal(docId, null);
  }
  return ids.length;
}
export async function saveRevisions(tripId, items) {
  await write(DOC.rev(tripId), { tripId, items }, () => repo().saveRevisions(tripId, items));
}

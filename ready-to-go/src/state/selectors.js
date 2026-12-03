import { tripStatus, upcomingTrips, recentTrips } from '../domain/trips.js';
import { budgetsByCurrency } from '../domain/budget.js';
import { t } from '../i18n/engine.js';

export const tripList = s => Object.values(s.trips);
export function stats(trips, now = new Date()) {
  let upcoming = 0, completed = 0, inProgress = 0;
  for (const tr of trips) { const st = tripStatus(tr, now); if (st === 'upcoming') upcoming++; else if (st === 'completed') completed++; else inProgress++; }
  return { saved: trips.length, upcoming, inProgress, completed, budgets: budgetsByCurrency(trips) };
}
export { upcomingTrips, recentTrips };
/** Plain-language text for a storage error code. */
export function storageErrorText(e) {
  const code = e?.code || 'unavailable';
  const key = `storage.error.${code}`;
  const s = t(key);
  return s === key ? t('storage.error.unavailable') : s;
}
/** Find the catalogue entry for a trip (by id, else by matching city name). */
export function catalogFor(trip, catalog) {
  if (!trip || !catalog?.length) return null;
  if (trip.destination?.catalogId) { const d = catalog.find(x => x.id === trip.destination.catalogId); if (d) return d; }
  const n = (trip.destination?.name || '').toLowerCase().split(',')[0].trim();
  return catalog.find(d => d.city.toLowerCase().split(',')[0] === n) || null;
}

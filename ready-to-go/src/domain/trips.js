import { addDays, diffDays, timeToMin, todayISO, nowMinutes } from './dates.js';
import { DAY_TRIP_TYPES } from './constants.js';

export const isDayTrip = trip => DAY_TRIP_TYPES.includes(trip.tripType);

/** Calendar days covered (1 for day trips). */
export function tripDays(trip) {
  if (!trip?.startDate) return 0;
  if (isDayTrip(trip)) return 1;
  return Math.max(1, diffDays(trip.startDate, trip.endDate || trip.startDate) + 1);
}
/** Duration descriptor for display: {unit:'hours', value} or {unit:'days', value, nights}. */
export function tripDuration(trip) {
  if (isDayTrip(trip)) {
    const s = timeToMin(trip.startTime), e = timeToMin(trip.endTime);
    if (s == null || e == null || e <= s) return { unit: 'hours', value: null };
    return { unit: 'hours', value: Math.round(((e - s) / 60) * 10) / 10 };
  }
  const days = tripDays(trip);
  return { unit: 'days', value: days, nights: Math.max(0, days - 1) };
}
/** Derived, never stored: upcoming | in_progress | completed. Uses the viewer's local clock. */
export function tripStatus(trip, now = new Date()) {
  const today = todayISO(now);
  const end = isDayTrip(trip) ? trip.startDate : (trip.endDate || trip.startDate);
  if (today < trip.startDate) return 'upcoming';
  if (today > end) return 'completed';
  if (isDayTrip(trip) && today === trip.startDate) {
    const m = nowMinutes(now), s = timeToMin(trip.startTime), e = timeToMin(trip.endTime);
    if (s != null && m < s) return 'upcoming';
    if (e != null && m >= e) return 'completed';
  }
  return 'in_progress';
}
export function travellerCount(trip) { return (trip.travellers?.adults || 0) + (trip.travellers?.children || 0); }

export function filterTrips(trips, filter, now = new Date()) {
  if (!filter || filter === 'all') return trips.slice();
  return trips.filter(t => tripStatus(t, now) === filter);
}
export function sortTrips(trips, sort, collator = new Intl.Collator('en', { sensitivity: 'base' })) {
  const list = trips.slice();
  const byCreated = (a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id);
  switch (sort) {
    case 'oldest': return list.sort(byCreated);
    case 'departure': return list.sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')) || byCreated(a, b));
    case 'destination': return list.sort((a, b) => collator.compare(a.destination?.name || '', b.destination?.name || '') || byCreated(a, b));
    case 'newest':
    default: return list.sort((a, b) => byCreated(b, a));
  }
}
export function upcomingTrips(trips, now = new Date()) {
  return trips.filter(t => tripStatus(t, now) !== 'completed')
    .sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));
}
export function recentTrips(trips) {
  return trips.filter(t => t.lastOpenedAt).sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));
}
/** Suggest a trip type from the dates (used as a hint, never applied silently). */
export function suggestTripType(startDate, endDate, intl) {
  if (!startDate || !endDate) return null;
  const n = diffDays(startDate, endDate) + 1;
  if (n <= 1) return 'full_day';
  if (n <= 4) return intl ? 'international' : 'weekend';
  return intl ? 'international' : 'multi_day';
}
export function defaultDates(tripType, today = todayISO()) {
  const start = addDays(today, 14);
  if (tripType === 'half_day' || tripType === 'full_day') return { startDate: start, endDate: start };
  if (tripType === 'weekend') return { startDate: start, endDate: addDays(start, 2) };
  return { startDate: start, endDate: addDays(start, 6) };
}

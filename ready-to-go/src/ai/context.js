// Builds a serialisable snapshot of everything the assistant needs to reason about a
// trip: the trip, its itinerary, warnings, budget (per currency), preferences, and the
// destination's local time. Pure function of state — safe to unit test.
import { itineraryDays, groupByDay } from '../domain/itinerary.js';
import { checkDay } from '../domain/schedule-checks.js';
import { summarizeBudget } from '../domain/budget.js';
import { tripStatus } from '../domain/trips.js';

export function buildTripContext(state, tripId, { now = new Date(), catalog = [] } = {}) {
  const trip = state.trips[tripId];
  if (!trip) return null;
  const activities = state.itins[tripId] || [];
  const expenses = state.expenses[tripId] || [];
  const days = groupByDay(activities, itineraryDays(trip));
  const dest = catalog.find(d => d.id === trip.destination?.catalogId) || null;
  let localTime = null;
  if (dest?.tz) {
    try { localTime = { timeZone: dest.tz, iso: new Intl.DateTimeFormat('sv-SE', { timeZone: dest.tz, dateStyle: 'short', timeStyle: 'short' }).format(now) }; } catch { localTime = null; }
  }
  return JSON.parse(JSON.stringify({
    generatedAt: now.toISOString(),
    trip: { ...trip, status: tripStatus(trip, now) },
    destination: dest ? { id: dest.id, city: dest.city, countryCode: dest.cc, lat: dest.lat, lon: dest.lon, timeZone: dest.tz, currency: dest.cur, languages: dest.langs } : { name: trip.destination?.name, countryCode: trip.destination?.countryCode, lat: trip.destination?.lat, lon: trip.destination?.lon },
    destinationLocalTime: localTime,
    days: days.days.map(d => ({ date: d.date, items: d.items, warnings: checkDay(d.items, { trip }) })),
    outsideTripDates: days.outside,
    needsReplanning: activities.filter(a => a.status === 'needs_replan').map(a => ({ id: a.id, name: a.name, date: a.date, reason: a.replanReason, note: a.replanNote, location: a.location })),
    budget: summarizeBudget(trip, expenses, activities),
    expenses,
    preferences: state.settings.travel,
    settings: { language: state.settings.language, currency: state.settings.currency, units: state.settings.units },
  }));
}

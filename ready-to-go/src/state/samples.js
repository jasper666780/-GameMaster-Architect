// Optional, clearly-badged sample trips so the app can be explored. Never loaded
// automatically; removable in one action. Dates are relative to today.
import { addDays, todayISO } from '../domain/dates.js';
import { newId } from '../domain/ids.js';
import { saveTrip, saveActivities, saveExpenses, deleteTrip } from './actions.js';
import { getState } from './store.js';

const act = (tripId, date, order, name, category, startTime, endTime, extra = {}) => ({
  id: newId('a'), tripId, date, order, name, category, startTime, endTime, endsNextDay: false,
  location: { name: extra.location || '', lat: extra.lat, lon: extra.lon }, description: extra.description || '', notes: extra.notes || '',
  estCost: extra.cost ? { amountMinor: extra.cost[0], currency: extra.cost[1] } : null,
  status: extra.status || 'planned', replanReason: extra.replanReason || null, replanNote: extra.replanNote || '',
  provenance: { source: 'user' }, createdAt: new Date().toISOString(),
});
const exp = (tripId, kind, category, amountMinor, currency, description, date = null) => ({ id: newId('e'), tripId, kind, category, amountMinor, currency, description, date, provenance: { source: 'user' }, createdAt: new Date().toISOString() });

export function buildSamples(today = todayISO()) {
  const now = new Date().toISOString();
  const base = (o) => ({ id: newId('t'), sample: true, createdAt: now, lastOpenedAt: null, interests: [], requirements: '', rates: {}, origin: { name: 'London', countryCode: 'GB', lat: 51.5072, lon: -0.1276 }, ...o });
  const lisbon = base({ destination: { name: 'Lisbon', countryCode: 'PT', lat: 38.7223, lon: -9.1393, catalogId: 'lisbon' }, tripType: 'weekend', startDate: addDays(today, 12), endDate: addDays(today, 14), startTime: null, endTime: null, travellers: { adults: 2, children: 0 }, budget: { amountMinor: 120000, currency: 'EUR' }, styles: ['food', 'culture'], interests: ['architecture', 'local_food'], requirements: 'Avoid long walks on the first evening.' });
  const kyoto = base({ destination: { name: 'Kyoto', countryCode: 'JP', lat: 35.0116, lon: 135.7681, catalogId: 'kyoto' }, tripType: 'international', startDate: addDays(today, 45), endDate: addDays(today, 51), startTime: null, endTime: null, travellers: { adults: 2, children: 1 }, budget: { amountMinor: 650000, currency: 'JPY' }, styles: ['culture', 'food', 'family'], interests: ['history', 'markets'], requirements: 'Prefer quiet temples early in the morning. Child-friendly restaurants.', rates: {} });
  const santorini = base({ destination: { name: 'Santorini', countryCode: 'GR', lat: 36.3932, lon: 25.4615, catalogId: 'santorini' }, tripType: 'multi_day', startDate: addDays(today, -1), endDate: addDays(today, 3), startTime: null, endTime: null, travellers: { adults: 2, children: 0 }, budget: { amountMinor: 280000, currency: 'EUR' }, styles: ['beaches', 'relaxation'], requirements: 'Prefer quiet beaches. Sun loungers wanted.' });
  const edinburgh = base({ destination: { name: 'Edinburgh', countryCode: 'GB', lat: 55.9533, lon: -3.1883, catalogId: 'edinburgh' }, tripType: 'full_day', startDate: addDays(today, -40), endDate: addDays(today, -40), startTime: '08:30', endTime: '20:00', travellers: { adults: 1, children: 0 }, budget: { amountMinor: 15000, currency: 'GBP' }, styles: ['culture', 'sightseeing'] });

  const L = lisbon.id, K = kyoto.id, S = santorini.id, E = edinburgh.id;
  const d = (trip, i) => addDays(trip.startDate, i);
  const acts = {
    [L]: [
      act(L, d(lisbon, 0), 0, 'Check in at Alfama guesthouse', 'accommodation', '15:00', '15:30', { location: 'Alfama', lat: 38.7114, lon: -9.1300 }),
      act(L, d(lisbon, 0), 1, 'Dinner with fado', 'dinner', '20:00', '22:30', { location: 'Alfama', lat: 38.7118, lon: -9.1305, cost: [9000, 'EUR'] }),
      act(L, d(lisbon, 1), 0, 'Pastéis de Belém', 'breakfast', '09:00', '09:45', { location: 'Belém', lat: 38.6975, lon: -9.2033, cost: [1200, 'EUR'] }),
      act(L, d(lisbon, 1), 1, 'Jerónimos Monastery', 'sightseeing', '10:00', '12:00', { location: 'Belém', lat: 38.6979, lon: -9.2068, cost: [2000, 'EUR'] }),
      act(L, d(lisbon, 1), 2, 'Tram 28 to Graça', 'transport', '11:30', '12:30', { location: 'Praça Martim Moniz', lat: 38.7158, lon: -9.1361, notes: 'Overlaps the monastery visit — sample warning.' }),
    ],
    [K]: [
      act(K, d(kyoto, 0), 0, 'Arrive at Kyoto Station', 'transport', '14:00', '15:00', { location: 'Kyoto Station', lat: 34.9858, lon: 135.7588 }),
      act(K, d(kyoto, 1), 0, 'Fushimi Inari at sunrise', 'sightseeing', '06:30', '09:00', { location: 'Fushimi Inari Taisha', lat: 34.9671, lon: 135.7727 }),
      act(K, d(kyoto, 1), 1, 'Nishiki Market lunch', 'lunch', '12:00', '13:30', { location: 'Nishiki Market', lat: 35.0050, lon: 135.7649, cost: [6000, 'JPY'] }),
    ],
    [S]: [
      act(S, d(santorini, 1), 0, 'Perissa Beach', 'beach', '10:00', '14:00', { location: 'Perissa', lat: 36.3536, lon: 25.4767, status: 'needs_replan', replanReason: 'no_loungers', replanNote: 'No sun loungers left and very crowded.' }),
      act(S, d(santorini, 1), 1, 'Sunset in Oia', 'sightseeing', '19:30', '21:00', { location: 'Oia', lat: 36.4618, lon: 25.3753 }),
    ],
    [E]: [
      act(E, d(edinburgh, 0), 0, 'Edinburgh Castle', 'sightseeing', '09:30', '12:00', { location: 'Castlehill', lat: 55.9486, lon: -3.1999, cost: [2150, 'GBP'] }),
      act(E, d(edinburgh, 0), 1, "Arthur's Seat walk", 'sightseeing', '14:00', '16:30', { location: 'Holyrood Park', lat: 55.9441, lon: -3.1618 }),
    ],
  };
  const exps = {
    [L]: [exp(L, 'actual', 'flights', 31800, 'EUR', 'Return flights'), exp(L, 'estimated', 'accommodation', 36000, 'EUR', 'Guesthouse, 2 nights')],
    [K]: [exp(K, 'actual', 'flights', 189000, 'GBP', 'Flights London–Osaka (paid in GBP)'), exp(K, 'estimated', 'accommodation', 210000, 'JPY', 'Ryokan, 6 nights'), exp(K, 'estimated', 'local_transport', 18000, 'JPY', 'IC cards and buses')],
    [S]: [exp(S, 'actual', 'accommodation', 98000, 'EUR', 'Cave hotel, 4 nights'), exp(S, 'actual', 'food_drinks', 14250, 'EUR', 'Dinners so far')],
    [E]: [exp(E, 'actual', 'local_transport', 6420, 'GBP', 'Train tickets'), exp(E, 'actual', 'food_drinks', 2890, 'GBP', 'Lunch and coffee')],
  };
  return [lisbon, kyoto, santorini, edinburgh].map(trip => ({ trip, activities: acts[trip.id], expenses: exps[trip.id] }));
}
export async function loadSamples() {
  for (const { trip, activities, expenses } of buildSamples()) {
    await saveTrip(trip);
    await saveActivities(trip.id, activities);
    await saveExpenses(trip.id, expenses);
  }
}
export async function removeSamples() {
  for (const t of Object.values(getState().trips)) if (t.sample) await deleteTrip(t.id);
}
export const hasSamples = () => Object.values(getState().trips).some(t => t.sample);

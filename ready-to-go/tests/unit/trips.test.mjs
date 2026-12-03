import test from 'node:test';
import assert from 'node:assert/strict';
import { tripStatus, tripDuration, tripDays, sortTrips, filterTrips, suggestTripType } from '../../src/domain/trips.js';
import { addDays, diffDays, eachDay, isValidISO } from '../../src/domain/dates.js';
import { validateTrip } from '../../src/domain/validation.js';

const at = (iso, hm = '12:00') => new Date(`${iso}T${hm}:00`);
const trip = (o) => ({ id: o.id || 'x', tripType: 'multi_day', startDate: '2027-03-10', endDate: '2027-03-14', travellers: { adults: 2, children: 0 }, budget: { amountMinor: 0, currency: 'EUR' }, destination: { name: 'X' }, createdAt: '2026-01-01T00:00:00Z', ...o });

test('dates: validity, arithmetic across month/leap boundaries', () => {
  assert.ok(isValidISO('2028-02-29'));
  assert.ok(!isValidISO('2027-02-29'));
  assert.ok(!isValidISO('2027-13-01'));
  assert.equal(addDays('2027-12-31', 1), '2028-01-01');
  assert.equal(diffDays('2027-03-27', '2027-03-29'), 2); // spans DST in Europe
  assert.equal(eachDay('2027-02-27', '2027-03-02').length, 4);
});
test('status: upcoming / in progress / completed (date trips)', () => {
  const t = trip({});
  assert.equal(tripStatus(t, at('2027-03-09')), 'upcoming');
  assert.equal(tripStatus(t, at('2027-03-10')), 'in_progress');
  assert.equal(tripStatus(t, at('2027-03-14')), 'in_progress');
  assert.equal(tripStatus(t, at('2027-03-15')), 'completed');
});
test('status: same-day trips use times', () => {
  const t = trip({ tripType: 'half_day', startDate: '2027-03-10', endDate: '2027-03-10', startTime: '09:00', endTime: '13:00' });
  assert.equal(tripStatus(t, at('2027-03-10', '08:59')), 'upcoming');
  assert.equal(tripStatus(t, at('2027-03-10', '09:00')), 'in_progress');
  assert.equal(tripStatus(t, at('2027-03-10', '13:00')), 'completed');
});
test('duration', () => {
  assert.deepEqual(tripDuration(trip({})), { unit: 'days', value: 5, nights: 4 });
  assert.deepEqual(tripDuration(trip({ tripType: 'half_day', startTime: '09:00', endTime: '13:30' })), { unit: 'hours', value: 4.5 });
  assert.equal(tripDays(trip({ tripType: 'full_day' })), 1);
});
test('sorting and filtering', () => {
  const a = trip({ id: 'a', destination: { name: 'Zermatt' }, startDate: '2027-05-01', endDate: '2027-05-03', createdAt: '2026-01-01T00:00:00Z' });
  const b = trip({ id: 'b', destination: { name: 'Ávila' }, startDate: '2027-01-01', endDate: '2027-01-02', createdAt: '2026-02-01T00:00:00Z' });
  const c = trip({ id: 'c', destination: { name: 'berlin' }, startDate: '2026-01-01', endDate: '2026-01-02', createdAt: '2026-03-01T00:00:00Z' });
  const ids = l => l.map(x => x.id).join('');
  assert.equal(ids(sortTrips([a, b, c], 'newest')), 'cba');
  assert.equal(ids(sortTrips([a, b, c], 'oldest')), 'abc');
  assert.equal(ids(sortTrips([a, b, c], 'departure')), 'cba');
  assert.equal(ids(sortTrips([a, b, c], 'destination')), 'bca');
  assert.equal(ids(filterTrips([a, b, c], 'completed', at('2026-12-02'))), 'c');
  assert.equal(ids(filterTrips([a, b, c], 'upcoming', at('2026-12-02'))), 'ab');
  assert.equal(suggestTripType('2027-01-01', '2027-01-03'), 'weekend');
});

const base = { destinationName: 'Lisbon', tripType: 'multi_day', startDate: '2027-03-10', endDate: '2027-03-14', adults: '2', children: '0', currency: 'EUR', budget: '1500' };
test('validation: valid submission normalises values', () => {
  const r = validateTrip(base, { today: '2026-12-02' });
  assert.ok(r.ok);
  assert.deepEqual(r.value.travellers, { adults: 2, children: 0 });
  assert.equal(r.value.budget.amountMinor, 150000);
});
test('validation: each error case', () => {
  const v = (o) => validateTrip({ ...base, ...o }, { today: '2026-12-02' }).errors;
  assert.equal(v({ destinationName: '' }).destination.key, 'validation.destinationRequired');
  assert.equal(v({ startDate: '2027-02-30' }).startDate.key, 'validation.dateInvalid');
  assert.equal(v({ endDate: '2027-03-01' }).endDate.key, 'validation.endBeforeStart');
  assert.equal(v({ adults: '0' }).adults.key, 'validation.adultsMin');
  assert.equal(v({ adults: '51' }).adults.key, 'validation.travellersMax');
  assert.equal(v({ adults: '1.5' }).adults.key, 'validation.wholeNumber');
  assert.equal(v({ children: '-1' }).children.key, 'validation.notNegative');
  assert.equal(v({ budget: '-100' }).budget.key, 'validation.amount_negative');
  assert.equal(v({ budget: '10.555' }).budget.key, 'validation.amount_decimals');
  assert.equal(v({ tripType: 'weekend', endDate: '2027-03-20' }).endDate.key, 'validation.weekendLength');
  assert.equal(v({ tripType: 'half_day', startTime: '09:00', endTime: '08:00' }).endTime.key, 'validation.endTimeBeforeStart');
  assert.equal(v({ tripType: 'half_day', startTime: '09:00', endTime: '19:00' }).endTime.key, 'validation.halfDayLength');
  assert.equal(v({ tripType: 'full_day', startTime: '', endTime: '18:00' }).startTime.key, 'validation.startTimeRequired');
  assert.ok(validateTrip({ ...base, startDate: '2026-11-01', endDate: '2026-11-03' }, { today: '2026-12-02' }).warnings.startDate);
});

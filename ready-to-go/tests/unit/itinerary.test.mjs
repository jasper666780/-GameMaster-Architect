import test from 'node:test';
import assert from 'node:assert/strict';
import { upsertActivity, removeActivity, reorderWithinDay, moveToDay, isChronological, sortDayByTime, groupByDay, dayItems, itineraryDays } from '../../src/domain/itinerary.js';
import { checkDay, overlapsFor } from '../../src/domain/schedule-checks.js';
import { validateActivity } from '../../src/domain/validation.js';
import { haversineKm, kmToMiles } from '../../src/domain/geo.js';

const A = (id, date, startTime, endTime, o = {}) => ({ id, date, startTime, endTime, name: id, category: 'sightseeing', location: {}, ...o });
const D1 = '2027-03-10', D2 = '2027-03-11';

test('new activities are placed chronologically; times never change', () => {
  let acts = [];
  acts = upsertActivity(acts, A('b', D1, '12:00', '13:00'));
  acts = upsertActivity(acts, A('a', D1, '09:00', '10:00'));
  acts = upsertActivity(acts, A('c', D1, null, null));
  acts = upsertActivity(acts, A('d', D1, '10:30', '11:00'));
  assert.deepEqual(dayItems(acts, D1).map(x => x.id), ['a', 'd', 'b', 'c']);
  assert.deepEqual(dayItems(acts, D1).map(x => x.startTime), ['09:00', '10:30', '12:00', null]);
});
test('reorder within day keeps times and reports order mismatch', () => {
  let acts = [A('a', D1, '09:00', '10:00', { order: 0 }), A('b', D1, '11:00', '12:00', { order: 1 })];
  acts = reorderWithinDay(acts, D1, 1, 0);
  const items = dayItems(acts, D1);
  assert.deepEqual(items.map(x => x.id), ['b', 'a']);
  assert.equal(items[0].startTime, '11:00');
  assert.equal(isChronological(items), false);
  acts = sortDayByTime(acts, D1);
  assert.deepEqual(dayItems(acts, D1).map(x => x.id), ['a', 'b']);
});
test('move between days and delete', () => {
  let acts = [A('a', D1, '09:00', '10:00', { order: 0 }), A('b', D1, '11:00', '12:00', { order: 1 }), A('c', D2, '08:00', '09:00', { order: 0 })];
  acts = moveToDay(acts, 'b', D2);
  assert.deepEqual(dayItems(acts, D2).map(x => [x.id, x.startTime]), [['c', '08:00'], ['b', '11:00']]);
  assert.deepEqual(dayItems(acts, D1).map(x => [x.id, x.order]), [['a', 0]]);
  acts = removeActivity(acts, 'c');
  assert.deepEqual(dayItems(acts, D2).map(x => [x.id, x.order]), [['b', 0]]);
});
test('activities outside shortened trip dates are kept, not deleted', () => {
  const acts = [A('a', D1, '09:00', '10:00'), A('z', '2027-03-20', '09:00', '10:00')];
  const days = itineraryDays({ tripType: 'multi_day', startDate: D1, endDate: D2 });
  const g = groupByDay(acts, days);
  assert.equal(g.outside.length, 1);
  assert.equal(g.outside[0].id, 'z');
});
test('schedule checks: overlap, overnight, packed day, tight transfer, meal time', () => {
  const items = [
    A('a', D1, '09:00', '11:00'), A('b', D1, '10:30', '12:00'),
    A('h', D1, '22:00', '07:00', { category: 'accommodation', endsNextDay: true }),
    A('br', D1, '13:00', '13:30', { category: 'breakfast' }),
  ];
  const r = checkDay(items);
  assert.equal(r.byActivity.a[0].type, 'overlap');
  assert.equal(r.byActivity.b[0].type, 'overlap');
  assert.ok(!r.byActivity.h);
  assert.equal(r.byActivity.br[0].type, 'mealTime');
  const packed = checkDay([A('x', D1, '06:00', '13:00'), A('y', D1, '13:00', '21:30')]);
  assert.equal(packed.day[0].type, 'packedDay');
  const far = checkDay([A('p', D1, '09:00', '10:00', { location: { lat: 51.5, lon: -0.12 } }), A('q', D1, '10:05', '11:00', { location: { lat: 51.75, lon: -1.25 } })]);
  assert.equal(far.byActivity.q[0].type, 'tightTransfer');
  assert.equal(overlapsFor(A('n', D1, '10:00', '10:45'), items.slice(0, 2)).length, 2);
  assert.equal(overlapsFor(A('m', D1, '12:00', '12:30'), items.slice(0, 2)).length, 0); // touching is not overlapping
});
test('activity validation', () => {
  const ok = validateActivity({ name: 'Museum', category: 'sightseeing', date: D1, startTime: '09:00', endTime: '10:00', cost: '20', costCurrency: 'EUR' }, { tripDays: [D1] });
  assert.ok(ok.ok); assert.equal(ok.estMinor, 2000);
  const bad = validateActivity({ name: '', category: 'x', date: D2, startTime: '10:00', endTime: '09:00', cost: '-5', costCurrency: 'EUR' }, { tripDays: [D1] });
  assert.deepEqual(Object.keys(bad.errors).sort(), ['category', 'cost', 'date', 'endTime', 'name']);
  assert.ok(validateActivity({ name: 'Hotel', category: 'accommodation', date: D1, startTime: '22:00', endTime: '07:00', endsNextDay: true }, { tripDays: [D1] }).ok);
});
test('geo', () => {
  const km = haversineKm({ lat: 51.5072, lon: -0.1276 }, { lat: 48.8566, lon: 2.3522 });
  assert.ok(km > 340 && km < 345, String(km));
  assert.ok(Math.abs(kmToMiles(1.609344) - 1) < 1e-9);
});

// TEST C — Trip management: open, edit, delete (cancel + confirm, cascading), filter, sort, refresh, reopen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, nav, confirm, tripDocs, addDays } from '../helpers/harness.mjs';

const T = (id, name, start, end, created, extra = {}) => ({ id, destination: { name }, origin: { name: '' }, tripType: 'multi_day', startDate: start, endDate: end, startTime: null, endTime: null, travellers: { adults: 2, children: 0 }, budget: { amountMinor: 100000, currency: 'GBP' }, styles: [], interests: [], requirements: '', rates: {}, createdAt: created, lastOpenedAt: null, schemaVersion: 1, ...extra });
function seed(store) {
  const col = 'data/users/viewer-test-1';
  store.cols.set(col, new Map([
    ['trip-aaaa1', T('aaaa1', 'Zermatt', addDays(30), addDays(35), '2026-01-01T10:00:00Z')],
    ['trip-bbbb2', T('bbbb2', 'Ávila', addDays(3), addDays(5), '2026-03-01T10:00:00Z')],
    ['trip-cccc3', T('cccc3', 'Berlin', addDays(-20), addDays(-15), '2026-02-01T10:00:00Z')],
    ['trip-dddd4', T('dddd4', 'Copenhagen', addDays(-1), addDays(2), '2026-04-01T10:00:00Z')],
    ['itin-cccc3', { tripId: 'cccc3', activities: [{ id: 'a1', tripId: 'cccc3', date: addDays(-20), order: 0, name: 'Museum Island', category: 'sightseeing', location: {}, status: 'planned' }] }],
    ['exp-cccc3', { tripId: 'cccc3', items: [{ id: 'e1', tripId: 'cccc3', kind: 'actual', category: 'flights', amountMinor: 12000, currency: 'GBP', description: 'Flights' }] }],
  ]));
}
const names = async page => page.locator('[data-trip-id] .trip-card-title').allInnerTexts();

test('C: filter and sort operate on saved data', async () => {
  const h = await setup(); seed(h.store);
  const p = h.page;
  try {
    await h.go('#trips');
    await p.selectOption('#trip-sort', 'newest');
    assert.deepEqual(await names(p), ['Copenhagen', 'Ávila', 'Berlin', 'Zermatt']);
    await p.selectOption('#trip-sort', 'oldest');
    assert.deepEqual(await names(p), ['Zermatt', 'Berlin', 'Ávila', 'Copenhagen']);
    await p.selectOption('#trip-sort', 'departure');
    assert.deepEqual(await names(p), ['Berlin', 'Copenhagen', 'Ávila', 'Zermatt']);
    await p.selectOption('#trip-sort', 'destination');
    assert.deepEqual(await names(p), ['Ávila', 'Berlin', 'Copenhagen', 'Zermatt']); // accent-aware collation
    await p.check('#filter-upcoming', { force: true });
    assert.deepEqual(await names(p), ['Ávila', 'Zermatt']);
    await p.check('#filter-in_progress', { force: true });
    assert.deepEqual(await names(p), ['Copenhagen']);
    await p.check('#filter-completed', { force: true });
    assert.deepEqual(await names(p), ['Berlin']);
    assert.match(await p.locator('.segmented').innerText(), /All\s*4[\s\S]*Upcoming\s*2[\s\S]*In progress\s*1[\s\S]*Completed\s*1/);
    // Filter + sort survive navigation and refresh
    await nav(p, 'home'); await nav(p, 'trips');
    assert.deepEqual(await names(p), ['Berlin']);
    await p.reload(); await p.waitForSelector('[data-trip-id]');
    assert.deepEqual(await names(p), ['Berlin']);
    await p.check('#filter-all', { force: true });
    assert.equal((await names(p)).length, 4);
  } finally { await h.close(); }
});

test('C: open, edit, delete with cancel and confirm, refresh and reopen', async () => {
  const h = await setup(); seed(h.store);
  const p = h.page;
  try {
    await h.go('#trips');
    // Open
    await p.click('[data-trip-id=bbbb2] .trip-card-actions .btn-primary');
    await p.waitForFunction(() => location.hash === '#trip-bbbb2');
    assert.equal(await p.locator('#page-title').innerText(), 'Ávila');
    // Recently opened is recorded
    await p.waitForTimeout(300);
    assert.ok(h.store.docs()['trip-bbbb2'].lastOpenedAt, 'lastOpenedAt saved');
    // Edit
    await p.click('.details-actions >> text=Edit trip');
    await p.fill('#tf-destination', 'Ávila & Segovia'); await p.keyboard.press('Escape');
    await p.fill('#tf-adults', '4');
    await p.click('#tf-submit');
    await p.waitForFunction(() => location.hash === '#trip-bbbb2');
    assert.equal(await p.locator('#page-title').innerText(), 'Ávila & Segovia');
    assert.equal(h.store.docs()['trip-bbbb2'].travellers.adults, 4);
    assert.equal(tripDocs(h.store).length, 4, 'edit did not duplicate');
    // Refresh keeps the change
    await p.reload(); await p.waitForSelector('.details-title');
    assert.equal(await p.locator('#page-title').innerText(), 'Ávila & Segovia');
    // Delete: cancel keeps it
    await nav(p, 'trips');
    await p.click('[data-trip-id=cccc3] .icon-btn-danger-ghost');
    await confirm(p, false);
    assert.ok(h.store.docs()['trip-cccc3'], 'kept after cancel');
    assert.equal(await p.locator('[data-trip-id=cccc3]').count(), 1);
    // Delete: confirm removes trip, itinerary and expenses
    await p.click('[data-trip-id=cccc3] .icon-btn-danger-ghost');
    await confirm(p, true);
    await p.waitForTimeout(300);
    const docs = h.store.docs();
    assert.ok(!docs['trip-cccc3'] && !docs['itin-cccc3'] && !docs['exp-cccc3'], 'trip and its data deleted');
    assert.equal(await p.locator('[data-trip-id=cccc3]').count(), 0);
    assert.match(await p.locator('.toast').last().innerText(), /deleted/);
    // Reopen a deleted trip's link: helpful not-found state
    await p.evaluate(() => { location.hash = '#trip-cccc3'; }); await p.waitForTimeout(300);
    assert.equal(await p.locator('#page-title').innerText(), 'Trip not found');
    // Home: recent shows the opened trip
    await nav(p, 'home');
    assert.match(await p.locator('#rec-h + .grid-cards').innerText(), /Ávila & Segovia/);
  } finally { await h.close(); }
});

test('C: empty and no-results states', async () => {
  const h = await setup();
  const p = h.page;
  try {
    await h.go('#trips');
    assert.match(await p.locator('.empty').innerText(), /No trips yet/);
    seed(h.store); await p.reload(); await p.waitForSelector('[data-trip-id]');
    await p.evaluate(() => { localStorage.removeItem('rtg:trips-view'); });
    // remove the completed trip then filter Completed
    await p.click('[data-trip-id=cccc3] .icon-btn-danger-ghost'); await confirm(p, true);
    await p.check('#filter-completed', { force: true });
    assert.match(await p.locator('.empty').innerText(), /No trips match/);
    await p.click('.empty .btn-secondary');
    assert.equal((await names(p)).length, 3);
  } finally { await h.close(); }
});

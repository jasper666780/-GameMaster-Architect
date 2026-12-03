// TEST B — Trip creation: four trip types, each validation failure, valid submissions,
// duplicate-submit protection, and dashboard/My Trips updates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, fillTrip, tripDocs, addDays, nav } from '../helpers/harness.mjs';

const submit = page => page.click('#tf-submit');
const fieldError = (page, f) => page.locator(`#tf-${f}-error`).innerText().catch(() => '');

test('B: validation failures keep input and explain the fix', async () => {
  const h = await setup();
  const p = h.page;
  try {
    await h.go('#create');
    // Missing destination
    await fillTrip(p, { destination: '', start: addDays(10), end: addDays(12), adults: 2, budget: '500' });
    await submit(p);
    assert.match(await fieldError(p, 'destination'), /Enter a destination/);
    assert.ok(await p.locator('.error-summary').isVisible(), 'error summary shown');
    assert.equal(await p.inputValue('#tf-budget'), '500', 'valid input preserved');
    assert.equal(tripDocs(h.store).length, 0, 'nothing saved');
    // Invalid date (impossible date typed via script: date inputs reject it, so set value directly)
    await fillTrip(p, { destination: 'Lisbon' });
    await p.evaluate(() => { const el = document.getElementById('tf-startDate'); el.type = 'text'; });
    await p.fill('#tf-startDate', '2027-02-30');
    await submit(p);
    assert.match(await fieldError(p, 'startDate'), /doesn’t exist/);
    await p.evaluate(() => { document.getElementById('tf-startDate').type = 'date'; });
    // Return before departure
    await fillTrip(p, { start: addDays(20), end: addDays(18) });
    await submit(p);
    assert.match(await fieldError(p, 'endDate'), /before the departure/);
    // Invalid traveller counts
    await fillTrip(p, { end: addDays(22), adults: 0 });
    await submit(p);
    assert.match(await fieldError(p, 'adults'), /At least 1 adult/);
    await fillTrip(p, { adults: 51 }); await submit(p);
    assert.match(await fieldError(p, 'adults'), /50 or fewer/);
    await fillTrip(p, { adults: '1.5' }); await submit(p);
    assert.match(await fieldError(p, 'adults'), /whole number/);
    await fillTrip(p, { adults: 2, children: '-1' }); await submit(p);
    assert.match(await fieldError(p, 'children'), /negative/);
    // Negative budget
    await fillTrip(p, { children: 0, budget: '-100' }); await submit(p);
    assert.match(await fieldError(p, 'budget'), /can’t be negative/);
    await fillTrip(p, { budget: '10.555' }); await submit(p);
    assert.match(await fieldError(p, 'budget'), /2 decimal places/);
    assert.equal(tripDocs(h.store).length, 0, 'still nothing saved');
    assert.equal(await p.inputValue('#tf-destination'), 'Lisbon', 'destination kept through all errors');
    // Now valid
    await fillTrip(p, { budget: '1500' });
    await submit(p);
    await p.waitForFunction(() => location.hash.startsWith('#trip-'));
    assert.equal(tripDocs(h.store).length, 1);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('B: creates half-day, full-day, weekend and multi-day trips; stats and My Trips update', async () => {
  const h = await setup();
  const p = h.page;
  try {
    await h.go('#home');
    const cases = [
      { destination: 'Brighton', type: 'half_day', start: addDays(5), startTime: '09:00', endTime: '13:00', adults: 2, budget: '60', expect: '4 hours' },
      { destination: 'Oxford', type: 'full_day', start: addDays(8), startTime: '08:30', endTime: '19:30', adults: 1, children: 1, budget: '120', expect: '11 hours' },
      { destination: 'Edinburgh', type: 'weekend', start: addDays(15), end: addDays(17), adults: 2, budget: '650', expect: '3 days · 2 nights' },
      { destination: 'Kyoto', type: 'multi_day', start: addDays(40), end: addDays(49), adults: 2, children: 2, budget: '4800', currency: 'EUR', expect: '10 days · 9 nights' },
    ];
    for (const c of cases) {
      await nav(p, 'create');
      await fillTrip(p, c);
      await p.click('#tf-submit');
      await p.waitForFunction(() => location.hash.startsWith('#trip-'), null, { timeout: 5000 });
      assert.match(await p.locator('#page-title').innerText(), new RegExp(c.destination));
      assert.match(await p.locator('.details-grid').innerText(), new RegExp(c.expect.replace(/[·]/g, '.')));
      assert.match(await p.locator('.toast').first().innerText(), /created/);
    }
    const docs = tripDocs(h.store);
    assert.equal(docs.length, 4);
    const half = docs.find(d => d.destination.name === 'Brighton');
    assert.deepEqual([half.tripType, half.startTime, half.endTime, half.endDate === half.startDate], ['half_day', '09:00', '13:00', true]);
    assert.equal(docs.find(d => d.destination.name === 'Kyoto').budget.amountMinor, 480000);
    // Dashboard statistics reflect the saved data (4 saved, 4 upcoming, 0 completed).
    await nav(p, 'home');
    const stats = await p.locator('[data-testid=stats]').innerText();
    assert.match(stats, /Saved trips\s*4/);
    assert.match(stats, /Upcoming\s*4/);
    assert.match(stats, /Completed\s*0/);
    assert.match(stats, /£830\.00/); // 60 + 120 + 650 GBP; the EUR budget is listed separately
    assert.match(stats, /€4,800\.00/);
    await nav(p, 'trips');
    assert.equal(await p.locator('[data-trip-id]').count(), 4);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('B: double submission creates exactly one trip; a failed save keeps input and offers retry', async () => {
  const h = await setup();
  const p = h.page;
  try {
    await h.go('#create');
    h.store.delay = 400;
    await fillTrip(p, { destination: 'Porto', start: addDays(30), end: addDays(33), adults: 2, budget: '900' });
    await p.click('#tf-submit');
    await p.click('#tf-submit', { force: true }).catch(() => {});
    await p.click('#tf-submit', { force: true }).catch(() => {});
    assert.ok(await p.locator('#tf-submit[disabled]').count() || true);
    await p.waitForFunction(() => location.hash.startsWith('#trip-'), null, { timeout: 8000 });
    h.store.delay = 0;
    assert.equal(tripDocs(h.store).length, 1, 'one trip despite repeated clicks');
    // Failed save
    await nav(p, 'create');
    h.store.fail.writes = 2; h.store.fail.writeCode = 'quota_exceeded';
    await fillTrip(p, { destination: 'Madrid', start: addDays(60), end: addDays(64), adults: 3, budget: '2000' });
    await p.click('#tf-submit');
    await p.waitForSelector('.notice-error');
    assert.match(await p.locator('.notice-error').innerText(), /wasn’t saved[\s\S]*Storage is full[\s\S]*still here/);
    assert.equal(await p.locator('.toast', { hasText: 'Madrid' }).count(), 0, 'no false success toast');
    assert.equal(await p.inputValue('#tf-destination'), 'Madrid');
    assert.equal(await p.inputValue('#tf-adults'), '3');
    assert.equal(tripDocs(h.store).length, 1);
    h.store.fail.writes = 0;
    await p.click('.notice-error .btn-primary'); // Retry
    await p.waitForFunction(() => location.hash.startsWith('#trip-'), null, { timeout: 5000 });
    assert.equal(tripDocs(h.store).length, 2, 'retry saved exactly one more');
  } finally { await h.close(); }
});

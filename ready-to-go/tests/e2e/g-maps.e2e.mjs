// TEST G — Maps: loads with progress, marker counts match the data, zoom/pan by
// buttons, keyboard and mouse, marker details, per-day routes, pin mode persists,
// units, empty states, and a map-shape download failure with Retry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, addDays, waitTitle } from '../helpers/harness.mjs';

const COL = 'data/users/viewer-test-1';
const D1 = addDays(10), D2 = addDays(11);
const act = (id, date, order, name, loc, time) => ({ id, tripId: 'mmmm1', date, order, name, category: 'sightseeing', location: loc, startTime: time, status: 'planned', provenance: { source: 'user' } });
function seed(store, { withActs = true } = {}) {
  store.cols.set(COL, new Map([
    ['trip-mmmm1', { id: 'mmmm1', schemaVersion: 1, destination: { name: 'Lisbon', countryCode: 'PT', lat: 38.72, lon: -9.14, catalogId: 'lisbon' }, origin: { name: '' }, tripType: 'weekend', startDate: D1, endDate: D2, travellers: { adults: 2, children: 0 }, budget: { amountMinor: 0, currency: 'EUR' }, styles: [], interests: [], requirements: '', rates: {}, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }],
    ...(withActs ? [['itin-mmmm1', { tripId: 'mmmm1', activities: [
      act('s1', D1, 0, 'Belém Tower', { name: 'Belém', lat: 38.6916, lon: -9.2160 }, '09:00'),
      act('s2', D1, 1, 'Jerónimos Monastery', { name: 'Belém', lat: 38.6979, lon: -9.2068 }, '11:00'),
      act('s3', D1, 2, 'Alfama walk', { name: 'Alfama', lat: 38.7139, lon: -9.1300 }, '15:00'),
      act('s4', D2, 0, 'Sintra day', { name: 'Sintra', lat: 38.7976, lon: -9.3906 }, '09:00'),
      act('s5', D2, 1, 'Dinner in Bairro Alto', { name: '' }, '20:00'),
    ] }]] : []),
  ]));
}
const k = page => page.locator('svg.map-svg').getAttribute('data-k').then(Number);
const x = page => page.locator('svg.map-svg').getAttribute('data-x').then(Number);
const settle = page => page.waitForTimeout(500);
const markers = (page, prefix) => page.locator(`[data-marker^="${prefix}"]`).count();

test('G: world map loads with visible progress; markers match the data; zoom and pan work', async () => {
  const h = await setup(); seed(h.store);
  try {
    // slow the shape download so the progress indicator is observable
    await h.page.route('**/geo/countries-50m.json', async r => { await new Promise(res => setTimeout(res, 700)); await r.continue(); });
    await h.page.goto(h.base + '#maps');
    await h.page.waitForSelector('.map-loading');
    assert.match(await h.page.locator('.map-loading').innerText(), /Loading the map/);
    await h.page.waitForSelector('svg.map-svg', { timeout: 15000 });
    assert.match(await h.page.locator('#main').innerText(), /country outlines only/i, 'limitation stated on screen');
    await h.page.click('[aria-label="Show the whole world"]'); await settle(h.page);
    assert.equal(await k(h.page), 1);
    assert.equal(await markers(h.page, 'd-'), 40, 'one marker per catalogue destination');
    assert.equal(await markers(h.page, 't-'), 1, 'one marker per trip');
    assert.ok(await h.page.locator('path.map-land').getAttribute('d').then(d => d.length > 10000), 'real country shapes drawn');

    await h.page.click('[aria-label="Zoom in"]'); await settle(h.page);
    const k1 = await k(h.page); assert.ok(k1 > 1.5, `zoom in ${k1}`);
    await h.page.click('[aria-label="Zoom out"]'); await settle(h.page);
    assert.ok(await k(h.page) < k1, 'zoom out');
    await h.page.focus('svg.map-svg'); await h.page.keyboard.press('+'); await settle(h.page);
    const k2 = await k(h.page); assert.ok(k2 > 1.5, 'keyboard zoom');
    const x0 = await x(h.page);
    await h.page.keyboard.press('ArrowLeft'); await settle(h.page);
    assert.notEqual(await x(h.page), x0, 'keyboard pan');
    // mouse drag pan
    const box = await h.page.locator('svg.map-svg').boundingBox();
    const x1 = await x(h.page);
    await h.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await h.page.mouse.down(); await h.page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, { steps: 6 }); await h.page.mouse.up();
    await settle(h.page);
    assert.notEqual(await x(h.page), x1, 'drag pan');
    // mouse wheel zoom
    const k3 = await k(h.page);
    await h.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await h.page.mouse.wheel(0, -400); await settle(h.page);
    assert.ok(await k(h.page) > k3, 'wheel zoom');
    await h.page.keyboard.press('0'); await settle(h.page);
    assert.equal(await k(h.page), 1, 'reset with 0');
    // keyboard: Tab from the map reaches the trip marker; Enter selects it
    await h.page.keyboard.press('Tab');
    assert.equal(await h.page.evaluate(() => document.activeElement?.getAttribute('data-marker')), 't-mmmm1');
    await h.page.keyboard.press('Enter');
    assert.match(await h.page.locator('.marker-details').innerText(), /Lisbon/);
    await h.page.click('.marker-details [aria-label=Close]');

    // marker details
    await h.page.click('[data-marker="d-cairo"]');
    assert.match(await h.page.locator('.marker-details').innerText(), /Cairo[\s\S]*Egypt[\s\S]*View destination/);
    await h.page.click('.marker-details a');
    await h.page.waitForFunction(() => location.hash === '#destination-cairo');
    await h.go('#maps');
    await h.page.click('[aria-label="Show the whole world"]'); await settle(h.page);
    await h.page.click('[data-marker="t-mmmm1"]');
    assert.match(await h.page.locator('.marker-details').innerText(), /Lisbon[\s\S]*Show itinerary/);
    // layer toggle
    await h.page.click('#layer-destinations'); await settle(h.page);
    assert.equal(await markers(h.page, 'd-'), 0, 'destinations layer off');
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('G: trip map — stop markers and per-day routes match the itinerary; day filter; distances follow units', async () => {
  const h = await setup(); seed(h.store);
  try {
    await h.go('#maps-mmmm1');
    await h.page.waitForSelector('svg.map-svg');
    await settle(h.page);
    assert.ok(await k(h.page) > 5, 'zoomed to the trip');
    assert.equal(await markers(h.page, 'a-'), 4, 'one marker per activity with coordinates');
    assert.equal(await h.page.locator('path.map-route').count(), 1, 'route for the day with 2+ stops (day 2 has one)');
    assert.equal(await h.page.locator('[data-stop]').count(), 4);
    const list = await h.page.locator('.stop-list').innerText();
    assert.match(list, /Belém Tower[\s\S]*Jerónimos Monastery[\s\S]*Alfama walk[\s\S]*Sintra day/);
    assert.match(list, /\d+(\.\d+)?\s?km/);
    assert.match(await h.page.locator('.pin-list').innerText(), /Dinner in Bairro Alto/, 'activity without coordinates offered for pinning');

    await h.page.click('[data-stop=s1]');
    const det = await h.page.locator('.marker-details').innerText();
    assert.match(det, /Belém Tower[\s\S]*Day 1[\s\S]*stop 1/i);
    // straight-line distance to the next stop, computed independently here (haversine, R = 6371 km)
    const rad = d => d * Math.PI / 180, R = 6371;
    const [a1, o1, a2, o2] = [38.6916, -9.2160, 38.6979, -9.2068].map(rad);
    const km = 2 * R * Math.asin(Math.sqrt(Math.sin((a2 - a1) / 2) ** 2 + Math.cos(a1) * Math.cos(a2) * Math.sin((o2 - o1) / 2) ** 2));
    assert.ok(det.includes(`Next: Jerónimos Monastery, ${km.toFixed(1)} km away`), `expected ${km.toFixed(2)} km in: ${det}`);

    await h.page.selectOption('#map-day', D2); await settle(h.page);
    assert.equal(await markers(h.page, 'a-'), 1, 'day filter shows only that day');
    assert.equal(await h.page.locator('path.map-route').count(), 0);

    // imperial units
    await h.go('#preferences');
    await h.page.click('label:has(#units-imperial)');
    await h.page.waitForSelector('#sec-fmt .save-status.is-saved');
    await h.go('#maps-mmmm1');
    await h.page.waitForSelector('.stop-list');
    assert.match(await h.page.locator('.stop-list').innerText(), /\d+(\.\d+)?\s?mi/);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('G: pin mode sets coordinates by clicking the map; Esc cancels; the pin persists after reload', async () => {
  const h = await setup(); seed(h.store);
  try {
    await h.go('#maps-mmmm1');
    await h.page.waitForSelector('svg.map-svg'); await settle(h.page);
    await h.page.click('[data-pin=s5]');
    assert.match(await h.page.locator('.notice').filter({ hasText: 'Pinning' }).innerText(), /Dinner in Bairro Alto/);
    await h.page.keyboard.press('Escape');
    await h.page.locator('.notice', { hasText: 'Pinning' }).waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
    assert.equal(await h.page.locator('.notice', { hasText: 'Pinning' }).count(), 0, 'Esc cancels');

    await h.page.click('[data-pin=s5]');
    const box = await h.page.locator('svg.map-svg').boundingBox();
    await h.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await h.page.locator('.toast', { hasText: 'Pinned' }).waitFor();
    const saved = h.store.docs()['itin-mmmm1'].activities.find(a => a.id === 's5');
    assert.ok(Number.isFinite(saved.location.lat) && Number.isFinite(saved.location.lon), 'coordinates saved');
    // the trip view is centred on Lisbon, so a click in the middle lands near it
    assert.ok(Math.abs(saved.location.lat - 38.7) < 2 && Math.abs(saved.location.lon + 9.2) < 2, `near Lisbon: ${saved.location.lat},${saved.location.lon}`);
    assert.equal(await markers(h.page, 'a-'), 5);
    assert.equal(await h.page.locator('[data-pin]').count(), 0);

    await h.page.reload(); await h.page.waitForSelector('svg.map-svg'); await settle(h.page);
    assert.equal(await markers(h.page, 'a-'), 5, 'pin persists after reload');
    // the pin also shows in the itinerary editor
    await h.go('#itinerary-mmmm1');
    await h.page.click(`[data-day="${D2}"]`);
    assert.equal(await h.page.locator('[data-activity=s5]').count(), 1);
  } finally { await h.close(); }
});

test('G: empty states — no trips, a trip without activities; "Show on map" from a destination', async () => {
  const h = await setup();
  try {
    await h.go('#maps');
    assert.match(await h.page.locator('.map-panel').innerText(), /No trips on the map yet/);
    await h.page.waitForSelector('svg.map-svg');
    await h.go('#destination-cusco');
    await h.page.click('text=Show on map');
    await h.page.waitForFunction(() => location.hash === '#maps');
    await h.page.waitForSelector('.marker-details');
    assert.match(await h.page.locator('.marker-details').innerText(), /Cusco/);
  } finally { await h.close(); }
  const h2 = await setup(); seed(h2.store, { withActs: false });
  try {
    await h2.go('#maps-mmmm1');
    assert.match(await h2.page.locator('.map-panel').innerText(), /No stops on the map yet[\s\S]*Plan the itinerary/);
    await h2.go('#maps-nope');
    assert.match(await h2.page.locator('#main').innerText(), /Trip not found/);
  } finally { await h2.close(); }
});

test('G: map-shape download failure shows an error with Retry that recovers', async () => {
  const h = await setup();
  try {
    let fail = true;
    await h.page.route('**/geo/countries-50m.json', r => (fail ? r.fulfill({ status: 503, body: '' }) : r.continue()));
    await h.page.goto(h.base + '#maps');
    await waitTitle(h.page, 'Maps');
    await h.page.waitForSelector('.map-error .error-state');
    assert.match(await h.page.locator('.map-error').innerText(), /The map couldn.t be loaded[\s\S]*Try again/);
    fail = false;
    await h.page.click('.map-error button');
    await h.page.waitForSelector('svg.map-svg', { timeout: 15000 });
  } finally { await h.close(); }
});

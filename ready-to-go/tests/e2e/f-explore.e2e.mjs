// TEST F — Explore: search (city, country, accents, active language), filters,
// clear, detail page, Back keeps search+filters, no results, catalogue load failure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setup, setLang, waitTitle } from '../helpers/harness.mjs';

const CATALOG = JSON.parse(readFileSync(new URL('../../public/data/destinations.json', import.meta.url), 'utf8'));
const ids = page => page.locator('[data-dest]').evaluateAll(els => els.map(e => e.getAttribute('data-dest')));
const search = async (page, q) => { await page.fill('#explore-q', q); await page.waitForTimeout(150); };

test('F: catalogue loads; search by city, country, accent-free and in another language', async () => {
  const h = await setup();
  try {
    await h.go('#explore');
    await h.page.waitForSelector('[data-testid=dest-grid]');
    assert.equal((await ids(h.page)).length, CATALOG.length, 'all 40 destinations shown');
    assert.match(await h.page.locator('.result-count').innerText(), /40 destinations/);
    // every card has a photo that actually loads (bundled file, decoded); photos are lazy, so scroll through them
    for (const card of await h.page.locator('[data-dest]').all()) await card.scrollIntoViewIfNeeded();
    await h.page.waitForFunction(() => [...document.querySelectorAll('[data-dest] img')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 20000 });
    assert.equal(await h.page.locator('[data-dest] .photo-error').count(), 0);
    await h.page.evaluate(() => window.scrollTo(0, 0));

    await search(h.page, 'kyoto');
    assert.deepEqual(await ids(h.page), ['kyoto']);
    await search(h.page, 'Japan'); // country name, from Intl
    assert.deepEqual((await ids(h.page)).sort(), ['kyoto', 'tokyo']);
    await search(h.page, 'reykjavik'); // catalogue spells Reykjavík
    assert.deepEqual(await ids(h.page), ['reykjavik']);
    await search(h.page, 'CUSCO');
    assert.deepEqual(await ids(h.page), ['cusco']);
    await search(h.page, 'zzzz-no-such-place');
    assert.equal((await ids(h.page)).length, 0);
    assert.match(await h.page.locator('#main').innerText(), /No destinations match/);
    await h.page.click('.empty button'); // Clear filters from the empty state
    assert.equal((await ids(h.page)).length, 40);

    // Active language: switch to French, search a French country name
    await h.go('#preferences');
    await setLang(h.page, 'fr', 'fr-FR');
    await h.go('#explore');
    await search(h.page, 'Japon');
    assert.deepEqual((await ids(h.page)).sort(), ['kyoto', 'tokyo']);
    assert.match(await h.page.locator('.result-count').innerText(), /2 destinations/);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('F: filters (category, region, month) combine; results match an independent filter; clear resets', async () => {
  const h = await setup();
  try {
    await h.go('#explore');
    await h.page.waitForSelector('[data-testid=dest-grid]');
    await h.page.click('#cat-beaches');
    let expected = CATALOG.filter(d => d.cats.includes('beaches')).map(d => d.id).sort();
    assert.deepEqual((await ids(h.page)).sort(), expected);
    await h.page.selectOption('#explore-region', 'asia');
    expected = CATALOG.filter(d => d.cats.includes('beaches') && d.region === 'asia').map(d => d.id).sort();
    assert.deepEqual((await ids(h.page)).sort(), expected);
    assert.ok(expected.length > 0);
    await h.page.selectOption('#explore-month', '1');
    expected = CATALOG.filter(d => d.cats.includes('beaches') && d.region === 'asia' && d.best.includes(1)).map(d => d.id).sort();
    assert.deepEqual((await ids(h.page)).sort(), expected);
    await h.page.click('#cat-culture'); // two categories = both required
    expected = CATALOG.filter(d => d.cats.includes('beaches') && d.cats.includes('culture') && d.region === 'asia' && d.best.includes(1)).map(d => d.id).sort();
    assert.deepEqual((await ids(h.page)).sort(), expected);
    assert.equal(await h.page.getAttribute('#cat-culture', 'aria-pressed'), 'true');
    await h.page.click('#explore-clear');
    assert.equal((await ids(h.page)).length, 40);
    assert.equal(await h.page.inputValue('#explore-region'), 'all');
    assert.equal(await h.page.inputValue('#explore-month'), 'all');
    assert.equal(await h.page.getAttribute('#cat-beaches', 'aria-pressed'), 'false');
    assert.ok(await h.page.isDisabled('#explore-clear'));
  } finally { await h.close(); }
});

test('F: destination detail — facts, local time, credit; Back keeps search and filters; Plan a trip pre-fills', async () => {
  const h = await setup();
  try {
    await h.go('#explore');
    await h.page.waitForSelector('[data-testid=dest-grid]');
    await h.page.selectOption('#explore-region', 'europe');
    await search(h.page, 'lis');
    assert.deepEqual(await ids(h.page), ['lisbon']);
    await h.page.click('[data-dest=lisbon] a');
    await h.page.waitForFunction(() => location.hash === '#destination-lisbon');
    await waitTitle(h.page, 'Lisbon');
    const body = await h.page.locator('#main').innerText();
    assert.match(body, /Portugal/);
    assert.match(body, /Euro \(EUR\)/);
    assert.match(body, /Wikimedia Commons/);
    assert.match(body, /CC|Public domain|PD/i);
    assert.match(await h.page.title(), /Lisbon/);
    // local time is real: compare with Intl in Europe/Lisbon
    const shown = await h.page.locator('[data-testid=local-time]').innerText();
    const want = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' }).format(new Date());
    assert.ok(shown.includes(want.slice(0, 2)), `local time ${shown} ~ ${want}`);
    await h.page.waitForFunction(() => { const i = document.querySelector('.dest-photo img'); return i && i.complete && i.naturalWidth > 0; });

    await h.page.goBack(); // browser Back
    await h.page.waitForFunction(() => location.hash === '#explore');
    await h.page.waitForSelector('[data-testid=dest-grid]');
    assert.equal(await h.page.inputValue('#explore-q'), 'lis');
    assert.equal(await h.page.inputValue('#explore-region'), 'europe');
    assert.deepEqual(await ids(h.page), ['lisbon']);

    await h.page.click('[data-dest=lisbon] a');
    await h.page.waitForSelector('#plan-here');
    await h.page.click('#plan-here');
    await h.page.waitForFunction(() => location.hash === '#create');
    assert.equal(await h.page.inputValue('#tf-destination'), 'Lisbon');

    // in-page back link from a detail page
    await h.go('#destination-kyoto');
    await h.page.click('.back-link');
    await h.page.waitForFunction(() => location.hash === '#explore');
    // unknown destination id
    await h.go('#destination-atlantis');
    assert.match(await h.page.locator('#main').innerText(), /Destination not found/);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('F: a photo that fails to load shows the fallback tile with the place name', async () => {
  const h = await setup();
  try {
    await h.page.route('**/img/dest/kyoto-card.webp', r => r.fulfill({ status: 404, body: '' }));
    await h.go('#explore');
    await h.page.waitForSelector('[data-dest=kyoto] .photo-error .photo-fallback');
    assert.match(await h.page.locator('[data-dest=kyoto] .photo-fallback').innerText(), /Kyoto/);
  } finally { await h.close(); }
});

test('F: catalogue load failure shows an error with Retry that recovers', async () => {
  const h = await setup();
  try {
    let fail = true;
    await h.page.route('**/data/destinations.json', r => (fail ? r.fulfill({ status: 503, body: 'down' }) : r.continue()));
    await h.page.goto(h.base + '#explore');
    await h.page.waitForSelector('.error-state');
    assert.match(await h.page.locator('.error-state').innerText(), /Destinations couldn.t be loaded[\s\S]*Try again/);
    fail = false;
    await h.page.click('.error-state button');
    await h.page.waitForSelector('[data-testid=dest-grid]');
    assert.equal((await ids(h.page)).length, 40);
  } finally { await h.close(); }
});

test('F: trip cards on Home show their destination photo once the catalogue arrives (no stuck fallback)', async () => {
  const h = await setup();
  try {
    const { addDays } = await import('../helpers/harness.mjs');
    h.store.cols.set('data/users/viewer-test-1', new Map([['trip-ph1', { id: 'ph1', destination: { name: 'Lisbon', countryCode: 'PT', lat: 38.72, lon: -9.14, catalogId: 'lisbon' }, origin: {}, tripType: 'weekend', startDate: addDays(5), endDate: addDays(7), travellers: { adults: 2, children: 0 }, budget: { amountMinor: 0, currency: 'EUR' }, styles: [], rates: {}, createdAt: 'x' }]]));
    // slow catalogue: cards render before it arrives
    await h.page.route('**/data/destinations.json', async r => { await new Promise(res => setTimeout(res, 800)); await r.continue(); });
    await h.go('#home');
    await h.page.waitForFunction(() => { const i = document.querySelector('[data-trip-id=ph1] img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });
    assert.equal(await h.page.locator('[data-trip-id=ph1] .photo-error').count(), 0);
  } finally { await h.close(); }
});

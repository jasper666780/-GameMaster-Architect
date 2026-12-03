// TEST K — Global states on every data screen: loading (skeleton), empty, error (Retry), success.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, addDays } from '../helpers/harness.mjs';

const SCREENS = ['#home', '#trips', '#create', '#itinerary', '#budget', '#maps', '#preferences'];
const seed = store => store.cols.set('data/users/viewer-test-1', new Map([['trip-k1', { id: 'k1', destination: { name: 'Rome', countryCode: 'IT', lat: 41.9, lon: 12.5 }, origin: {}, tripType: 'weekend', startDate: addDays(5), endDate: addDays(7), travellers: { adults: 2, children: 0 }, budget: { amountMinor: 50000, currency: 'EUR' }, styles: [], rates: {}, createdAt: 'x' }]]));

test('K: loading state (skeleton, no zeros) on every data screen', async () => {
  for (const s of SCREENS) {
    const h = await setup(); h.store.fail.hang = true;
    try {
      await h.page.goto(h.base + s); await h.page.waitForSelector('#page-title, .skeleton');
      await h.page.waitForTimeout(300);
      assert.ok(await h.page.locator('.skeleton').count() > 0, `skeleton on ${s}`);
      const text = await h.page.locator('#main').innerText();
      assert.ok(!/\b0 trips\b|Saved trips\s*0/.test(text), `no fake zeros on ${s}`);
    } finally { await h.close(); }
  }
});

test('K: error state with Retry on every data screen', async () => {
  for (const s of SCREENS) {
    const h = await setup(); h.store.fail.subscribe = 'unavailable';
    try {
      await h.page.goto(h.base + s); await h.page.waitForSelector('.error-state', { timeout: 8000 });
      assert.match(await h.page.locator('.error-state').first().innerText(), /Try again/, `retry on ${s}`);
    } finally { await h.close(); }
  }
});

test('K: empty states with a next step on every data screen', async () => {
  const h = await setup();
  try {
    for (const [s, re] of [['#home', /Create your first trip/], ['#trips', /No trips yet/], ['#itinerary', /No trips to plan yet/], ['#budget', /No budgets yet/], ['#maps', /No trips on the map yet/]]) {
      await h.go(s);
      assert.match(await h.page.locator('#main').innerText(), re, `empty state on ${s}`);
      assert.ok(await h.page.locator('.empty a, .empty button').count() > 0, `action on ${s}`);
    }
  } finally { await h.close(); }
});

test('K: success state — data screens render saved information', async () => {
  const h = await setup(); seed(h.store);
  try {
    await h.go('#home'); assert.match(await h.page.locator('[data-testid=stats]').innerText(), /Saved trips\s*1/);
    await h.go('#trips'); assert.equal(await h.page.locator('[data-trip-id=k1]').count(), 1);
    await h.go('#itinerary'); await h.page.waitForFunction(() => location.hash === '#itinerary-k1');
    await h.go('#budget'); assert.match(await h.page.locator('.budget-trip').innerText(), /Rome/);
  } finally { await h.close(); }
});

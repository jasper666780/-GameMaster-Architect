// TEST J — Stability: refresh mid-task, missing/corrupt data, failed load, failed save,
// repeated clicks, invalid input fuzzing, navigation during editing, data consistency.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, fillTrip, tripDocs, addDays, nav, confirm } from '../helpers/harness.mjs';

test('J: refresh during trip creation restores the unsent draft', async () => {
  const h = await setup();
  const p = h.page;
  try {
    await h.go('#create');
    await fillTrip(p, { destination: 'Valencia', adults: 3, budget: '777' });
    await p.waitForTimeout(600); // draft is saved after a short pause
    await p.reload(); await p.waitForSelector('#tf-destination');
    assert.equal(await p.inputValue('#tf-destination'), 'Valencia');
    assert.equal(await p.inputValue('#tf-adults'), '3');
    assert.equal(await p.inputValue('#tf-budget'), '777');
    assert.match(await p.locator('.notice-info').innerText(), /Unsaved draft restored/);
    await p.click('.notice-info button:has-text("Start over")');
    assert.equal(await p.inputValue('#tf-destination'), '');
  } finally { await h.close(); }
});

test('J: failed load shows an explanation and Retry recovers without losing data', async () => {
  const h = await setup();
  const p = h.page;
  try {
    h.store.cols.set('data/users/viewer-test-1', new Map([['trip-x1', { id: 'x1', destination: { name: 'Oslo' }, origin: {}, tripType: 'weekend', startDate: addDays(5), endDate: addDays(7), travellers: { adults: 1, children: 0 }, budget: { amountMinor: 0, currency: 'NOK' }, styles: [], rates: {}, createdAt: 'x' }]]));
    h.store.fail.subscribe = 'unavailable';
    await p.goto(h.base + '#trips'); await p.waitForSelector('.error-state');
    assert.match(await p.locator('.error-state').innerText(), /couldn’t be loaded[\s\S]*Try again/);
    assert.ok(!/stack|TypeError|at /.test(await p.locator('.error-state').innerText()), 'no technical details');
    await p.click('.error-state .btn-primary');
    await p.waitForSelector('[data-trip-id=x1]');
    assert.equal(tripDocs(h.store).length, 1);
  } finally { await h.close(); }
});

test('J: slow storage shows skeletons (no fake zeros) and offers browser storage', async () => {
  const h = await setup();
  const p = h.page;
  try {
    h.store.fail.hang = true;
    await p.goto(h.base + '#home'); await p.waitForSelector('#page-title');
    assert.ok(await p.locator('.skeleton').count() > 0, 'skeletons while loading');
    assert.equal(await p.locator('[data-testid=stats]').count(), 0, 'no statistics before data');
    await p.waitForSelector('.notice-info:has-text("Still connecting")', { timeout: 13000 });
    await p.click('.notice-info button:has-text("Use this browser instead")');
    await p.waitForSelector('.welcome-card');
    assert.match(await p.locator('.storage-pill').first().innerText(), /this browser/);
  } finally { await h.close(); }
});

test('J: corrupt browser data is backed up, never silently deleted, and can be reset', async () => {
  const h = await setup({ mock: false });
  const p = h.page;
  try {
    await p.goto(h.base + '#home');
    await p.evaluate(() => localStorage.setItem('rtg:v1:docs', '{not json'));
    await p.reload(); await p.waitForSelector('.error-state');
    assert.match(await p.locator('.error-state').first().innerText(), /couldn’t be read/);
    const keys = await p.evaluate(() => Object.keys(localStorage));
    assert.ok(keys.some(k => k.startsWith('rtg:v1:docs:backup-')), 'backup copy kept');
    assert.equal(await p.evaluate(() => localStorage.getItem('rtg:v1:docs')), '{not json', 'original untouched');
    await p.click('.error-state .btn-danger >> nth=0'); await confirm(p, true);
    await p.waitForSelector('.welcome-card');
  } finally { await h.close(); }
});

test('J: storage unavailable falls back to memory with an honest warning', async () => {
  const h = await setup({ mock: false, initScript: () => { Storage.prototype.setItem = function () { throw new DOMException('blocked', 'SecurityError'); }; } });
  const p = h.page;
  try {
    await p.goto(h.base + '#home'); await p.waitForSelector('#page-title');
    await p.waitForSelector('.notice-warn');
    assert.match(await p.locator('.notice-warn').innerText(), /changes will be lost/);
    assert.match(await p.locator('.storage-pill').first().innerText(), /Not saved/);
  } finally { await h.close(); }
});

test('J: repeated clicks, fuzzed inputs and navigation during editing keep data consistent', async () => {
  const h = await setup();
  const p = h.page;
  try {
    await h.go('#create');
    // fuzz: odd characters, huge numbers, scripts — stored as text, never executed
    const nasty = '<img src=x onerror=alert(1)> Café “Ω” 😀';
    await fillTrip(p, { destination: nasty, start: addDays(9), end: addDays(11), adults: '2', budget: '1e9' });
    await p.click('#tf-submit');
    assert.match(await p.locator('#tf-budget-error').innerText(), /using digits/);
    await fillTrip(p, { budget: '99999999999' }); await p.click('#tf-submit');
    assert.match(await p.locator('#tf-budget-error').innerText(), /too large/);
    await fillTrip(p, { budget: '250' });
    for (let i = 0; i < 10; i++) p.click('#tf-submit', { force: true, noWaitAfter: true }).catch(() => {});
    await p.waitForFunction(() => location.hash.startsWith('#trip-'), null, { timeout: 8000 });
    await p.waitForTimeout(500);
    assert.equal(tripDocs(h.store).length, 1, 'ten clicks, one trip');
    assert.equal(await p.locator('#page-title').innerText(), nasty, 'shown as text');
    assert.equal(await p.locator('#main img[src=x]').count(), 0, 'no injected element');
    // Navigation during editing an activity: dialog guard
    const id = tripDocs(h.store)[0].id;
    await p.evaluate(i => { location.hash = '#itinerary-' + i; }, id); await p.waitForSelector('#add-activity');
    await p.click('#add-activity'); await p.fill('#ae-name', 'Half typed');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#confirm-ok');
    await confirm(p, false); // keep editing
    assert.equal(await p.inputValue('#ae-name'), 'Half typed');
    await p.keyboard.press('Escape'); await confirm(p, true);
    assert.equal(await p.locator('#ae-name').count(), 0);
    // Consistency: stats equal data, no orphans after delete
    await nav(p, 'home');
    assert.match(await p.locator('[data-testid=stats]').innerText(), /Saved trips\s*1/);
    await nav(p, 'trips');
    await p.click('.trip-card .icon-btn-danger-ghost'); await confirm(p, true); await p.waitForTimeout(300);
    const left = Object.keys(h.store.docs()).filter(k => k !== 'settings');
    assert.deepEqual(left, [], 'no orphaned documents');
  } finally { await h.close(); }
});

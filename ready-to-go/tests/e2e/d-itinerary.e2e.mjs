// TEST D — Itinerary: add, edit, delete, change time, reorder (drag + keyboard), move between days,
// overlap warnings that never change times, empty states, outside-dates handling, persistence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, confirm, addDays } from '../helpers/harness.mjs';

const D0 = addDays(20), D1 = addDays(21), D2 = addDays(22);
function seed(store) {
  store.cols.set('data/users/viewer-test-1', new Map([
    ['trip-tttt1', { id: 'tttt1', destination: { name: 'Lisbon', countryCode: 'PT' }, origin: { name: '' }, tripType: 'multi_day', startDate: D0, endDate: D2, travellers: { adults: 2, children: 0 }, budget: { amountMinor: 100000, currency: 'EUR' }, styles: [], interests: [], requirements: '', rates: {}, createdAt: '2026-01-01T00:00:00Z', schemaVersion: 1 }],
  ]));
}
const acts = store => store.docs()['itin-tttt1']?.activities || [];
const rowNames = page => page.locator('.activity .act-name').allInnerTexts();
async function add(page, a) {
  await page.click('#add-activity');
  await page.fill('#ae-name', a.name);
  if (a.category) await page.selectOption('#ae-category', a.category);
  if (a.date) await page.selectOption('#ae-date', a.date);
  if (a.start) await page.fill('#ae-startTime', a.start);
  if (a.end) await page.fill('#ae-endTime', a.end);
  if (a.cost) await page.fill('#ae-cost', a.cost);
  if (a.notes) await page.fill('#ae-notes', a.notes);
  await page.click('#ae-save');
}

test('D: full itinerary workflow', async () => {
  const h = await setup(); seed(h.store);
  const p = h.page;
  try {
    await h.go('#itinerary-tttt1');
    assert.match(await p.locator('.empty').innerText(), /Your itinerary is empty/);
    // Validation inside the editor
    await p.click('#add-activity'); await p.click('#ae-save');
    assert.match(await p.locator('#ae-name-error').innerText(), /Give this activity a name/);
    await p.fill('#ae-name', 'Bad times'); await p.fill('#ae-startTime', '10:00'); await p.fill('#ae-endTime', '09:00'); await p.click('#ae-save');
    assert.match(await p.locator('#ae-endTime-error').innerText(), /before the start time/);
    await p.click('.dialog-head .icon-btn'); await confirm(p, true); // discard
    // Add in non-chronological order; list stays chronological
    await add(p, { name: 'Lunch at Time Out Market', category: 'lunch', start: '12:30', end: '13:30', cost: '45' });
    await add(p, { name: 'Belém Tower', category: 'sightseeing', start: '09:00', end: '10:30', notes: 'Book tickets online' });
    await add(p, { name: 'Tram 28', category: 'transport', start: '11:00', end: '12:00' });
    await p.waitForTimeout(200);
    assert.deepEqual(await rowNames(p), ['Belém Tower', 'Tram 28', 'Lunch at Time Out Market']);
    assert.equal(acts(h.store).length, 3);
    // Overlap: asked, user chooses "Change times" -> nothing saved, times untouched
    await add(p, { name: 'Jerónimos Monastery', category: 'sightseeing', start: '10:00', end: '11:30' });
    await p.waitForSelector('#confirm-ok');
    assert.match(await p.locator('.dialog-sm').innerText(), /overlaps with: Belém Tower[\s\S]*Tram 28/);
    await confirm(p, false);
    assert.equal(acts(h.store).length, 3, 'not saved when changing times');
    assert.equal(await p.inputValue('#ae-startTime'), '10:00', 'user time kept');
    // Save anyway -> saved, with warnings shown, times exactly as entered
    await p.click('#ae-save'); await confirm(p, true);
    await p.waitForTimeout(300);
    const j = acts(h.store).find(a => a.name === 'Jerónimos Monastery');
    assert.deepEqual([j.startTime, j.endTime], ['10:00', '11:30']);
    const warn = await p.locator('[data-activity] .act-warnings').allInnerTexts();
    assert.ok(warn.some(w => /Overlaps with Belém Tower/.test(w)), 'overlap warning shown');
    assert.equal(acts(h.store).find(a => a.name === 'Belém Tower').startTime, '09:00', 'other times untouched');
    // Edit + change time
    await p.click('[data-activity] .act-main >> text=Tram 28');
    await p.fill('#ae-startTime', '14:00'); await p.fill('#ae-endTime', '15:00');
    await p.click('#ae-save'); await p.waitForTimeout(300);
    assert.deepEqual(await rowNames(p), ['Belém Tower', 'Jerónimos Monastery', 'Lunch at Time Out Market', 'Tram 28']);
    // Reorder with keyboard on the drag handle (ArrowUp on Tram 28 -> position 3)
    await p.focus('[data-activity] >> nth=3 >> .drag-handle');
    await p.keyboard.press('ArrowUp'); await p.waitForTimeout(400);
    assert.deepEqual(await rowNames(p), ['Belém Tower', 'Jerónimos Monastery', 'Tram 28', 'Lunch at Time Out Market']);
    assert.match(await p.locator('.notice-info').innerText(), /no longer matches the start times/);
    assert.equal(acts(h.store).find(a => a.name === 'Tram 28').startTime, '14:00', 'reorder kept times');
    // Sort by time restores chronological order
    await p.click('.notice-info button:has-text("Sort by time")'); await p.waitForTimeout(300);
    assert.deepEqual(await rowNames(p), ['Belém Tower', 'Jerónimos Monastery', 'Lunch at Time Out Market', 'Tram 28']);
    // Reorder by drag (pointer): drag Lunch above Belém
    const from = await p.locator('[data-activity] >> nth=2 >> .drag-handle').boundingBox();
    const to = await p.locator('[data-activity] >> nth=0').boundingBox();
    await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await p.mouse.down();
    await p.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 12 });
    await p.mouse.up(); await p.waitForTimeout(400);
    assert.equal((await rowNames(p))[0], 'Lunch at Time Out Market', 'drag reorder');
    // Move between days via menu
    await p.click('[data-activity] >> nth=0 >> .menu-wrap .icon-btn');
    await p.click('.menu-item >> text=Move to another day');
    await p.selectOption('#move-day', D2);
    await p.click('#move-ok'); await p.waitForTimeout(300);
    const moved = acts(h.store).find(a => a.name === 'Lunch at Time Out Market');
    assert.deepEqual([moved.date, moved.startTime], [D2, '12:30'], 'moved with times kept');
    assert.equal(await p.locator(`[data-day="${D2}"]`).getAttribute('aria-selected'), 'true', 'new day shown');
    // Empty day state
    await p.click(`[data-day="${D1}"]`);
    assert.match(await p.locator('.day-panel .empty').innerText(), /Nothing planned for this day/);
    // Delete with confirm (cancel first)
    await p.click(`[data-day="${D0}"]`);
    await p.click('[data-activity] >> nth=0 >> .menu-wrap .icon-btn');
    await p.click('.menu-item.is-danger');
    await confirm(p, false);
    assert.equal(acts(h.store).length, 4);
    await p.click('[data-activity] >> nth=0 >> .menu-wrap .icon-btn');
    await p.click('.menu-item.is-danger');
    await confirm(p, true); await p.waitForTimeout(300);
    assert.equal(acts(h.store).length, 3);
    // Mark as needs replanning (Phase 2 preparation)
    await p.click('[data-activity] >> nth=0 >> .menu-wrap .icon-btn');
    await p.click('.menu-item >> text=Mark as needs replanning');
    await p.click('.dialog .chip >> text=No sun loungers');
    await p.fill('#replan-note', 'Beach full');
    await p.click('#replan-ok'); await p.waitForTimeout(300);
    assert.ok(acts(h.store).some(a => a.status === 'needs_replan' && a.replanReason === 'no_loungers' && a.replanNote === 'Beach full'));
    // Persistence across refresh
    const before = JSON.stringify(acts(h.store).map(a => [a.name, a.date, a.startTime, a.order]).sort());
    await p.reload(); await p.waitForSelector('.day-panel');
    assert.equal(await p.locator('[data-activity]').count(), acts(h.store).filter(a => a.date === D0).length);
    assert.equal(JSON.stringify(acts(h.store).map(a => [a.name, a.date, a.startTime, a.order]).sort()), before);
    assert.deepEqual(h.problems.filter(x => !/404/.test(x)), []);
  } finally { await h.close(); }
});

test('D: shortening trip dates keeps activities in an "outside the trip" list', async () => {
  const h = await setup(); seed(h.store);
  const p = h.page;
  try {
    await h.go('#itinerary-tttt1');
    await p.click(`[data-day="${D2}"]`);
    await add(p, { name: 'Sintra day trip', date: D2, start: '09:00', end: '18:00' });
    await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#edit-tttt1'; }); await p.waitForSelector('#tf-endDate');
    await p.fill('#tf-endDate', D1); await p.click('#tf-submit');
    await p.waitForFunction(() => location.hash === '#trip-tttt1');
    await p.evaluate(() => { location.hash = '#itinerary-tttt1'; }); await p.waitForSelector('.outside-panel');
    assert.match(await p.locator('.outside-panel').innerText(), /Sintra day trip/);
    assert.equal(acts(h.store).length, 1, 'activity not deleted');
    await p.click('.outside-panel .btn-secondary');
    await p.selectOption('#move-day', D1); await p.click('#move-ok'); await p.waitForTimeout(300);
    assert.equal(acts(h.store)[0].date, D1);
    assert.equal(await p.locator('.outside-panel').count(), 0);
  } finally { await h.close(); }
});

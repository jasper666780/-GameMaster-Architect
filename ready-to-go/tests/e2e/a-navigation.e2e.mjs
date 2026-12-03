// TEST A — Navigation: every section, repeatedly, at desktop, iPad (rail) and phone (tab bar + More).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, nav, title, VIEWPORTS, fillTrip, confirm } from '../helpers/harness.mjs';

const SECTIONS = [
  ['home', 'Home'], ['create', 'Create a trip'], ['trips', 'My Trips'], ['itinerary', 'Itinerary'],
  ['explore', 'Explore'], ['maps', 'Maps'], ['budget', 'Budget'], ['preferences', 'Settings'],
];
for (const [vpName, vp] of [['desktop', VIEWPORTS.desktop], ['ipadPortrait', VIEWPORTS.ipadPortrait], ['phone', VIEWPORTS.phone]]) {
  test(`A: navigation at ${vpName}`, async () => {
    const h = await setup({ viewport: vp });
    try {
      await h.go('#home');
      // three passes, the second in reverse order
      for (const pass of [SECTIONS, [...SECTIONS].reverse(), SECTIONS]) {
        for (const [id, expectTitle] of pass) {
          await nav(h.page, id);
          await h.page.waitForFunction(t => document.title.startsWith(t), expectTitle, { timeout: 5000 });
          assert.equal(await h.page.title(), `${expectTitle} · Ready to Go`, `title for ${id}`);
          const route = await h.page.locator('.shell').getAttribute('data-route');
          assert.equal(route, id === 'preferences' ? 'preferences' : id, `route for ${id}`);
          // active state: exactly one current item in the visible navigation
          const current = await h.page.locator('[aria-current=page]:visible').count();
          if (vp.width >= 700) {
            assert.equal(current, 1, `one active nav item for ${id}`);
            assert.equal(await h.page.locator(`[data-nav=${id}]`).getAttribute('aria-current'), 'page');
          } else if (['home', 'trips', 'create', 'explore'].includes(id)) {
            assert.equal(await h.page.locator(`[data-tab=${id}]`).getAttribute('aria-current'), 'page');
          } else {
            assert.match(await h.page.locator('[data-tab=more]').getAttribute('class'), /is-active/);
          }
          // not blank: a heading plus visible content
          const text = (await h.page.locator('#main').innerText()).trim();
          assert.ok(text.length > 40, `content on ${id}`);
          assert.ok(!(await h.page.locator('.error-state').count()), `no error state on ${id}`);
        }
      }
      // Back navigation returns to the previous screen.
      await nav(h.page, 'explore'); await nav(h.page, 'budget');
      await h.page.goBack(); await h.page.waitForTimeout(300);
      assert.equal(await h.page.locator('.shell').getAttribute('data-route'), 'explore');
      // Unknown route shows Not found, never blank.
      await h.page.evaluate(() => { location.hash = '#nowhere-xyz'; }); await h.page.waitForTimeout(300);
      assert.equal(await title(h.page), 'Page not found');
      assert.deepEqual(h.problems, []);
    } finally { await h.close(); }
  });
}

test('A: leaving a form with unsaved changes asks first; keeping and discarding both work', async () => {
  const h = await setup();
  try {
    await h.go('#create');
    await fillTrip(h.page, { destination: 'Porto' });
    await nav(h.page, 'explore');
    assert.equal(await h.page.locator('.dialog[role=alertdialog]').count(), 1, 'guard dialog shown');
    await confirm(h.page, false); // keep editing
    assert.equal(await h.page.locator('.shell').getAttribute('data-route'), 'create');
    assert.equal(await h.page.inputValue('#tf-destination'), 'Porto', 'input preserved');
    await nav(h.page, 'explore');
    await confirm(h.page, true); // discard
    assert.equal(await h.page.locator('.shell').getAttribute('data-route'), 'explore');
    // Browser Back while editing also asks.
    await nav(h.page, 'create');
    await fillTrip(h.page, { destination: 'Seville' });
    await h.page.goBack(); await h.page.waitForTimeout(400);
    assert.equal(await h.page.locator('.dialog[role=alertdialog]').count(), 1, 'guard on browser back');
    await confirm(h.page, false);
    assert.equal(await h.page.inputValue('#tf-destination'), 'Seville');
  } finally { await h.close(); }
});

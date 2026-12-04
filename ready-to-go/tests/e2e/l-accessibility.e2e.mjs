// ACCESSIBILITY — axe-core (WCAG 2.2 A/AA + best practice) on every screen, in light,
// dark and Arabic right-to-left, in empty and filled states, with dialogs and sheets
// open; plus a keyboard-only walkthrough: skip link, visible focus on every Tab stop,
// menus, dialog focus trap, Esc to close, focus returned, form errors by keyboard,
// and reduced motion. Serious and critical axe findings fail the test; moderate and
// minor ones are written to tests/artifacts/a11y-report.txt for review.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setup, setLang, VIEWPORTS, mockMcp } from '../helpers/harness.mjs';

const require = createRequire(import.meta.url);
const AXE = require.resolve('axe-core/axe.min.js');
const OUT = new URL('../artifacts/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const minor = [];

async function axe(page, where) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: AXE });
  const v = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ['violations'], runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
    return r.violations.map(x => ({ id: x.id, impact: x.impact, help: x.help, n: x.nodes.length, nodes: x.nodes.slice(0, 3).map(n => `${n.target.join(' ')} :: ${(n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 160)}`) }));
  });
  const bad = v.filter(x => x.impact === 'serious' || x.impact === 'critical');
  for (const x of v.filter(x => !bad.includes(x))) minor.push(`${where}: [${x.impact}] ${x.id} (${x.n}) ${x.help} — ${x.nodes[0]}`);
  return bad.map(x => `${where}: [${x.impact}] ${x.id} ×${x.n} — ${x.help}\n      ${x.nodes.join('\n      ')}`);
}

async function loadSamples(h) {
  await h.go('#preferences');
  await h.page.click('text=Explore with sample trips');
  await h.page.locator('.toast', { hasText: 'Sample trips added' }).waitFor();
  return Object.values(h.store.docs()).find(v => v.destination?.name === 'Lisbon').id;
}
async function show(page, hash) {
  await page.evaluate(x => { location.hash = x; }, hash);
  await page.waitForSelector('#page-title');
  if (/^#maps-/.test(hash)) await page.waitForSelector('svg.map-svg', { timeout: 15000 });
  if (hash === '#explore') await page.waitForSelector('[data-testid=dest-grid]');
  await page.waitForTimeout(500); // let the page-in animation finish so colours are final
}

async function sweep({ viewport, theme = 'light', lang = null, label }) {
  const h = await setup({ viewport, colorScheme: theme });
  const out = [];
  try {
    // empty states first (a fresh account)
    await h.go('#home');
    for (const hash of ['#home', '#trips', '#budget', '#itinerary', '#maps']) { await show(h.page, hash); out.push(...await axe(h.page, `${label} empty ${hash}`)); }
    const L = await loadSamples(h);
    if (lang) await setLang(h.page, lang.code, lang.intl);
    const screens = ['#home', '#trips', '#create', `#edit-${L}`, `#trip-${L}`, `#itinerary-${L}`, `#budget-${L}`, '#budget', '#explore', '#destination-kyoto', `#maps-${L}`, '#maps', `#assistant-${L}`, '#assistant', '#preferences', '#credits', '#nowhere'];
    for (const hash of screens) { await show(h.page, hash); out.push(...await axe(h.page, `${label} ${hash}`)); }
    // dialogs and editors open
    await show(h.page, `#trip-${L}`);
    await h.page.click('[aria-haspopup=menu]'); await h.page.click('.menu-item.is-danger'); await h.page.waitForSelector('#confirm-ok');
    out.push(...await axe(h.page, `${label} delete-trip dialog`));
    await h.page.keyboard.press('Escape');
    await show(h.page, `#itinerary-${L}`);
    await h.page.click('#add-activity');
    await h.page.waitForSelector('.dialog, .editor-panel'); await h.page.waitForTimeout(350);
    out.push(...await axe(h.page, `${label} activity editor`));
    await h.page.keyboard.press('Escape');
    await show(h.page, `#budget-${L}`);
    await h.page.click('#add-expense');
    await h.page.waitForSelector('.dialog, .editor-panel'); await h.page.waitForTimeout(350);
    out.push(...await axe(h.page, `${label} expense editor`));
    await h.page.keyboard.press('Escape');
    // validation errors shown
    await show(h.page, '#create');
    await h.page.click('button[type=submit]');
    await h.page.waitForSelector('[aria-invalid=true]');
    out.push(...await axe(h.page, `${label} create with errors`));
    if (viewport.width < 700) {
      await h.page.click('[data-tab=more]'); await h.page.waitForTimeout(350);
      out.push(...await axe(h.page, `${label} more sheet`));
      await h.page.keyboard.press('Escape');
    }
    assert.deepEqual(h.problems, [], 'console errors');
  } finally { await h.close(); }
  return out;
}

const RUNS = [
  { label: 'ipad', viewport: VIEWPORTS.ipadPortrait },
  { label: 'ipad-dark', viewport: VIEWPORTS.ipadPortrait, theme: 'dark' },
  { label: 'ipad-ar', viewport: VIEWPORTS.ipadPortrait, lang: { code: 'ar', intl: 'ar' } },
  { label: 'desktop', viewport: VIEWPORTS.desktop },
  { label: 'phone', viewport: VIEWPORTS.phone },
  { label: 'phone-dark-he', viewport: VIEWPORTS.phone, theme: 'dark', lang: { code: 'he', intl: 'he-IL' } },
];
for (const r of RUNS) {
  test(`A11y: axe on every screen, state and dialog — ${r.label}`, async () => {
    const bad = await sweep(r);
    assert.deepEqual(bad, [], bad.slice(0, 12).join('\n'));
  });
}

test('A11y: axe on the main screens in all 17 languages (names, labels and contrast hold in every language)', async () => {
  const { LANGUAGES } = await import('../../src/i18n/languages.js');
  const h = await setup({ viewport: VIEWPORTS.ipadPortrait });
  const bad = [];
  try {
    const L = await loadSamples(h);
    for (const l of LANGUAGES) {
      await setLang(h.page, l.code, l.intl);
      for (const hash of ['#home', '#trips', `#trip-${L}`, `#itinerary-${L}`, `#budget-${L}`, '#explore', `#assistant-${L}`, '#preferences']) {
        await show(h.page, hash);
        bad.push(...await axe(h.page, `${l.code} ${hash}`));
      }
    }
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
  assert.deepEqual(bad, [], bad.slice(0, 12).join('\n'));
});

/** Is the focused element visibly marked (an outline, or a non-transparent focus shadow on it or its control wrapper), and on screen?
 *  Run with reduced motion so the 150 ms ring transitions don't hide the final state. */
const focusInfo = page => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return { tag: 'body' };
  const ring = cs => (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0)
    || (cs.boxShadow && cs.boxShadow !== 'none' && !/\/ 0\)|,\s*0\)/.test(cs.boxShadow) && /[1-9][\d.]*px/.test(cs.boxShadow));
  const wrap = el.closest('.stepper, .seg-opt, .chip, .lang-opt');
  const child = el.querySelector?.('.mk-hit'); const childRing = child && getComputedStyle(child).stroke !== 'none' && parseFloat(getComputedStyle(child).strokeWidth) >= 2;
  // Date/time fields: the last Tab stop inside them is the browser's own calendar button, which the browser rings itself
  // (checked by screenshot); the field itself no longer matches :focus then.
  const uaPicker = /^(date|time)$/.test(el.type) && !el.matches(':focus');
  const r = el.getBoundingClientRect();
  return { tag: el.tagName.toLowerCase(), id: el.id, text: (el.innerText || el.getAttribute('aria-label') || el.value || '').trim().slice(0, 30), ring: !!(ring(getComputedStyle(el)) || (wrap && ring(getComputedStyle(wrap))) || childRing || uaPicker), w: r.width, h: r.height, inDialog: !!el.closest('.dialog') };
});

test('A11y: keyboard — skip link, visible focus at every Tab stop, no traps (desktop and iPad)', async () => {
  for (const vp of [VIEWPORTS.desktop, VIEWPORTS.ipadPortrait]) {
    const h = await setup({ viewport: vp });
    try {
      await h.page.emulateMedia({ reducedMotion: 'reduce' });
      // The assistant in its connected state: without connectors its message box is (rightly) disabled,
      // which leaves too few controls for a meaningful walk through the page.
      h.store.cfg.mcp = true;
      h.store.mcp = mockMcp({ handler: async (server, tool) => {
        if (tool === 'gateway_status') return { payload: { ok: true, provider: 'openai-compatible', configured: true, model: 'scripted-test-model', version: '1' } };
        throw { code: 'server_not_connected' };
      } });
      const L = await loadSamples(h);
      await h.page.waitForTimeout(5200);
      for (const hash of ['#home', `#trip-${L}`, `#itinerary-${L}`, `#budget-${L}`, '#explore', '#create', `#assistant-${L}`, '#preferences']) {
        await h.page.goto('about:blank'); // a real page load (a #hash change alone is an in-app navigation, which focuses the heading)
        await h.page.goto(h.base + hash); await h.page.waitForSelector('#page-title'); await h.page.waitForTimeout(600);
        await h.page.keyboard.press('Tab');
        const first = await focusInfo(h.page);
        assert.match(first.text, /Skip to content/, `${hash}: first Tab reaches the skip link (got ${JSON.stringify(first)})`);
        assert.ok(first.ring && first.w > 20 && first.h > 20, `${hash}: skip link is visible when focused`);
        await h.page.keyboard.press('Enter');
        assert.equal(await h.page.evaluate(() => document.activeElement?.id), 'page-title', `${hash}: skip link moves focus to the page heading`);
        const seen = new Set(); const problems = [];
        for (let i = 0; i < 60; i++) {
          await h.page.keyboard.press('Tab');
          await h.page.waitForTimeout(40); // one frame, so the (0.01 ms under reduced motion) ring transition has applied
          const f = await focusInfo(h.page);
          if (f.tag === 'body') break;
          const key = `${f.tag}#${f.id}:${f.text}`;
          if (!f.ring) problems.push(`no visible focus on ${key}`);
          if (f.w < 1 || f.h < 1) problems.push(`focus on invisible element ${key}`);
          seen.add(key);
        }
        assert.ok(seen.size >= 5, `${hash}: Tab moves through the page (${seen.size} stops)`);
        assert.deepEqual(problems, [], `${vp.width}px ${hash}`);
      }
    } finally { await h.close(); }
  }
});

test('A11y: keyboard — menu, confirm dialog focus trap, Esc closes, focus returns; form errors by keyboard', async () => {
  const h = await setup({ viewport: VIEWPORTS.ipadPortrait });
  try {
    await h.page.emulateMedia({ reducedMotion: 'reduce' });
    const L = await loadSamples(h);
    await h.page.goto(h.base + `#trip-${L}`); await h.page.waitForSelector('#page-title'); await h.page.waitForTimeout(500);
    // open the "More actions" menu from the keyboard
    await h.page.focus('.details-actions [aria-haspopup=menu]');
    await h.page.keyboard.press('Enter');
    await h.page.waitForSelector('[role=menu]');
    await h.page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitem', null, { timeout: 2000 }).catch(() => {});
    assert.equal(await h.page.evaluate(() => document.activeElement?.getAttribute('role')), 'menuitem', 'focus moves into the menu');
    await h.page.keyboard.press('Escape');
    assert.equal(await h.page.evaluate(() => document.activeElement?.getAttribute('aria-haspopup')), 'menu', 'Esc closes the menu and returns focus to its button');
    // choose Delete with the keyboard: dialog opens with focus inside, Tab is trapped
    await h.page.keyboard.press('Enter'); await h.page.waitForSelector('[role=menu]');
    await h.page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitem', null, { timeout: 2000 });
    await h.page.keyboard.press('Enter'); await h.page.waitForSelector('#confirm-ok');
    await h.page.waitForTimeout(100);
    assert.ok((await focusInfo(h.page)).inDialog, 'focus is inside the dialog');
    for (let i = 0; i < 8; i++) { await h.page.keyboard.press('Tab'); await h.page.waitForTimeout(40); const f = await focusInfo(h.page); assert.ok(f.inDialog && f.ring, `Tab ${i + 1} stays in the dialog with visible focus (${JSON.stringify(f)})`); }
    for (let i = 0; i < 3; i++) { await h.page.keyboard.press('Shift+Tab'); assert.ok((await focusInfo(h.page)).inDialog, 'Shift+Tab stays in the dialog'); }
    const dlg = await h.page.evaluate(() => { const d = document.querySelector('.dialog'); return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), named: !!(d.getAttribute('aria-labelledby') && document.getElementById(d.getAttribute('aria-labelledby'))?.innerText.trim()) }; });
    assert.deepEqual(dlg, { role: 'alertdialog', modal: 'true', named: true }, 'confirm dialog is a named modal alertdialog');
    await h.page.keyboard.press('Escape');
    await h.page.waitForSelector('#confirm-ok', { state: 'detached' });
    assert.equal(await h.page.evaluate(() => document.activeElement?.getAttribute('aria-haspopup')), 'menu', 'focus returns to the button that opened it');
    assert.ok(h.store.docs()[`trip-${L}`], 'Esc cancelled: the trip still exists');

    // the trip editor's Discard dialog also restores focus; create form errors are reachable by keyboard
    await h.page.goto(h.base + '#create'); await h.page.waitForSelector('#tf-destination'); await h.page.waitForTimeout(400);
    await h.page.focus('#tf-destination');
    await h.page.keyboard.press('Enter'); // submit the empty form from the keyboard
    await h.page.waitForSelector('[aria-invalid=true]');
    await h.page.waitForFunction(() => document.activeElement?.closest('.error-summary'), null, { timeout: 3000 }).catch(() => {});
    const err = await h.page.evaluate(() => { const a = document.activeElement; return { summary: !!a?.closest('.error-summary, [role=alert]'), tag: a?.tagName, links: [...document.querySelectorAll('.error-summary a')].map(x => x.getAttribute('href')) }; });
    assert.ok(err.summary, `focus moves to the error summary (${JSON.stringify(err)})`);
    assert.ok(err.links.length >= 1 && err.links.every(x => /^#tf-/.test(x)), 'the summary links to each problem field');
    await h.page.keyboard.press('Tab'); await h.page.keyboard.press('Enter');
    await h.page.waitForTimeout(150);
    const target = await h.page.evaluate(() => ({ id: document.activeElement?.id, invalid: document.activeElement?.getAttribute('aria-invalid'), described: !!document.getElementById((document.activeElement?.getAttribute('aria-describedby') || '').split(' ')[0] || '_') }));
    assert.equal(target.invalid, 'true', `following an error link focuses the field (${JSON.stringify(target)})`);
    assert.ok(target.described, 'the field is described by its error message');
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('A11y: phone — More sheet opens from the keyboard, Esc closes it and focus returns to More', async () => {
  const h = await setup({ viewport: VIEWPORTS.phone, isMobile: true, hasTouch: true });
  try {
    await h.go('#home');
    await h.page.focus('[data-tab=more]');
    await h.page.keyboard.press('Enter'); await h.page.waitForTimeout(350);
    const open = await h.page.evaluate(() => ({ expanded: document.querySelector('[data-tab=more]').getAttribute('aria-expanded'), inSheet: !!document.activeElement?.closest('.more-sheet') }));
    assert.deepEqual(open, { expanded: 'true', inSheet: true }, 'sheet opens and takes focus');
    await h.page.keyboard.press('Escape'); await h.page.waitForTimeout(300);
    const closed = await h.page.evaluate(() => ({ expanded: document.querySelector('[data-tab=more]').getAttribute('aria-expanded'), back: document.activeElement?.dataset?.tab }));
    assert.deepEqual(closed, { expanded: 'false', back: 'more' });
  } finally { await h.close(); }
});

test('A11y: reduced motion turns animation off', async () => {
  const h = await setup({ viewport: VIEWPORTS.desktop });
  try {
    await h.page.emulateMedia({ reducedMotion: 'reduce' });
    await h.go('#home');
    const d = await h.page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.page')); return [cs.animationDuration, cs.transitionDuration].map(parseFloat); });
    assert.ok(d.every(x => x <= 0.01), `animations are off (${d})`);
  } finally { await h.close(); }
});

test.after(() => writeFileSync(new URL('a11y-report.txt', OUT), minor.join('\n') || 'no moderate or minor findings'));

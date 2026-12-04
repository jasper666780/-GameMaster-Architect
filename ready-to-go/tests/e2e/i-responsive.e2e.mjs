// TEST I — Responsive: every screen at every viewport (plus dark and Arabic RTL on
// iPad and phone): no sideways scroll, navigation present and not covering content,
// tap targets >= 44 px, text >= 12 px, no truncated controls. Screenshots are saved
// to tests/artifacts/responsive/ for visual review (contact sheets per viewport).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setup, setLang, VIEWPORTS } from '../helpers/harness.mjs';

const OUT = new URL('../artifacts/responsive/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const TOUCH = new Set(['ipadPortrait', 'ipadMini', 'ipadLandscape', 'phone', 'phoneSmall']);

async function audit(page, vw) {
  return page.evaluate(vw => {
    const issues = [];
    const de = document.scrollingElement;
    // Compare with the device width, not innerWidth: with phone emulation Chrome widens the layout
    // viewport to fit overflowing content, so innerWidth grows with the overflow and hides it.
    const W = Math.min(window.innerWidth, vw);
    if (de.scrollWidth > W + 1 || window.innerWidth > vw + 1) issues.push(`horizontal scroll: ${de.scrollWidth} > ${vw}`);
    const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.visually-hidden,[aria-hidden=true]'); };
    // navigation present for this width
    const side = document.querySelector('[data-nav=home]'), tab = document.querySelector('[data-tab=home]');
    if (vw >= 700 && !(side && vis(side))) issues.push('sidebar/rail missing');
    if (vw < 700 && !(tab && vis(tab))) issues.push('tab bar missing');
    // tap targets (WCAG 2.5.5 AAA size used as the bar: 44 x 44, inline text links excepted)
    const ctrls = document.querySelectorAll('button, a.btn, a.dest-card-link, a.trip-card-link, [role=tab], .chip, .seg-opt, .lang-opt, select, input:not([type=radio]):not([type=checkbox]):not([type=file]):not(.visually-hidden), textarea, [data-tab], [data-nav], [data-more], .back-link, .map-btn');
    for (const el of ctrls) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > document.documentElement.scrollHeight) continue;
      if (r.height < 43.5 || r.width < 43.5) {
        const id = el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')}`;
        issues.push(`small target ${id} "${(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    // text size
    const walker = document.createTreeWalker(document.getElementById('app') || document.body, NodeFilter.SHOW_TEXT);
    const small = new Set();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement; if (!n.nodeValue.trim() || !p || !vis(p)) continue;
      const fs = parseFloat(getComputedStyle(p).fontSize);
      if (fs < 12) small.add(`${p.tagName.toLowerCase()}.${[...p.classList].join('.')} ${fs}px "${n.nodeValue.trim().slice(0, 20)}"`);
    }
    issues.push(...[...small].map(s => `small text ${s}`));
    // truncated controls (text cut off inside a button or chip)
    for (const el of document.querySelectorAll('button, .chip, .seg-opt, .btn, .nav-label, .tab-label')) {
      if (vis(el) && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') issues.push(`truncated "${el.innerText.trim().slice(0, 30)}" ${el.scrollWidth}>${el.clientWidth}`);
    }
    // headline figures stay on one line (a number broken mid-digit reads as two numbers)
    for (const el of document.querySelectorAll('.stat-value')) {
      if (!vis(el)) continue;
      const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.2;
      if (el.getBoundingClientRect().height > lh * 1.5) issues.push(`figure wraps "${el.innerText.trim()}"`);
    }
    // category chart: each label keeps clear of its bars (>= 8 px)
    for (const tr of document.querySelectorAll('.cat-table tr[data-cat]')) {
      const th = tr.querySelector('.cb-label'), track = tr.querySelector('.cb-track');
      if (!th || !track || !vis(th)) continue;
      const rg = document.createRange(); rg.selectNodeContents(th);
      const t = rg.getBoundingClientRect(), b = track.getBoundingClientRect();
      const gap = document.documentElement.dir === 'rtl' ? t.left - b.right : b.left - t.right;
      if (gap < 8) issues.push(`chart label touches bar "${th.innerText.trim()}" gap ${Math.round(gap)}px`);
    }
    // fixed bottom bar must not cover the end of the page
    if (tab && vis(tab)) {
      window.scrollTo(0, de.scrollHeight);
      const bar = tab.closest('nav, .tabbar') || tab;
      const barTop = bar.getBoundingClientRect().top;
      const main = document.getElementById('main');
      const items = [...main.querySelectorAll('button, a, p, h2, h3, li, input')].filter(vis);
      const last = items.reduce((a, b) => (b.getBoundingClientRect().bottom > (a?.getBoundingClientRect().bottom ?? -1) ? b : a), null);
      if (last && last.getBoundingClientRect().bottom > barTop + 1) issues.push(`tab bar covers content (${Math.round(last.getBoundingClientRect().bottom)} > ${Math.round(barTop)})`);
      window.scrollTo(0, 0);
    }
    return issues;
  }, vw);
}

async function loadSamples(h) {
  await h.go('#preferences');
  await h.page.click('text=Explore with sample trips');
  await h.page.locator('.toast', { hasText: 'Sample trips added' }).waitFor();
  await h.page.waitForTimeout(5200); // let the toast leave so screenshots show the screen
  return Object.values(h.store.docs()).find(v => v.destination?.name === 'Lisbon').id;
}

async function runViewport(name, { theme = 'light', lang = null } = {}) {
  const vp = VIEWPORTS[name];
  const touch = TOUCH.has(name);
  const h = await setup({ viewport: vp, colorScheme: theme, isMobile: touch && vp.width < 1000, hasTouch: touch });
  const report = [];
  try {
    const L = await loadSamples(h);
    if (lang) await setLang(h.page, lang.code, lang.intl);
    const screens = { home: '#home', trips: '#trips', create: '#create', trip: `#trip-${L}`, itinerary: `#itinerary-${L}`, budget: `#budget-${L}`, budgets: '#budget', explore: '#explore', destination: '#destination-kyoto', maps: `#maps-${L}`, assistant: `#assistant-${L}`, assistantGeneral: '#assistant', settings: '#preferences', credits: '#credits' };
    for (const [key, hash] of Object.entries(screens)) {
      await h.page.evaluate(x => { location.hash = x; }, hash);
      await h.page.waitForSelector('#page-title');
      if (key === 'maps') await h.page.waitForSelector('svg.map-svg', { timeout: 15000 });
      if (key === 'explore') await h.page.waitForSelector('[data-testid=dest-grid]');
      await h.page.waitForTimeout(450);
      for (const issue of await audit(h.page, vp.width)) report.push(`${name}${lang ? '/' + lang.code : ''}${theme === 'dark' ? '/dark' : ''} ${key}: ${issue}`);
      const tag = `${name}${lang ? '-' + lang.code : ''}${theme === 'dark' ? '-dark' : ''}`;
      await h.page.screenshot({ path: new URL(`${tag}-${key}.png`, OUT).pathname, fullPage: false });
    }
    assert.deepEqual(h.problems, [], `${name}: console errors`);
  } finally { await h.close(); }
  return report;
}

const all = [];
for (const name of Object.keys(VIEWPORTS)) {
  test(`I: ${name} ${VIEWPORTS[name].width}x${VIEWPORTS[name].height} — every screen`, async () => {
    const r = await runViewport(name); all.push(...r);
    assert.deepEqual(r, [], r.slice(0, 25).join('\n'));
  });
}
for (const name of ['ipadPortrait', 'phone']) {
  test(`I: ${name} — dark theme, every screen`, async () => {
    const r = await runViewport(name, { theme: 'dark' }); all.push(...r);
    assert.deepEqual(r, [], r.slice(0, 25).join('\n'));
  });
  test(`I: ${name} — Arabic (right-to-left), every screen`, async () => {
    const r = await runViewport(name, { lang: { code: 'ar', intl: 'ar' } }); all.push(...r);
    assert.deepEqual(r, [], r.slice(0, 25).join('\n'));
  });
}
// Optional: I_LANGS=ro,de runs the same every-screen audit on iPad and phone in those languages
// (useful after adding a language; long translations are where labels get cut off).
for (const code of (process.env.I_LANGS || '').split(',').filter(Boolean)) {
  for (const name of ['ipadPortrait', 'phone']) {
    test(`I: ${name} — ${code}, every screen`, async () => {
      const { LANGUAGES } = await import('../../src/i18n/languages.js');
      const l = LANGUAGES.find(x => x.code === code);
      assert.ok(l, `unknown language ${code}`);
      const r = await runViewport(name, { lang: { code: l.code, intl: l.intl } }); all.push(...r);
      assert.deepEqual(r, [], r.slice(0, 25).join('\n'));
    });
  }
}
test('I: phoneSmall — tab and More-sheet labels fit in all 17 languages (no cut-off text)', async () => {
  const { LANGUAGES } = await import('../../src/i18n/languages.js');
  const h = await setup({ viewport: VIEWPORTS.phoneSmall, isMobile: true, hasTouch: true });
  const report = [];
  try {
    await h.go('#preferences');
    for (const l of LANGUAGES) {
      await setLang(h.page, l.code, l.intl);
      await h.page.click('[data-tab=more]'); await h.page.waitForTimeout(350);
      const cut = await h.page.evaluate(() => [...document.querySelectorAll('.tab-label, .more-item span')].filter(e => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.innerText));
      const wide = await h.page.evaluate(vw => document.scrollingElement.scrollWidth > vw + 1 || innerWidth > vw + 1, VIEWPORTS.phoneSmall.width);
      await h.page.keyboard.press('Escape'); await h.page.waitForTimeout(250);
      if (cut.length) report.push(`${l.code}: cut off ${cut.join(', ')}`);
      if (wide) report.push(`${l.code}: horizontal scroll`);
      if (['de', 'ru', 'hi', 'ar'].includes(l.code)) await h.page.screenshot({ path: new URL(`phoneSmall-tabs-${l.code}.png`, OUT).pathname });
    }
    assert.deepEqual(report, []);
  } finally { await h.close(); }
});
test.after(() => writeFileSync(new URL('report.txt', OUT), all.join('\n') || 'no issues'));

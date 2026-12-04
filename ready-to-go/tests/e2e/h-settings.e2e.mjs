// TEST H — Settings: every setting changes what you see and persists; all 17
// languages switch the whole interface (Arabic and Hebrew right-to-left); and an
// untranslated-text scan of every screen in every language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setup, setLang, waitTitle, mockMcp } from '../helpers/harness.mjs';
import { LANGUAGES } from '../../src/i18n/languages.js';

const dictOf = code => JSON.parse(readFileSync(new URL(`../../src/i18n/locales/${code}.json`, import.meta.url), 'utf8'));
const EN = dictOf('en');
const settingsDoc = store => store.docs()['settings'];
const saved = (page, sec) => page.waitForSelector(`#sec-${sec} .save-status.is-saved`);
const hashTo = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(350); };

test('H: formats — currency, units, all five date formats, 12/24-hour time; each persists after reload', async () => {
  const h = await setup();
  try {
    await h.go('#preferences');
    // independent expectations from Intl in the page, for today's date
    const today = await h.page.evaluate(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; });
    const p2 = n => String(n).padStart(2, '0');
    const intl = opts => h.page.evaluate(o => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }).format(new Date(Date.UTC(...o.__ymd))), { ...opts, __ymd: [today.y, today.m - 1, today.d] });
    const expected = {
      dmy: `${p2(today.d)}/${p2(today.m)}/${today.y}`, mdy: `${p2(today.m)}/${p2(today.d)}/${today.y}`, ymd: `${today.y}-${p2(today.m)}-${p2(today.d)}`,
      locale: await intl({ day: 'numeric', month: 'short', year: 'numeric' }), long: await intl({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    };
    for (const f of ['dmy', 'mdy', 'ymd', 'long', 'locale']) {
      await h.page.selectOption('#set-date', f);
      await saved(h.page, 'fmt');
      assert.equal(await h.page.locator('[data-testid=date-preview]').innerText(), `Preview: ${expected[f]}`, f);
      assert.equal(settingsDoc(h.store).dateFormat, f);
    }
    await h.page.selectOption('#set-date', 'ymd'); await saved(h.page, 'fmt');

    await h.page.click('label:has(#time-24h)'); await saved(h.page, 'fmt');
    assert.equal(await h.page.locator('[data-testid=time-preview]').innerText(), 'Preview: 09:30 · 18:45');
    await h.page.click('label:has(#time-12h)'); await saved(h.page, 'fmt');
    assert.match(await h.page.locator('[data-testid=time-preview]').innerText(), /^Preview: 9:30\s?am · 6:45\s?pm$/i);

    await h.page.click('label:has(#units-imperial)'); await saved(h.page, 'fmt');
    assert.match(await h.page.locator('#sec-fmt').innerText(), /Example: 3\.1 mi/);
    await h.page.selectOption('#set-currency', 'JPY'); await saved(h.page, 'fmt');

    await h.page.reload(); await h.page.waitForSelector('#set-date');
    assert.equal(await h.page.inputValue('#set-date'), 'ymd');
    assert.ok(await h.page.isChecked('#time-12h'));
    assert.ok(await h.page.isChecked('#units-imperial'));
    assert.equal(await h.page.inputValue('#set-currency'), 'JPY');
    // the default currency reaches the Create Trip form
    await h.go('#create');
    assert.equal(await h.page.inputValue('#tf-currency'), 'JPY');
    // and dates elsewhere follow the format (trip summary in the form)
    assert.match(await h.page.locator('[data-testid=summary-dates]').innerText(), /^\d{4}-\d{2}-\d{2} – \d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('H: theme — light, dark and system (follows the device) apply real colours and persist', async () => {
  const h = await setup({ colorScheme: 'dark' });
  try {
    await h.go('#preferences');
    const bg = () => h.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const mode = () => h.page.evaluate(() => document.documentElement.getAttribute('data-app-theme'));
    assert.equal(await mode(), 'dark', 'system follows a dark device');
    await h.page.click('label:has(#theme-light)'); await saved(h.page, 'app');
    assert.equal(await mode(), 'light');
    assert.equal(await bg(), 'rgb(250, 246, 238)');
    await h.page.click('label:has(#theme-dark)'); await saved(h.page, 'app');
    assert.equal(await mode(), 'dark');
    assert.equal(await bg(), 'rgb(14, 22, 38)');
    await h.page.reload(); await h.page.waitForSelector('#theme-dark');
    assert.equal(await mode(), 'dark', 'persists');
    await h.page.emulateMedia({ colorScheme: 'light' });
    await h.page.click('label:has(#theme-system)'); await saved(h.page, 'app');
    assert.equal(await mode(), 'light', 'system follows a light device');
    // the claude.ai viewer's own theme wins for "system"
    await h.page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await h.page.waitForFunction(() => document.documentElement.getAttribute('data-app-theme') === 'dark');
  } finally { await h.close(); }
});

test('H: travel preferences save and pre-fill a new trip', async () => {
  const h = await setup();
  try {
    await h.go('#preferences');
    await h.page.click('label:has(#pace-relaxed)'); await saved(h.page, 'pref');
    await h.page.click('label:has(#bstyle-luxury)'); await saved(h.page, 'pref');
    await h.page.click('#food-vegetarian'); await saved(h.page, 'pref');
    await h.page.click('#actp-beaches'); await saved(h.page, 'pref');
    await h.page.click('#access-step_free'); await saved(h.page, 'pref');
    await h.page.click('label:has(#crowds-avoid)'); await saved(h.page, 'pref');
    await h.page.fill('#set-foodNotes', 'No peanuts'); await h.page.click('#sec-pref h2'); await saved(h.page, 'pref');
    const tr = settingsDoc(h.store).travel;
    assert.equal(tr.pace, 'relaxed'); assert.equal(tr.budgetStyle, 'luxury'); assert.deepEqual(tr.food, ['vegetarian']);
    assert.deepEqual(tr.activities, ['beaches']); assert.deepEqual(tr.accessibility, ['step_free']); assert.equal(tr.crowds, 'avoid'); assert.equal(tr.foodNotes, 'No peanuts');
    assert.equal(await h.page.getAttribute('#food-vegetarian', 'aria-pressed'), 'true');
    await h.page.reload(); await h.page.waitForSelector('#food-vegetarian');
    assert.equal(await h.page.getAttribute('#food-vegetarian', 'aria-pressed'), 'true');
    assert.equal(await h.page.inputValue('#set-foodNotes'), 'No peanuts');
    await h.go('#create');
    assert.equal(await h.page.getAttribute('#tf-style-beaches', 'aria-pressed'), 'true');
    assert.equal(await h.page.getAttribute('#tf-style-luxury', 'aria-pressed'), 'true');
    const req = await h.page.inputValue('#tf-requirements');
    assert.match(req, /Avoid crowded places\./); assert.match(req, /Step-free access/i);
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

test('H: all 17 languages switch the whole interface; Arabic and Hebrew are right-to-left; the choice persists', async () => {
  const h = await setup();
  try {
    await h.go('#preferences');
    for (const l of LANGUAGES) {
      const d = dictOf(l.code);
      await setLang(h.page, l.code, l.intl);
      await waitTitle(h.page, d['settings.title']);
      assert.equal(await h.page.evaluate(() => document.documentElement.dir), l.dir, `${l.code} dir`);
      assert.equal((await h.page.locator('[data-nav=home]').innerText()).trim(), d['nav.home'], `${l.code} nav`);
      assert.equal(await h.page.title(), `${d['settings.title']} · Ready to Go`, `${l.code} document title`);
      assert.equal((await h.page.locator('#lang-h').innerText()).trim(), d['settings.language'], `${l.code} section heading`);
      const side = await h.page.locator('[data-nav=home]').boundingBox();
      if (l.dir === 'rtl') {
        assert.ok(side.x > 1000, `${l.code}: sidebar on the right (x=${side.x})`);
        assert.equal(await h.page.evaluate(() => getComputedStyle(document.querySelector('#page-title')).direction), 'rtl');
      } else assert.ok(side.x < 300, `${l.code}: sidebar on the left`);
    }
    await setLang(h.page, 'ja', 'ja-JP');
    assert.equal(settingsDoc(h.store).language, 'ja');
    await h.page.reload(); await waitTitle(h.page, dictOf('ja')['settings.title']);
    assert.equal(await h.page.evaluate(() => document.documentElement.lang), 'ja-JP', 'language persists after reload');
    assert.deepEqual(h.problems, [], 'no missing-key warnings or errors');
  } finally { await h.close(); }
});

test('H: a language file that fails to load keeps the current language and offers Retry', async () => {
  const h = await setup();
  try {
    let fail = true;
    await h.page.route('**/locales/de.json', r => (fail ? r.fulfill({ status: 503, body: '' }) : r.continue()));
    await h.go('#preferences');
    await h.page.click('label:has([data-lang=de])');
    await h.page.waitForSelector('#sec-lang .save-status.is-error');
    assert.match(await h.page.locator('#sec-lang .save-status').innerText(), /That language couldn.t be loaded/);
    assert.equal(await h.page.evaluate(() => document.documentElement.lang), 'en-GB');
    assert.ok(await h.page.isChecked('[data-lang=en]'), 'selection returns to English');
    fail = false;
    await h.page.click('#sec-lang .save-status button');
    await h.page.waitForFunction(() => document.documentElement.lang === 'de-DE');
    await waitTitle(h.page, 'Einstellungen');
  } finally { await h.close(); }
});

test('H: untranslated-text scan — every screen in every language shows no English interface text', async () => {
  const h = await setup();
  // The assistant in its connected state (scripted connector), so its composer, suggestions and panels are scanned too.
  h.store.cfg.mcp = true;
  h.store.mcp = mockMcp({ handler: async (server, tool) => {
    if (tool === 'gateway_status') return { payload: { ok: true, provider: 'openai-compatible', configured: true, model: 'scripted-test-model', version: '1' } };
    throw { code: 'server_not_connected' };
  } });
  try {
    await h.go('#preferences');
    await h.page.click('text=Explore with sample trips');
    await h.page.locator('.toast', { hasText: 'Sample trips added' }).waitFor();
    const docs = h.store.docs();
    const trips = Object.values(docs).filter(v => v.destination);
    const lisbon = trips.find(t => t.destination.name === 'Lisbon').id;
    // user data (sample trips are example user content) is excluded from the scan
    const userText = new Set();
    for (const v of Object.values(docs)) {
      if (v.destination) { userText.add(v.destination.name); userText.add(v.origin?.name); }
      for (const a of v.activities || []) { userText.add(a.name); userText.add(a.location?.name); userText.add(a.notes); userText.add(a.description); userText.add(a.replanNote); }
      for (const e of v.items || []) userText.add(e.description);
    }
    userText.delete(''); userText.delete(undefined); userText.delete(null);
    const screens = ['#home', '#trips', '#create', `#trip-${lisbon}`, `#itinerary-${lisbon}`, `#budget-${lisbon}`, '#budget', '#explore', '#destination-kyoto', `#maps-${lisbon}`, `#assistant-${lisbon}`, '#assistant', '#preferences', '#credits', '#no-such-page'];
    const allow = /^(Ready to Go|Wikimedia Commons|GeoNames|Natural Earth|RTL|JSON|OK|AI|km|mi|[A-Z]{3}|CC.*|Public domain|PD.*|\d.*)$/;
    const report = [];
    const only = process.env.H_LANGS ? process.env.H_LANGS.split(',') : null; // optional: limit the scan while debugging
    for (const l of LANGUAGES.filter(x => x.code !== 'en' && (!only || only.includes(x.code)))) {
      const d = dictOf(l.code);
      // English strings that this language translates differently
      const english = new Set();
      for (const [k, v] of Object.entries(EN)) if (v.length >= 4 && d[k] !== v && !Object.entries(d).some(([, dv]) => dv === v)) english.add(v);
      await setLang(h.page, l.code, l.intl);
      for (const s of screens) {
        await hashTo(h.page, s);
        await h.page.waitForSelector('#page-title');
        if (s.startsWith('#maps')) await h.page.waitForSelector('svg.map-svg', { timeout: 15000 });
        if (s === '#explore') await h.page.waitForSelector('[data-testid=dest-grid]');
        const found = await h.page.evaluate(({ english, userText }) => {
          const out = new Set();
          const skip = el => el.closest('[lang]:not(html), bdi, script, style, .visually-hidden-not, .credits-table td');
          const visible = el => !!(el.getClientRects().length) || el.closest('.visually-hidden');
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const txt = n.nodeValue.trim();
            if (!txt || !n.parentElement || skip(n.parentElement) || !visible(n.parentElement)) continue;
            if (english.includes(txt) && !userText.includes(txt)) out.add(txt);
          }
          for (const el of document.querySelectorAll('[aria-label],[placeholder],[title]')) {
            if (skip(el)) continue;
            for (const a of ['aria-label', 'placeholder', 'title']) { const v = el.getAttribute(a)?.trim(); if (v && english.includes(v) && !userText.includes(v)) out.add(`@${a}: ${v}`); }
          }
          return [...out];
        }, { english: [...english], userText: [...userText] });
        for (const f of found) if (!allow.test(f.replace(/^@\S+ /, ''))) report.push(`${l.code} ${s}: "${f}"`);
      }
    }
    assert.deepEqual(report, [], report.slice(0, 30).join('\n'));
    assert.deepEqual(h.problems.filter(p => /i18n/.test(p)), [], 'no missing-key warnings');
  } finally { await h.close(); }
});

test('H: "Delete all data" needs the typed word (case and accents ignored, so Romanian works without ș); trips go, settings stay', async () => {
  const h = await setup();
  try {
    await h.go('#preferences');
    await h.page.click('text=Explore with sample trips');
    await h.page.locator('.toast', { hasText: 'Sample trips added' }).waitFor();
    const trips = () => Object.values(h.store.docs()).filter(v => v?.destination).length;
    assert.ok(trips() > 0, 'sample trips exist');
    await setLang(h.page, 'ro', 'ro-RO');
    const d = dictOf('ro');
    const openDialog = async () => {
      await h.page.getByRole('button', { name: d['settings.deleteAll'], exact: true }).click();
      await h.page.waitForSelector('#confirm-type');
    };
    await openDialog();
    assert.equal(await h.page.locator('label[for=confirm-type]').innerText(), d['confirm.typeToConfirm'].replace('{text}', 'ȘTERGE'));
    assert.ok(await h.page.isDisabled('#confirm-ok'), 'disabled before typing');
    await h.page.fill('#confirm-type', 'STERG');
    assert.ok(await h.page.isDisabled('#confirm-ok'), 'a different word keeps it disabled');
    await h.page.fill('#confirm-type', '  sterge ');
    assert.ok(await h.page.isEnabled('#confirm-ok'), 'the word typed without diacritics, in lower case, is accepted');
    await h.page.keyboard.press('Escape');
    await h.page.waitForSelector('#confirm-type', { state: 'detached' });
    assert.ok(trips() > 0, 'cancelling deletes nothing');
    await openDialog();
    await h.page.fill('#confirm-type', 'ȘTERGE');
    await h.page.click('#confirm-ok');
    await h.page.locator('.toast', { hasText: d['settings.deletedAll'] }).waitFor();
    assert.equal(trips(), 0, 'all trips deleted');
    assert.deepEqual(Object.keys(h.store.docs()).filter(k => /^(itin|exp)-/.test(k)), [], 'itineraries and expenses deleted too');
    assert.equal(settingsDoc(h.store).language, 'ro', 'settings are kept');
    assert.deepEqual(h.problems, []);
  } finally { await h.close(); }
});

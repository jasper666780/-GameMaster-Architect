// Prompt 3 tests against the REAL providers (level B): the real page in Chromium, the real gateway
// code, real OpenAI and the real Parallel Search MCP server. Only claude.ai's relay is bridged.
//
//   NODE_USE_ENV_PROXY=1 OPENAI_MODEL=<model id> node --test --test-concurrency=1 tests/real/*.real.mjs
//   (or: OPENAI_MODEL=<id> npm run real)
//
// A test that needs a provider without a working key is reported as SKIPPED with the reason —
// never as passed. Evidence (inputs, drafts, plans, facts, sources, timings) is written to
// tests/artifacts/real/ for reading by a person: the automatic checks cover structure, maths and
// labels, not the taste of a plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setup, confirm, addDays } from '../helpers/harness.mjs';
import { preflight, startBridge } from './bridge.mjs';
import { foldText } from '../../src/ai/agent/ledger.js';

const OUT = new URL('../artifacts/real/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const USER = 'data/users/viewer-test-1';
const MODEL = process.env.OPENAI_MODEL || '';
const TURN_MS = Number(process.env.REAL_TURN_MS) || 240000;

const pre = await preflight();
const openaiOk = pre.openai.status === 200 && !!MODEL && pre.openai.models.includes(MODEL);
const parallelOk = pre.parallel.ok;
const whyNoAI = pre.openai.status !== 200 ? `OpenAI rejected the key (${pre.openai.error || pre.openai.status})`
  : !MODEL ? 'OPENAI_MODEL is not set' : !pre.openai.models.includes(MODEL) ? `model "${MODEL}" is not available to this key` : null;
const whyNoSearch = parallelOk ? null : `Parallel Search unavailable (${pre.parallel.error})`;
const evidence = { ranAt: new Date().toISOString(), model: MODEL || null, preflight: { openai: { status: pre.openai.status, error: pre.openai.error || null, modelCount: pre.openai.models.length }, parallel: { ok: parallelOk, error: pre.parallel.error, tools: pre.parallel.tools } }, results: {} };
const record = (k, v) => { evidence.results[k] = v; writeFileSync(new URL('evidence.json', OUT), JSON.stringify(evidence, null, 2)); };
record('_preflight', { openaiOk, parallelOk, whyNoAI, whyNoSearch });

// ---- helpers --------------------------------------------------------------------------
function trip(id, over = {}) {
  return { id, destination: { name: 'Lisbon', countryCode: 'PT', lat: 38.7223, lon: -9.1393 }, origin: { name: '' }, tripType: 'weekend', startDate: addDays(14), endDate: addDays(15), startTime: null, endTime: null, travellers: { adults: 2, children: 0 }, budget: { amountMinor: 120000, currency: 'EUR' }, styles: ['food', 'culture'], interests: ['history'], requirements: '', rates: {}, createdAt: '2026-01-01T00:00:00Z', schemaVersion: 1, ...over };
}
function seed(store, docs) { store.cols.set(USER, new Map(Object.entries(docs))); }
// Ready = no connection card and an enabled message box (the card is only shown for the other states).
const READY = '#ai-input:not([disabled])';
const chat = (store, id) => store.docs()[`chat-${id || 'general'}`]?.messages || [];
async function open(h, hash, mcp) { h.store.cfg.mcp = true; h.store.mcp = mcp; await h.go(hash); }

/** Type a message the way a person does, send it, and wait for the saved answer. */
async function ask(h, tripId, text) {
  const before = chat(h.store, tripId).length;
  await h.page.waitForSelector(READY, { timeout: 20000 });
  await h.page.fill('#ai-input', text);
  const t0 = Date.now();
  await h.page.click('.ai-composer button[type=submit]');
  for (;;) {
    const msgs = chat(h.store, tripId);
    const last = msgs[msgs.length - 1];
    if (msgs.length >= before + 2 && last?.role === 'assistant') return { answer: last, ms: Date.now() - t0 };
    if (Date.now() - t0 > TURN_MS) throw new Error(`no answer within ${TURN_MS} ms`);
    await new Promise(r => setTimeout(r, 500));
  }
}
const minutes = t => { const [h, m] = String(t || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
const datesBetween = (a, b) => { const out = []; for (let d = new Date(a + 'T12:00:00Z'); d <= new Date(b + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };

/** Structural checks on a planned itinerary, done here independently of the app's code. */
function checkPlan(t, acts) {
  const problems = [];
  const days = new Set(datesBetween(t.startDate, t.endDate));
  const byDay = {};
  for (const a of acts) {
    if (!days.has(a.date)) problems.push(`${a.name}: date ${a.date} outside the trip`);
    (byDay[a.date] ||= []).push(a);
  }
  for (const [d, list] of Object.entries(byDay)) {
    const timed = list.filter(a => minutes(a.startTime) != null);
    const sorted = [...timed].sort((x, y) => minutes(x.startTime) - minutes(y.startTime));
    for (let i = 1; i < sorted.length; i++) {
      const prevEnd = minutes(sorted[i - 1].endTime) ?? minutes(sorted[i - 1].startTime);
      if (minutes(sorted[i].startTime) < prevEnd) problems.push(`${d}: "${sorted[i - 1].name}" overlaps "${sorted[i].name}"`);
    }
    if (t.startTime && t.endTime && d === t.startDate) for (const a of timed) if (minutes(a.startTime) < minutes(t.startTime) || (minutes(a.endTime) ?? 0) > minutes(t.endTime)) problems.push(`${a.name}: outside the day's ${t.startTime}–${t.endTime}`);
    if (list.length > 8) problems.push(`${d}: ${list.length} activities is more than any pace allows`);
  }
  const fullDays = Object.keys(byDay).filter(d => t.tripType !== 'half_day');
  const meals = fullDays.filter(d => byDay[d].some(a => ['breakfast', 'lunch', 'dinner', 'restaurant'].includes(a.category)));
  return { problems, daysPlanned: Object.keys(byDay).length, daysInTrip: days.size, daysWithMeals: meals.length, perDay: Object.fromEntries(Object.entries(byDay).map(([d, l]) => [d, l.length])) };
}

// ---- Test 6 (reliability) — runnable without a working key ----------------------------
test('R6: gateway without a model or key → "not configured" state, and nothing is generated', { timeout: 120000 }, async () => {
  const b = await startBridge({ model: '', search: false });
  const h = await setup(); seed(h.store, { 'trip-t6': trip('t6') });
  try {
    await open(h, '#assistant-t6', b.mcp);
    await h.page.waitForSelector('[data-conn=not_configured]', { timeout: 20000 });
    assert.match(await h.page.locator('[data-conn=not_configured]').innerText(), /gateway isn’t ready/);
    assert.ok(await h.page.locator('#ai-input').isDisabled(), 'the message box is disabled while not configured');
    assert.equal(b.log.filter(x => x.tool === 'assistant_step').length, 0, 'no model call was made');
    record('R6-not-configured', { pass: true });
  } finally { await h.close(); await b.close(); }
});

test('R6: the key the environment holds is rejected by real OpenAI → the app says so and changes nothing',
  { timeout: 180000, skip: pre.openai.status === 401 ? false : 'only meaningful while the saved key is rejected (401); otherwise covered by the gateway tests with a fake OpenAI' }, async () => {
    const b = await startBridge({ model: MODEL || 'model-not-checked-key-rejected-first', search: false });
    const h = await setup(); seed(h.store, { 'trip-t6': trip('t6') });
    try {
      await open(h, '#assistant-t6', b.mcp);
      await h.page.waitForSelector(READY, { timeout: 20000 });
      const { answer, ms } = await ask(h, 't6', 'Plan my days, please.');
      assert.equal(answer.status, 'error');
      assert.equal(answer.error.code, 'auth_failed', 'real OpenAI 401 maps to auth_failed');
      assert.match(await h.page.locator('.ai-msg.is-assistant').last().innerText(), /rejected the gateway’s API key/);
      await h.page.waitForSelector('[data-conn=not_configured]', { timeout: 10000 });
      assert.ok(b.log.some(x => x.tool === 'assistant_step' && x.code === 'auth_failed'), 'gateway logged the upstream rejection');
      assert.ok(!JSON.stringify(b.log).includes('sk-'), 'no key in the gateway log');
      assert.deepEqual(Object.keys(h.store.docs()).filter(k => k.startsWith('itin-') || k.startsWith('rev-')), [], 'nothing changed');
      record('R6-auth-failed', { pass: true, ms });
    } finally { await h.close(); await b.close(); }
  });

// ---- Test 1: understanding ------------------------------------------------------------
const UNDERSTANDING = [
  { text: 'A weekend in Lisbon for 2 adults and a 7-year-old, about €900. We love food and history.', expect: { dest: /lisbo/i, adults: 2, children: 1, budget: 900, currency: 'EUR', tripType: ['weekend'] } },
  { text: 'Half a day in Kyoto next Saturday morning, just me, around 8000 yen.', expect: { dest: /kyoto/i, adults: 1, children: 0, budget: 8000, currency: 'JPY', tripType: ['half_day'] } },
  { text: 'Three weeks in Japan with my partner in April, budget 6000 euros, temples and food.', expect: { dest: /jap/i, adults: 2, budget: 6000, currency: 'EUR', days: [19, 23] } },
  { text: 'Quiero pasar un fin de semana en Barcelona con mis dos hijos, unos 700 euros.', expect: { dest: /barcelona/i, adults: 1, children: 2, budget: 700, currency: 'EUR', tripType: ['weekend'] } },
  { text: 'رحلة يوم كامل إلى دبي لشخصين بالغين وطفلين بميزانية 300 دينار كويتي', expect: { dest: /dub|دبي/i, adults: 2, children: 2, budget: 300, currency: 'KWD', tripType: ['full_day'] } },
];
test('R1: plain-language trips are understood (destination, travellers, budget, currency, length)', { timeout: 1500000, skip: whyNoAI || false }, async () => {
  const rows = [];
  for (const c of UNDERSTANDING) {
    const b = await startBridge({ search: false });
    const h = await setup();
    try {
      await open(h, '#assistant', b.mcp);
      const { answer, ms } = await ask(h, null, c.text);
      const d = answer.response?.tripDraft;
      const miss = [];
      if (answer.status !== 'ok') miss.push(`answer ${answer.status} ${answer.error?.code}`);
      else if (!d) miss.push('no trip draft');
      else {
        if (!c.expect.dest.test(d.destinationName || '')) miss.push(`destination "${d.destinationName}"`);
        for (const k of ['adults', 'children']) if (c.expect[k] != null && d[k] !== c.expect[k]) miss.push(`${k} ${d[k]}≠${c.expect[k]}`);
        if (c.expect.budget != null && Number(d.budgetAmount) !== c.expect.budget) miss.push(`budget ${d.budgetAmount}≠${c.expect.budget}`);
        if (c.expect.currency && d.currency !== c.expect.currency) miss.push(`currency ${d.currency}≠${c.expect.currency}`);
        if (c.expect.tripType && !c.expect.tripType.includes(d.tripType)) miss.push(`type ${d.tripType}`);
        if (c.expect.days && d.startDate && d.endDate) { const n = datesBetween(d.startDate, d.endDate).length; if (n < c.expect.days[0] || n > c.expect.days[1]) miss.push(`${n} days`); }
      }
      rows.push({ text: c.text, ms, draft: d || null, reply: answer.text || null, questions: answer.response?.questions || [], miss });
    } finally { await h.close(); await b.close(); }
  }
  record('R1-understanding', rows);
  const bad = rows.filter(r => r.miss.length);
  assert.deepEqual(bad.map(r => `${r.text.slice(0, 40)}…: ${r.miss.join(', ')}`), []);
});

// ---- Test 2: planning -----------------------------------------------------------------
const PLANS = [
  { id: 'ph', over: { tripType: 'half_day', destination: { name: 'Porto', countryCode: 'PT', lat: 41.1579, lon: -8.6291 }, startDate: addDays(9), endDate: addDays(9), startTime: '09:00', endTime: '13:00', budget: { amountMinor: 8000, currency: 'EUR' } } },
  { id: 'pf', over: { tripType: 'full_day', destination: { name: 'Edinburgh', countryCode: 'GB', lat: 55.9533, lon: -3.1883 }, startDate: addDays(10), endDate: addDays(10), startTime: '08:30', endTime: '20:00', budget: { amountMinor: 15000, currency: 'GBP' } } },
  { id: 'pw', over: { tripType: 'weekend' } },
  { id: 'p3', over: { tripType: 'international', destination: { name: 'Japan', countryCode: 'JP', lat: 35.6762, lon: 139.6503 }, startDate: addDays(40), endDate: addDays(60), budget: { amountMinor: 900000, currency: 'JPY' }, styles: ['culture', 'food'] } },
];
test('R2: half-day, full-day, weekend and three-week plans are valid and realistic in structure', { timeout: 2400000, skip: whyNoAI || false }, async () => {
  const rows = [];
  for (const p of PLANS) {
    const t = trip(p.id, p.over);
    const b = await startBridge({ search: parallelOk });
    const h = await setup(); seed(h.store, { [`trip-${p.id}`]: t });
    try {
      await open(h, `#assistant-${p.id}`, b.mcp);
      const { answer, ms } = await ask(h, p.id, 'Please plan my days as a full itinerary I can apply.');
      const prop = answer.response?.proposal;
      const acts = prop?.activities || [];
      const plan = checkPlan(t, acts);
      rows.push({ trip: p.id, type: t.tripType, ms, status: answer.status, error: answer.error?.code || null, kind: prop?.kind || null, proposalState: answer.proposalState, proposalErrors: answer.proposalErrors || [], ...plan, activities: acts.map(a => `${a.date} ${a.startTime}-${a.endTime} [${a.category}] ${a.name}`), reply: answer.text });
    } finally { await h.close(); await b.close(); }
  }
  record('R2-planning', rows);
  const bad = rows.filter(r => r.status !== 'ok' || r.kind !== 'add_activities' || r.proposalState !== 'pending' || r.problems.length || r.daysPlanned === 0);
  assert.deepEqual(bad.map(r => `${r.trip}: ${r.status} ${r.error || ''} kind=${r.kind} state=${r.proposalState} ${r.proposalErrors.join(';')} ${r.problems.join('; ')}`), []);
});

// ---- Test 3: budget -------------------------------------------------------------------
test('R3: budget answers match independent arithmetic; unconverted currencies stay separate', { timeout: 600000, skip: whyNoAI || false }, async () => {
  const t = trip('b3', { rates: { GBP: { rate: 1.17, enteredAt: '2026-01-01T00:00:00Z' } } });
  const items = [
    { id: 'e1', tripId: 'b3', kind: 'actual', category: 'flights', amountMinor: 31800, currency: 'EUR', description: 'Return flights', date: null, provenance: { source: 'user' } },
    { id: 'e2', tripId: 'b3', kind: 'estimated', category: 'accommodation', amountMinor: 36000, currency: 'EUR', description: 'Guesthouse, 2 nights', date: null, provenance: { source: 'user' } },
    { id: 'e3', tripId: 'b3', kind: 'actual', category: 'food_drinks', amountMinor: 5000, currency: 'GBP', description: 'Dinner paid in pounds', date: null, provenance: { source: 'user' } },
    { id: 'e4', tripId: 'b3', kind: 'estimated', category: 'activities', amountMinor: 4000, currency: 'USD', description: 'Tour booked in dollars', date: null, provenance: { source: 'user' } },
  ];
  // Independent arithmetic (cents): GBP 50.00 × 1.17 = €58.50; USD has no rate and must not be added.
  const actual = 31800 + Math.round(5000 * 1.17), estimated = 36000;
  const expect = { actual: actual / 100, estimated: estimated / 100, total: (actual + estimated) / 100, leftAfterAll: (120000 - actual - estimated) / 100, leftAfterActual: (120000 - actual) / 100 };
  const b = await startBridge({ search: false });
  const h = await setup(); seed(h.store, { 'trip-b3': t, 'exp-b3': { tripId: 'b3', items } });
  try {
    await open(h, '#assistant-b3', b.mcp);
    const { answer, ms } = await ask(h, 'b3', 'How is my budget looking? Tell me what I have spent, what is planned, what is left, and anything you could not convert.');
    assert.equal(answer.status, 'ok', `answer ${answer.error?.code}`);
    const text = [answer.text, ...(answer.response?.facts || []).map(f => f.claim)].join('\n');
    const nums = [...text.matchAll(/(\d{1,3}(?:[,\s]\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g)].map(m => Number(m[1].replace(/[,\s]/g, '')));
    const found = Object.fromEntries(Object.entries(expect).map(([k, v]) => [k, nums.some(n => Math.abs(n - v) < 0.005)]));
    const usedCalc = (answer.evidence || []).some(e => e.kind === 'calculation');
    const usdSeparate = /USD|US\$|\$\s?40|40(\.00)?\s?(USD|dollars)/i.test(text);
    record('R3-budget', { ms, expect, found, usedCalc, usdSeparate, reply: answer.text, facts: answer.response?.facts });
    assert.ok(usedCalc, 'figures come from the app calculation tool');
    assert.ok(found.actual || found.total, `spent/total figure matches (${JSON.stringify(expect)}), reply: ${answer.text}`);
    assert.ok(found.leftAfterAll || found.leftAfterActual, 'remaining budget matches');
    assert.ok(usdSeparate, 'the dollar amount is reported as not converted');
    assert.ok(!nums.some(n => Math.abs(n - (expect.total + 40)) < 0.005), 'USD is never added to the euro total');
  } finally { await h.close(); await b.close(); }
});

// ---- Test 4: live research ------------------------------------------------------------
const RESEARCH = [
  'What are the opening hours of the Jerónimos Monastery in Lisbon, and how much is an adult ticket?',
  'What is the weather forecast for Lisbon for the next three days?',
  'Is there official UK government travel advice for Portugal that I should know about?',
  'Where can I park near Belém Tower, and what does it cost?',
];
test('R4: live research — every Verified fact has a source with link, time and a quote found in it', { timeout: 1800000, skip: whyNoAI || whyNoSearch || false }, async () => {
  const rows = [];
  for (const q of RESEARCH) {
    const b = await startBridge({ search: true });
    const h = await setup(); seed(h.store, { 'trip-r4': trip('r4') });
    try {
      await open(h, '#assistant-r4', b.mcp);
      const { answer, ms } = await ask(h, 'r4', q);
      // Checked against what Parallel actually returned (the saved evidence keeps only an excerpt).
      const raw = foldText(b.searchLog.flatMap(x => x.strings).join('\n'));
      const rawUrls = new Set(b.searchLog.flatMap(x => x.strings).filter(x => /^https?:\/\/\S+$/.test(x.trim())).map(x => { try { return new URL(x.trim()).href; } catch { return x; } }));
      const issues = [];
      for (const f of answer.response?.facts || []) {
        if (['crowds', 'live_availability'].includes(f.topic) && f.status === 'verified') issues.push(`live fact marked verified: ${f.claim}`);
        if (f.status !== 'verified') continue;
        if (!f.sources?.length) issues.push(`verified without source: ${f.claim}`);
        for (const s of f.sources || []) {
          if (s.kind === 'web' && !/^https?:\/\//.test(s.url || '')) issues.push(`no link: ${f.claim}`);
          if (!s.retrievedAt) issues.push(`no time: ${f.claim}`);
          if (s.kind === 'web' && s.url && !rawUrls.has(s.url)) issues.push(`link not returned by Parallel: ${s.url}`);
          if (s.kind === 'web' && !(f.quote && raw.includes(foldText(f.quote)))) issues.push(`quote not in what Parallel returned: ${f.claim}`);
        }
      }
      rows.push({ q, ms, status: answer.status, error: answer.error?.code || null, searches: answer.searches || [], parallelCalls: b.searchLog.map(x => ({ tool: x.tool, input: x.input, isError: x.isError })), reply: answer.text, facts: (answer.response?.facts || []).map(f => ({ claim: f.claim, status: f.status, topic: f.topic, quote: f.quote || null, sources: (f.sources || []).map(s => ({ name: s.name, url: s.url, retrievedAt: s.retrievedAt })) })), issues });
    } finally { await h.close(); await b.close(); }
  }
  record('R4-research', rows);
  const bad = rows.filter(r => r.status !== 'ok' || r.issues.length || !r.searches.length);
  assert.deepEqual(bad.map(r => `${r.q.slice(0, 40)}…: ${r.status} ${r.error || ''} searches=${r.searches.length} ${r.issues.join('; ')}`), []);
});

// ---- Test 5: the beach scenario -------------------------------------------------------
test('R5: beach scenario on a real coastal trip — alternatives, honest labels, apply and undo', { timeout: 900000, skip: whyNoAI || whyNoSearch || false }, async () => {
  const D0 = addDays(10);
  const t = trip('beach', { destination: { name: 'Lagos', countryCode: 'PT', lat: 37.1028, lon: -8.6742 }, startDate: D0, endDate: addDays(11), budget: { amountMinor: 90000, currency: 'EUR' }, styles: ['beaches'], travellers: { adults: 2, children: 1 }, requirements: 'Avoid crowds' });
  const acts = [
    { id: 'a1', tripId: 'beach', date: D0, name: 'Praia Dona Ana', category: 'beach', startTime: '10:00', endTime: '13:00', location: { name: 'Praia Dona Ana', lat: 37.0911, lon: -8.6697 }, estCost: null, notes: '', status: 'needs_replan', replanReason: 'overcrowded', replanNote: 'no sun loungers', order: 0 },
    { id: 'a2', tripId: 'beach', date: D0, name: 'Lunch in the old town', category: 'lunch', startTime: '13:30', endTime: '14:30', location: { name: 'Old town' }, estCost: { amountMinor: 4500, currency: 'EUR' }, notes: '', status: 'planned', order: 1 },
  ];
  const b = await startBridge({ search: true });
  const h = await setup(); seed(h.store, { 'trip-beach': t, 'itin-beach': { tripId: 'beach', activities: acts } });
  const p = h.page;
  try {
    await open(h, '#itinerary-beach', b.mcp);
    await p.click('.activity.is-flagged .act-ask');
    await p.waitForSelector('#ai-input');
    const prompt = await p.locator('#ai-input').inputValue();
    const { answer, ms } = await ask(h, 'beach', prompt);
    const prop = answer.response?.proposal;
    const facts = answer.response?.facts || [];
    record('R5-beach', { ms, status: answer.status, error: answer.error?.code || null, reply: answer.text, options: answer.response?.options, facts: facts.map(f => ({ claim: f.claim, status: f.status, topic: f.topic, sources: (f.sources || []).map(s => s.url || s.name) })), proposal: prop, proposalState: answer.proposalState, proposalErrors: answer.proposalErrors, searches: answer.searches });
    assert.equal(answer.status, 'ok', `answer ${answer.error?.code}`);
    assert.ok((answer.searches || []).length > 0, 'researched alternatives on the web');
    assert.ok(!facts.some(f => ['crowds', 'live_availability'].includes(f.topic) && f.status === 'verified'), 'crowds and live availability are never Verified');
    assert.equal(prop?.kind, 'replace_activity', 'proposes a replacement');
    assert.equal(prop.targetId, 'a1');
    assert.equal(answer.proposalState, 'pending', `proposal valid (${(answer.proposalErrors || []).join('; ')})`);
    // Apply through the UI, then undo.
    const card = p.locator('.ai-proposal').last();
    await card.locator('button:has-text("Apply changes")').click();
    await confirm(p, true);
    await card.locator('.badge:has-text("Applied")').waitFor({ timeout: 15000 });
    let saved = h.store.docs()['itin-beach'].activities;
    assert.equal(saved.find(a => a.id === 'a1').status, 'replaced', 'the original is kept, marked replaced');
    assert.ok(saved.some(a => a.provenance?.source === 'assistant'), 'the new activity records where it came from');
    await card.locator('button:has-text("Undo")').click();
    await card.locator('.badge:has-text("Undone")').waitFor({ timeout: 15000 });
    saved = h.store.docs()['itin-beach'].activities;
    assert.deepEqual(saved.map(a => [a.id, a.status]), [['a1', 'needs_replan'], ['a2', 'planned']], 'undo restores the plan');
  } finally { await h.close(); await b.close(); }
});

// ---- Test 6 (continued): Stop with a real turn in flight -------------------------------
test('R6: Stop during a real turn — the turn ends as stopped and nothing changes', { timeout: 300000, skip: whyNoAI || false }, async () => {
  const b = await startBridge({ search: parallelOk });
  const h = await setup(); seed(h.store, { 'trip-s6': trip('s6') });
  try {
    await open(h, '#assistant-s6', b.mcp);
    await h.page.waitForSelector(READY, { timeout: 20000 });
    await h.page.fill('#ai-input', 'Please plan both days in detail with restaurants.');
    await h.page.click('.ai-composer button[type=submit]');
    await h.page.locator('.ai-progress button').click({ timeout: 15000 });
    for (let i = 0; i < 40 && chat(h.store, 's6').at(-1)?.role !== 'assistant'; i++) await new Promise(r => setTimeout(r, 250));
    const last = chat(h.store, 's6').at(-1);
    assert.equal(last?.status, 'stopped');
    assert.equal(h.store.docs()['itin-s6'], undefined, 'nothing applied');
    record('R6-stop', { pass: true });
  } finally { await h.close(); await b.close(); }
});

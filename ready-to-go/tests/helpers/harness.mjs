// E2E harness: local server for dist/ (wrapped like the Artifact platform), the
// pre-installed Playwright Chromium, and a faithful stand-in for the claude.ai `db`,
// `user`, `downloads`, `mcp`, `sample` and `permissions` capabilities whose data lives in
// Node (so it survives page reloads, like the real server store) and which can inject
// failures on demand.
import { createRequire } from 'node:module';
import { startServer } from '../../build/serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 }, laptop: { width: 1280, height: 800 },
  ipadPortrait: { width: 820, height: 1180 }, ipadMini: { width: 768, height: 1024 }, ipadLandscape: { width: 1180, height: 820 },
  chatPane: { width: 700, height: 900 }, phone: { width: 390, height: 844 }, phoneSmall: { width: 360, height: 740 },
};

const MOCK = () => {
  // Runs in the page before any app script (init script).
  const listeners = new Map();
  const call = (op, ...args) => window.__mockDb(op, ...args);
  const snap = (docs, fromCache = false) => ({
    docs: docs.map(([id, body]) => ({ id, exists: true, data: () => body, metadata: { fromCache, hasPendingWrites: false } })),
    size: docs.length, empty: !docs.length, metadata: { fromCache, hasPendingWrites: false }, docChanges: () => [],
  });
  async function notify(col) { for (const [l, c] of listeners) if (c === col) { try { l.next(snap(await call('list', col))); } catch (e) { /* ignore */ } } }
  const db = {
    collection(path) {
      return {
        path,
        onSnapshot(next, error) {
          const l = { next, error };
          listeners.set(l, path);
          call('subscribe', path).then(r => { if (r && r.error) { listeners.delete(l); error?.({ code: r.error, message: r.error }); } else if (r && r.hang) { /* never answers */ } else next(snap(r.docs)); });
          return () => listeners.delete(l);
        },
        doc(id) {
          return {
            id, path: `${path}/${id}`,
            async set(body) { const r = await call('set', path, id, JSON.parse(JSON.stringify(body))); if (r?.error) throw { code: r.error, message: r.error }; notify(path); },
            async update(body) { return this.set(body); },
            async delete() { const r = await call('delete', path, id); if (r?.error) throw { code: r.error, message: r.error }; notify(path); },
            async get() { const d = await call('list', path); const f = d.find(x => x[0] === id); return { id, exists: !!f, data: () => f?.[1], metadata: { fromCache: false, hasPendingWrites: false } }; },
          };
        },
      };
    },
    doc(p) { const i = p.lastIndexOf('/'); return this.collection(p.slice(0, i)).doc(p.slice(i + 1)); },
  };
  // Stand-in for the `mcp` capability: answers come from MockStore.mcp in Node; a
  // rejection carries the platform's error shape ({code, retryable, result}).
  const viaNode = async (...a) => { const r = await call('mcp', ...a); if (r && r.error) throw r.error; return r?.value; };
  const mcp = Object.freeze({
    listTools: () => viaNode('listTools'),
    describeTool: (server, tool) => viaNode('describeTool', server, tool),
    callTool: (server, tool, input, opts = {}) => {
      const signal = opts.signal;
      if (signal?.aborted) return Promise.reject({ code: 'cancelled' });
      return new Promise((resolve, reject) => {
        signal?.addEventListener?.('abort', () => reject({ code: 'cancelled' }), { once: true });
        viaNode('callTool', server, tool, JSON.parse(JSON.stringify(input ?? {}))).then(resolve, reject);
      });
    },
  });
  const viaPerm = async (...a) => { const r = await call('perm', ...a); if (r && r.error) throw r.error; return r?.value; };
  const perms = Object.freeze({
    state: name => viaPerm('state', name),
    request: names => viaPerm('request', names),
    manage: () => viaPerm('manage'),
  });
  // Stand-in for the `sample` capability (Claude): answers come from MockStore.sample in Node.
  // A rejection carries the platform's error shape ({code, message, text?, reason?}).
  const viaSample = (verb, input, opts = {}) => {
    const signal = opts.signal;
    if (signal?.aborted) return Promise.reject({ code: 'cancelled', message: 'aborted' });
    return new Promise((resolve, reject) => {
      signal?.addEventListener?.('abort', () => reject({ code: 'cancelled', message: 'aborted' }), { once: true });
      const o = { cache: opts.cache, modelTier: opts.modelTier, tools: opts.tools ? opts.tools.length : 0, signal: !!signal };
      call('sample', verb, JSON.parse(JSON.stringify(input ?? null)), o).then(r => (r && r.error ? reject(r.error) : resolve(r?.value)), reject);
    });
  };
  const sample = (input, opts) => viaSample('text', input, opts);
  sample.json = (input, opts) => viaSample('json', input, opts);
  sample.limits = async () => ({ maxPromptBytes: 262144 });
  Object.freeze(sample);
  window.claude = Object.freeze({
    use: async (name) => {
      const cfg = await call('config');
      if (name === 'db') return cfg.noDb ? null : db;
      if (name === 'user') return cfg.noDb ? null : { id: async () => 'viewer-test-1', isOwner: async () => true, canEdit: async () => true, can: async () => true };
      if (name === 'downloads') return cfg.downloads ? { save: async ({ filename, data }) => { await call('download', filename, typeof data === 'string' ? data : ''); return { status: 'saved' }; } } : null;
      if (name === 'mcp') return cfg.mcp ? mcp : null;
      if (name === 'sample') return cfg.sample ? sample : null;
      if (name === 'permissions') return cfg.mcp || cfg.sample ? perms : null;
      return null;
    },
  });
};

export class MockStore {
  constructor() { this.cols = new Map(); this.cfg = { noDb: false, downloads: true }; this.fail = { writes: 0, writeCode: 'quota_exceeded', subscribe: null, hang: false }; this.delay = 0; this.downloads = []; this.writes = 0; }
  docs(col = 'data/users/viewer-test-1') { return Object.fromEntries(this.cols.get(col) || []); }
  async handle(op, ...a) {
    if (this.delay) await new Promise(r => setTimeout(r, this.delay));
    const col = c => { if (!this.cols.has(c)) this.cols.set(c, new Map()); return this.cols.get(c); };
    switch (op) {
      case 'config': return this.cfg;
      case 'subscribe': if (this.fail.hang) return { hang: true }; if (this.fail.subscribe) { const e = this.fail.subscribe; this.fail.subscribe = null; return { error: e }; } return { docs: [...col(a[0]).entries()] };
      case 'list': return [...col(a[0]).entries()];
      case 'set': if (this.fail.writes > 0) { this.fail.writes--; return { error: this.fail.writeCode }; } this.writes++; col(a[0]).set(a[1], a[2]); return {};
      case 'delete': if (this.fail.writes > 0) { this.fail.writes--; return { error: this.fail.writeCode }; } col(a[0]).delete(a[1]); return {};
      case 'download': this.downloads.push({ filename: a[0], data: a[1] }); return {};
      case 'mcp': return this.handleMcp(...a);
      case 'sample': return this.handleSample(...a);
      case 'perm': return this.handlePerm(...a);
      default: return { error: 'invalid_argument' };
    }
  }
}

/**
 * Mocked connectors (live research). Set store.cfg.mcp = true and store.mcp = mockMcp({...}).
 * handler(server, tool, input, call#) returns a tool result ({payload}) or throws {code, ...}.
 */
export function mockMcp({ servers = ['Parallel Search'], perms = {}, handler, describe = null, authStatus = {} } = {}) {
  const tools = { 'Parallel Search': ['web_search', 'web_fetch'] };
  return {
    calls: [], permState: { ...perms }, requests: [],
    listTools() { return { servers: servers.map(n => ({ server: n, kind: 'connector', authStatus: authStatus[n] || 'connected', tools: (tools[n] || []).map(name => ({ name })) })) }; },
    describeTool(server, tool) { return describe ? describe(server, tool) : null; },
    handler: handler || (async () => { throw { code: 'server_not_connected' }; }),
  };
}
MockStore.prototype.handleMcp = async function (op, ...a) {
  const m = this.mcp;
  if (!m) return { error: { code: 'capability_disabled' } };
  try {
    if (op === 'listTools') return { value: m.listTools() };
    if (op === 'describeTool') return { value: m.describeTool(a[0], a[1]) };
    if (op === 'callTool') {
      const [server, tool, input] = a;
      m.calls.push({ server, tool, input });
      const ps = m.permState[`mcp:${server}`];
      if (ps === 'denied') return { error: { code: 'not_granted' } };
      if (ps === 'prompt') m.permState[`mcp:${server}`] = m.onRequest ? m.onRequest(`mcp:${server}`) : 'granted';
      if (m.permState[`mcp:${server}`] === 'denied') return { error: { code: 'consent_required' } };
      return { value: await m.handler(server, tool, input, m.calls.length) };
    }
  } catch (e) { return { error: e && typeof e === 'object' ? e : { code: 'upstream_error' } }; }
  return { error: { code: 'invalid_argument' } };
};

/**
 * Mocked Claude (the `sample` capability). Set store.cfg.sample = true and store.sample = mockSample({...}).
 *  handler({verb, input, opts, n}) → for verb "json" the parsed value; for "text" {text, truncated}. Throw {code, ...} to fail.
 *  perm: the viewer's permission state for "sample" ("granted" | "prompt" | "denied" | "unavailable").
 *  onConsent(): the viewer's answer when the first call asks ("granted" or "denied").
 *  onManage(): the state after the viewer closes the Permissions panel.
 * Calls are checked like the platform does: a turn list must start and end on "user", with
 * non-empty string content, and the input must fit in 256 KiB.
 */
export function mockSample({ handler, perm = 'granted', onConsent = () => 'granted', onManage = null } = {}) {
  return { calls: [], permState: perm, consentAsked: 0, manages: 0, handler, onConsent, onManage };
}
function sampleInputProblem(input) {
  const turns = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  if (!Array.isArray(turns) || !turns.length) return 'input must be a string or a non-empty turn list';
  if (turns[0].role !== 'user' || turns[turns.length - 1].role !== 'user') return 'turns must start and end with a user turn';
  for (const t of turns) {
    if (!t || !['user', 'assistant'].includes(t.role)) return 'unknown role';
    if (typeof t.content !== 'string' || !t.content.trim()) return 'empty or non-string content';
  }
  const bytes = turns.reduce((n, t) => n + Buffer.byteLength(t.content, 'utf8'), 0);
  return bytes > 262144 ? 'too_large' : null;
}
MockStore.prototype.handleSample = async function (verb, input, opts) {
  const s = this.sample;
  if (!s) return { error: { code: 'not_declared', message: 'sample is not declared' } };
  const problem = sampleInputProblem(input);
  s.calls.push({ verb, input, opts, problem });
  if (problem === 'too_large') return { error: { code: 'prompt_too_large', message: 'over 256 KiB' } };
  if (problem) return { error: { code: 'invalid_request', message: problem } };
  if (s.permState === 'unavailable') return { error: { code: 'not_declared', message: 'unavailable' } };
  if (s.permState === 'denied') return { error: { code: 'not_granted', message: 'declined' } };
  if (s.permState === 'prompt') {
    s.consentAsked++;
    s.permState = s.onConsent();
    if (s.permState !== 'granted') return { error: { code: 'not_granted', message: 'declined' } };
  }
  try { return { value: await s.handler({ verb, input, opts, n: s.calls.length }) }; }
  catch (e) { return { error: e && typeof e === 'object' ? e : { code: 'upstream_error', message: String(e) } }; }
};
/** permissions.state / request / manage, across the mocked capabilities. */
MockStore.prototype.handlePerm = async function (op, arg) {
  const s = this.sample, m = this.mcp;
  const stateOf = name => {
    if (name === 'sample') return s ? s.permState : 'unavailable';
    if (String(name).startsWith('mcp:')) return m ? (m.permState[name] || 'granted') : 'unavailable';
    return 'unavailable';
  };
  if (op === 'state') return { value: stateOf(arg) };
  if (op === 'request') {
    const names = Array.isArray(arg) ? arg : [];
    if (m && names.some(n => String(n).startsWith('mcp:'))) m.requests.push(names);
    const out = {};
    for (const n of names) {
      if (n === 'sample' && s && s.permState === 'prompt') { s.consentAsked++; s.permState = s.onConsent(); }
      else if (String(n).startsWith('mcp:') && m && (m.permState[n] || 'granted') === 'prompt') m.permState[n] = m.onRequest ? m.onRequest(n) : 'granted';
      out[n] = stateOf(n);
    }
    return { value: out };
  }
  if (op === 'manage') { if (s) { s.manages++; if (s.onManage) s.permState = s.onManage(); } return { value: undefined }; }
  return { error: { code: 'invalid_argument' } };
};

export async function setup({ viewport = VIEWPORTS.desktop, mock = true, store = new MockStore(), locale = 'en-GB', colorScheme = 'light', initScript, isMobile, hasTouch } = {}) {
  const server = await startServer(0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, locale, colorScheme, isMobile, hasTouch, deviceScaleFactor: 1, timezoneId: 'Europe/London' });
  if (mock) {
    await context.exposeBinding('__mockDb', (src, op, ...args) => store.handle(op, ...args));
    await context.addInitScript(MOCK);
  }
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) problems.push('console: ' + m.text()); if (m.type() === 'warning' && /\[i18n\]/.test(m.text())) problems.push('i18n: ' + m.text()); });
  const go = async (hash = '#home') => { await page.goto(base + hash); await ready(page); };
  const close = async () => { await browser.close(); server.close(); };
  return { server, base, browser, context, page, store, problems, go, close };
}
/** Wait until the app has finished its first data load (skeletons gone). */
export async function ready(page) {
  await page.waitForSelector('#page-title', { timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('.skeleton') || document.querySelector('[data-route=explore],[data-route=destination],[data-route=credits]'), null, { timeout: 15000 }).catch(() => {});
}
export async function nav(page, id) {
  const vw = page.viewportSize().width;
  if (vw < 700) {
    if (['home', 'trips', 'create', 'explore'].includes(id)) await page.click(`[data-tab=${id}]`);
    else { await page.click('[data-tab=more]'); await page.click(`[data-more=${id}]`); }
  } else await page.click(`[data-nav=${id}]`);
  await page.waitForTimeout(250);
}
export const title = page => page.locator('#page-title').innerText();
export async function confirm(page, accept = true) {
  await page.waitForSelector('#confirm-ok');
  if (accept) await page.click('#confirm-ok'); else await page.click('.dialog:has(#confirm-ok) .dialog-foot .btn-ghost');
  await page.waitForTimeout(200);
}
export async function fillTrip(page, d) {
  if (d.destination != null) { await page.fill('#tf-destination', d.destination); await page.keyboard.press('Escape'); }
  if (d.type) await page.check(`#tf-type-${d.type}`, { force: true });
  if (d.start != null) await page.fill('#tf-startDate', d.start);
  if (d.end != null) await page.fill('#tf-endDate', d.end);
  if (d.startTime != null) await page.fill('#tf-startTime', d.startTime);
  if (d.endTime != null) await page.fill('#tf-endTime', d.endTime);
  if (d.adults != null) await page.fill('#tf-adults', String(d.adults));
  if (d.children != null) await page.fill('#tf-children', String(d.children));
  if (d.budget != null) await page.fill('#tf-budget', String(d.budget));
  if (d.currency) await page.selectOption('#tf-currency', d.currency);
}
export const tripDocs = store => Object.entries(store.docs()).filter(([k]) => k.startsWith('trip-')).map(([, v]) => v);
export const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Choose a language in Settings the way a person does (click its option) and wait until the app has switched. */
export async function setLang(page, code, intl) {
  if (!/#preferences$/.test(page.url())) { await page.evaluate(() => { location.hash = '#preferences'; }); await page.waitForSelector('[data-lang]'); }
  await page.click(`label:has([data-lang=${code}])`);
  await page.waitForFunction(([c, i]) => document.documentElement.lang === i && document.querySelector(`[data-lang=${c}]`)?.checked, [code, intl], { timeout: 10000 });
}
export const waitTitle = (page, text) => page.waitForFunction(t => document.querySelector('#page-title')?.innerText.trim() === t, text, { timeout: 8000 });

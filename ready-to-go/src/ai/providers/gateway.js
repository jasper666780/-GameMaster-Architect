// The real assistant provider: reaches the "Ready to Go AI" gateway (OpenAI behind a
// server that holds the key) and the Parallel Search connector through the artifact's
// `mcp` capability. claude.ai relays the calls with the viewer's own connectors; this
// page never sees a token. Every failure is mapped to a specific state the UI explains —
// nothing here ever pretends to be connected.
import { AI_SERVER, SEARCH_SERVER } from '../contracts.js';
import { extractSources } from '../agent/tools.js';

/** States: checking | unavailable_here | not_connected | needs_reauth | not_allowed | needs_consent | not_configured | ready | error */
const SETUP_CODES = ['server_not_connected', 'selection_required', 'server_not_found'];
const DENY_CODES = ['not_in_manifest', 'blocked_by_policy'];
// The viewer wasn't asked, or didn't answer: offer a button that makes the call again (never re-ask unprompted).
const CONSENT_CODES = ['approval_required', 'consent_required'];
const OFF_CODES = ['not_granted', 'capability_disabled', 'capability_removed'];
const GATEWAY_CODES = ['not_configured', 'auth_failed', 'quota_exceeded', 'rate_limited', 'daily_cap', 'model_not_found', 'model_unsupported', 'upstream_timeout', 'upstream_error', 'invalid_output', 'bad_request'];

/** Turn an `mcp` rejection (or a gateway tool error inside it) into {code, state, retryable, retryAfterMs}. */
export function mapError(e) {
  const code = typeof e?.code === 'string' ? e.code : 'upstream_error';
  if (code === 'tool_error') {
    const r = e.result;
    let ge = r?.structuredContent?.error;
    if (!ge) { try { ge = JSON.parse(r?.content?.[0]?.text || '{}').error; } catch { ge = null; } }
    const gc = GATEWAY_CODES.includes(ge?.code) ? ge.code : 'tool_error';
    return { code: gc, state: gc === 'not_configured' || gc === 'auth_failed' || gc === 'model_not_found' || gc === 'model_unsupported' ? 'not_configured' : 'error', retryable: ['rate_limited', 'upstream_timeout', 'upstream_error', 'invalid_output'].includes(gc), retryAfterMs: Number(ge?.retryAfterMs) || 0 };
  }
  if (SETUP_CODES.includes(code)) return { code, state: 'not_connected', retryable: false };
  if (code === 'needs_reauth') return { code, state: 'needs_reauth', retryable: false };
  if (DENY_CODES.includes(code)) return { code, state: 'not_allowed', retryable: false };
  if (CONSENT_CODES.includes(code)) return { code, state: 'needs_consent', retryable: false };
  if (OFF_CODES.includes(code)) return { code, state: 'unavailable_here', retryable: false };
  if (code === 'cancelled') return { code, state: 'stopped', retryable: false };
  return { code, state: 'error', retryable: !!e?.retryable || code === 'server_unavailable', retryAfterMs: Number(e?.retryAfterMs) || 0 };
}

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener?.('abort', () => { clearTimeout(t); reject({ code: 'cancelled' }); }, { once: true });
});

/**
 * createGatewayProvider({ use, onChange })
 *  use(name) → the capability namespace (window.claude.use) — injectable for tests.
 */
export function createGatewayProvider({ use = name => (typeof window !== 'undefined' && window.claude?.use ? window.claude.use(name) : Promise.resolve(null)), onChange = () => {} } = {}) {
  let mcpP = null, permsP = null;
  const conn = { ai: { state: 'checking' }, search: { state: 'checking' }, checkedAt: null };
  const schemas = {};
  const set = (k, v) => { conn[k] = v; onChange({ ...conn }); };
  const mcp = () => (mcpP ||= Promise.resolve().then(() => use('mcp')).catch(() => null));
  const perms = () => (permsP ||= Promise.resolve().then(() => use('permissions')).catch(() => null));
  const permState = async server => { const p = await perms(); if (!p) return 'unknown'; try { return await p.state(`mcp:${server}`); } catch { return 'unknown'; } };

  async function checkServer(server, listed) {
    const info = listed.find(s => s.server === server);
    if (!info || !info.tools?.length) return { state: 'not_connected', code: 'server_not_connected' };
    if (info.authStatus === 'needs_reauth') return { state: 'needs_reauth', code: 'needs_reauth' };
    const ps = await permState(server);
    if (ps === 'denied') return { state: 'not_allowed', code: 'denied' };
    // Not "connected" (normally "unknown"): claude.ai lists a connector the viewer hasn't been asked about
    // from this page's manifest alone, so it may not exist at all (or its status check is degraded).
    // Check it on load only when it is already allowed (no prompt can appear); otherwise the first call
    // waits for a click on Connect. Never call on load when that call would ask the viewer.
    if (info.authStatus !== 'connected') return ps === 'granted' ? { state: 'ready', unconfirmed: true } : { state: 'not_connected', code: 'not_checked' };
    if (ps === 'prompt') return { state: 'needs_consent' };
    return { state: 'ready' };
  }

  async function aiStatus(m) {
    try {
      const r = await m.callTool(AI_SERVER, 'gateway_status', {}, { cache: false });
      const p = r?.payload || r?.structuredContent || {};
      if (!p.configured) return { state: 'not_configured', code: 'not_configured' };
      return { state: 'ready', model: typeof p.model === 'string' ? p.model.slice(0, 80) : null };
    } catch (e) {
      const x = mapError(e);
      // A first call whose permission prompt couldn't be shown or answered just then comes back as a
      // retryable upstream_error (that call never reached the connector): offer Connect again.
      if (x.code === 'upstream_error' && x.retryable) return { state: 'needs_consent', code: x.code };
      return { state: x.state, code: x.code, retryable: x.retryable };
    }
  }

  const api = {
    id: 'gateway',
    get connection() { return { ...conn }; },
    get available() { return conn.ai.state === 'ready'; },
    /** Check both connectors. Never triggers a consent prompt (that waits for a click). */
    async refresh() {
      set('ai', { state: 'checking' }); set('search', { state: 'checking' });
      const m = await mcp();
      if (!m) { set('ai', { state: 'unavailable_here' }); set('search', { state: 'unavailable_here' }); conn.checkedAt = new Date().toISOString(); return conn; }
      let listed = [];
      try { listed = (await m.listTools())?.servers || []; } catch (e) {
        const x = mapError(e);
        set('ai', { state: x.state, code: x.code }); set('search', { state: x.state, code: x.code });
        return conn;
      }
      const [a, s] = await Promise.all([checkServer(AI_SERVER, listed), checkServer(SEARCH_SERVER, listed)]);
      // Search not yet asked about: its first call, made during a turn the user started, asks the viewer.
      set('search', s.code === 'not_checked' ? { state: 'needs_consent' } : s);
      let ai = a;
      if (a.state === 'ready') {
        ai = await aiStatus(m);
        // A connector claude.ai couldn't confirm: a failed check most likely means it isn't set up yet,
        // so show the set-up steps rather than an outage.
        if (a.unconfirmed && (ai.state === 'error' || ai.state === 'not_connected')) ai = { state: 'not_connected', code: ai.code };
      }
      set('ai', ai);
      conn.checkedAt = new Date().toISOString();
      onChange({ ...conn });
      return conn;
    },
    /** User gesture: the first call asks the viewer to allow the gateway connector. */
    async connect() {
      const m = await mcp();
      if (!m) { set('ai', { state: 'unavailable_here' }); return conn; }
      set('ai', { state: 'checking' });
      set('ai', await aiStatus(m));
      return conn;
    },
    /** User gesture: ask to allow the search connector. */
    async allowSearch() {
      const p = await perms();
      if (p) { try { await p.request([`mcp:${SEARCH_SERVER}`]); } catch { /* re-read below */ } }
      return api.refresh();
    },
    async managePermissions() { const p = await perms(); if (!p) return false; try { await p.manage(); return true; } catch { return false; } },

    /** One model step. Retries once (randomised, honouring retryAfterMs) when the platform marks the failure retryable. */
    async step(payload, { signal } = {}) {
      const m = await mcp();
      if (!m) throw { code: 'unavailable_here', state: 'unavailable_here' };
      for (let attempt = 0; ; attempt++) {
        try {
          const r = await m.callTool(AI_SERVER, 'assistant_step', payload, { cache: false, signal });
          const p = r?.payload ?? r?.structuredContent;
          if (!p || (p.type !== 'final' && p.type !== 'tool_calls')) throw { code: 'invalid_output', state: 'error', retryable: false };
          return p;
        } catch (e) {
          if (e?.state && e.code === 'invalid_output') throw e;
          const x = mapError(e);
          if (['not_connected', 'needs_reauth', 'not_allowed', 'needs_consent', 'not_configured', 'unavailable_here'].includes(x.state)) set('ai', { state: x.state, code: x.code });
          if (attempt === 0 && x.retryable && e?.retryable === true) { await sleep(Math.max(x.retryAfterMs || 0, 600 + Math.random() * 900), signal); continue; }
          throw x;
        }
      }
    },

    /** Search adapter, or null when the search connector isn't usable right now. */
    get search() {
      if (!['ready', 'needs_consent'].includes(conn.search.state)) return null;
      // A call already came back declined or unanswered: don't ask again until the viewer chooses "Allow live research".
      if (conn.search.state === 'needs_consent' && conn.search.code) return null;
      return searchAdapter;
    },
  };

  async function inputKeys(tool) {
    if (schemas[tool]) return schemas[tool];
    const m = await mcp();
    try { const d = await m.describeTool(SEARCH_SERVER, tool); schemas[tool] = Object.keys(d?.inputSchema?.properties || {}); } catch { schemas[tool] = []; }
    return schemas[tool];
  }
  async function searchCall(tool, input, signal) {
    const m = await mcp();
    if (!m) throw { code: 'unavailable_here' };
    try {
      const r = await m.callTool(SEARCH_SERVER, tool, input, { signal, cache: { staleTime: 10 * 60000, gcTime: 30 * 60000 } });
      if (conn.search.state === 'needs_consent') set('search', { state: 'ready' });
      const payload = r?.payload ?? r?.structuredContent ?? r?.content?.map(b => b.text || '').join('\n');
      return extractSources(payload);
    } catch (e) {
      const x = mapError(e);
      if (['not_connected', 'needs_reauth', 'not_allowed', 'needs_consent', 'unavailable_here'].includes(x.state)) set('search', { state: x.state, code: x.code });
      throw x;
    }
  }
  const searchAdapter = {
    async webSearch({ objective, queries }, { signal } = {}) {
      const keys = await inputKeys('web_search');
      const input = {};
      if (!keys.length || keys.includes('objective')) input.objective = objective || queries.join('; ');
      const qk = ['search_queries', 'queries'].find(k => keys.includes(k)) || (keys.includes('query') ? 'query' : (keys.length ? null : 'search_queries'));
      if (qk === 'query') input.query = queries.join(' ');
      else if (qk) input[qk] = queries.length ? queries : [objective];
      return searchCall('web_search', input, signal);
    },
    async webFetch({ urls, objective }, { signal } = {}) {
      const keys = await inputKeys('web_fetch');
      const input = {};
      if (!keys.length || keys.includes('urls')) input.urls = urls; else if (keys.includes('url')) input.url = urls[0];
      if (objective && (!keys.length || keys.includes('objective'))) input.objective = objective;
      return searchCall('web_fetch', input, signal);
    },
  };
  return api;
}

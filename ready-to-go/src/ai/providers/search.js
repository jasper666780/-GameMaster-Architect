// Live research through the viewer's own "Parallel Search" connector, reached with the
// artifact's `mcp` capability. claude.ai relays each call with the viewer's credentials;
// this page never sees a token. Every failure is mapped to a specific state the UI
// explains, and nothing here ever pretends to be connected.
import { SEARCH_SERVER } from '../contracts.js';
import { extractSources } from '../agent/tools.js';

/** States: checking | unavailable_here | not_connected | needs_reauth | not_allowed | needs_consent | ready | error */
const SETUP_CODES = ['server_not_connected', 'selection_required', 'server_not_found'];
const DENY_CODES = ['not_in_manifest', 'blocked_by_policy'];
// The viewer wasn't asked, or didn't answer: offer a button that asks again (never re-ask unprompted).
const CONSENT_CODES = ['approval_required', 'consent_required'];
const OFF_CODES = ['not_granted', 'capability_disabled', 'capability_removed'];

/** Turn an `mcp` rejection into {code, state, retryable}. */
export function mapMcpError(e) {
  const code = typeof e?.code === 'string' ? e.code : 'upstream_error';
  if (SETUP_CODES.includes(code)) return { code, state: 'not_connected', retryable: false };
  if (code === 'needs_reauth') return { code, state: 'needs_reauth', retryable: false };
  if (DENY_CODES.includes(code)) return { code, state: 'not_allowed', retryable: false };
  if (CONSENT_CODES.includes(code)) return { code, state: 'needs_consent', retryable: false };
  if (OFF_CODES.includes(code)) return { code, state: 'unavailable_here', retryable: false };
  if (code === 'cancelled') return { code, state: 'stopped', retryable: false };
  return { code, state: 'error', retryable: !!e?.retryable || code === 'server_unavailable' };
}

/**
 * createSearchConnector({ use, report })
 *  use(name)  → a capability namespace (window.claude.use), injectable for tests.
 *  report(s)  → called with the new search state whenever it changes.
 */
export function createSearchConnector({ use, report = () => {} }) {
  let mcpP = null, permsP = null;
  let state = { state: 'checking' };
  const schemas = {};
  const set = v => { state = v; report(v); };
  const mcp = () => (mcpP ||= Promise.resolve().then(() => use('mcp')).catch(() => null));
  const perms = () => (permsP ||= Promise.resolve().then(() => use('permissions')).catch(() => null));
  const permState = async () => { const p = await perms(); if (!p) return 'unknown'; try { return await p.state(`mcp:${SEARCH_SERVER}`); } catch { return 'unknown'; } };

  /** Read the connector's state. Never calls the connector and never asks the viewer anything. */
  async function check() {
    set({ state: 'checking' });
    const m = await mcp();
    if (!m) return set({ state: 'unavailable_here' });
    let listed = [];
    try { listed = (await m.listTools())?.servers || []; } catch (e) { const x = mapMcpError(e); return set({ state: x.state, code: x.code }); }
    const info = listed.find(s => s.server === SEARCH_SERVER);
    if (!info || !info.tools?.length) return set({ state: 'not_connected', code: 'server_not_connected' });
    if (info.authStatus === 'needs_reauth') return set({ state: 'needs_reauth', code: 'needs_reauth' });
    const ps = await permState();
    if (ps === 'denied') return set({ state: 'not_allowed', code: 'denied' });
    // Already allowed, or connected with no prompt pending: usable now. Otherwise claude.ai has not
    // asked the viewer yet (it can list a connector from this page's manifest alone, as "unknown"):
    // the first search, made during a turn the person started, asks them.
    if (ps === 'granted' || (info.authStatus === 'connected' && ps !== 'prompt')) return set({ state: 'ready' });
    return set({ state: 'needs_consent' });
  }

  async function inputKeys(tool) {
    if (schemas[tool]) return schemas[tool];
    const m = await mcp();
    try { const d = await m.describeTool(SEARCH_SERVER, tool); schemas[tool] = Object.keys(d?.inputSchema?.properties || {}); } catch { schemas[tool] = []; }
    return schemas[tool];
  }
  async function call(tool, input, signal) {
    const m = await mcp();
    if (!m) throw { code: 'unavailable_here' };
    try {
      const r = await m.callTool(SEARCH_SERVER, tool, input, { signal, cache: { staleTime: 10 * 60000, gcTime: 30 * 60000 } });
      if (state.state === 'needs_consent') set({ state: 'ready' });
      const payload = r?.payload ?? r?.structuredContent ?? r?.content?.map(b => b.text || '').join('\n');
      return extractSources(payload);
    } catch (e) {
      const x = mapMcpError(e);
      if (['not_connected', 'needs_reauth', 'not_allowed', 'needs_consent', 'unavailable_here'].includes(x.state)) set({ state: x.state, code: x.code });
      throw x;
    }
  }
  const adapter = {
    async webSearch({ objective, queries }, { signal } = {}) {
      const keys = await inputKeys('web_search');
      const input = {};
      if (!keys.length || keys.includes('objective')) input.objective = objective || queries.join('; ');
      const qk = ['search_queries', 'queries'].find(k => keys.includes(k)) || (keys.includes('query') ? 'query' : (keys.length ? null : 'search_queries'));
      if (qk === 'query') input.query = queries.join(' ');
      else if (qk) input[qk] = queries.length ? queries : [objective];
      return call('web_search', input, signal);
    },
    async webFetch({ urls, objective }, { signal } = {}) {
      const keys = await inputKeys('web_fetch');
      const input = {};
      if (!keys.length || keys.includes('urls')) input.urls = urls; else if (keys.includes('url')) input.url = urls[0];
      if (objective && (!keys.length || keys.includes('objective'))) input.objective = objective;
      return call('web_fetch', input, signal);
    },
  };

  return {
    get state() { return state; },
    check,
    /** User gesture: ask the viewer to allow the search connector, then re-read its state. */
    async allow() {
      const p = await perms();
      if (p) { try { await p.request([`mcp:${SEARCH_SERVER}`]); } catch { /* re-read below */ } }
      return check();
    },
    /** The adapter, or null when the connector isn't usable right now. */
    get adapter() {
      if (!['ready', 'needs_consent'].includes(state.state)) return null;
      // A call already came back declined or unanswered: don't ask again until the viewer chooses "Allow live research".
      if (state.state === 'needs_consent' && state.code) return null;
      return adapter;
    },
  };
}

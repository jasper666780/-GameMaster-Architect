// The real assistant provider: Claude, through the artifact's built-in `sample` capability.
// claude.ai runs each call on the viewer's own Claude account, so there is no API key, no
// server and no connector to set up. The first call in a view asks the viewer to allow it.
// Live research stays optional, through the viewer's own Parallel Search connector.
//
// Each orchestrator step is ONE Claude call that answers with a JSON object: tool calls for
// the page to run, or the final structured answer. The page rebuilds the instructions on
// every call; Claude is never called on load, only from a message the person sent.
import { instructions, REMINDER, REPAIR } from '../prompts.js';
import { createSearchConnector } from './search.js';

/** AI states: checking | unavailable_here | not_allowed | ready | error */
const HIDE_CODES = ['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'tools_unavailable', 'images_unavailable'];
const PAGE_BUG_CODES = ['invalid_request', 'transform_error', 'queue_overflow'];
// The input limit is 256 KiB; keep a margin for the platform's own framing.
const MAX_PROMPT_BYTES = 230000;

/** Turn a `sample` rejection into {code, state, retryable}. Nothing is ever retried automatically. */
export function mapSampleError(e) {
  const code = typeof e?.code === 'string' ? e.code : 'upstream_error';
  if (code === 'cancelled') return { code, state: 'stopped', retryable: false };
  // Retry stays hidden while Claude isn't allowed (the page isn't ready); once the viewer allows it, the question can be retried.
  if (code === 'not_granted') return { code, state: 'not_allowed', retryable: true };
  if (HIDE_CODES.includes(code)) return { code: 'unavailable_here', detail: code, state: 'unavailable_here', retryable: false };
  if (code === 'rate_limited') return { code: e?.reason === 'usage_limit' ? 'usage_limit' : 'rate_limited', state: 'error', retryable: true };
  if (code === 'session_expired') return { code, state: 'error', retryable: true };
  if (code === 'refused' || code === 'prompt_too_large') return { code, state: 'error', retryable: false };
  if (code === 'invalid_json' || code === 'empty_completion') return { code: 'invalid_output', state: 'error', retryable: true };
  if (PAGE_BUG_CODES.includes(code)) return { code: 'request_failed', state: 'error', retryable: false };
  return { code: 'upstream_error', state: 'error', retryable: true };
}

const bytes = s => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : s.length * 3);
const scrubTag = s => String(s ?? '').replace(/<\/?tool_result\b[^>]*>/gi, '');

/** How many tool calls the conversation already holds (new calls get the next ids). */
function priorCalls(messages) {
  return messages.reduce((n, m) => n + (m.role === 'assistant' && Array.isArray(m.tool_calls) ? m.tool_calls.length : 0), 0);
}

/**
 * The orchestrator's messages as `sample` turns: the instructions first, then the
 * conversation (tool calls as the JSON Claude sent, tool results as labelled app turns),
 * ending with a short format reminder. Starts and ends on a user turn.
 */
export function buildTurns({ role, messages, context }) {
  const names = {};
  const turns = [{ role: 'user', content: instructions(role, context) }];
  let results = [];
  const flush = () => {
    if (!results.length) return;
    turns.push({ role: 'user', content: `[Ready to Go: tool results]\n${results.join('\n')}`, tool: true });
    results = [];
  };
  for (const m of messages) {
    if (m.role === 'tool') {
      results.push(`<tool_result id="${scrubTag(m.tool_call_id).replace(/"/g, '')}" tool="${names[m.tool_call_id] || 'unknown'}">\n${scrubTag(m.content)}\n</tool_result>`);
      continue;
    }
    flush();
    if (m.role === 'assistant') {
      if (Array.isArray(m.tool_calls) && m.tool_calls.length) {
        for (const c of m.tool_calls) names[c.id] = c.name;
        turns.push({ role: 'assistant', content: JSON.stringify({ type: 'tool_calls', calls: m.tool_calls.map(c => ({ id: c.id, name: c.name, arguments: c.arguments ?? {} })) }) });
      } else if (String(m.content || '').trim()) turns.push({ role: 'assistant', content: String(m.content) });
    } else if (String(m.content || '').trim()) turns.push({ role: 'user', content: String(m.content) });
  }
  flush();
  turns.push({ role: 'user', content: REMINDER });
  fitTurns(turns);
  return turns.map(({ role: r, content }) => ({ role: r, content }));
}

/** Keep the prompt under the input limit: shorten the oldest tool results first, never the instructions. */
function fitTurns(turns) {
  const size = () => turns.reduce((n, t) => n + bytes(t.content), 0);
  let total = size();
  for (const cap of [6000, 2000, 600]) {
    for (let i = 1; i < turns.length - 1 && total > MAX_PROMPT_BYTES; i++) {
      const t = turns[i];
      if (!t.tool || t.content.length <= cap) continue;
      t.content = `${t.content.slice(0, cap)}\n…[shortened by the app to fit]`;
      total = size();
    }
    if (total <= MAX_PROMPT_BYTES) return;
  }
}

/** Read Claude's JSON into an orchestrator step, or null when it isn't one. */
export function readStep(v, prior = 0) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  if (v.type === 'final' && v.response && typeof v.response === 'object' && !Array.isArray(v.response)) return { type: 'final', response: v.response };
  if (v.type === 'tool_calls' && Array.isArray(v.calls)) {
    const calls = v.calls
      .filter(c => c && typeof c.name === 'string' && c.name.trim())
      .slice(0, 6)
      .map((c, i) => ({ id: `c${prior + i + 1}`, name: c.name.trim().slice(0, 60), arguments: c.arguments && typeof c.arguments === 'object' && !Array.isArray(c.arguments) ? c.arguments : {} }));
    return calls.length ? { type: 'tool_calls', content: '', calls } : null;
  }
  // A bare answer object without the envelope is still an answer.
  if (v.type === undefined && typeof v.reply === 'string') return { type: 'final', response: v };
  return null;
}

/** Tolerant JSON read, for viewers whose `sample` has no `json` method. */
function parseLoose(text) {
  const s = String(text || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  try { return JSON.parse(s); } catch { /* try the outermost object */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch { /* fall through */ } }
  throw { code: 'invalid_json', text: String(text || '') };
}
async function askJson(sample, turns, opts) {
  if (typeof sample.json === 'function') return sample.json(turns, opts);
  const r = await sample(turns, opts);
  if (r?.truncated) throw { code: 'invalid_json', text: r.text };
  return parseLoose(r?.text);
}

const defaultUse = name => (typeof window !== 'undefined' && window.claude?.use ? window.claude.use(name) : Promise.resolve(null));

/**
 * createClaudeProvider({ use, onChange, modelTier })
 *  use(name) → a capability namespace (window.claude.use), injectable for tests.
 */
export function createClaudeProvider({ use = defaultUse, onChange = () => {}, modelTier = 'default' } = {}) {
  const conn = { ai: { state: 'checking' }, search: { state: 'checking' }, checkedAt: null };
  const emit = () => onChange({ ...conn });
  const setAi = v => { conn.ai = v; emit(); };
  const search = createSearchConnector({ use, report: v => { conn.search = v; emit(); } });
  let sampleP = null, permsP = null;
  const sample = () => (sampleP ||= Promise.resolve().then(() => use('sample')).catch(() => null));
  const perms = () => (permsP ||= Promise.resolve().then(() => use('permissions')).catch(() => null));

  /** Read whether Claude can be used here. Never calls Claude (that would ask the viewer, and spend their usage). */
  async function aiStatus() {
    const s = await sample();
    if (typeof s !== 'function') return { state: 'unavailable_here', code: 'no_sample' };
    const p = await perms();
    let ps = 'unknown';
    if (p) { try { ps = await p.state('sample'); } catch { ps = 'unknown'; } }
    if (ps === 'denied') return { state: 'not_allowed', code: 'denied' };
    if (ps === 'unavailable') return { state: 'unavailable_here', code: 'unavailable' };
    return { state: 'ready', model: 'Claude', consent: ps };
  }

  function fail(e) {
    const x = mapSampleError(e);
    if (x.state === 'not_allowed' || x.state === 'unavailable_here') setAi({ state: x.state, code: x.detail || x.code });
    return x;
  }
  function succeeded() {
    if (conn.ai.state === 'ready' && conn.ai.consent !== 'granted') setAi({ ...conn.ai, consent: 'granted' });
  }

  const api = {
    id: 'claude',
    get connection() { return { ...conn }; },
    get available() { return conn.ai.state === 'ready'; },
    /** Check Claude and the search connector. Asks the viewer nothing and calls neither. */
    async refresh() {
      setAi({ state: 'checking' });
      const [ai] = await Promise.all([aiStatus(), search.check()]);
      conn.ai = ai;
      conn.checkedAt = new Date().toISOString();
      emit();
      return api.connection;
    },
    /** User gesture: ask to allow the search connector. */
    async allowSearch() { await search.allow(); return api.connection; },
    async managePermissions() { const p = await perms(); if (!p) return false; try { await p.manage(); return true; } catch { return false; } },

    /** One model step: one Claude call, plus one repair call if the reply isn't a usable JSON step. */
    async step({ role, messages, context }, { signal } = {}) {
      const s = await sample();
      if (typeof s !== 'function') { setAi({ state: 'unavailable_here', code: 'no_sample' }); throw { code: 'unavailable_here', state: 'unavailable_here', retryable: false }; }
      const prior = priorCalls(messages);
      const turns = buildTurns({ role, messages, context });
      const opts = () => ({ cache: false, signal, modelTier });
      let value, raw = null;
      try { value = await askJson(s, turns, opts()); } catch (e) {
        if (e?.code !== 'invalid_json' && e?.code !== 'empty_completion') throw fail(e);
        raw = typeof e?.text === 'string' ? e.text : '';
      }
      let step = raw === null ? readStep(value, prior) : null;
      if (step) { succeeded(); return step; }
      if (raw === null) { try { raw = JSON.stringify(value); } catch { raw = ''; } }
      const retryTurns = [...turns];
      if (raw && raw.trim()) retryTurns.push({ role: 'assistant', content: raw.slice(0, 4000) });
      retryTurns.push({ role: 'user', content: REPAIR });
      try { value = await askJson(s, retryTurns, opts()); } catch (e) { throw fail(e); }
      step = readStep(value, prior);
      if (!step) throw { code: 'invalid_output', state: 'error', retryable: true };
      succeeded();
      return step;
    },

    /** The search adapter, or null when live research isn't usable right now. */
    get search() { return search.adapter; },
  };
  return api;
}

// Real-provider bridge for the Prompt 3 "level B" tests. The real page runs in Chromium; its
// `mcp` calls are passed to Node, which forwards them to
//   • "Ready to Go AI"  → the real gateway code (gateway/src/worker.js) on 127.0.0.1 → real OpenAI
//   • "Parallel Search" → the real Parallel Search MCP server (official MCP SDK client)
// This covers everything except claude.ai's own relay and consent prompts.
//
// Keys: OPENAI_API_KEY and PARALLEL_API_KEY. In a Claude cloud session the network proxy injects
// the saved keys into requests to api.openai.com and search-mcp.parallel.ai, so placeholders are sent.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { startGateway } from '../../gateway/scripts/local.mjs';

export const AI = 'Ready to Go AI', SEARCH = 'Parallel Search';
const PARALLEL_URL = process.env.PARALLEL_MCP_URL || 'https://search-mcp.parallel.ai/mcp';
const OPENAI_BASE = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const openaiKey = () => process.env.OPENAI_API_KEY || 'sk-placeholder-injected-by-proxy';

/** One real request each, to say which providers can be tested. Never prints a key. */
export async function preflight() {
  const out = { openai: { status: null, models: [] }, parallel: { ok: false, error: null, tools: [] } };
  try {
    const r = await fetch(`${OPENAI_BASE}/models`, { headers: { authorization: `Bearer ${openaiKey()}` } });
    out.openai.status = r.status;
    const j = await r.json().catch(() => ({}));
    if (r.ok) out.openai.models = (j.data || []).map(m => m.id).sort();
    else out.openai.error = j?.error?.code || `HTTP ${r.status}`;
  } catch (e) { out.openai.error = e?.cause?.code || e?.message || 'network error'; }
  try {
    const c = await connectParallel();
    out.parallel = { ok: true, error: null, tools: c.tools.map(t => t.name) };
    await c.client.close().catch(() => {});
  } catch (e) { out.parallel.error = String(e?.message || e).slice(0, 160); }
  return out;
}

async function sdk() {
  const req = createRequire(new URL('../../gateway/package.json', import.meta.url));
  const { Client } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/sdk/client/index.js')).href);
  const { StreamableHTTPClientTransport } = await import(pathToFileURL(req.resolve('@modelcontextprotocol/sdk/client/streamableHttp.js')).href);
  return { Client, StreamableHTTPClientTransport };
}

async function connectParallel() {
  const { Client, StreamableHTTPClientTransport } = await sdk();
  const client = new Client({ name: 'ready-to-go-test-bridge', version: '1.0.0' });
  const headers = { authorization: `Bearer ${process.env.PARALLEL_API_KEY || 'placeholder-injected-by-proxy'}` };
  await client.connect(new StreamableHTTPClientTransport(new URL(PARALLEL_URL), { requestInit: { headers } }));
  const { tools } = await client.listTools();
  return { client, tools };
}

/** Every string in a value (JSON text blocks parsed), so a test can check quotes and links against the raw response. */
export function collectStrings(v, out = []) {
  if (typeof v === 'string') {
    out.push(v);
    if (/^\s*[[{]/.test(v)) { try { collectStrings(JSON.parse(v), out); } catch { /* plain text */ } }
  } else if (Array.isArray(v)) v.forEach(x => collectStrings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach(x => collectStrings(x, out));
  return out;
}

const firstTextJson = content => {
  const t = (content || []).find(b => b.type === 'text')?.text;
  if (t == null) return undefined;
  try { return JSON.parse(t); } catch { return t; }
};

/**
 * Start a real gateway (and optionally a Parallel Search client) and return an object the test
 * harness accepts as `store.mcp`. `model: ''` gives a gateway with no model (not_configured).
 */
export async function startBridge({ model = process.env.OPENAI_MODEL || '', search = true } = {}) {
  const token = randomBytes(24).toString('base64url');
  const log = [];
  const gw = await startGateway({ port: 0, env: { GATEWAY_TOKEN: token, OPENAI_API_KEY: openaiKey(), OPENAI_MODEL: model, OPENAI_BASE_URL: OPENAI_BASE, RATE_PER_MINUTE: '60', DAILY_CAP: '2000' }, log: x => log.push(x) });
  let parallel = null, parallelError = null;
  if (search) { try { parallel = await connectParallel(); } catch (e) { parallelError = String(e?.message || e).slice(0, 160); } }
  const searchLog = []; // raw Parallel Search responses, for checks independent of the app's ledger
  let rpc = 0;
  async function gatewayCall(name, args) {
    const res = await fetch(`http://127.0.0.1:${gw.port}/mcp/${token}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpc, method: 'tools/call', params: { name, arguments: args || {} } }) });
    if (!res.ok) throw { code: 'server_unavailable', retryable: true, message: `gateway HTTP ${res.status}` };
    const j = await res.json();
    if (j.error) throw { code: 'upstream_error', message: j.error.message };
    const r = j.result;
    const out = { content: r.content, structuredContent: r.structuredContent };
    // Like the claude.ai relay: a tool-level failure rejects with tool_error, the envelope on `result`.
    if (r.isError) throw { code: 'tool_error', message: r.content?.[0]?.text || 'tool error', result: out };
    return { ...out, payload: r.structuredContent ?? firstTextJson(r.content) };
  }
  const searchTools = parallel ? parallel.tools.filter(t => ['web_search', 'web_fetch'].includes(t.name)) : [];
  const mcp = {
    calls: [], permState: {}, requests: [],
    listTools() {
      return { servers: [
        { server: AI, kind: 'connector', authStatus: 'connected', tools: [{ name: 'assistant_step', description: '' }, { name: 'gateway_status', description: '' }] },
        ...(searchTools.length ? [{ server: SEARCH, kind: 'connector', authStatus: 'connected', tools: searchTools.map(t => ({ name: t.name, description: t.description || '' })) }] : []),
      ] };
    },
    describeTool(server, tool) {
      const t = server === SEARCH && searchTools.find(x => x.name === tool);
      if (!t) throw { code: 'bad_request', message: 'no schema' };
      return { name: t.name, description: t.description || '', inputSchema: t.inputSchema };
    },
    async handler(server, tool, input) {
      if (server === AI) return gatewayCall(tool, input);
      if (server === SEARCH && parallel) {
        const r = await parallel.client.callTool({ name: tool, arguments: input || {} });
        searchLog.push({ tool, input, isError: !!r.isError, strings: collectStrings([r.content, r.structuredContent]) });
        const out = { content: r.content, structuredContent: r.structuredContent };
        if (r.isError) throw { code: 'tool_error', message: r.content?.[0]?.text || 'tool error', result: out };
        return { ...out, payload: r.structuredContent ?? firstTextJson(r.content) };
      }
      throw { code: 'server_not_connected' };
    },
  };
  return {
    mcp, log, searchLog, parallelError, searchAvailable: !!searchTools.length,
    async close() { await gw.close(); if (parallel) await parallel.client.close().catch(() => {}); },
  };
}

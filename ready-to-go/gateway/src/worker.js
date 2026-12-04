// "Ready to Go AI" gateway: a small, stateless MCP server (Streamable HTTP, JSON
// responses) that holds the OpenAI key and runs one model step per call. Deployed as a
// Cloudflare Worker; also runs under Node for local use and tests (scripts/local.mjs).
//
// Endpoint: POST /mcp/<GATEWAY_TOKEN>   (the token is part of the connector URL)
// Tools:    assistant_step, gateway_status
import { assistantStep, GatewayError } from './openai.js';
import { checkLimits } from './limits.js';
import { ROLE_NAMES } from './prompts.js';

const SERVER_INFO = { name: 'ready-to-go-ai', version: '1.0.0' };
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_BODY = 400 * 1024;
const MAX_MESSAGES = 80;
const MAX_MESSAGE_CHARS = 20000;
const MAX_CONTEXT_CHARS = 40000;

const TOOLS = [
  {
    name: 'assistant_step',
    title: 'Ready to Go assistant step',
    description: 'Runs one step of the Ready to Go travel assistant for one internal role. Returns either tool calls for the app to run, or the final structured answer.',
    inputSchema: {
      type: 'object',
      properties: {
        role: { type: 'string', enum: ROLE_NAMES },
        messages: { type: 'array', maxItems: MAX_MESSAGES, items: { type: 'object' } },
        context: { type: 'object' },
        locale: { type: 'string' },
      },
      required: ['role', 'messages', 'context'],
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'gateway_status',
    title: 'Gateway status',
    description: 'Reports whether the gateway is reachable and whether an AI model is configured. Reveals no secrets.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
];

/** Constant-time string comparison (length is not secret: the token has a fixed format). */
export function safeEqual(a, b) {
  const x = new TextEncoder().encode(String(a));
  const y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
const toolOk = obj => ({ content: [{ type: 'text', text: JSON.stringify(obj) }], structuredContent: obj });
const toolErr = (code, message, extra = {}) => { const error = { code, message, ...extra }; return { content: [{ type: 'text', text: JSON.stringify({ error }) }], structuredContent: { error }, isError: true }; };

export function validateStepInput(a) {
  if (!a || typeof a !== 'object') return 'arguments must be an object';
  if (!ROLE_NAMES.includes(a.role)) return 'unknown role';
  if (!Array.isArray(a.messages) || !a.messages.length || a.messages.length > MAX_MESSAGES) return 'messages must be a non-empty array';
  for (const m of a.messages) {
    if (!m || !['user', 'assistant', 'tool'].includes(m.role)) return 'bad message role';
    if (m.content != null && typeof m.content !== 'string') return 'message content must be text';
    if ((m.content || '').length > MAX_MESSAGE_CHARS) return 'message too long';
    if (m.role === 'tool' && typeof m.tool_call_id !== 'string') return 'tool message without tool_call_id';
    if (m.tool_calls != null && (!Array.isArray(m.tool_calls) || m.tool_calls.length > 8 || m.tool_calls.some(c => !c || typeof c.id !== 'string' || typeof c.name !== 'string'))) return 'bad tool_calls';
  }
  if (!a.context || typeof a.context !== 'object' || JSON.stringify(a.context).length > MAX_CONTEXT_CHARS) return 'context missing or too large';
  return null;
}

async function callTool(name, args, env, deps) {
  if (name === 'gateway_status') {
    return toolOk({ ok: true, provider: 'openai-compatible', configured: !!(env.OPENAI_API_KEY && env.OPENAI_MODEL), model: env.OPENAI_MODEL || null, version: SERVER_INFO.version });
  }
  if (name !== 'assistant_step') return null;
  const bad = validateStepInput(args);
  if (bad) return toolErr('bad_request', bad);
  if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) return toolErr('not_configured', 'The gateway has no AI model or API key configured.');
  const lim = await checkLimits(env, deps.now());
  if (!lim.ok) return toolErr(lim.code, lim.code === 'daily_cap' ? 'The gateway\'s daily request limit has been reached.' : 'Too many requests; wait a moment.', lim.retryAfterMs ? { retryAfterMs: lim.retryAfterMs } : {});
  const t0 = deps.now();
  try {
    const out = await assistantStep(env, args, deps.fetch);
    deps.log({ tool: name, role: args.role, ok: true, type: out.type, ms: deps.now() - t0, tokens: out.usage });
    return toolOk(out);
  } catch (e) {
    const code = e instanceof GatewayError ? e.code : 'upstream_error';
    deps.log({ tool: name, role: args.role, ok: false, code, ms: deps.now() - t0 });
    return toolErr(code, e instanceof GatewayError ? e.message : 'Unexpected gateway error.', e.retryAfterMs ? { retryAfterMs: e.retryAfterMs } : {});
  }
}

async function handleRpc(msg, env, deps) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcError(msg?.id ?? null, -32600, 'Invalid request');
  const isNotification = msg.id === undefined || msg.id === null;
  switch (msg.method) {
    case 'initialize': {
      const asked = msg.params?.protocolVersion;
      return rpcResult(msg.id, { protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: 'Used by the Ready to Go travel planner. Call from the Ready to Go app only.' });
    }
    case 'ping': return isNotification ? null : rpcResult(msg.id, {});
    case 'tools/list': return rpcResult(msg.id, { tools: TOOLS });
    case 'tools/call': {
      const res = await callTool(msg.params?.name, msg.params?.arguments || {}, env, deps);
      if (!res) return rpcError(msg.id, -32602, `Unknown tool: ${msg.params?.name}`);
      return rpcResult(msg.id, res);
    }
    default:
      if (isNotification) return null; // notifications/initialized, notifications/cancelled, …
      return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function handle(request, env = {}, deps = {}) {
  const d = { fetch: deps.fetch || ((...a) => fetch(...a)), now: deps.now || (() => Date.now()), log: deps.log || (x => console.log(JSON.stringify(x))) };
  const url = new URL(request.url);
  const m = /^\/mcp\/([^/]+)\/?$/.exec(url.pathname);
  if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: SERVER_INFO.name });
  if (!m) return json({ error: 'not_found' }, 404);
  if (!env.GATEWAY_TOKEN || String(env.GATEWAY_TOKEN).length < 24) return json({ error: 'gateway_token_not_set' }, 503);
  if (!safeEqual(decodeURIComponent(m[1]), env.GATEWAY_TOKEN)) return new Response('Unauthorized', { status: 401 });
  if (request.method === 'GET' || request.method === 'DELETE') return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
  const len = Number(request.headers.get('content-length'));
  if (len > MAX_BODY) return json(rpcError(null, -32600, 'Request too large'), 413);
  const text = await request.text();
  if (text.length > MAX_BODY) return json(rpcError(null, -32600, 'Request too large'), 413);
  let body;
  try { body = JSON.parse(text); } catch { return json(rpcError(null, -32700, 'Parse error'), 400); }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 10).map(x => handleRpc(x, env, d)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202 });
  }
  const out = await handleRpc(body, env, d);
  return out ? json(out) : new Response(null, { status: 202 });
}

export default { fetch: (request, env) => handle(request, env) };

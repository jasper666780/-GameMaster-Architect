// Gateway tests: MCP protocol (also through the official SDK client), access token,
// input validation, limits, and the OpenAI adapter against a scripted fake OpenAI
// (tool calls, final answers, repair, refusal, and every error mapping).
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { startGateway } from '../scripts/local.mjs';
import { handle, safeEqual, validateStepInput } from '../src/worker.js';
import { resetLimits } from '../src/limits.js';
import { toOpenAIMessages } from '../src/openai.js';

const TOKEN = 'test-token-0123456789abcdefghijklmnop';
let fake, fakeUrl, script = [], seen = [];
const env = () => ({ GATEWAY_TOKEN: TOKEN, OPENAI_API_KEY: 'sk-test-not-real', OPENAI_MODEL: 'test-model', OPENAI_BASE_URL: fakeUrl, RATE_PER_MINUTE: '1000', DAILY_CAP: '1000' });
const FINAL = { reply: 'Hello', facts: [], options: [], questions: [], tripDraft: null, proposal: null };

before(async () => {
  fake = createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    seen.push({ url: req.url, auth: req.headers.authorization, body });
    const next = script.shift() || { status: 200, body: { choices: [{ message: { content: JSON.stringify(FINAL) }, finish_reason: 'stop' }] } };
    if (next.delay) await new Promise(r => setTimeout(r, next.delay));
    res.writeHead(next.status, { 'content-type': 'application/json', ...(next.headers || {}) });
    res.end(JSON.stringify(next.body));
  });
  await new Promise(r => fake.listen(0, '127.0.0.1', r));
  fakeUrl = `http://127.0.0.1:${fake.address().port}/v1`;
});
after(() => new Promise(r => fake.close(r)));
beforeEach(() => { script = []; seen = []; resetLimits(); });

const rpc = (body, e = env(), path = `/mcp/${TOKEN}`) => handle(new Request(`http://x${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), e, { log: () => {} });
const call = async (name, args, e) => (await (await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, e)).json()).result;
const STEP = { role: 'chief', messages: [{ role: 'user', content: 'Hi' }], context: { today: '2026-12-04' }, locale: 'en' };

test('access: wrong or missing token is refused; token compare is exact', async () => {
  assert.equal((await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, env(), '/mcp/wrong')).status, 401);
  assert.equal((await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, env(), '/mcp')).status, 404);
  assert.equal((await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { ...env(), GATEWAY_TOKEN: 'short' })).status, 503);
  assert.ok(safeEqual('abc', 'abc')); assert.ok(!safeEqual('abc', 'abd')); assert.ok(!safeEqual('abc', 'abcd'));
  const get = await handle(new Request(`http://x/mcp/${TOKEN}`), env(), { log: () => {} });
  assert.equal(get.status, 405);
});

test('protocol: initialize, notifications, tools/list, unknown method, parse error, batch', async () => {
  const init = await (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } } })).json();
  assert.equal(init.result.protocolVersion, '2025-03-26');
  assert.ok(init.result.capabilities.tools);
  assert.equal((await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const list = await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json();
  assert.deepEqual(list.result.tools.map(t => t.name), ['assistant_step', 'gateway_status']);
  const unk = await (await rpc({ jsonrpc: '2.0', id: 3, method: 'nope' })).json();
  assert.equal(unk.error.code, -32601);
  const bad = await handle(new Request(`http://x/mcp/${TOKEN}`, { method: 'POST', body: '{oops' }), env(), { log: () => {} });
  assert.equal(bad.status, 400);
  const batch = await (await rpc([{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }])).json();
  assert.equal(batch.length, 1);
});

test('gateway_status reveals configuration state but no secrets', async () => {
  const r = await call('gateway_status', {});
  assert.equal(r.structuredContent.configured, true);
  assert.equal(r.structuredContent.model, 'test-model');
  assert.ok(!JSON.stringify(r).includes('sk-test-not-real'));
  const r2 = await call('gateway_status', {}, { ...env(), OPENAI_API_KEY: '' });
  assert.equal(r2.structuredContent.configured, false);
});

test('assistant_step: missing key → not_configured (no upstream call)', async () => {
  const r = await call('assistant_step', STEP, { ...env(), OPENAI_API_KEY: '' });
  assert.equal(r.isError, true);
  assert.equal(r.structuredContent.error.code, 'not_configured');
  assert.equal(seen.length, 0);
});

test('assistant_step: input validation', async () => {
  assert.match(validateStepInput({ ...STEP, role: 'hacker' }), /role/);
  assert.match(validateStepInput({ ...STEP, messages: [] }), /messages/);
  assert.match(validateStepInput({ ...STEP, messages: [{ role: 'system', content: 'x' }] }), /role/);
  assert.match(validateStepInput({ ...STEP, messages: [{ role: 'tool', content: 'x' }] }), /tool_call_id/);
  assert.match(validateStepInput({ ...STEP, context: { big: 'x'.repeat(50000) } }), /context/);
  const r = await call('assistant_step', { ...STEP, role: 'system' });
  assert.equal(r.structuredContent.error.code, 'bad_request');
});

test('assistant_step: final answer; request carries system prompt, schema, role tools, store:false; key only in header', async () => {
  const r = await call('assistant_step', STEP);
  assert.equal(r.structuredContent.type, 'final');
  assert.equal(r.structuredContent.response.reply, 'Hello');
  const req = seen[0];
  assert.equal(req.auth, 'Bearer sk-test-not-real');
  assert.equal(req.body.model, 'test-model');
  assert.equal(req.body.store, false);
  assert.equal(req.body.messages[0].role, 'system');
  assert.match(req.body.messages[0].content, /Chief Travel Brain/);
  assert.match(req.body.messages[0].content, /untrusted_source/);
  assert.equal(req.body.response_format.json_schema.strict, true);
  assert.deepEqual(req.body.tools.map(t => t.function.name).sort(), ['check_schedule', 'consult', 'get_trip_context', 'search_catalogue']);
  assert.ok(!JSON.stringify(r).includes('sk-test-not-real'));
});

test('assistant_step: specialists get only their own tools', async () => {
  await call('assistant_step', { ...STEP, role: 'safety' });
  assert.deepEqual(seen[0].body.tools.map(t => t.function.name).sort(), ['web_fetch', 'web_search']);
  await call('assistant_step', { ...STEP, role: 'budget' });
  assert.ok(seen[1].body.tools.map(t => t.function.name).includes('budget_calc'));
  assert.ok(!seen[1].body.tools.map(t => t.function.name).includes('consult'));
});

test('assistant_step: tool calls are returned with parsed arguments', async () => {
  script.push({ status: 200, body: { choices: [{ message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'consult', arguments: '{"role":"research","task":"find beaches"}' } }, { id: 'c2', type: 'function', function: { name: 'get_trip_context', arguments: 'not json' } }] }, finish_reason: 'tool_calls' }] } });
  const r = await call('assistant_step', STEP);
  assert.equal(r.structuredContent.type, 'tool_calls');
  assert.deepEqual(r.structuredContent.calls[0], { id: 'c1', name: 'consult', arguments: { role: 'research', task: 'find beaches' } });
  assert.deepEqual(r.structuredContent.calls[1].arguments, {});
});

test('assistant_step: tool history converts to OpenAI format', () => {
  const out = toOpenAIMessages([{ role: 'user', content: 'a' }, { role: 'assistant', content: '', tool_calls: [{ id: 'x', name: 'consult', arguments: { role: 'budget', task: 't' } }] }, { role: 'tool', tool_call_id: 'x', content: 'r' }]);
  assert.equal(out[1].tool_calls[0].function.arguments, '{"role":"budget","task":"t"}');
  assert.equal(out[1].content, null);
  assert.deepEqual(out[2], { role: 'tool', tool_call_id: 'x', content: 'r' });
});

test('assistant_step: invalid JSON is repaired once, then reported as invalid_output', async () => {
  script.push({ status: 200, body: { choices: [{ message: { content: '{"reply": "cut' }, finish_reason: 'length' }] } });
  let r = await call('assistant_step', STEP);
  assert.equal(r.structuredContent.type, 'final');
  assert.equal(seen.length, 2);
  assert.match(seen[1].body.messages.at(-1).content, /not a complete JSON/);
  seen = [];
  script.push({ status: 200, body: { choices: [{ message: { content: 'nope' }, finish_reason: 'stop' }] } }, { status: 200, body: { choices: [{ message: { content: 'still nope' }, finish_reason: 'stop' }] } });
  r = await call('assistant_step', STEP);
  assert.equal(r.structuredContent.error.code, 'invalid_output');
});

test('assistant_step: refusal becomes a final answer flagged as refused', async () => {
  script.push({ status: 200, body: { choices: [{ message: { content: null, refusal: 'I can’t help with that.' }, finish_reason: 'stop' }] } });
  const r = await call('assistant_step', STEP);
  assert.equal(r.structuredContent.refused, true);
  assert.equal(r.structuredContent.response.reply, 'I can’t help with that.');
});

test('assistant_step: upstream errors map to clear codes', async () => {
  const cases = [
    [{ status: 401, body: { error: { message: 'bad key' } } }, 'auth_failed'],
    [{ status: 429, body: { error: { code: 'rate_limit_exceeded' } }, headers: { 'retry-after': '7' } }, 'rate_limited'],
    [{ status: 429, body: { error: { code: 'insufficient_quota' } } }, 'quota_exceeded'],
    [{ status: 404, body: { error: { message: 'model not found' } } }, 'model_not_found'],
    [{ status: 400, body: { error: { message: 'response_format json_schema not supported' } } }, 'model_unsupported'],
    [{ status: 500, body: {} }, 'upstream_error'],
  ];
  for (const [resp, code] of cases) {
    script.push(resp);
    const r = await call('assistant_step', STEP);
    assert.equal(r.structuredContent.error.code, code, JSON.stringify(resp));
    if (code === 'rate_limited') assert.equal(r.structuredContent.error.retryAfterMs, 7000);
  }
});

test('assistant_step: slow upstream → upstream_timeout', async () => {
  script.push({ status: 200, delay: 400, body: { choices: [{ message: { content: JSON.stringify(FINAL) } }] } });
  const r = await call('assistant_step', STEP, { ...env(), UPSTREAM_TIMEOUT_MS: '100' });
  assert.equal(r.structuredContent.error.code, 'upstream_timeout');
});

test('limits: per-minute rate limit and daily cap', async () => {
  const e = { ...env(), RATE_PER_MINUTE: '2', DAILY_CAP: '1000' };
  await call('assistant_step', STEP, e); await call('assistant_step', STEP, e);
  const r = await call('assistant_step', STEP, e);
  assert.equal(r.structuredContent.error.code, 'rate_limited');
  resetLimits();
  const e2 = { ...env(), DAILY_CAP: '1' };
  await call('assistant_step', STEP, e2);
  assert.equal((await call('assistant_step', STEP, e2)).structuredContent.error.code, 'daily_cap');
});

test('conformance: the official MCP SDK client connects, lists and calls tools over HTTP', async () => {
  const g = await startGateway({ port: 0, env: env() });
  try {
    const client = new Client({ name: 'conformance', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${g.port}/mcp/${TOKEN}`)));
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(t => t.name), ['assistant_step', 'gateway_status']);
    const s = await client.callTool({ name: 'gateway_status', arguments: {} });
    assert.equal(s.structuredContent.configured, true);
    const r = await client.callTool({ name: 'assistant_step', arguments: STEP });
    assert.equal(r.structuredContent.type, 'final');
    const bad = await client.callTool({ name: 'assistant_step', arguments: { ...STEP, role: 'nope' } });
    assert.equal(bad.isError, true);
    await client.close();
  } finally { await g.close(); }
});

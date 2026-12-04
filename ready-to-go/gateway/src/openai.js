// OpenAI adapter (Chat Completions with function tools and a strict JSON-schema answer).
// The key, model and endpoint come only from the gateway's own configuration. Any
// OpenAI-compatible endpoint works by changing OPENAI_BASE_URL and OPENAI_MODEL.
import { RESPONSE_SCHEMA, TOOL_DEFS, ROLE_TOOLS } from '../../src/ai/schema.js';
import { systemPrompt } from './prompts.js';

export class GatewayError extends Error {
  constructor(code, message, extra = {}) { super(message || code); this.code = code; Object.assign(this, extra); }
}

const DEFAULT_BASE = 'https://api.openai.com/v1';
const UPSTREAM_TIMEOUT_MS = 90000;
const MAX_TOKENS = { planner: 9000, chief: 6000 };

export function toOpenAIMessages(messages) {
  return messages.map(m => {
    if (m.role === 'tool') return { role: 'tool', tool_call_id: m.tool_call_id, content: m.content };
    if (m.role === 'assistant') {
      const msg = { role: 'assistant', content: m.content || null };
      if (Array.isArray(m.tool_calls) && m.tool_calls.length) {
        msg.tool_calls = m.tool_calls.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.arguments ?? {}) } }));
      }
      return msg;
    }
    return { role: 'user', content: m.content };
  });
}

function retryAfterMs(res) {
  const ms = Number(res.headers.get('retry-after-ms'));
  if (ms > 0) return Math.min(ms, 60000);
  const s = Number(res.headers.get('retry-after'));
  return s > 0 ? Math.min(s * 1000, 60000) : 5000;
}

async function callOnce(env, body, fetchImpl) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Number(env.UPSTREAM_TIMEOUT_MS) || UPSTREAM_TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(`${(env.OPENAI_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e?.name === 'AbortError') throw new GatewayError('upstream_timeout', 'The AI service did not answer in time.');
    throw new GatewayError('upstream_error', 'The AI service could not be reached.');
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; } finally { clearTimeout(timer); }
  if (!res.ok) {
    const oe = data?.error || {};
    if (res.status === 401 || res.status === 403) throw new GatewayError('auth_failed', 'The AI service rejected the gateway\'s API key.');
    if (res.status === 429) {
      if (oe.code === 'insufficient_quota') throw new GatewayError('quota_exceeded', 'The AI account has no remaining quota.');
      throw new GatewayError('rate_limited', 'The AI service is rate limiting requests.', { retryAfterMs: retryAfterMs(res) });
    }
    if (res.status === 404) throw new GatewayError('model_not_found', 'The configured model is not available to this API key.');
    if (res.status === 400 && /response_format|json_schema|tools?\b|function/i.test(String(oe.message))) throw new GatewayError('model_unsupported', 'The configured model does not support tools with structured answers.');
    if (res.status === 400) throw new GatewayError('bad_request', 'The AI service refused the request.', { detail: String(oe.message || '').slice(0, 200) });
    throw new GatewayError('upstream_error', `The AI service failed (${res.status}).`);
  }
  if (!data || !Array.isArray(data.choices) || !data.choices[0]) throw new GatewayError('upstream_error', 'The AI service returned an empty answer.');
  return data;
}

/**
 * One model step for a role. Returns
 *   {type:'tool_calls', content, calls:[{id,name,arguments}], usage}
 *   {type:'final', response, refused?, usage}
 */
export async function assistantStep(env, { role, messages, context }, fetchImpl = fetch) {
  if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) throw new GatewayError('not_configured', 'The gateway has no AI model or API key configured.');
  const tools = (ROLE_TOOLS[role] || []).map(n => ({ type: 'function', function: TOOL_DEFS[n] }));
  const base = {
    model: env.OPENAI_MODEL,
    messages: [{ role: 'system', content: systemPrompt(role, context) }, ...toOpenAIMessages(messages)],
    response_format: { type: 'json_schema', json_schema: { name: 'assistant_response', strict: true, schema: RESPONSE_SCHEMA } },
    max_completion_tokens: MAX_TOKENS[role] || 4000,
    store: false,
  };
  if (tools.length) { base.tools = tools; base.tool_choice = 'auto'; }
  const usage = { prompt: 0, completion: 0, calls: 0 };
  const add = d => { usage.prompt += d.usage?.prompt_tokens || 0; usage.completion += d.usage?.completion_tokens || 0; usage.calls++; };

  let body = base;
  for (let attempt = 0; attempt < 2; attempt++) {
    const data = await callOnce(env, body, fetchImpl);
    add(data);
    const choice = data.choices[0];
    const msg = choice.message || {};
    if (Array.isArray(msg.tool_calls) && msg.tool_calls.length) {
      const calls = msg.tool_calls.filter(c => c && c.function).map(c => {
        let args = {};
        try { args = JSON.parse(c.function.arguments || '{}'); } catch { args = {}; }
        return { id: String(c.id), name: String(c.function.name), arguments: args && typeof args === 'object' ? args : {} };
      });
      return { type: 'tool_calls', content: typeof msg.content === 'string' ? msg.content : '', calls, usage };
    }
    if (msg.refusal) {
      return { type: 'final', refused: true, usage, response: { reply: String(msg.refusal).slice(0, 2000), facts: [], options: [], questions: [], tripDraft: null, proposal: null } };
    }
    const text = typeof msg.content === 'string' ? msg.content : '';
    let parsed = null;
    try { parsed = JSON.parse(text); } catch { parsed = null; }
    if (parsed && typeof parsed === 'object' && typeof parsed.reply === 'string' && choice.finish_reason !== 'length') return { type: 'final', response: parsed, usage };
    // One repair attempt: ask again for a complete, shorter JSON answer.
    if (attempt === 0) {
      body = { ...base, messages: [...base.messages, { role: 'assistant', content: text.slice(0, 4000) || '(empty)' }, { role: 'user', content: 'Your last message was not a complete JSON object matching the response schema. Reply again with ONLY that JSON object, keeping it shorter.' }] };
    }
  }
  throw new GatewayError('invalid_output', 'The AI service returned an answer that could not be read.');
}

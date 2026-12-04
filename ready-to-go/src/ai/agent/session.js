// Conversation controller: sending, Stop, Retry, saving conversations, and the
// confirm → apply → undo flow for proposals. One turn at a time per conversation; a
// second Send while one is running is ignored.
import { getState, setState } from '../../state/store.js';
import { saveChat, saveActivities, saveTrip, saveExpenses, saveRevisions } from '../../state/actions.js';
import { getAssistant } from '../provider.js';
import { createLedger } from './ledger.js';
import { runTurn, historyFor } from './orchestrator.js';
import { buildChange, applyChange, undoRevision, isStale } from './apply.js';
import { newId } from '../../domain/ids.js';

const MAX_MESSAGES = 60;
const MAX_CHAT_BYTES = 200 * 1024;
const running = new Map(); // convKey → {controller, progress}

export const convKey = tripId => tripId || 'general';
export const chatOf = (state, tripId) => state.chats?.[convKey(tripId)] || { messages: [] };

function setRun(key, run) {
  setState(s => {
    const runs = { ...(s.assistantRuns || {}) };
    if (run) runs[key] = run; else delete runs[key];
    return { ...s, assistantRuns: runs };
  });
}
export const isRunning = key => running.has(key);

/** Keep a conversation under its size limits; trimming is recorded, never silent. */
export function fitChat(chat) {
  let messages = chat.messages.slice();
  let trimmed = chat.trimmed || 0;
  if (messages.length > MAX_MESSAGES) { trimmed += messages.length - MAX_MESSAGES; messages = messages.slice(-MAX_MESSAGES); }
  const size = m => new TextEncoder().encode(JSON.stringify({ ...chat, messages: m })).length;
  while (messages.length > 2 && size(messages) > MAX_CHAT_BYTES) { messages = messages.slice(1); trimmed++; }
  return { ...chat, messages, trimmed };
}
async function persist(tripId, messages, extra = {}) {
  const cur = chatOf(getState(), tripId);
  const next = fitChat({ ...cur, ...extra, messages });
  await saveChat(tripId, next);
  return next;
}
/** All evidence saved with the conversation (so new turns can cite earlier sources). */
function savedEvidence(messages) { return messages.flatMap(m => m.evidence || []); }

/**
 * Send a message (or re-run the last one with retryOf). Resolves when the turn ends.
 * Returns {ok, code?}.
 */
export async function send(tripId, text, { retryOf = null, rerun = false } = {}) {
  const key = convKey(tripId);
  const clean = String(text || '').trim().slice(0, 4000);
  if (!clean || running.has(key)) return { ok: false, code: running.has(key) ? 'busy' : 'empty' };
  const provider = getAssistant();
  if (!provider.available) return { ok: false, code: 'not_connected' };
  const controller = new AbortController();
  const progress = [];
  running.set(key, { controller });
  setRun(key, { startedAt: new Date().toISOString(), progress: [] });

  let messages = chatOf(getState(), tripId).messages.slice();
  if (retryOf) {
    // Remove the failed answer; keep the user message it belonged to.
    messages = messages.filter(m => m.id !== retryOf);
  } else if (!rerun) {
    messages.push({ id: newId('m'), role: 'user', text: clean, at: new Date().toISOString() });
  }
  try { messages = (await persist(tripId, messages)).messages; } catch (e) {
    running.delete(key); setRun(key, null);
    return { ok: false, code: e?.code || 'save_failed' };
  }
  const history = historyFor(messages.slice(0, -1));
  const ledger = createLedger(savedEvidence(messages));
  const onProgress = p => { progress.push({ ...p, at: Date.now() }); setRun(key, { startedAt: running.get(key)?.startedAt, progress: progress.slice(-8) }); };
  let answer;
  try {
    const out = await runTurn({ provider, search: provider.search, getState, tripId, history, userText: clean, ledger, signal: controller.signal, onProgress });
    answer = {
      id: newId('m'), role: 'assistant', status: 'ok', at: new Date().toISOString(), text: out.response.reply,
      response: { facts: out.response.facts, options: out.response.options, questions: out.response.questions, tripDraft: out.response.tripDraft, proposal: out.response.proposal, problems: out.response.problems },
      evidence: out.evidence, searches: out.searches,
      proposalState: out.response.proposal ? (tripId ? 'pending' : 'no_trip') : null,
      model: provider.connection?.ai?.model || null,
    };
    if (answer.response.proposal && tripId) {
      const change = buildChange(answer.response.proposal, { state: getState(), tripId, facts: answer.response.facts });
      answer.proposalId = change.proposalId;
      answer.basis = change.basis;
      if (!change.ok) { answer.proposalState = 'invalid'; answer.proposalErrors = change.errors.slice(0, 8); }
    }
  } catch (e) {
    const code = e?.code || 'upstream_error';
    answer = { id: newId('m'), role: 'assistant', status: code === 'cancelled' ? 'stopped' : 'error', at: new Date().toISOString(), error: { code, retryable: e?.retryable !== false, retryAfterMs: e?.retryAfterMs || 0 }, searches: [] };
  } finally {
    running.delete(key);
    setRun(key, null);
  }
  try { await persist(tripId, [...chatOf(getState(), tripId).messages.filter(m => m.id !== answer.id), answer]); } catch (e) { return { ok: false, code: e?.code || 'save_failed', answer }; }
  return { ok: answer.status === 'ok', code: answer.error?.code, answer };
}

export function stop(tripId) { running.get(convKey(tripId))?.controller.abort(); }

/** Re-run the user message that an error/stopped answer belongs to. */
export function retry(tripId, answerId) {
  const msgs = chatOf(getState(), tripId).messages;
  const i = msgs.findIndex(m => m.id === answerId);
  const userMsg = [...msgs.slice(0, i < 0 ? msgs.length : i)].reverse().find(m => m.role === 'user');
  if (!userMsg) return Promise.resolve({ ok: false, code: 'empty' });
  // No answer id: the last user message never got an answer (e.g. the page was reloaded mid-turn).
  return send(tripId, userMsg.text, i >= 0 ? { retryOf: answerId } : { rerun: true });
}

async function updateMessage(tripId, id, patch) {
  const msgs = chatOf(getState(), tripId).messages.map(m => (m.id === id ? { ...m, ...patch } : m));
  await persist(tripId, msgs);
}

/** Build the preview for a proposal message (fresh against the current trip). */
export function previewFor(tripId, msg) {
  if (!msg?.response?.proposal || !tripId) return null;
  const state = getState();
  const change = buildChange(msg.response.proposal, { state, tripId, facts: msg.response.facts, proposalId: msg.proposalId });
  const stale = !!msg.basis && (msg.basis.trip !== change.basis.trip || msg.basis.itin !== change.basis.itin || msg.basis.exp !== change.basis.exp);
  return { change, stale };
}

/** Apply after the user confirmed in the UI. Returns {ok, code?, revId?}. */
export async function applyProposal(tripId, msgId) {
  const msg = chatOf(getState(), tripId).messages.find(m => m.id === msgId);
  if (!msg || msg.proposalState !== 'pending') return { ok: false, code: 'not_pending' };
  const p = previewFor(tripId, msg);
  if (!p) return { ok: false, code: 'no_proposal' };
  if (p.stale || isStale(p.change, getState())) return { ok: false, code: 'stale' };
  if (!p.change.ok) return { ok: false, code: 'invalid', errors: p.change.errors };
  try {
    const revId = await applyChange(p.change, { getState, saveActivities, saveTrip, saveExpenses, saveRevisions });
    await updateMessage(tripId, msgId, { proposalState: 'applied', revId, appliedAt: new Date().toISOString() });
    return { ok: true, revId };
  } catch (e) { return { ok: false, code: e?.code || 'save_failed' }; }
}
export async function dismissProposal(tripId, msgId) { await updateMessage(tripId, msgId, { proposalState: 'dismissed' }); }
/** Mark a stale proposal as refreshed against the current trip (rebuilds its basis). */
export async function refreshProposal(tripId, msgId) {
  const msg = chatOf(getState(), tripId).messages.find(m => m.id === msgId);
  if (!msg?.response?.proposal) return;
  const change = buildChange(msg.response.proposal, { state: getState(), tripId, facts: msg.response.facts, proposalId: msg.proposalId });
  await updateMessage(tripId, msgId, { basis: change.basis, proposalState: change.ok ? 'pending' : 'invalid', proposalErrors: change.ok ? undefined : change.errors.slice(0, 8) });
}
export async function undoProposal(tripId, msgId, opts) {
  const msg = chatOf(getState(), tripId).messages.find(m => m.id === msgId);
  if (!msg?.revId) return { ok: false, code: 'not_found' };
  try {
    await undoRevision(tripId, msg.revId, { getState, saveActivities, saveTrip, saveExpenses, saveRevisions }, opts);
    await updateMessage(tripId, msgId, { proposalState: 'undone' });
    return { ok: true };
  } catch (e) { return { ok: false, code: e?.code || 'save_failed' }; }
}

// ---- One-shot hand-off from other screens ("Ask the assistant to replan …") ------
let handoff = null;
export function setAssistantPrompt(p) { handoff = p; }
export function takeAssistantPrompt(tripId) { if (handoff && (handoff.tripId || null) === (tripId || null)) { const p = handoff; handoff = null; return p; } return null; }

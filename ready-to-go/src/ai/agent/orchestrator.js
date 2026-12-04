// Runs one assistant turn: the Chief role thinks step by step through the provider, the
// page runs the (read-only) tools it asks for, specialists are consulted in nested
// loops, and the final structured answer is validated and labelled against the ledger.
// Limits stop runaway loops; Stop aborts everything in flight.
import { LIMITS, createToolbox, tripBrief } from './tools.js';
import { parseResponse, labelFacts, citedIds } from './validate.js';
import { SPECIALISTS } from '../contracts.js';

const HISTORY_MESSAGES = 12;

/** Conversation history as plain text for the model (old evidence is referenced, not resent). */
export function historyFor(messages) {
  const out = [];
  for (const msg of messages.slice(-HISTORY_MESSAGES)) {
    if (msg.role === 'user') out.push({ role: 'user', content: msg.text });
    else if (msg.role === 'assistant' && msg.status === 'ok') {
      let c = msg.text || '';
      const r = msg.response;
      if (r?.facts?.length) c += `\n[Facts shown: ${r.facts.map(f => `${f.claim} (${f.status}${f.sources?.length ? `, ${f.sources.map(s => s.id).join(',')}` : ''})`).join('; ')}]`.slice(0, 1500);
      if (r?.proposal) c += `\n[Proposal "${r.proposal.summary}" — ${msg.proposalState || 'pending'}]`;
      out.push({ role: 'assistant', content: c.slice(0, 4000) });
    }
  }
  return out;
}

function contextFor(state, tripId, now, settings) {
  const brief = tripId ? tripBrief(state, tripId, now) : null;
  return {
    now: now.toISOString(),
    today: now.toISOString().slice(0, 10),
    weekday: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()],
    timeZone: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; } })(),
    language: settings.language,
    currency: settings.currency,
    units: settings.units,
    preferences: settings.travel,
    trip: brief,
    otherTrips: Object.values(state.trips).filter(t => t.id !== tripId).slice(0, 20).map(t => ({ id: t.id, destination: t.destination?.name, startDate: t.startDate, endDate: t.endDate })),
  };
}

/**
 * runTurn({ provider, search, getState, tripId, history, userText, ledger, signal, onProgress, now })
 * provider.step(payload, {signal}) → {type:'tool_calls', calls:[{id,name,arguments}]} | {type:'final', response}
 * Resolves {ok:true, response, searches, evidence} or rejects with {code}.
 */
export async function runTurn({ provider, search, getState, tripId, history, userText, ledger, signal, onProgress = () => {}, now = () => new Date() }) {
  const state = getState();
  const context = contextFor(state, tripId, now(), state.settings);
  const turn = { web: 0, consults: 0, steps: 0, searches: [] };
  // The traveller's own words are evidence of what they reported, at this time.
  const userEv = ledger.record({ kind: 'user', name: 'You reported', text: userText });
  const tools = createToolbox({ getState, tripId, ledger, search, signal, onProgress, now, turn });
  const locale = state.settings.language;

  async function loop(role, messages, maxSteps) {
    for (let step = 0; step < maxSteps; step++) {
      if (signal?.aborted) throw { code: 'cancelled' };
      turn.steps++;
      onProgress({ type: 'thinking', role });
      const res = await provider.step({ role, messages, context, locale }, { signal });
      if (res.type === 'final') return res.response;
      const calls = (res.calls || []).slice(0, 6);
      messages.push({ role: 'assistant', content: res.content || '', tool_calls: calls.map(c => ({ id: c.id, name: c.name, arguments: c.arguments })) });
      // Consultations run in parallel; other tools in order.
      const results = await Promise.all(calls.map(async c => {
        if (c.name === 'consult') {
          if (role !== 'chief') return 'Only the coordinator can consult specialists.';
          const sub = c.arguments?.role;
          if (!SPECIALISTS.includes(sub)) return 'Unknown specialist.';
          if (turn.consults >= LIMITS.consultsPerTurn) return 'Consultation limit for this request reached. Answer with what you have.';
          turn.consults++;
          onProgress({ type: 'consulting', role: sub });
          const task = String(c.arguments?.task || '').slice(0, 3000);
          const findings = await loop(sub, [{ role: 'user', content: `Task from the coordinator: ${task}\n\nThe traveller's latest message (evidence ${userEv.id}): ${userText}` }], LIMITS.specialistSteps);
          return `Findings from the ${sub} specialist (JSON; evidence ids refer to the shared ledger):\n${JSON.stringify(findings).slice(0, 12000)}`;
        }
        return tools.call(role, c.name, c.arguments);
      }));
      calls.forEach((c, i) => messages.push({ role: 'tool', tool_call_id: c.id, content: String(results[i]).slice(0, 16000) }));
      if (step === maxSteps - 2) messages.push({ role: 'user', content: 'Step limit almost reached: give your final answer now with what you have, marking anything missing as could not be obtained.' });
    }
    throw { code: 'step_limit' };
  }

  const messages = [...history, { role: 'user', content: `${userText}\n\n(evidence id of this message: ${userEv.id}; time ${userEv.retrievedAt})` }];
  const raw = await loop('chief', messages, LIMITS.stepsPerTurn);
  const parsed = parseResponse(raw);
  if (!parsed.ok) throw { code: 'invalid_output', problems: parsed.problems };
  const facts = labelFacts(parsed.value.facts, ledger);
  const response = { ...parsed.value, facts, problems: parsed.problems };
  return { ok: true, response, searches: turn.searches, evidence: ledger.persist([...citedIds(facts)]), steps: turn.steps };
}

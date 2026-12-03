// Phase 2 contracts for the single Ready to Go travel assistant. Phase 1 defines the
// shapes and validates them; no request is ever answered with invented data.

/**
 * @typedef {'research_destination'|'build_itinerary'|'replan_activity'|'optimise_budget'|'check_conditions'|'chat'} Intent
 * @typedef {{ name: string, url?: string, retrievedAt: string }} Source
 * @typedef {{ claim: string, status: 'verified'|'estimated'|'unknown', source?: Source, validUntil?: string }} Fact
 *   - verified: confirmed from a named source at retrievedAt (e.g. an opening-hours API)
 *   - estimated: inferred or modelled (e.g. travel time from distance) — must be labelled
 *   - unknown: the assistant could not find out — must be said, never guessed
 * @typedef {{ kind: 'replace_activity'|'add_activity'|'move_activity'|'budget_change', tripId: string,
 *             targetId?: string, patch: object, rationale: string, facts: Fact[] }} Proposal
 * @typedef {{ intent: Intent, tripId?: string, activityId?: string, locale: string, message?: string }} AssistantRequest
 * @typedef {{ messages: { role: 'assistant', text: string }[], proposals: Proposal[], facts: Fact[] }} AssistantResponse
 */
export const INTENTS = ['research_destination', 'build_itinerary', 'replan_activity', 'optimise_budget', 'check_conditions', 'chat'];
export const FACT_STATUSES = ['verified', 'estimated', 'unknown'];
export const PROPOSAL_KINDS = ['replace_activity', 'add_activity', 'move_activity', 'budget_change'];

export function isValidFact(f) {
  if (!f || typeof f.claim !== 'string' || !FACT_STATUSES.includes(f.status)) return false;
  if (f.status === 'verified' && !(f.source && f.source.name && f.source.retrievedAt)) return false; // "verified" needs a source
  return true;
}
export function isValidProposal(p) {
  return !!p && PROPOSAL_KINDS.includes(p.kind) && typeof p.tripId === 'string' && typeof p.rationale === 'string' && Array.isArray(p.facts) && p.facts.every(isValidFact) && p.patch && typeof p.patch === 'object';
}
export function isValidRequest(r) { return !!r && INTENTS.includes(r.intent) && typeof r.locale === 'string'; }

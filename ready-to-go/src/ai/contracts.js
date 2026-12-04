// Contracts for the single Ready to Go travel assistant (Phase 2).
//
// The assistant is one voice to the user. Internally a Chief role coordinates six
// specialist roles; every one of them answers in the same structured shape, which the
// app validates before showing anything and long before anything is saved.
//
// Fact labels are ENFORCED BY THE APP, never trusted from the model:
//   verified    — confirmed in a source the app itself recorded (a web page fetched through
//                 the search connector, the bundled destination data, an app calculation),
//                 with a quote the app found in that source's text. Name, link and time
//                 shown come from the app's evidence ledger, never from model text.
//   estimated   — an approximation, with how it was made (straight-line travel time,
//                 typical price range, a sum of estimates).
//   unverified  — general knowledge, or a source whose quote could not be confirmed.
//   unavailable — "Could not be obtained": no source exists or a call failed. Live crowd
//                 levels and real-time availability ALWAYS get this unless the user reports it.
//   reported    — something the user told the assistant ("the beach is packed"), with the time.

export const ROLES = ['chief', 'research', 'planner', 'budget', 'transport', 'safety', 'monitor'];
export const SPECIALISTS = ROLES.filter(r => r !== 'chief');
export const FACT_STATUSES = ['verified', 'estimated', 'unverified', 'unavailable', 'reported'];
/** Topics that can never be verified or estimated by a source we have: only the user can report them. */
export const LIVE_ONLY_TOPICS = ['crowds', 'live_availability'];
export const FACT_TOPICS = ['general', 'hours', 'weather', 'price', 'transport', 'parking', 'facility', 'advisory', 'restriction', 'distance', 'budget', ...LIVE_ONLY_TOPICS];
export const SOURCE_KINDS = ['web', 'dataset', 'calculation', 'trip', 'user'];
export const PROPOSAL_KINDS = ['add_activities', 'replace_activity', 'update_activity', 'move_activity', 'remove_activity', 'update_trip', 'set_budget', 'add_estimates'];
export const AI_SERVER = 'Ready to Go AI';
export const SEARCH_SERVER = 'Parallel Search';
export const AI_TOOLS = ['assistant_step', 'gateway_status'];
export const SEARCH_TOOLS = ['web_search', 'web_fetch'];

/** Old Phase 1 label → new label. */
export function normalizeStatus(s) { return s === 'unknown' ? 'unavailable' : s; }

/**
 * A fact as shown to the user (after the app has labelled it).
 * @typedef {{ claim: string, status: 'verified'|'estimated'|'unverified'|'unavailable'|'reported',
 *             topic: string, method?: string|null, validUntil?: string|null,
 *             sources: { id: string, kind: string, name: string, url?: string|null, retrievedAt: string }[],
 *             downgraded?: string|null }} Fact
 */
export function isValidFact(f) {
  if (!f || typeof f.claim !== 'string' || !f.claim.trim()) return false;
  const status = normalizeStatus(f.status);
  if (!FACT_STATUSES.includes(status)) return false;
  if (status === 'verified') {
    const s = (f.sources || [])[0] || f.source;
    if (!(s && s.name && s.retrievedAt)) return false; // "verified" needs a recorded source and time
  }
  if (status === 'verified' && LIVE_ONLY_TOPICS.includes(f.topic)) return false;
  return true;
}
export function isValidProposal(p) {
  return !!p && PROPOSAL_KINDS.includes(p.kind) && typeof p.summary === 'string';
}

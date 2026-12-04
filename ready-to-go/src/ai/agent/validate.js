// Validation of what the model returns. Nothing from the model is shown or saved until
// it has been reshaped here: unknown fields are dropped, sizes are capped, enums are
// checked, and every fact label is re-decided by the app against the evidence ledger.
import { FACT_STATUSES, FACT_TOPICS, LIVE_ONLY_TOPICS, PROPOSAL_KINDS } from '../contracts.js';
import { ACTIVITY_CATEGORY_ENUM, EXPENSE_CATEGORY_ENUM, TRIP_TYPE_ENUM, STYLE_ENUM } from '../schema.js';

const S = (v, max = 500) => (typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : '');
const NS = (v, max = 500) => { const s = S(v, max); return s ? s : null; };
const N = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const I = v => (Number.isInteger(v) ? v : null);
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const oneOf = (v, list, dflt) => (list.includes(v) ? v : dflt);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const date = v => (typeof v === 'string' && DATE.test(v) ? v : null);
const time = v => (typeof v === 'string' && TIME.test(v) ? v : null);
const ccy = v => (typeof v === 'string' && /^[A-Z]{3}$/.test(v.trim().toUpperCase()) ? v.trim().toUpperCase() : null);
const iso = v => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const lat = v => { const n = N(v); return n != null && Math.abs(n) <= 90 ? n : null; };
const lon = v => { const n = N(v); return n != null && Math.abs(n) <= 180 ? n : null; };

function cleanFact(f) {
  if (!f || typeof f !== 'object') return null;
  const claim = S(f.claim, 500);
  if (!claim) return null;
  return {
    claim,
    status: oneOf(f.status === 'unknown' ? 'unavailable' : f.status, FACT_STATUSES, 'unverified'),
    topic: oneOf(f.topic, FACT_TOPICS, 'general'),
    evidence: arr(f.evidence, 6).filter(x => typeof x === 'string' && /^ev-\d{1,5}$/.test(x)),
    quote: NS(f.quote, 400),
    method: NS(f.method, 300),
    validUntil: iso(f.validUntil),
  };
}
function cleanActivity(a) {
  if (!a || typeof a !== 'object') return null;
  const name = S(a.name, 120);
  if (!name) return null;
  return {
    ref: NS(a.ref, 80),
    name,
    category: oneOf(a.category, ACTIVITY_CATEGORY_ENUM, 'other'),
    date: date(a.date),
    startTime: time(a.startTime),
    endTime: time(a.endTime),
    locationName: NS(a.locationName, 120),
    lat: lat(a.lat), lon: lon(a.lon),
    costAmount: N(a.costAmount) != null && a.costAmount >= 0 ? a.costAmount : null,
    costCurrency: ccy(a.costCurrency),
    description: NS(a.description, 600),
    factRefs: arr(a.factRefs, 10).filter(Number.isInteger),
  };
}
function cleanTripDraft(d) {
  if (!d || typeof d !== 'object') return null;
  const destinationName = S(d.destinationName, 120);
  if (!destinationName) return null;
  const cc = typeof d.countryCode === 'string' && /^[A-Za-z]{2}$/.test(d.countryCode) ? d.countryCode.toUpperCase() : null;
  return {
    destinationName, countryCode: cc,
    tripType: oneOf(d.tripType, TRIP_TYPE_ENUM, null),
    startDate: date(d.startDate), endDate: date(d.endDate), startTime: time(d.startTime), endTime: time(d.endTime),
    adults: I(d.adults) != null && d.adults >= 0 ? d.adults : null,
    children: I(d.children) != null && d.children >= 0 ? d.children : null,
    budgetAmount: N(d.budgetAmount) != null && d.budgetAmount >= 0 ? d.budgetAmount : null,
    currency: ccy(d.currency),
    styles: arr(d.styles, 11).filter(s => STYLE_ENUM.includes(s)),
    interests: arr(d.interests, 14).map(x => S(x, 40)).filter(Boolean),
    requirements: NS(d.requirements, 2000),
    guessed: arr(d.guessed, 20).map(x => S(x, 40)).filter(Boolean),
  };
}
function cleanProposal(p) {
  if (!p || typeof p !== 'object' || !PROPOSAL_KINDS.includes(p.kind)) return null;
  const tp = p.tripPatch && typeof p.tripPatch === 'object' ? {
    startDate: date(p.tripPatch.startDate), endDate: date(p.tripPatch.endDate), startTime: time(p.tripPatch.startTime), endTime: time(p.tripPatch.endTime),
    adults: I(p.tripPatch.adults), children: I(p.tripPatch.children),
    styles: Array.isArray(p.tripPatch.styles) ? p.tripPatch.styles.filter(s => STYLE_ENUM.includes(s)) : null,
    interests: Array.isArray(p.tripPatch.interests) ? p.tripPatch.interests.map(x => S(x, 40)).filter(Boolean).slice(0, 14) : null,
    requirements: typeof p.tripPatch.requirements === 'string' ? S(p.tripPatch.requirements, 2000) : null,
  } : null;
  return {
    kind: p.kind,
    summary: S(p.summary, 300) || p.kind,
    rationale: S(p.rationale, 1500),
    targetId: NS(p.targetId, 80),
    activities: arr(p.activities, 160).map(cleanActivity).filter(Boolean),
    tripPatch: tp,
    budget: p.budget && N(p.budget.amount) != null && p.budget.amount >= 0 && ccy(p.budget.currency) ? { amount: p.budget.amount, currency: ccy(p.budget.currency) } : null,
    estimates: arr(p.estimates, 60).map(e => (e && S(e.description, 120) && N(e.amount) != null && e.amount > 0 && ccy(e.currency) ? { description: S(e.description, 120), category: oneOf(e.category, EXPENSE_CATEGORY_ENUM, 'other'), amount: e.amount, currency: ccy(e.currency), factRefs: arr(e.factRefs, 10).filter(Number.isInteger) } : null)).filter(Boolean),
    factRefs: arr(p.factRefs, 20).filter(Number.isInteger),
  };
}

/**
 * Reshape a raw model answer. Returns {ok, value, problems}. `ok` is false only when
 * nothing usable came back (no reply text and nothing else to show).
 */
export function parseResponse(raw) {
  let r = raw;
  const problems = [];
  if (typeof r === 'string') { try { r = JSON.parse(r); } catch { return { ok: false, value: null, problems: ['not_json'] }; } }
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, value: null, problems: ['not_object'] };
  const facts = arr(r.facts, 40).map(cleanFact).filter(Boolean);
  if (Array.isArray(r.facts) && facts.length < Math.min(r.facts.length, 40)) problems.push('facts_dropped');
  const value = {
    reply: S(r.reply, 8000),
    facts,
    options: arr(r.options, 6).map(o => (o && S(o.name, 120) ? { name: S(o.name, 120), summary: S(o.summary, 600), distanceKm: N(o.distanceKm), travelMinutes: I(o.travelMinutes), cost: NS(o.cost, 120), recommended: o.recommended === true, factRefs: arr(o.factRefs, 10).filter(Number.isInteger) } : null)).filter(Boolean),
    questions: arr(r.questions, 5).map(q => S(q, 300)).filter(Boolean),
    tripDraft: cleanTripDraft(r.tripDraft),
    proposal: cleanProposal(r.proposal),
  };
  if (r.proposal && !value.proposal) problems.push('proposal_dropped');
  // Fact references must point at facts that exist.
  const okRef = i => i >= 0 && i < facts.length;
  for (const o of value.options) o.factRefs = o.factRefs.filter(okRef);
  if (value.proposal) {
    value.proposal.factRefs = value.proposal.factRefs.filter(okRef);
    for (const a of value.proposal.activities) a.factRefs = a.factRefs.filter(okRef);
    for (const e of value.proposal.estimates) e.factRefs = e.factRefs.filter(okRef);
  }
  const ok = !!(value.reply || value.proposal || value.tripDraft || value.questions.length || value.options.length);
  if (!ok) problems.push('empty');
  return { ok, value, problems };
}

const VERIFIABLE_KINDS = ['web', 'dataset', 'calculation', 'trip'];

/**
 * Decide each fact's label from the ledger. The model's own label is only a request.
 * Returns facts in display form: {claim, status, topic, method, validUntil, sources[], downgraded}
 */
export function labelFacts(facts, ledger) {
  return facts.map(f => {
    const cited = f.evidence.filter(id => ledger.has(id));
    const sources = cited.map(id => ledger.source(id));
    let status = f.status;
    let downgraded = null;
    if (LIVE_ONLY_TOPICS.includes(f.topic)) {
      // Live crowds and real-time availability: only the traveller can report them.
      const user = cited.filter(id => ledger.get(id).kind === 'user');
      if (status === 'reported' && user.length) return { claim: f.claim, status, topic: f.topic, method: null, validUntil: null, sources: user.map(id => ledger.source(id)), downgraded: null };
      if (status !== 'unavailable') downgraded = 'live_only';
      return { claim: f.claim, status: 'unavailable', topic: f.topic, method: null, validUntil: null, sources: [], downgraded };
    }
    if (status === 'reported') {
      const user = cited.filter(id => ledger.get(id).kind === 'user');
      if (!user.length) { status = 'unverified'; downgraded = 'no_report'; }
      else return { claim: f.claim, status, topic: f.topic, method: null, validUntil: null, sources: user.map(id => ledger.source(id)), downgraded: null };
    }
    if (status === 'verified') {
      const usable = cited.filter(id => VERIFIABLE_KINDS.includes(ledger.get(id).kind));
      if (!usable.length) { status = 'unverified'; downgraded = 'no_evidence'; }
      else {
        const confirmed = usable.filter(id => ledger.contains(id, f.quote));
        if (!confirmed.length) { status = 'unverified'; downgraded = 'quote_not_found'; }
        else return { claim: f.claim, status, topic: f.topic, method: null, validUntil: f.validUntil, quote: f.quote, sources: confirmed.map(id => ledger.source(id)), downgraded: null };
      }
    }
    return { claim: f.claim, status, topic: f.topic, method: status === 'estimated' ? f.method : null, validUntil: f.validUntil, sources: status === 'unavailable' ? [] : sources.filter(s => s.kind !== 'user'), downgraded };
  });
}

/** Evidence ids a labelled answer actually shows (to persist with the conversation). */
export function citedIds(labelled) {
  const ids = new Set();
  for (const f of labelled) for (const s of f.sources || []) ids.add(s.id);
  return [...ids];
}

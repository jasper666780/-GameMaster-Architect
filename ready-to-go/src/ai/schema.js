// The structured answer every assistant role returns, and the tools each role may call.
// Used for validation and sent to Claude in the instructions (src/ai/prompts.js) as the
// answer schema and the tool definitions. Pure data: no imports from the browser app.

const str = { type: 'string' };
const nstr = { type: ['string', 'null'] };
const nnum = { type: ['number', 'null'] };
const nint = { type: ['integer', 'null'] };
const strs = { type: 'array', items: str };
const ints = { type: 'array', items: { type: 'integer' } };
const obj = (properties) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });

export const ACTIVITY_CATEGORY_ENUM = ['sightseeing', 'restaurant', 'breakfast', 'lunch', 'dinner', 'beach', 'shopping', 'transport', 'rest', 'accommodation', 'other'];
export const EXPENSE_CATEGORY_ENUM = ['flights', 'accommodation', 'local_transport', 'food_drinks', 'activities', 'shopping', 'other'];
export const TRIP_TYPE_ENUM = ['half_day', 'full_day', 'weekend', 'multi_day', 'international'];
export const STYLE_ENUM = ['relaxation', 'adventure', 'nature', 'beaches', 'culture', 'food', 'shopping', 'family', 'luxury', 'budget', 'sightseeing'];
const FACT_STATUS_ENUM = ['verified', 'estimated', 'unverified', 'unavailable', 'reported'];
const TOPIC_ENUM = ['general', 'hours', 'weather', 'price', 'transport', 'parking', 'facility', 'advisory', 'restriction', 'distance', 'budget', 'crowds', 'live_availability'];
const PROPOSAL_KIND_ENUM = ['add_activities', 'replace_activity', 'update_activity', 'move_activity', 'remove_activity', 'update_trip', 'set_budget', 'add_estimates'];

const fact = obj({
  claim: str,
  status: { type: 'string', enum: FACT_STATUS_ENUM },
  topic: { type: 'string', enum: TOPIC_ENUM },
  evidence: { ...strs, description: 'Ledger ids (ev-N) of the sources this fact comes from.' },
  quote: { ...nstr, description: 'For verified: a short exact quote copied from the cited source text.' },
  method: { ...nstr, description: 'For estimated: how the estimate was made.' },
  validUntil: { ...nstr, description: 'ISO date-time after which this fact is stale (forecasts, timetables).' },
});
const activity = obj({
  ref: { ...nstr, description: 'Existing activity id when updating/replacing/moving; null for a new activity.' },
  name: str,
  category: { type: 'string', enum: ACTIVITY_CATEGORY_ENUM },
  date: { ...str, description: 'YYYY-MM-DD, inside the trip dates.' },
  startTime: { ...nstr, description: 'HH:MM 24h, or null.' },
  endTime: nstr,
  locationName: nstr,
  lat: nnum,
  lon: nnum,
  costAmount: { ...nnum, description: 'Estimated cost in major units (e.g. 12.5), or null if unknown.' },
  costCurrency: nstr,
  description: nstr,
  factRefs: { ...ints, description: 'Indexes into this response\'s facts array.' },
});
const estimate = obj({
  description: str,
  category: { type: 'string', enum: EXPENSE_CATEGORY_ENUM },
  amount: { type: 'number' },
  currency: str,
  factRefs: ints,
});
const tripPatch = obj({
  startDate: nstr, endDate: nstr, startTime: nstr, endTime: nstr,
  adults: nint, children: nint,
  styles: { type: ['array', 'null'], items: { type: 'string', enum: STYLE_ENUM } },
  interests: { type: ['array', 'null'], items: str },
  requirements: nstr,
});
const proposal = obj({
  kind: { type: 'string', enum: PROPOSAL_KIND_ENUM },
  summary: str,
  rationale: str,
  targetId: { ...nstr, description: 'Activity id being replaced/updated/moved/removed.' },
  activities: { type: 'array', items: activity },
  tripPatch: { anyOf: [tripPatch, { type: 'null' }] },
  budget: { anyOf: [obj({ amount: { type: 'number' }, currency: str }), { type: 'null' }] },
  estimates: { type: 'array', items: estimate },
  factRefs: ints,
});
const tripDraft = obj({
  destinationName: str,
  countryCode: { ...nstr, description: 'ISO 3166-1 alpha-2, or null.' },
  tripType: { type: ['string', 'null'], enum: [...TRIP_TYPE_ENUM, null] },
  startDate: nstr, endDate: nstr, startTime: nstr, endTime: nstr,
  adults: nint, children: nint,
  budgetAmount: nnum, currency: nstr,
  styles: { type: 'array', items: { type: 'string', enum: STYLE_ENUM } },
  interests: strs,
  requirements: nstr,
  guessed: { ...strs, description: 'Field names you inferred rather than read from the user.' },
});
const option = obj({
  name: str,
  summary: str,
  distanceKm: nnum,
  travelMinutes: nint,
  cost: nstr,
  recommended: { type: 'boolean' },
  factRefs: ints,
});

export const RESPONSE_SCHEMA = obj({
  reply: { ...str, description: 'Plain text for the traveller, in their language. No markdown tables or HTML.' },
  facts: { type: 'array', items: fact },
  options: { type: 'array', items: option },
  questions: strs,
  tripDraft: { anyOf: [tripDraft, { type: 'null' }] },
  proposal: { anyOf: [proposal, { type: 'null' }] },
});

// ---- Tools ------------------------------------------------------------------------
// All tools are READ-ONLY. Nothing a model calls can change saved data: changes travel
// only as a proposal inside the final answer, which the user must confirm.
const fn = (name, description, properties, required = Object.keys(properties)) => ({ name, description, parameters: { type: 'object', additionalProperties: false, properties, required } });
const place = { type: 'object', additionalProperties: false, properties: { name: str, lat: { type: 'number' }, lon: { type: 'number' } }, required: ['lat', 'lon'] };

export const TOOL_DEFS = {
  consult: fn('consult', 'Ask one specialist to work on a focused task and return findings. Specialists: research (destinations, attractions, opening hours, restaurants, facilities, parking, weather pages, local rules), planner (day-by-day itinerary drafts), budget (all money figures, via app calculations), transport (routes, timetables, fares, travel time), safety (official travel advisories and local restrictions), monitor (what went wrong on the day and what needs replanning).',
    { role: { type: 'string', enum: ['research', 'planner', 'budget', 'transport', 'safety', 'monitor'] }, task: { ...str, description: 'Specific task with all details the specialist needs.' } }),
  get_trip_context: fn('get_trip_context', 'The selected trip as saved in Ready to Go: days with activities (ids, times, places, costs, status), schedule warnings, activities needing replanning, and the budget summary. Optionally limit to a date range.',
    { from: { ...nstr, description: 'YYYY-MM-DD or null' }, to: nstr }),
  check_schedule: fn('check_schedule', 'Check one day of the trip for overlaps, impossible transfers, meal times and packed days, optionally with a hypothetical change (activities replaced or added).',
    { date: str, removeIds: strs, add: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { name: str, category: { type: 'string', enum: ACTIVITY_CATEGORY_ENUM }, startTime: nstr, endTime: nstr, lat: nnum, lon: nnum }, required: ['name', 'category', 'startTime', 'endTime', 'lat', 'lon'] } } }),
  budget_calc: fn('budget_calc', 'Exact budget arithmetic by the app. operation "summary": the trip budget, planned, spent and remaining. "sum": add amounts (grouped by currency; converted only with rates the user entered). "per_person": divide a total by the trip\'s travellers. "after": remaining budget if these amounts are added as planned costs. Never do arithmetic yourself.',
    { operation: { type: 'string', enum: ['summary', 'sum', 'per_person', 'after'] }, amounts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { label: str, amount: { type: 'number' }, currency: str }, required: ['label', 'amount', 'currency'] } } }),
  estimate_travel: fn('estimate_travel', 'Straight-line distance between two points and a rough travel-time estimate. Always an ESTIMATE, not a route.',
    { from: place, to: place }),
  search_catalogue: fn('search_catalogue', 'Search the destinations and cities bundled with Ready to Go (name, country, coordinates, time zone, currency).',
    { query: str }),
  web_search: fn('web_search', 'Search the live web. Returns pages with excerpts, each with an evidence id. Never put personal details (names, emails, booking numbers) in queries.',
    { objective: { ...str, description: 'What you need to find out, in one sentence.' }, queries: { type: 'array', items: str, description: '1-3 short keyword queries.' } }),
  web_fetch: fn('web_fetch', 'Read specific web pages (for example an official site found by web_search) and return their relevant text, each with an evidence id.',
    { urls: { type: 'array', items: str, description: '1-3 http(s) URLs.' }, objective: str }),
};

/** Which tools each role may call (listed in each role's instructions, and enforced by the page). */
export const ROLE_TOOLS = {
  chief: ['consult', 'get_trip_context', 'check_schedule', 'search_catalogue'],
  research: ['web_search', 'web_fetch', 'search_catalogue', 'get_trip_context'],
  planner: ['get_trip_context', 'check_schedule', 'estimate_travel', 'search_catalogue'],
  budget: ['budget_calc', 'get_trip_context', 'web_search', 'web_fetch'],
  transport: ['estimate_travel', 'web_search', 'web_fetch', 'get_trip_context'],
  safety: ['web_search', 'web_fetch'],
  monitor: ['get_trip_context', 'check_schedule'],
};
export const WEB_TOOLS = ['web_search', 'web_fetch'];

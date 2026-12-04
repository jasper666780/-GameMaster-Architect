// Document ids and schema versions. One collection per viewer:
//   settings · trip-<id> · itin-<id> (activities) · exp-<id> (expenses)
//   chat-<id> | chat-general (assistant conversation) · rev-<id> (revisions the assistant applied, for Undo)
export const SCHEMA_VERSION = 1;
export const DOC = {
  settings: 'settings',
  trip: id => `trip-${id}`,
  itin: id => `itin-${id}`,
  exp: id => `exp-${id}`,
  chat: id => `chat-${id || 'general'}`,
  rev: id => `rev-${id}`,
};
export const MAX_DOC_BYTES = 240 * 1024; // the store's hard limit is 256 KiB

/** Upgrade older document shapes in place (none yet: v1 is the first). */
export function migrate(id, body) {
  if (!body || typeof body !== 'object') return null;
  const v = body.schemaVersion || 1;
  if (v > SCHEMA_VERSION) return body; // written by a newer app version: keep as is
  return body;
}
/** Split the raw document map into typed collections. */
export function parseDocs(docs) {
  const trips = {}, itins = {}, expenses = {}, chats = {}, revs = {};
  let settings = null;
  for (const [id, raw] of Object.entries(docs || {})) {
    const body = migrate(id, raw);
    if (!body) continue;
    if (id === DOC.settings) settings = body;
    else if (id.startsWith('trip-') && body.id) trips[body.id] = body;
    else if (id.startsWith('itin-')) itins[id.slice(5)] = Array.isArray(body.activities) ? body.activities : [];
    else if (id.startsWith('exp-')) expenses[id.slice(4)] = Array.isArray(body.items) ? body.items : [];
    else if (id.startsWith('chat-')) chats[id.slice(5)] = { ...body, messages: Array.isArray(body.messages) ? body.messages : [] };
    else if (id.startsWith('rev-')) revs[id.slice(4)] = Array.isArray(body.items) ? body.items : [];
  }
  // Orphans (itinerary/expense docs whose trip is gone) are ignored here and cleaned up later.
  const orphans = [
    ...Object.keys(itins).filter(t => !trips[t]).map(DOC.itin),
    ...Object.keys(expenses).filter(t => !trips[t]).map(DOC.exp),
    ...Object.keys(chats).filter(t => t !== 'general' && !trips[t]).map(DOC.chat),
    ...Object.keys(revs).filter(t => !trips[t]).map(DOC.rev),
  ];
  return { trips, itins, expenses, chats, revs, settings, orphans };
}

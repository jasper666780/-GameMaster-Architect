// Domain event bus. The repository-backed actions emit an event after every confirmed
// change. Phase 2's assistant subscribes here for change detection and replanning.
//   trip.created · trip.updated (detail.changes: ['dates','destination',...]) · trip.deleted
//   itinerary.updated · activity.flagged · expenses.updated · settings.updated
const handlers = new Map();
const recent = [];
export function on(type, fn) {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type).add(fn);
  return () => handlers.get(type)?.delete(fn);
}
export function emit(type, detail = {}) {
  const ev = { type, detail, at: new Date().toISOString() };
  recent.push(ev); if (recent.length > 100) recent.shift();
  for (const key of [type, '*']) handlers.get(key)?.forEach(fn => { try { fn(ev); } catch (e) { console.error(e); } });
  return ev;
}
export const recentEvents = () => recent.slice();

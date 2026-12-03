// Itinerary operations. Pure: every function returns a NEW activities array.
// Times are NEVER changed by ordering or moving — only by the user.
import { eachDay, timeToMin } from './dates.js';
import { isDayTrip } from './trips.js';

export function itineraryDays(trip) {
  if (!trip?.startDate) return [];
  return isDayTrip(trip) ? [trip.startDate] : eachDay(trip.startDate, trip.endDate || trip.startDate);
}
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || '').localeCompare(b.createdAt || '');

/** Group activities into the trip's days; anything dated outside the trip goes to `outside` (never deleted). */
export function groupByDay(activities, days) {
  const map = new Map(days.map(d => [d, []]));
  const outside = [];
  for (const a of activities) (map.has(a.date) ? map.get(a.date) : outside).push(a);
  return { days: days.map(date => ({ date, items: map.get(date).sort(byOrder) })), outside: outside.sort((a, b) => a.date.localeCompare(b.date) || byOrder(a, b)) };
}
export function dayItems(activities, date) { return activities.filter(a => a.date === date).sort(byOrder); }

function renumber(items) { return items.map((a, i) => (a.order === i ? a : { ...a, order: i })); }
function replaceDay(activities, date, newItems) {
  const ids = new Set(newItems.map(a => a.id));
  return [...activities.filter(a => a.date !== date && !ids.has(a.id)), ...newItems];
}
/** Index at which a timed activity belongs chronologically; untimed go last. */
export function chronologicalIndex(items, act) {
  const s = timeToMin(act.startTime);
  if (s == null) return items.length;
  const i = items.findIndex(x => { const xs = timeToMin(x.startTime); return xs != null && xs > s; });
  return i === -1 ? items.length : i;
}
/** Insert or update an activity, placing new/re-timed/re-dated ones chronologically. */
export function upsertActivity(activities, act) {
  const prev = activities.find(a => a.id === act.id);
  const keepPosition = prev && prev.date === act.date && prev.startTime === act.startTime;
  const items = dayItems(activities, act.date).filter(a => a.id !== act.id);
  let idx;
  if (keepPosition) { idx = dayItems(activities, act.date).findIndex(a => a.id === act.id); }
  else idx = chronologicalIndex(items, act);
  items.splice(Math.max(0, Math.min(idx, items.length)), 0, act);
  let next = replaceDay(activities, act.date, renumber(items));
  if (prev && prev.date !== act.date) next = replaceDay(next, prev.date, renumber(dayItems(next, prev.date)));
  return next;
}
export function removeActivity(activities, id) {
  const prev = activities.find(a => a.id === id);
  if (!prev) return activities;
  const rest = activities.filter(a => a.id !== id);
  return replaceDay(rest, prev.date, renumber(dayItems(rest, prev.date)));
}
/** Move within a day from one index to another (drag or keyboard). */
export function reorderWithinDay(activities, date, from, to) {
  const items = dayItems(activities, date);
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) return activities;
  const [m] = items.splice(from, 1);
  items.splice(to, 0, m);
  return replaceDay(activities, date, renumber(items));
}
/** Move to another day; placed chronologically there. Times are untouched. */
export function moveToDay(activities, id, newDate) {
  const act = activities.find(a => a.id === id);
  if (!act || act.date === newDate) return activities;
  return upsertActivity(activities, { ...act, date: newDate });
}
/** Timed items are in non-decreasing start order (untimed items are ignored). */
export function isChronological(items) {
  let last = -1;
  for (const a of items) { const s = timeToMin(a.startTime); if (s == null) continue; if (s < last) return false; last = s; }
  return true;
}
/** Stable sort by start time: timed items fill the timed slots in time order; untimed items keep their slots. */
export function sortDayByTime(activities, date) {
  const items = dayItems(activities, date);
  const timed = items.filter(a => timeToMin(a.startTime) != null).sort((a, b) => timeToMin(a.startTime) - timeToMin(b.startTime));
  let k = 0;
  const sorted = items.map(a => (timeToMin(a.startTime) != null ? timed[k++] : a));
  return replaceDay(activities, date, renumber(sorted));
}

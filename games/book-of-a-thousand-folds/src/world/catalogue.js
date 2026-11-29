// Catalogue validation (shared by the builder tool, unit tests and the game).
import { isPaperType } from '../render/paper-types.js';
import { LAYOUTS } from './layouts.js';

export const REQUIRED_FIELDS = ['page', 'name', 'description', 'layout', 'terrain', 'landmarks', 'paper', 'npcs', 'animals', 'activities',
  'quests', 'collectibles', 'secrets', 'requiredFolds', 'exit', 'music', 'visualIdentity', 'tone', 'size', 'timeOfDay'];

const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

export function validateEntry(e, foldIds) {
  const errs = [];
  for (const f of REQUIRED_FIELDS) if (empty(e[f])) errs.push(`page ${e.page}: missing ${f}`);
  if (e.layout && !LAYOUTS[e.layout]) errs.push(`page ${e.page}: unknown layout ${e.layout}`);
  for (const t of e.paper?.types || []) if (!isPaperType(t)) errs.push(`page ${e.page}: non-paper material "${t}"`);
  if (!e.paper?.palette?.length) errs.push(`page ${e.page}: no palette`);
  for (const f of e.requiredFolds || []) if (foldIds && !foldIds.has(f)) errs.push(`page ${e.page}: unknown fold ${f}`);
  if (!e.exit?.requires?.length) errs.push(`page ${e.page}: exit has no unlock condition`);
  if (!e.music?.scale || !e.music?.tempo) errs.push(`page ${e.page}: music incomplete`);
  for (const q of e.quests || []) if (!q.id || !q.title) errs.push(`page ${e.page}: quest without id/title`);
  return errs;
}

export function validateCatalogue(entries, { folds = [] } = {}) {
  const errors = []; const warnings = [];
  const foldIds = new Set(folds.map((f) => f.id));
  const foldPage = Object.fromEntries(folds.map((f) => [f.id, f.unlock.page ?? 0]));
  const byPage = new Map();
  for (const e of entries) {
    if (byPage.has(e.page)) errors.push(`duplicate page ${e.page}`);
    byPage.set(e.page, e);
    errors.push(...validateEntry(e, foldIds));
    for (const f of e.requiredFolds || []) if ((foldPage[f] ?? 0) > e.page) errors.push(`page ${e.page}: requires ${f}, which unlocks later (page ${foldPage[f]})`);
  }
  for (let p = 1; p <= 500; p++) if (!byPage.has(p)) errors.push(`missing page ${p}`);
  // Reachability: every page reachable from page 1 through exits and secrets.
  const seen = new Set([1]); const stack = [1];
  while (stack.length) {
    const e = byPage.get(stack.pop()); if (!e) continue;
    for (const n of [...(e.exit?.opens || []), ...(e.secretOpens || [])]) if (!seen.has(n)) { seen.add(n); stack.push(n); }
  }
  for (let p = 1; p <= 500; p++) if (!seen.has(p)) errors.push(`page ${p} is unreachable from page 1`);
  // Distinct look: no two pages share layout + time + main colour + main paper.
  const keys = new Map();
  for (const e of entries) {
    const k = `${e.layout}|${e.timeOfDay}|${e.paper?.palette?.[0]}|${e.paper?.types?.[0]}`;
    if (keys.has(k)) errors.push(`pages ${keys.get(k)} and ${e.page} share the same look (${k})`); else keys.set(k, e.page);
  }
  // Variety per chapter.
  const stats = { layouts: {}, tones: {}, sizes: {}, secretPages: 0, handAuthored: 0 };
  for (let c = 1; c <= 10; c++) {
    const list = entries.filter((e) => e.chapter === c);
    const lay = new Set(list.map((e) => e.layout)), ton = new Set(list.map((e) => e.tone)), siz = new Set(list.map((e) => e.size));
    if (list.length && lay.size < 5) errors.push(`chapter ${c}: only ${lay.size} layouts`);
    if (list.length && ton.size < 3) errors.push(`chapter ${c}: only ${ton.size} tones`);
    if (list.length && siz.size < 3) errors.push(`chapter ${c}: only ${siz.size} sizes`);
  }
  for (let i = 1; i < entries.length; i++) if (entries[i].layout === entries[i - 1].layout && entries[i].timeOfDay === entries[i - 1].timeOfDay) warnings.push(`pages ${entries[i - 1].page}-${entries[i].page} similar`);
  for (const e of entries) {
    stats.layouts[e.layout] = (stats.layouts[e.layout] || 0) + 1; stats.tones[e.tone] = (stats.tones[e.tone] || 0) + 1; stats.sizes[e.size] = (stats.sizes[e.size] || 0) + 1;
    if (e.secretPage) stats.secretPages++; if (e.designDepth === 'hand-authored') stats.handAuthored++;
  }
  return { ok: errors.length === 0, errors, warnings, stats };
}

// Hash router. Only a plain #name survives in the claude.ai viewer URL, so every route
// is letters, digits and hyphens. "#settings" is reserved by the viewer, so Settings
// lives at #preferences.
import { getState, setState } from '../state/store.js';
import { confirmDialog } from '../state/ui.js';
import { t } from '../i18n/engine.js';

const SIMPLE = ['home', 'create', 'trips', 'itinerary', 'explore', 'maps', 'budget', 'assistant', 'preferences', 'credits'];
const WITH_ID = ['edit', 'trip', 'itinerary', 'budget', 'maps', 'destination', 'assistant'];
/** Top-level navigation section for each route (drives the active nav item). */
export const SECTION = { home: 'home', create: 'create', edit: 'trips', trips: 'trips', trip: 'trips', itinerary: 'itinerary', explore: 'explore', destination: 'explore', maps: 'maps', budget: 'budget', assistant: 'assistant', preferences: 'preferences', credits: 'preferences', notfound: null };

export function parseHash(hash) {
  const h = String(hash || '').replace(/^#/, '');
  if (h === '') return { name: 'home', params: {} };
  if (SIMPLE.includes(h)) return { name: h, params: {} };
  const m = /^([a-z]+)-([A-Za-z0-9-]{1,80})$/.exec(h);
  if (m && WITH_ID.includes(m[1])) return { name: m[1], params: { id: m[2] } };
  return { name: 'notfound', params: { hash: h.slice(0, 80) } };
}
export function buildHash(name, id) { return id ? `#${name}-${id}` : `#${name}`; }

let guard = null; // () => boolean (true = unsaved changes)
let suppressNext = null;
export function setNavigationGuard(fn) { guard = fn; }
export function clearNavigationGuard(fn) { if (!fn || guard === fn) guard = null; }

async function confirmLeave() {
  if (!guard || !guard()) return true;
  const ok = await confirmDialog({ title: t('guard.title'), body: t('guard.body'), confirmLabel: t('guard.discard'), cancelLabel: t('guard.keep'), tone: 'danger' });
  if (ok) guard = null;
  return ok;
}
/** Navigate (asks first when a form has unsaved changes). */
export async function navigate(hash, { replace = false } = {}) {
  if (hash === location.hash || (hash === '#home' && location.hash === '')) { setState(s => ({ ...s, route: parseHash(hash) })); return true; }
  if (!(await confirmLeave())) return false;
  if (replace) { history.replaceState(null, '', hash); setState(s => ({ ...s, route: parseHash(hash) })); }
  else location.hash = hash;
  return true;
}
export function back(fallback = '#home') {
  if (history.length > 1) history.back(); else navigate(fallback);
}

export function startRouter() {
  let current = location.hash || '#home';
  setState(s => ({ ...s, route: parseHash(current) }));
  window.addEventListener('hashchange', async () => {
    const target = location.hash || '#home';
    if (suppressNext === target) { suppressNext = null; current = target; return; }
    if (guard && guard()) {
      // Browser Back/Forward while editing: return to the form, then ask.
      suppressNext = current;
      history.pushState(null, '', current);
      const ok = await confirmLeave();
      if (!ok) return;
      suppressNext = null;
      current = target;
      location.hash = target;
      setState(s => ({ ...s, route: parseHash(target) }));
      return;
    }
    current = target;
    setState(s => ({ ...s, route: parseHash(target) }));
  });
}
export const currentRoute = () => getState().route;

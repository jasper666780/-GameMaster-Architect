// Single observable application state. Components read it through useStore(selector).
import { normalizeSettings } from '../settings/defaults.js';

const listeners = new Set();
let state = {
  boot: { status: 'loading', error: null, slow: false, stale: false },
  backend: { kind: null, notice: null },
  docs: {},
  trips: {}, itins: {}, expenses: {}, chats: {}, revs: {},
  assistant: { ai: { state: 'checking' }, search: { state: 'checking' }, checkedAt: null },
  assistantRuns: {},
  settings: normalizeSettings(null, 'en'),
  settingsSaved: false,
  route: { name: 'home', params: {} },
  catalog: { status: 'idle', items: [] },
  ui: { lang: 'en', langStatus: 'idle', toasts: [], confirm: null, announce: '' },
};
export const getState = () => state;
export function setState(updater) {
  const next = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
  if (next === state) return;
  state = next;
  listeners.forEach(l => { try { l(); } catch (e) { console.error(e); } });
}
export function setUI(patch) { setState(s => ({ ...s, ui: { ...s.ui, ...(typeof patch === 'function' ? patch(s.ui) : patch) } })); }
export function subscribe(l) { listeners.add(l); return () => listeners.delete(l); }
